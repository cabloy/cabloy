import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import test from 'node:test';

test('skill contract audit passes for canonical skills and adapters', () => {
  const output = execFileSync(
    process.execPath,
    ['repo-agent-governance/tools/skill-audit/audit.mjs'],
    { encoding: 'utf8' },
  );
  const count = readdirSync('repo-agent-governance/skills', { withFileTypes: true }).filter(entry =>
    entry.isDirectory(),
  ).length;
  assert.match(output, new RegExp(`Skill contract audit passed \\(${count} skills,`));
  assert.match(output, /behavior cases, \d+ routing probes,/);
});
