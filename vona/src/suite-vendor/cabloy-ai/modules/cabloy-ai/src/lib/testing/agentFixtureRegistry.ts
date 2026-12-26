import type { VonaApplication } from 'vona';

import type {
  IAiAgentFixture,
  IAiTestToolIdentity,
  TypeAiTestToolPolicy,
} from '../../types/config.ts';
import type { IAiAgentScenario } from './agentScenario.ts';

import { assertAiAgentScenario } from './agentScenario.ts';

export type TypeAiAgentFixtureKey = `${string}:${string}`;

export interface IAiAgentFixtureContributionContext {
  /** Optional explicit fixture or scenario key selected by the application test composition. */
  readonly selectedKey?: string;
  /** Contribution currently being evaluated during dependency resolution. */
  readonly contributionKey?: TypeAiAgentFixtureKey;
  /** Checks the managed isolated-test identity only when a contribution needs it. */
  readonly isManagedTestApp: () => boolean;
}

/** A partial fixture owned by one module and composed into a selected scenario. */
export interface IAiAgentFixtureFragment {
  readonly instanceName?: string;
  readonly siteId?: string;
  readonly assertPrompt?: IAiAgentFixture['assertPrompt'];
  readonly toolPolicy?: (identity: IAiTestToolIdentity) => TypeAiTestToolPolicy | undefined;
  readonly script?: IAiAgentFixture['script'];
}

export interface IAiAgentFixtureContribution {
  /** A stable, namespaced key owned by the contributing module or suite. */
  readonly key: TypeAiAgentFixtureKey;
  /** Contributions required by this selected scenario, resolved transitively. */
  readonly requires?: readonly TypeAiAgentFixtureKey[];
  supports(app: VonaApplication, context: IAiAgentFixtureContributionContext): boolean;
  /** A complete fixture remains valid for backwards compatibility; fragments are composable. */
  readonly fixture: IAiAgentFixture | IAiAgentFixtureFragment;
  /** Optional serializable scenarios consumed by test and E2E adapters. */
  readonly scenarios?: readonly IAiAgentScenario[];
}

export interface IAiAgentFixtureSelection {
  /** The explicitly selected root contribution, retained for compatibility. */
  readonly contribution: IAiAgentFixtureContribution;
  /** All resolved contributions, in dependency-first order. */
  readonly contributions: readonly IAiAgentFixtureContribution[];
  readonly fixture: IAiAgentFixture;
  readonly scenario?: IAiAgentScenario;
}

export interface IAiAgentFixtureRegistry {
  readonly contributions: readonly IAiAgentFixtureContribution[];
  select(
    app: VonaApplication,
    context: IAiAgentFixtureContributionContext,
  ): IAiAgentFixtureSelection | undefined;
  compose(
    app: VonaApplication,
    context: IAiAgentFixtureContributionContext,
  ): IAiAgentFixtureSelection | undefined;
}

