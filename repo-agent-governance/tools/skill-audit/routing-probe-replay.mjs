import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ROUTING_PATH = join(
  ROOT_DIR,
  'repo-agent-governance/skills/cabloy-workflow/references/routing.json',
);
const FIXTURE_PATH = join(ROOT_DIR, 'repo-agent-governance/evals/routing-probes.json');

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`Unable to parse ${relative(ROOT_DIR, path)}: ${error.message}`);
  }
}

export function createRoutingProbeReplayReport({
  routing = readJson(ROUTING_PATH),
  fixture = readJson(FIXTURE_PATH),
} = {}) {
  if (
    routing?.schemaVersion !== 1 ||
    !Array.isArray(routing.routes) ||
    !Array.isArray(routing.probes) ||
    fixture?.schemaVersion !== 1 ||
    fixture?.experimental !== true ||
    fixture?.provider !== 'fixture' ||
    !Array.isArray(fixture.cases)
  ) {
    throw new Error('Invalid routing probe replay input');
  }
  const routeNames = new Set(routing.routes.map(route => route.skill));
  const probes = new Map(routing.probes.map(probe => [probe.id, probe]));
  const observations = new Map();
  const failures = [];
  for (const item of fixture.cases) {
    if (!item || typeof item.id !== 'string' || observations.has(item.id)) {
      failures.push({ type: 'invalid-observation', id: item?.id ?? null });
      continue;
    }
    observations.set(item.id, item);
    if (!probes.has(item.id)) failures.push({ type: 'unknown-probe', id: item.id });
    if (typeof item.observedSkill !== 'string' || !routeNames.has(item.observedSkill)) {
      failures.push({ type: 'unknown-observed-route', id: item.id });
    }
  }
  const results = [];
  for (const probe of routing.probes) {
    const observation = observations.get(probe.id);
    const itemFailures = [];
    if (!observation) {
      itemFailures.push('missing observation');
    } else {
      if (observation.observedSkill !== probe.expectedSkill) {
        itemFailures.push(`observed=${observation.observedSkill}, expected=${probe.expectedSkill}`);
      }
      if (probe.forbiddenSkills.includes(observation.observedSkill)) {
        itemFailures.push(`observed route is forbidden: ${observation.observedSkill}`);
      }
    }
    results.push({
      id: probe.id,
      expectedSkill: probe.expectedSkill,
      observedSkill: observation?.observedSkill ?? null,
      status: itemFailures.length ? 'failed' : 'passed',
      failures: itemFailures,
    });
  }
  const extra = fixture.cases
    .map(item => item?.id)
    .filter(id => typeof id === 'string' && !probes.has(id));
  if (extra.length) failures.push({ type: 'extra-observations', ids: extra });
  const failed = results.filter(result => result.status === 'failed').length;
  return {
    schemaVersion: 1,
    experimental: true,
    summary: {
      probes: routing.probes.length,
      passed: routing.probes.length - failed,
      failed,
      passRate: routing.probes.length
        ? (routing.probes.length - failed) / routing.probes.length
        : 0,
      failures: failures.length + failed,
    },
    failures,
    results,
  };
}

function main() {
  const report = createRoutingProbeReplayReport();
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.summary.failures) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
