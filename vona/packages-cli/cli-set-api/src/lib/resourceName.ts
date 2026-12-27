const CANONICAL_RESOURCE_NAME = /^[a-z][A-Za-z0-9]*$/;

export function assertCanonicalResourceName(resourceName: string) {
  if (typeof resourceName !== 'string' || !CANONICAL_RESOURCE_NAME.test(resourceName)) {
    throw new Error(
      `Invalid resource name "${resourceName}". Use a camelCase identifier such as "book" or "orderItem".`,
    );
  }
}
