const CANONICAL_IDENTIFIER = /^[a-z][A-Za-z0-9]*$/;

function assertString(value: string, label: string) {
  if (typeof value !== 'string' || !value) {
    throw new Error(`Invalid ${label} "${value}".`);
  }
}

export function assertCanonicalIdentifier(value: string, label = 'identifier') {
  assertString(value, label);
  if (!CANONICAL_IDENTIFIER.test(value)) {
    throw new Error(
      `Invalid ${label} "${value}". Use a camelCase identifier such as "card" or "actionCreate".`,
    );
  }
}

export function assertSafeRelativeName(value: string, label: string) {
  assertString(value, label);
  if (value.startsWith('/') || value.includes('\\')) {
    throw new Error(`Invalid ${label} "${value}". Use safe relative name segments.`);
  }
  const segments = value.split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) {
    throw new Error(`Invalid ${label} "${value}". Use safe relative name segments.`);
  }
  for (const segment of segments) {
    assertCanonicalIdentifier(segment, `${label} segment`);
  }
}

export function assertSafeComponentOrPageName(value: string, label: string) {
  assertSafeRelativeName(value, label);
}

export function assertSafeRelativePath(value: string, label: string) {
  assertString(value, label);
  if (value.startsWith('/') || value.includes('\\')) {
    throw new Error(`Invalid ${label} "${value}". Use a safe relative path.`);
  }
  const segments = value.split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) {
    throw new Error(`Invalid ${label} "${value}". Use a safe relative path.`);
  }
  for (const segment of segments) {
    if (!/^[a-z][a-z0-9-]*$/i.test(segment)) {
      throw new Error(`Invalid ${label} "${value}". Use a safe relative path.`);
    }
  }
}

export function assertSafeBeanName(value: string) {
  assertSafeRelativeName(value, 'bean name');
}

export function assertSafePathSegment(value: string, label: string) {
  assertString(value, label);
  if (
    value === '.' ||
    value === '..' ||
    value.includes('/') ||
    value.includes('\\') ||
    !CANONICAL_IDENTIFIER.test(value)
  ) {
    throw new Error(`Invalid ${label} "${value}". Use one safe path segment.`);
  }
}

export function assertSafeVariant(value: string, label = 'boilerplate') {
  assertCanonicalIdentifier(value, label);
}
