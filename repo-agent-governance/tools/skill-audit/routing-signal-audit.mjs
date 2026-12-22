import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ROUTING_PATH = join(
  ROOT_DIR,
  'repo-agent-governance/skills/cabloy-workflow/references/routing.json',
);

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`Unable to parse ${relative(ROOT_DIR, path)}: ${error.message}`);
  }
}

function normalizedSignals(route, key) {
  return new Set(route[key].map(signal => signal.trim().toLowerCase()));
}

export function auditRoutingSignals(routing = readJson(ROUTING_PATH)) {
  if (
    routing?.schemaVersion !== 1 ||
    !Array.isArray(routing.routes) ||
    !Array.isArray(routing.probes)
  ) {
    throw new Error('Invalid routing contract');
  }
  const positives = new Map();
  const negatives = new Map();
  const routeSignals = new Map();
  for (const route of routing.routes) {
    const positive = normalizedSignals(route, 'positiveSignals');
    const negative = normalizedSignals(route, 'negativeSignals');
    routeSignals.set(route.skill, { route, positive, negative });
    for (const signal of positive)
      positives.set(signal, [...(positives.get(signal) ?? []), route.skill]);
    for (const signal of negative)
      negatives.set(signal, [...(negatives.get(signal) ?? []), route.skill]);
  }
  const duplicatePositive = [...positives.entries()]
    .filter(([, skills]) => skills.length > 1)
    .map(([signal, skills]) => ({ signal, skills }));
  const sameRouteOverlap = [];
  for (const [skill, value] of routeSignals) {
    for (const signal of value.positive) {
      if (value.negative.has(signal)) sameRouteOverlap.push({ signal, skills: [skill] });
    }
  }
  const boundaryProbePairs = new Set(
    routing.probes.flatMap(probe =>
      probe.forbiddenSkills.map(skill => `${probe.expectedSkill}\0${skill}`),
    ),
  );
  const crossRouteConflicts = [];
  for (const [signal, sourceSkills] of positives) {
    for (const targetSkill of negatives.get(signal) ?? []) {
      for (const sourceSkill of sourceSkills) {
        if (sourceSkill === targetSkill) continue;
        const source = routeSignals.get(sourceSkill).route;
        const target = routeSignals.get(targetSkill).route;
        crossRouteConflicts.push({
          signal,
          sourceSkill,
          targetSkill,
          samePriority: source.priority === target.priority,
          boundaryProbe: boundaryProbePairs.has(`${sourceSkill}\0${targetSkill}`),
        });
      }
    }
  }
  const unresolved = crossRouteConflicts.filter(conflict => !conflict.boundaryProbe);
  return {
    schemaVersion: 1,
    summary: {
      duplicatePositive: duplicatePositive.length,
      sameRouteOverlap: sameRouteOverlap.length,
      crossRouteConflicts: crossRouteConflicts.length,
      unresolved: duplicatePositive.length + sameRouteOverlap.length + unresolved.length,
      review: crossRouteConflicts.filter(conflict => conflict.boundaryProbe).length,
    },
    duplicatePositive,
    sameRouteOverlap,
    crossRouteConflicts,
    unresolved,
  };
}

function main() {
  const report = auditRoutingSignals();
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.summary.unresolved) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
