interface IFileSelectionLimits {
  mimeTypes?: string[] | null;
  extensions?: string[] | null;
  maxSize?: number | null;
}

interface IFileSelectionOptions extends IFileSelectionLimits {
  accept?: string | string[];
  minSize?: number;
}

export interface IFileSelectionRules {
  accept?: string;
  typeChecks: string[][];
  minSize?: number;
  maxSize?: number;
}

export function resolveFileSelectionRules(
  options: IFileSelectionOptions,
  policy?: IFileSelectionLimits,
): IFileSelectionRules {
  const localAccept = normalizeTokens(
    typeof options.accept === 'string' ? options.accept.split(',') : options.accept,
  );
  const policyMimeTypes = normalizeTokens(policy?.mimeTypes);
  const policyExtensions = normalizeTokens(policy?.extensions);
  const localMimeTypes = normalizeTokens(options.mimeTypes);
  const localExtensions = normalizeTokens(options.extensions);
  const pickerTokens = localAccept.length
    ? localAccept
    : [...(options.mimeTypes ?? policyMimeTypes), ...(options.extensions ?? policyExtensions)];
  const maxSize =
    options.maxSize == null || policy?.maxSize == null
      ? (options.maxSize ?? policy?.maxSize ?? undefined)
      : Math.min(options.maxSize, policy.maxSize);
  return {
    accept: normalizeTokens(pickerTokens).join(',') || undefined,
    typeChecks: [policyMimeTypes, policyExtensions, localMimeTypes, localExtensions, localAccept],
    maxSize,
    minSize: options.minSize,
  };
}

export function validateFileSelection(
  file: Pick<File, 'name' | 'type' | 'size'>,
  rules: IFileSelectionRules,
) {
  const mimeType = (file.type || 'application/octet-stream').toLowerCase();
  const extAt = file.name.lastIndexOf('.');
  const extension = extAt > 0 ? file.name.slice(extAt).toLowerCase() : '';
  for (const tokens of rules.typeChecks) {
    if (!tokens.length) continue;
    const matches = tokens.some(token => {
      if (token.startsWith('.')) return extension === token;
      if (token.endsWith('/*')) return mimeType.startsWith(token.slice(0, -1));
      return mimeType === token;
    });
    if (!matches) return 'type';
  }
  if (rules.maxSize !== undefined && file.size > rules.maxSize) return 'maxSize';
  if (rules.minSize !== undefined && file.size < rules.minSize) return 'minSize';
}

function normalizeTokens(tokens?: string[] | null) {
  return [...new Set(tokens?.map(token => token.trim().toLowerCase()).filter(Boolean))];
}
