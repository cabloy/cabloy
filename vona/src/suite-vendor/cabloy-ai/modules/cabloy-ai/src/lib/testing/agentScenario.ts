export type TypeAiAgentScenarioMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface IAiAgentScenarioReplyExpectation {
  readonly includes?: readonly string[];
  readonly equals?: string;
}

export interface IAiAgentScenarioPromptStep {
  readonly kind: 'prompt';
  readonly text: string;
  readonly expectReply?: IAiAgentScenarioReplyExpectation;
}

export interface IAiAgentScenarioProposalStep {
  readonly kind: 'proposal';
  readonly action: 'expect' | 'confirm' | 'reject';
  readonly toolName?: string;
}

export interface IAiAgentScenarioReloadStep {
  readonly kind: 'reload';
}

export interface IAiAgentScenarioApiStep {
  readonly kind: 'api';
  readonly method: TypeAiAgentScenarioMethod;
  readonly path: string;
  readonly expectStatus: number;
}

export type TypeAiAgentScenarioStep =
  | IAiAgentScenarioPromptStep
  | IAiAgentScenarioProposalStep
  | IAiAgentScenarioReloadStep
  | IAiAgentScenarioApiStep;

/**
 * A serializable business scenario shared by the Vona test and managed browser
 * adapters. It intentionally contains no Playwright, ORM, or application object.
 */
export interface IAiAgentScenario {
  readonly key: string;
  readonly steps: readonly TypeAiAgentScenarioStep[];
}

function assertNonEmpty(value: string, field: string): void {
  if (!value.trim()) throw new Error(`AI agent scenario ${field} must not be empty`);
}

export function assertAiAgentScenario(scenario: IAiAgentScenario): void {
  if (!scenario || typeof scenario !== 'object')
    throw new TypeError('AI agent scenario manifest must be an object');
  if (typeof scenario.key !== 'string')
    throw new TypeError('AI agent scenario key must be a string');
  if (!/^[a-z0-9]+(?:[-_][a-z0-9]+)*:[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(scenario.key)) {
    throw new Error(`AI agent scenario key must be namespaced: ${scenario.key}`);
  }
  if (!Array.isArray(scenario.steps))
    throw new TypeError(`AI agent scenario steps must be an array: ${scenario.key}`);
  assertNonEmpty(scenario.key, 'key');
  if (!scenario.steps.length) throw new Error(`AI agent scenario has no steps: ${scenario.key}`);
  for (const [index, rawStep] of scenario.steps.entries()) {
    if (!rawStep || typeof rawStep !== 'object')
      throw new TypeError(`AI agent scenario step must be an object at step ${index}`);
    const step = rawStep as Record<string, unknown>;
    switch (step.kind) {
      case 'prompt': {
        if (typeof step.text !== 'string')
          throw new TypeError(`AI agent scenario prompt text must be a string at step ${index}`);
        assertNonEmpty(step.text, `prompt text at step ${index}`);
        const expectReply = step.expectReply;
        if (expectReply !== undefined) {
          if (!expectReply || typeof expectReply !== 'object')
            throw new TypeError(`AI agent scenario reply expectation is invalid at step ${index}`);
          const reply = expectReply as Record<string, unknown>;
          if (reply.includes !== undefined) {
            if (
              !Array.isArray(reply.includes) ||
              reply.includes.some(item => typeof item !== 'string')
            ) {
              throw new TypeError(
                `AI agent scenario reply includes must be strings at step ${index}`,
              );
            }
          }
          if (reply.equals !== undefined) {
            if (typeof reply.equals !== 'string') {
              throw new TypeError(
                `AI agent scenario reply equals must be a string at step ${index}`,
              );
            }
            assertNonEmpty(reply.equals, `reply expectation at step ${index}`);
          }
        }
        break;
      }
      case 'proposal': {
        if (!['expect', 'confirm', 'reject'].includes(String(step.action)))
          throw new Error(`AI agent scenario proposal action is invalid at step ${index}`);
        if (step.toolName !== undefined) {
          if (typeof step.toolName !== 'string') {
            throw new TypeError(`AI agent scenario tool name must be a string at step ${index}`);
          }
          assertNonEmpty(step.toolName, `tool name at step ${index}`);
        }
        break;
      }
      case 'reload':
        break;
      case 'api': {
        if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(String(step.method)))
          throw new Error(`AI agent scenario API method is invalid at step ${index}`);
        if (typeof step.path !== 'string')
          throw new TypeError(`AI agent scenario API path must be a string at step ${index}`);
        assertNonEmpty(step.path, `API path at step ${index}`);
        if (!/^\/\S*$/.test(step.path)) {
          throw new Error(`AI agent scenario API path must be absolute: ${step.path}`);
        }
        if (
          !Number.isInteger(step.expectStatus) ||
          (step.expectStatus as number) < 100 ||
          (step.expectStatus as number) > 599
        ) {
          throw new Error(`AI agent scenario API status is invalid: ${step.expectStatus}`);
        }
        break;
      }
      default:
        throw new Error(`AI agent scenario step kind is invalid at step ${index}`);
    }
  }
}

export function serializeAiAgentScenario(scenario: IAiAgentScenario): string {
  assertAiAgentScenario(scenario);
  return JSON.stringify(scenario);
}

export function parseAiAgentScenario(value: string | unknown): IAiAgentScenario {
  const parsed = typeof value === 'string' ? JSON.parse(value) : value;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI agent scenario manifest must be an object');
  }
  assertAiAgentScenario(parsed as IAiAgentScenario);
  return parsed as IAiAgentScenario;
}
