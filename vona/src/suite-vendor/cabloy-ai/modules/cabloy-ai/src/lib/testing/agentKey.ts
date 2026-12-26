const namespacedKey = /^[a-z0-9]+(?:[-_][a-z0-9]+)*:[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

export function isAiAgentNamespacedKey(value: unknown): value is string {
  return typeof value === 'string' && namespacedKey.test(value);
}

export function assertAiAgentNamespacedKey(value: unknown, label: string): asserts value is string {
  if (!isAiAgentNamespacedKey(value)) {
    throw new Error(`${label} must be namespaced: ${String(value)}`);
  }
}