const namespacedKey = /^[a-z0-9]+(?:[-_][a-z0-9]+)*:[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

function assertContributionKey(key: string): asserts key is TypeAiAgentFixtureKey {
  if (!namespacedKey.test(key)) {
    throw new Error(`AI agent fixture contribution key must be namespaced: ${key}`);
  }
}

function resolveContributions(
  root: IAiAgentFixtureContribution,
  byKey: ReadonlyMap<string, IAiAgentFixtureContribution>,
  app: VonaApplication,
  context: IAiAgentFixtureContributionContext,
): IAiAgentFixtureContribution[] {
  const resolved: IAiAgentFixtureContribution[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (contribution: IAiAgentFixtureContribution) => {
    if (visited.has(contribution.key)) return;
    if (visiting.has(contribution.key)) {
      throw new Error(`Circular AI agent fixture dependency: ${contribution.key}`);
    }
    if (
      !contribution.supports(app, {
        ...context,
        contributionKey: contribution.key,
      })
    ) {
      throw new Error(`Unsupported AI agent fixture contribution: ${contribution.key}`);
    }
    visiting.add(contribution.key);
    for (const requiredKey of contribution.requires ?? []) {
      const required = byKey.get(requiredKey);
      if (!required) {
        throw new Error(
          `Missing AI agent fixture contribution: ${requiredKey} (required by ${contribution.key})`,
        );
      }
      visit(required);
    }
    visiting.delete(contribution.key);
    visited.add(contribution.key);
    resolved.push(contribution);
  };
  visit(root);
  return resolved;
}

function isCompleteFixture(
  fixture: IAiAgentFixture | IAiAgentFixtureFragment,
): fixture is IAiAgentFixture {
  return (
    typeof fixture.instanceName === 'string' &&
    typeof fixture.siteId === 'string' &&
    typeof fixture.toolPolicy === 'function'
  );
}

function composeFixtures(contributions: readonly IAiAgentFixtureContribution[]): IAiAgentFixture {
  let instanceName: string | undefined;
  let siteId: string | undefined;
  const promptAssertions: NonNullable<IAiAgentFixture['assertPrompt']>[] = [];

  for (const contribution of contributions) {
    const fragment = contribution.fixture;
    if (fragment.instanceName !== undefined) {
      if (instanceName !== undefined && instanceName !== fragment.instanceName) {
        throw new Error(`Conflicting AI agent fixture instanceName: ${contribution.key}`);
      }
      instanceName = fragment.instanceName;
    }
    if (fragment.siteId !== undefined) {
      if (siteId !== undefined && siteId !== fragment.siteId) {
        throw new Error(`Conflicting AI agent fixture siteId: ${contribution.key}`);
      }
      siteId = fragment.siteId;
    }
    if (fragment.assertPrompt) promptAssertions.push(fragment.assertPrompt);
  }

  const toolPolicy = (identity: IAiTestToolIdentity): TypeAiTestToolPolicy | undefined => {
    let selected: TypeAiTestToolPolicy | undefined;
    for (const contribution of contributions) {
      const policy = contribution.fixture.toolPolicy?.(identity);
      if (!policy) continue;
      if (selected) {
        throw new Error(
          `Conflicting AI agent tool policy: ${identity.controller}.${identity.action}`,
        );
      }
      selected = policy;
    }
    return selected;
  };

  const script: IAiAgentFixture['script'] = step => {
    let selected: ReturnType<NonNullable<IAiAgentFixture['script']>> | undefined;
    for (const contribution of contributions) {
      const response = contribution.fixture.script?.(step);
      if (response === undefined) continue;
      if (selected) throw new Error('Ambiguous AI agent fixture script for selected scenario');
      selected = response;
    }
    return selected;
  };

  return {
    instanceName: instanceName ?? '',
    siteId: siteId ?? '',
    ...(promptAssertions.length > 0 && {
      assertPrompt(text, prompt) {
        for (const assertPrompt of promptAssertions) assertPrompt(text, prompt);
      },
    }),
    toolPolicy,
    script,
  };
}

export function createAiAgentFixtureRegistry(
  contributions: readonly IAiAgentFixtureContribution[],
): IAiAgentFixtureRegistry {
  const byKey = new Map<string, IAiAgentFixtureContribution>();
  for (const contribution of contributions) {
    assertContributionKey(contribution.key);
    if (byKey.has(contribution.key)) {
      throw new Error(`Duplicate AI agent fixture contribution key: ${contribution.key}`);
    }
    byKey.set(contribution.key, contribution);
  }

  const registered = [...contributions];
  const scenarioKeys = new Set<string>();
  for (const contribution of registered) {
    for (const scenario of contribution.scenarios ?? []) {
      assertAiAgentScenario(scenario);
      if (scenarioKeys.has(scenario.key)) {
        throw new Error(`Duplicate AI agent scenario key: ${scenario.key}`);
      }
      scenarioKeys.add(scenario.key);
    }
  }
  const findRoot = (app: VonaApplication, context: IAiAgentFixtureContributionContext) => {
    const selectedKey = context.selectedKey;
    const matches = registered.filter(item => {
      const selected =
        !selectedKey ||
        item.key === selectedKey ||
        item.scenarios?.some(scenario => scenario.key === selectedKey);
      return selected && item.supports(app, context);
    });
    if (!selectedKey && matches.length > 1) {
      throw new Error(
        `Ambiguous AI agent fixture contributions: ${matches.map(item => item.key).join(', ')}`,
      );
    }
    return matches[0];
  };
  const selectedScenario = (
    contribution: IAiAgentFixtureContribution,
    selectedKey: string | undefined,
  ) => {
    const scenarios = contribution.scenarios ?? [];
    const byScenarioKey = scenarios.find(scenario => scenario.key === selectedKey);
    if (byScenarioKey) return byScenarioKey;
    if (selectedKey === contribution.key) {
      if (scenarios.length > 1) {
        throw new Error(
          `Ambiguous AI agent scenarios for fixture contribution: ${contribution.key}`,
        );
      }
      return scenarios[0];
    }
    return undefined;
  };
  const compose = (
    app: VonaApplication,
    context: IAiAgentFixtureContributionContext,
  ): IAiAgentFixtureSelection | undefined => {
    if (!app.meta.isTest) return undefined;
    const contribution = findRoot(app, context);
    if (!contribution) return undefined;
    const resolved = resolveContributions(contribution, byKey, app, context);
    return {
      contribution,
      contributions: resolved,
      fixture: composeFixtures(resolved),
      scenario: selectedScenario(contribution, context.selectedKey),
    };
  };

  return {
    contributions: registered,
    select(app, context) {
      if (!app.meta.isTest) return undefined;
      const contribution = findRoot(app, context);
      return contribution
        ? {
            contribution,
            contributions: [contribution],
            fixture: isCompleteFixture(contribution.fixture)
              ? contribution.fixture
              : composeFixtures([contribution]),
          }
        : undefined;
    },
    compose,
  };
}
