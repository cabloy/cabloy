import type { generateText, LanguageModel } from 'ai';

export type TypeAiGeneration = Pick<
  Parameters<typeof generateText>[0],
  | 'temperature'
  | 'topP'
  | 'topK'
  | 'presencePenalty'
  | 'frequencyPenalty'
  | 'stopSequences'
  | 'seed'
  | 'reasoning'
>;
export interface IAiRequestDefaults {
  maxRetries?: number;
  headers?: Record<string, string>;
}
export type TypeAiProviderOptions = NonNullable<
  Parameters<typeof generateText>[0]['providerOptions']
>;
export interface IAiProviderConnection {
  baseURL?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  [key: string]: unknown;
}
export interface IAiProviderDefinition {
  factory?: string;
  enabled?: boolean;
  options?: IAiProviderConnection;
}
export interface IAiModelDefinition {
  provider?: string;
  modelId?: string;
  enabled?: boolean;
  generation?: TypeAiGeneration;
  request?: IAiRequestDefaults;
  providerOptions?: TypeAiProviderOptions;
}
export type TypeAiProviderFactory = (options: IAiProviderConnection) => {
  languageModel(modelId: string): LanguageModel;
};
export interface IAiTestToolIdentity {
  controller: string;
  action: string;
}

export type TypeAiTestToolPolicy =
  | { readOnly: true }
  | { readOnly: false; accepts(args: Record<string, unknown>): boolean };

export interface IAiScriptedToolCall {
  name: string;
  args: object;
  id: string;
}

export interface IAiAgentFixture {
  /** The managed test Instance and Site that can use the scripted catalog. */
  instanceName: string;
  siteId: string;
  /** Optional test-only assertion for model prompt disclosure boundaries. */
  assertPrompt?(text: string, prompt: unknown): void;
  toolPolicy(identity: IAiTestToolIdentity): TypeAiTestToolPolicy | undefined;
  script?(step: {
    text: string;
    previous: string[];
    previousPrompts: string[];
    hasTool(name: string): boolean;
    resultFor(id: string): unknown;
    confirmed?: { toolName: string; result: unknown };
  }): { calls: IAiScriptedToolCall[] } | { answer: string } | undefined;
}

export interface IAiConfig {
  /** Synthetic tool fixture, used only in its managed test Instance. */
  agentFixture?: IAiAgentFixture;
  /** Explicit test-owner contributions composed by the application. */
  agentFixtureContributions?: readonly import('../lib/testing/agentFixtureRegistry.ts').IAiAgentFixtureContribution[];
  /** Optional explicit fixture key for a focused test composition. */
  agentFixtureKey?: string;
  /** Selected serializable scenario for test/E2E adapters. */
  agentScenario?: import('../lib/testing/agentScenario.ts').IAiAgentScenario;
  base?: {
    aiProviders?: IAiProviderDefinition;
    aiModels?: IAiModelDefinition;
  };
  providerFactories: Record<string, TypeAiProviderFactory>;
  aiProviders: Record<string, IAiProviderDefinition>;
  aiModels: Record<string, IAiModelDefinition>;
}
