import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const output = execFileSync('npm', ['pack', '--json', '--dry-run', '--ignore-scripts'], {
  encoding: 'utf8',
  maxBuffer: 128 * 1024 * 1024,
});
const packageInfo = JSON.parse(output)[0];
const files = new Set(packageInfo.files.map(entry => entry.path));
const managedAdapters = JSON.parse(
  readFileSync('repo-agent-governance/managed-assets.json', 'utf8'),
).assets.map(asset => asset.target);
const transcriptFixtures = readdirSync('repo-agent-governance/evals/transcripts')
  .filter(path => path.endsWith('.json'))
  .sort()
  .map(path => `repo-agent-governance/evals/transcripts/${path}`);
const modelFixtures = readdirSync('repo-agent-governance/evals/model-responses')
  .filter(path => path.endsWith('.json'))
  .sort()
  .map(path => `repo-agent-governance/evals/model-responses/${path}`);
const required = [
  'scripts/bootstrapAgentGovernance.mjs',
  'scripts/init.ts',
  'repo-agent-governance/manifest.json',
  'repo-agent-governance/managed-assets.json',
  'repo-agent-governance/scripts/governance.mjs',
  'repo-agent-governance/tools/contract-loop/core.mjs',
  'repo-agent-governance/tools/contract-loop/check.mjs',
  'repo-agent-governance/tools/environment/check.mjs',
  'repo-agent-governance/tools/environment/baseline-preflight.mjs',
  'repo-agent-governance/tools/spec-audit/audit.mjs',
  'repo-agent-governance/tools/evidence-paths/sanitize.mjs',
  'repo-agent-governance/tools/worktree-environment/local-ports.mjs',
  'repo-agent-governance/tools/skill-audit/audit.mjs',
  'repo-agent-governance/tools/skill-audit/eval-runner.mjs',
  'repo-agent-governance/tools/skill-audit/model-eval.mjs',
  'repo-agent-governance/tools/skill-audit/manual-model-eval.mjs',
  'repo-agent-governance/tools/skill-audit/model-replay.mjs',
  'repo-agent-governance/tools/skill-audit/routing-probe-replay.mjs',
  'repo-agent-governance/tools/skill-audit/routing-signal-audit.mjs',
  'repo-agent-governance/model-eval-baseline.json',
  'repo-agent-governance/tools/skill-audit/eval-fixtures.mjs',
  'repo-agent-governance/tools/skill-audit/governance-report.mjs',
  'repo-agent-governance/tools/skill-audit/context-report.mjs',
  'repo-agent-governance/tools/skill-audit/command-report.mjs',
  'repo-agent-governance/tools/skill-audit/governance-gate.mjs',
  'repo-agent-governance/tools/skill-audit/governance-summary.mjs',
  'repo-agent-governance/context-allowlist.json',
  'repo-agent-governance/command-allowlist.json',
  'repo-agent-governance/command-baseline.json',
  'repo-agent-governance/evals/commands/command-context.json',
  'repo-agent-governance/evals/commands/command-semantic.json',
  'repo-agent-governance/evals/routing-probes.json',
  'repo-agent-governance/context-baseline.json',
  'repo-agent-governance/baseline-changes.json',
  'repo-agent-governance/skills/cabloy-workflow/references/shared-boundaries.md',
  'repo-agent-governance/skills/cabloy-workflow/references/routing.json',
  ...transcriptFixtures,
  ...modelFixtures,
  'repo-agent-governance/tools/spec-charts/spec-parser.mjs',
  'repo-agent-governance/tools/spec-charts/generate-implementation-charts.mjs',
  'repo-agent-governance/tools/spec-execution/next-wbs.mjs',
  'repo-agent-governance/tools/spec-execution/next-wbs.test.mjs',
  'repo-agent-governance/skills/cabloy-spec-generation/SKILL.md',
  'repo-agent-governance/skills/cabloy-spec-generation/references/git-workflow.md',
  'repo-agent-governance/skills/cabloy-spec-generation/references/canonical-spec-input.md',
  'repo-agent-governance/skills/cabloy-spec-generation/evals/evals.json',
  'repo-agent-governance/skills/cabloy-spec-generation/evals/protocol.md',
  'repo-agent-governance/skills/cabloy-spec-generation/evals/files/scenarios.json',
  'repo-agent-governance/skills/cabloy-spec-execution-task/SKILL.md',
  'repo-agent-governance/skills/cabloy-spec-execution-batch/SKILL.md',
  'repo-agent-governance/skills/cabloy-spec-execution-batch/references/continuous-execution.md',
  'repo-agent-governance/skills/cabloy-spec-execution-batch/references/recovery-and-git.md',
  'repo-agent-governance/skills/cabloy-spec-generation/references/repo-aware-discovery.md',
  'repo-agent-governance/skills/cabloy-spec-generation/references/repo-specs-document-set.md',
  'repo-agent-governance/skills/cabloy-spec-generation/references/traceability-and-status-rules.md',
];
const forbidden = [
  '.cabloy-agent-governance-state.json',
  '.claude/scheduled_tasks.lock',
  '.claude/settings.local.json',
];
for (const path of required) {
  if (!files.has(path)) throw new Error(`npm package is missing governance asset: ${path}`);
}
// A pre-governance upgrader overwrites manifest-managed outputs before it invokes the
// incoming initializer. Keep every managed adapter out of this transition package so the
// initializer can adopt canonical outputs without destroying a customized legacy adapter.
for (const path of managedAdapters) {
  if (files.has(path)) {
    throw new Error(`npm package must exclude transition adapter output: ${path}`);
  }
}
for (const path of forbidden) {
  if (files.has(path))
    throw new Error(`npm package must not contain local governance state: ${path}`);
}
for (const path of files) {
  if (path.startsWith('repo-specs/') || path.startsWith('repo-docs-internal/')) {
    throw new Error(`npm package must not contain project planning or internal records: ${path}`);
  }
}
// eslint-disable-next-line no-console
console.log(
  `Governance package surface is valid (${required.length} canonical assets; ${managedAdapters.length} transition adapters excluded).`,
);
