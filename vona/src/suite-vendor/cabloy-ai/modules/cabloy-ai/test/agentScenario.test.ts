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
        key: 'library-loan:chat-read',
        steps: [
          {
            kind: 'prompt',
            text: '[library-loan-list] Show my active loans.',
            expectReply: { includes: ['Wireless Headphones'] },
          },
          { kind: 'proposal', action: 'expect', toolName: 'library-loan_loan_review' },
          { kind: 'reload' },
          { kind: 'api', method: 'GET', path: '/api/library/loan', expectStatus: 200 },
        ],
      }),
    );
  });

  it('round-trips a scenario through the managed manifest boundary', () => {
    const scenario = {
      key: 'library-loan:chat-read',
      steps: [{ kind: 'prompt' as const, text: '[library-loan-list]' }],
    };
    assert.deepEqual(parseAiAgentScenario(serializeAiAgentScenario(scenario)), scenario);
    assert.throws(() => parseAiAgentScenario('{"key":"synthetic:bad"}'), /steps must be an array/);
  });

  it('rejects empty scenarios, prompts, and non-absolute API paths', () => {
    assert.throws(
      () => assertAiAgentScenario({ key: 'library-loan:empty', steps: [] }),
      /scenario has no steps/,
    );
    assert.throws(
      () =>
        assertAiAgentScenario({
          key: 'library-loan:empty-prompt',
          steps: [{ kind: 'prompt', text: '  ' }],
        }),
      /prompt text/,
    );
    assert.throws(
      () =>
        assertAiAgentScenario({
          key: 'library-loan:bad-api',
          steps: [{ kind: 'api', method: 'GET', path: 'library/loan', expectStatus: 200 }],
        }),
      /API path must be absolute/,
    );
    assert.throws(
      () =>
        assertAiAgentScenario({
          key: 'library-loan:bad-step',
          steps: [{ kind: 'unknown' } as never],
        }),
      /step kind is invalid/,
    );
    assert.throws(
      () =>
        assertAiAgentScenario({
          key: 'library-loan:bad-proposal',
          steps: [{ kind: 'proposal', action: 'approve' } as never],
        }),
      /proposal action is invalid/,
    );
    assert.throws(
      () =>
        assertAiAgentScenario({
          key: 'library-loan:bad-method',
          steps: [{ kind: 'api', method: 'OPTIONS', path: '/api', expectStatus: 200 } as never],
        }),
      /API method is invalid/,
    );
  });
});
