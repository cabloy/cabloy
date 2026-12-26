import type { VonaApplication } from 'vona';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { IAiAgentFixtureContribution } from '../src/lib/testing/agentFixtureRegistry.ts';

import { createAiAgentFixtureRegistry } from '../src/lib/testing/agentFixtureRegistry.ts';

function fixtureApp(isTest: boolean, modules: Record<string, unknown> = {}): VonaApplication {
  return { meta: { isTest, modules } } as unknown as VonaApplication;
}

const fixture = {
  instanceName: '',
  siteId: 'synthetic-site',
  toolPolicy: () => ({ readOnly: true }) as const,
};
const contribution = (
  key: `${string}:${string}`,
  supports: IAiAgentFixtureContribution['supports'],
): IAiAgentFixtureContribution => ({
  key,
  supports,
  fixture,
});
const context = { isManagedTestApp: () => false };

describe('cabloy-ai agent fixture registry', () => {
  it('does not select a fixture when no supported modules are present', () => {
    assert.equal(
      createAiAgentFixtureRegistry([contribution('synthetic:catalog', () => false)]).compose(
        fixtureApp(true),
        context,
      ),
      undefined,
    );
  });

  it('selects a supported synthetic fixture', () => {
    const selected = createAiAgentFixtureRegistry([
      contribution('synthetic:catalog', app => !!app.meta.modules?.catalog),
    ]).compose(fixtureApp(true, { catalog: {} }), context);
    assert.equal(selected?.contribution.key, 'synthetic:catalog');
    assert.equal(selected?.fixture.instanceName, '');
    assert.equal(selected?.fixture.siteId, 'synthetic-site');
  });

  it('selects a managed synthetic fixture only for the managed test identity gate', () => {
    const app = fixtureApp(true, { catalog: {} });
    const imageContribution = contribution('synthetic:image', (_app, context) =>
      context.isManagedTestApp(),
    );
    const enabled = createAiAgentFixtureRegistry([imageContribution]).compose(app, {
      isManagedTestApp: () => true,
    });
    assert.equal(enabled?.contribution.key, 'synthetic:image');

    const unmanaged = createAiAgentFixtureRegistry([imageContribution]).compose(app, {
      isManagedTestApp: () => false,
    });
    assert.equal(unmanaged, undefined);
  });

  it('selects an explicitly requested contribution when multiple module sets are loaded', () => {
    const focusedContribution = {
      key: 'synthetic:focused' as const,
      supports: (app: VonaApplication) => !!app.meta.modules?.focused,
      fixture,
    };
    const registry = createAiAgentFixtureRegistry([
      contribution('synthetic:default', () => true),
      focusedContribution,
    ]);
    const selected = registry.compose(
      fixtureApp(true, {
        focused: {},
      }),
      { ...context, selectedKey: 'synthetic:focused' },
    );
    assert.equal(selected?.contribution.key, 'synthetic:focused');
  });

  it('composes selected fixtures with dependency-first contributions', () => {
    const base = {
      key: 'synthetic:base' as const,
      supports: () => true,
      fixture: { instanceName: '', siteId: 'synthetic-site' },
    };
    const scenario = {
      key: 'synthetic:fixture' as const,
      scenarios: [
        {
          key: 'synthetic:scenario',
          steps: [{ kind: 'prompt' as const, text: '[synthetic]' }],
        },
      ],
      requires: ['synthetic:base'] as const,
      supports: () => true,
      fixture: {
        instanceName: '',
        siteId: 'synthetic-site',
        toolPolicy: (identity: { controller: string; action: string }) =>
          identity.action === 'read' ? ({ readOnly: true } as const) : undefined,
      },
    };
    const selected = createAiAgentFixtureRegistry([scenario, base]).compose(fixtureApp(true), {
      ...context,
      selectedKey: 'synthetic:scenario',
    });
    assert.deepEqual(
      selected?.contributions.map(item => item.key),
      ['synthetic:base', 'synthetic:fixture'],
    );
    assert.deepEqual(selected?.fixture.toolPolicy({ controller: 'c', action: 'read' }), {
      readOnly: true,
    });
    assert.equal(selected?.scenario?.key, 'synthetic:scenario');
  });

  it('selects a contribution by scenario key and exposes that scenario', () => {
    const selected = createAiAgentFixtureRegistry([
      {
        ...contribution('synthetic:fixture', () => true),
        scenarios: [{ key: 'synthetic:scenario', steps: [{ kind: 'reload' }] }],
      },
    ]).compose(fixtureApp(true), {
      ...context,
      selectedKey: 'synthetic:scenario',
    });
    assert.equal(selected?.contribution.key, 'synthetic:fixture');
    assert.equal(selected?.scenario?.key, 'synthetic:scenario');
  });

  it('rejects duplicate scenario keys', () => {
    const first = {
      ...contribution('synthetic:first', () => true),
      scenarios: [{ key: 'synthetic:shared', steps: [{ kind: 'prompt' as const, text: 'one' }] }],
    };
    const second = {
      ...contribution('synthetic:second', () => true),
      scenarios: [{ key: 'synthetic:shared', steps: [{ kind: 'prompt' as const, text: 'two' }] }],
    };
    assert.throws(
      () => createAiAgentFixtureRegistry([first, second]),
      /Duplicate AI agent scenario key: synthetic:shared/,
    );
  });

  it('rejects missing fixture dependencies and conflicting policies', () => {
    const missing = {
      key: 'synthetic:scenario' as const,
      requires: ['synthetic:missing'] as const,
      supports: () => true,
      fixture,
    };
    assert.throws(
      () =>
        createAiAgentFixtureRegistry([missing]).compose(fixtureApp(true), {
          ...context,
          selectedKey: 'synthetic:scenario',
        }),
      /Missing AI agent fixture contribution: synthetic:missing/,
    );

    const first = {
      key: 'synthetic:first' as const,
      supports: () => true,
      fixture: {
        ...fixture,
        toolPolicy: () => ({ readOnly: true }) as const,
      },
    };
    const second = {
      key: 'synthetic:second' as const,
      supports: () => true,
      fixture: {
        ...fixture,
        toolPolicy: () =>
          ({
            readOnly: false,
            accepts: () => true,
          }) as const,
      },
    };
    const root = {
      key: 'synthetic:root' as const,
      requires: ['synthetic:first', 'synthetic:second'] as const,
      supports: () => true,
      fixture,
    };
    const selected = createAiAgentFixtureRegistry([root, first, second]).compose(fixtureApp(true), {
      ...context,
      selectedKey: 'synthetic:root',
    });
    assert.throws(
      () => selected?.fixture.toolPolicy({ controller: 'c', action: 'read' }),
      /Conflicting AI agent tool policy/,
    );
  });

  it('rejects conflicting fixture scripts for the same step', () => {
    const first = {
      key: 'synthetic:first-script' as const,
      supports: () => true,
      fixture: { ...fixture, script: () => ({ answer: 'first' }) },
    };
    const second = {
      key: 'synthetic:second-script' as const,
      supports: () => true,
      fixture: { ...fixture, script: () => ({ answer: 'second' }) },
    };
    const root = {
      key: 'synthetic:script-root' as const,
      requires: ['synthetic:first-script', 'synthetic:second-script'] as const,
      supports: () => true,
      fixture,
    };
    const selected = createAiAgentFixtureRegistry([root, first, second]).compose(fixtureApp(true), {
      ...context,
      selectedKey: 'synthetic:script-root',
    });
    assert.throws(
      () =>
        selected?.fixture.script?.({
          text: '[synthetic]',
          previous: [],
          previousPrompts: [],
          hasTool: () => false,
          resultFor: () => undefined,
        }),
      /Ambiguous AI agent fixture script/,
    );
  });

  it('does not select fixtures outside test mode', () => {
    const app = fixtureApp(false, { catalog: {} });
    assert.equal(
      createAiAgentFixtureRegistry([contribution('synthetic:catalog', () => true)]).compose(
        app,
        context,
      ),
      undefined,
    );
  });

  it('resolves the sole scenario when selecting a contribution key', () => {
    const selected = createAiAgentFixtureRegistry([
      {
        key: 'synthetic:fixture',
        supports: (_app, current) => current.selectedKey === 'synthetic:fixture',
        fixture,
        scenarios: [{ key: 'synthetic:scenario', steps: [{ kind: 'reload' }] }],
      },
    ]).compose(fixtureApp(true), { ...context, selectedKey: 'synthetic:fixture' });
    assert.equal(selected?.scenario?.key, 'synthetic:scenario');
  });

  it('rejects ambiguous root contributions without an explicit key', () => {
    assert.throws(
      () =>
        createAiAgentFixtureRegistry([
          contribution('synthetic:first', () => true),
          contribution('synthetic:second', () => true),
        ]).compose(fixtureApp(true), context),
      /Ambiguous AI agent fixture contributions/,
    );
  });

  it('rejects ambiguous scenarios when selecting a contribution with multiple scenarios', () => {
    assert.throws(
      () =>
        createAiAgentFixtureRegistry([
          {
            key: 'synthetic:fixture',
            supports: () => true,
            fixture,
            scenarios: [
              { key: 'synthetic:first', steps: [{ kind: 'reload' }] },
              { key: 'synthetic:second', steps: [{ kind: 'reload' }] },
            ],
          },
        ]).compose(fixtureApp(true), { ...context, selectedKey: 'synthetic:fixture' }),
      /Ambiguous AI agent scenarios/,
    );
  });

  it('rejects duplicate namespaced contribution keys', () => {
    const duplicate = contribution('synthetic:duplicate', () => true);
    assert.throws(
      () => createAiAgentFixtureRegistry([duplicate, { ...duplicate }]),
      /Duplicate AI agent fixture contribution key: synthetic:duplicate/,
    );
  });
});
