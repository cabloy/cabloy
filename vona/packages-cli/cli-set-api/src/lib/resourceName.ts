const CANONICAL_IDENTIFIER = /^[a-z]\w*$/;
const SAFE_PATH_SEGMENT = /^\w[\w.-]*$/;

export function assertCanonicalIdentifier(value: string, label = 'identifier') {
  if (typeof value !== 'string' || !CANONICAL_IDENTIFIER.test(value) || value.includes('_')) {
    throw new Error(
      `Invalid ${label} "${value}". Use a camelCase identifier such as "book" or "orderItem".`,
    );
  }
}

export function assertCanonicalResourceName(resourceName: string) {
  assertCanonicalIdentifier(resourceName, 'resource name');
}

export function assertSafePathSegment(value: string, label: string) {
  if (
    typeof value !== 'string' ||
    !value ||
    value === '.' ||
    value === '..' ||
    !SAFE_PATH_SEGMENT.test(value) ||
    value.includes('_') ||
    value.includes('/') ||
    value.includes('\\')
  ) {
    throw new Error(`Invalid ${label} "${value}". Use one safe path segment.`);
  }
}

export function assertSafeTestName(value: string) {
  if (typeof value !== 'string' || !value || value.startsWith('/') || value.includes('\\')) {
    throw new Error(`Invalid test name "${value}". Use a safe relative test name.`);
  }
  const segments = value.split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) {
    throw new Error(`Invalid test name "${value}". Use a safe relative test name.`);
  }
  for (const segment of segments) {
    if (!/^[a-z]\w*(?:\.[a-z]\w*)*$/.test(segment) || segment.includes('_')) {
      throw new Error(
        `Invalid test name "${value}". Use camelCase segments, with optional dot-qualified names.`,
      );
    }
  }
}
