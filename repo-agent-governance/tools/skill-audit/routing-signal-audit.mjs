import { createHash } from 'node:crypto';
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

export function resolutionFingerprint(routing, resolution) {
  const routes = new Map(routing.routes.map(route => [route.skill, route]));
  const probes = new Map(routing.probes.map(probe => [probe.id, probe]));
  const payload = {
    signal: resolution.signal.trim().toLowerCase(),
    source: {
      skill: resolution.sourceSkill,
      priority: routes.get(resolution.sourceSkill)?.priority ?? null,
    },
    target: {
      skill: resolution.targetSkill,
      priority: routes.get(resolution.targetSkill)?.priority ?? null,
    },
    probes: resolution.probeIds.toSorted().map(id => {
      const probe = probes.get(id);
      return {
        id,
        prompt: probe?.prompt ?? null,
        expectedSkill: probe?.expectedSkill ?? null,
        forbiddenSkills: probe?.forbiddenSkills ?? null,
      };
    }),
  };
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
}

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--today' && argv[index + 1]) args.today = argv[++index];
    else throw new Error(`Unknown argument: ${argv[index]}`);
  }
  return args;
}

export function auditRoutingSignals(
  routing = readJson(ROUTING_PATH),
  { today = new Date().toISOString().slice(0, 10), expiringWithinDays = 30 } = {},
) {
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
  const probeMap = new Map(routing.probes.map(probe => [probe.id, probe]));
  const resolutions = Array.isArray(routing.signalBoundaryResolutions)
    ? routing.signalBoundaryResolutions
    : [];
  const resolutionIssues = [];
  const resolutionMap = new Map();
  const resolutionStatuses = [];
  const todayTimestamp = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(todayTimestamp)) throw new TypeError('Invalid audit date');
  for (const resolution of resolutions) {
    const key = `${resolution?.signal?.trim().toLowerCase()}\0${resolution?.sourceSkill}\0${resolution?.targetSkill}`;
    if (
      !resolution ||
      typeof resolution.id !== 'string' ||
      typeof resolution.signal !== 'string' ||
      typeof resolution.sourceSkill !== 'string' ||
      typeof resolution.targetSkill !== 'string' ||
      !Array.isArray(resolution.probeIds) ||
      !resolution.probeIds.length ||
      typeof resolution.reason !== 'string' ||
      !resolution.reason.trim() ||
      typeof resolution.owner !== 'string' ||
      !resolution.owner.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(resolution.reviewedAt ?? '') ||
      !Number.isInteger(resolution.reviewIntervalDays) ||
      resolution.reviewIntervalDays < 1 ||
      resolutionMap.has(key)
    ) {
      resolutionIssues.push({ type: 'invalid-resolution', id: resolution?.id ?? null });
      continue;
    }
    const probesValid = resolution.probeIds.every(probeId => {
      const probe = probeMap.get(probeId);
      return (
        probe?.expectedSkill === resolution.sourceSkill &&
        probe.forbiddenSkills.includes(resolution.targetSkill)
      );
    });
    if (!probesValid) {
      resolutionIssues.push({ type: 'resolution-probe-mismatch', id: resolution.id });
      continue;
    }
    const currentFingerprint = resolutionFingerprint(routing, resolution);
    if (resolution.fingerprint !== currentFingerprint) {
      resolutionIssues.push({
        type: 'stale-resolution',
        id: resolution.id,
        recorded: resolution.fingerprint ?? null,
        current: currentFingerprint,
      });
      continue;
    }
    const reviewedTimestamp = Date.parse(`${resolution.reviewedAt}T00:00:00Z`);
    const dueTimestamp = reviewedTimestamp + resolution.reviewIntervalDays * 24 * 60 * 60 * 1000;
    if (Number.isNaN(reviewedTimestamp)) {
      resolutionIssues.push({ type: 'invalid-resolution-date', id: resolution.id });
      continue;
    }
    const daysUntilDue = Math.ceil((dueTimestamp - todayTimestamp) / (24 * 60 * 60 * 1000));
    const status =
      daysUntilDue < 0 ? 'overdue' : daysUntilDue <= expiringWithinDays ? 'expiring' : 'active';
    resolutionStatuses.push({ id: resolution.id, status, daysUntilDue });
    if (status === 'overdue') {
      resolutionIssues.push({ type: 'overdue-resolution', id: resolution.id });
    }
    resolutionMap.set(key, resolution);
  }
  const resolved = [];
  const unresolvedCross = [];
  for (const conflict of crossRouteConflicts) {
    const key = `${conflict.signal}\0${conflict.sourceSkill}\0${conflict.targetSkill}`;
    if (conflict.boundaryProbe && resolutionMap.has(key)) resolved.push(conflict);
    else unresolvedCross.push(conflict);
  }
  const unresolved = [
    ...duplicatePositive,
    ...sameRouteOverlap,
    ...unresolvedCross,
    ...resolutionIssues,
  ];
  return {
    schemaVersion: 1,
    summary: {
      auditDate: today,
      duplicatePositive: duplicatePositive.length,
      sameRouteOverlap: sameRouteOverlap.length,
      crossRouteConflicts: crossRouteConflicts.length,
      resolved: resolved.length,
      resolutionRecords: resolutions.length,
      resolutionIssues: resolutionIssues.length,
      stale: resolutionIssues.filter(issue => issue.type === 'stale-resolution').length,
      active: resolutionStatuses.filter(item => item.status === 'active').length,
      expiring: resolutionStatuses.filter(item => item.status === 'expiring').length,
      overdue: resolutionStatuses.filter(item => item.status === 'overdue').length,
      unresolved: unresolved.length,
      review: unresolvedCross.length,
    },
    duplicatePositive,
    sameRouteOverlap,
    crossRouteConflicts,
    resolutions,
    resolutionStatuses,
    resolved,
    resolutionIssues,
    unresolved,
  };
}

function main() {
  const report = auditRoutingSignals(undefined, parseArgs(process.argv.slice(2)));
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.summary.unresolved) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
