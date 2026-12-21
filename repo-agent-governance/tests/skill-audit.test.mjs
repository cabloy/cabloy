import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('skill contract audit passes for canonical skills and adapters', () => {
  const output = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/audit.mjs'],
    { encoding: 'utf8' },
  );
  assert.match(output, /Skill contract audit passed \(15 skills,/);
});
