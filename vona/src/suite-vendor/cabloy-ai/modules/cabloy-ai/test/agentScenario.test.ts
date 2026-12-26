import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  assertAiAgentScenario,
  parseAiAgentScenario,
  serializeAiAgentScenario,
} from '../src/lib/testing/agentScenario.ts';

describe('cabloy-ai agent scenario contract', () => {
  it('accepts serializable prompt, proposal, reload, and API steps', () => {
    assert.doesNotThrow(() =>
      assertAiAgentScenario({
        key: 'synthetic:chat-read',
        steps: [
          {
            kind: 'prompt',
            text: '[synthetic-list] Show the synthetic items.',
            expectReply: { includes: ['Synthetic Item'] },
          },
          { kind: 'proposal', action: 'expect', toolName: 'synthetic_item_review' },
          { kind: 'reload' },
          { kind: 'api', method: 'GET', path: '/api/synthetic/item', expectStatus: 200 },
        ],
      }),
    );
  });

  it('round-trips a scenario through the managed manifest boundary', () => {
    const scenario = {
      key: 'synthetic:chat-read',
      steps: [{ kind: 'prompt' as const, text: '[synthetic-list]' }],
    };
    assert.deepEqual(parseAiAgentScenario(serializeAiAgentScenario(scenario)), scenario);
    assert.throws(() => parseAiAgentScenario('{"key":"synthetic:bad"}'), /steps must be an array/);
  });

  it('rejects empty scenarios, prompts, and non-absolute API paths', () => {
    assert.throws(
      () => assertAiAgentScenario({ key: 'synthetic:empty', steps: [] }),
      /scenario has no steps/,
    );
    assert.throws(
      () =>
        assertAiAgentScenario({
          key: 'synthetic:empty-prompt',
          steps: [{ kind: 'prompt', text: '  ' }],
        }),
      /prompt text/,
    );
    assert.throws(
      () =>
        assertAiAgentScenario({
          key: 'synthetic:bad-api',
          steps: [{ kind: 'api', method: 'GET', path: 'synthetic/item', expectStatus: 200 }],
        }),
      /API path must be absolute/,
    );
    assert.throws(
      () =>
        assertAiAgentScenario({
          key: 'synthetic:bad-step',
          steps: [{ kind: 'unknown' } as never],
        }),
      /step kind is invalid/,
    );
    assert.throws(
      () =>
        assertAiAgentScenario({
          key: 'synthetic:bad-proposal',
          steps: [{ kind: 'proposal', action: 'approve' } as never],
        }),
      /proposal action is invalid/,
    );
    assert.throws(
      () =>
        assertAiAgentScenario({
          key: 'synthetic:bad-method',
          steps: [{ kind: 'api', method: 'OPTIONS', path: '/api', expectStatus: 200 } as never],
        }),
      /API method is invalid/,
    );
  });
});
