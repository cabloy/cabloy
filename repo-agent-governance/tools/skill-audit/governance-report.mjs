import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { createCommandReport } from './command-report.mjs';
import { evaluateTranscript } from './eval-runner.mjs';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const GOVERNANCE_DIR = join(ROOT_DIR, 'repo-agent-governance');
const SKILLS_DIR = join(GOVERNANCE_DIR, 'skills');
const ADAPTER_ROOTS = ['.agents/skills', '.claude/skills', '.cursor/skills', '.workbuddy/skills'];

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function skillNames() {
  return readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();
}

function adapterStatus(names) {
  return ADAPTER_ROOTS.map(root => {
    const missing = names.filter(name => !existsSync(join(ROOT_DIR, root, name, 'SKILL.md')));
    const stale = names.filter(name => {
      const adapter = join(ROOT_DIR, root, name, 'SKILL.md');
      return (
        existsSync(adapter) &&
        readFileSync(adapter, 'utf8') !== readFileSync(join(SKILLS_DIR, name, 'SKILL.md'), 'utf8')
      );
    });
    return { root, status: missing.length || stale.length ? 'drifted' : 'current', missing, stale };
  });
}

function reviewStatus(names) {
  const today = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  return names.map(name => {
    const metadata = readJson(join(SKILLS_DIR, name, 'metadata.json'));
    const reviewed = Date.parse(`${metadata.lastReviewed}T00:00:00Z`);
    const dueDate = new Date(reviewed + metadata.reviewIntervalDays * 86400000)
      .toISOString()
      .slice(0, 10);
    return {
      skill: name,
      riskLevel: metadata.riskLevel,
      lastReviewed: metadata.lastReviewed,
      reviewDue: dueDate,
      status: reviewed + metadata.reviewIntervalDays * 86400000 < today ? 'overdue' : 'current',
    };
  });
}

function evalCoverage(names) {
  return names.map(skill => {
    const value = readJson(join(SKILLS_DIR, skill, 'evals/evals.json'));
    const behavior = value.evals.filter(item => item.checks).length;
    return {
      skill,
      total: value.evals.length,
      behavior,
      coverage: value.evals.length ? behavior / value.evals.length : 0,
    };
  });
}

function fixtureSummary() {
  const directory = join(GOVERNANCE_DIR, 'evals/transcripts');
  const fixtures = readdirSync(directory)
    .filter(file => file.endsWith('.json'))
    .sort();
  const summary = { total: 0, passed: 0, failed: 0, notRun: 0, fixtures: fixtures.length };
  for (const file of fixtures) {
    const report = evaluateTranscript(readJson(join(directory, file))).summary;
    summary.total += report.total;
    summary.passed += report.passed;
    summary.failed += report.failed;
    summary.notRun += report.notRun;
  }
  return summary;
}

export function createGovernanceReport() {
  const names = skillNames();
  const routing = readJson(join(SKILLS_DIR, 'cabloy-workflow/references/routing.json'));
  const reviews = reviewStatus(names);
  const coverage = evalCoverage(names);
  const commands = createCommandReport();
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    skills: {
      total: names.length,
      riskLevels: reviews.reduce((result, item) => {
        result[item.riskLevel] = (result[item.riskLevel] ?? 0) + 1;
        return result;
      }, {}),
      reviews,
      coverage,
    },
    routing: {
      routes: routing.routes.length,
      probes: routing.probes.length,
      handoffs: routing.routes.reduce((total, route) => total + route.handoffTargets.length, 0),
    },
    fixtures: fixtureSummary(),
    commands: {
      summary: commands.summary,
      baseline: commands.baseline,
      wrapperIssues: commands.wrapperIssues,
    },
    adapters: adapterStatus(names),
    review: {
      overdue: reviews.filter(item => item.status === 'overdue').length,
      behaviorCases: coverage.reduce((total, item) => total + item.behavior, 0),
    },
  };
}

function main() {
  const json = process.argv.includes('--json');
  const report = createGovernanceReport();
  if (json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return;
  }
  const currentAdapters = report.adapters.filter(item => item.status === 'current').length;
  process.stdout.write('Governance report\n');
  process.stdout.write(`Skills: ${report.skills.total}\n`);
  process.stdout.write(`Behavior eval cases: ${report.review.behaviorCases}\n`);
  process.stdout.write(
    `Routing: ${report.routing.routes} routes, ${report.routing.probes} probes\n`,
  );
  process.stdout.write(
    `Fixtures: ${report.fixtures.passed}/${report.fixtures.total} passed across ${report.fixtures.fixtures} files\n`,
  );
  process.stdout.write(`Reviews overdue: ${report.review.overdue}\n`);
  process.stdout.write(`Adapters current: ${currentAdapters}/${report.adapters.length}\n`);
  process.stdout.write(`Commands missing: ${report.commands.summary.missing}\n`);
  process.stdout.write(`Command semantic issues: ${report.commands.summary.semanticIssues}\n`);
  process.stdout.write(
    `Command baseline delta: +${report.commands.baseline.newReferences}, -${report.commands.baseline.removedReferences}\n`,
  );
  for (const adapter of report.adapters.filter(item => item.status !== 'current')) {
    process.stdout.write(`Adapter drift: ${adapter.root}\n`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
