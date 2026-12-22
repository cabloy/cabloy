import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const skills = readdirSync('repo-agent-governance/skills', { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => entry.name)
  .sort();
const routing = JSON.parse(
  readFileSync('repo-agent-governance/skills/cabloy-workflow/references/routing.json', 'utf8'),
);

test('routing contract covers every canonical skill exactly once', () => {
  assert.deepEqual(routing.routes.map(route => route.skill).sort(), skills);
  const priorities = routing.routes.map(route => route.priority);
  assert.deepEqual(
    priorities.toSorted((left, right) => left - right),
    priorities,
  );
  assert.ok(new Set(priorities).size > 1);
  for (const route of routing.routes) {
    for (const target of route.handoffTargets) assert.ok(skills.includes(target));
  }
});

test('routing probes have one valid expected route and no self-forbidden route', () => {
  const routeNames = new Set(routing.routes.map(route => route.skill));
  const ids = new Set();
  for (const probe of routing.probes) {
    assert.equal(ids.has(probe.id), false);
    ids.add(probe.id);
    assert.ok(routeNames.has(probe.expectedSkill));
    assert.ok(probe.prompt.trim());
    assert.equal(probe.forbiddenSkills.includes(probe.expectedSkill), false);
  }
  assert.ok(routing.probes.length >= 8);
});

test('specialist routing precedes general workflow routing', () => {
  const priority = new Map(routing.routes.map(route => [route.skill, route.priority]));
  assert.ok(priority.get('cabloy-backend-scaffold') < priority.get('cabloy-workflow'));
  assert.ok(priority.get('cabloy-frontend-scaffold') < priority.get('cabloy-workflow'));
  assert.ok(priority.get('cabloy-contract-loop') < priority.get('cabloy-workflow'));
  assert.ok(
    priority.get('cabloy-spec-execution-task') < priority.get('cabloy-spec-execution-batch'),
  );
});

test('boundary probes preserve specialist and workflow priority relationships', () => {
  const priority = new Map(routing.routes.map(route => [route.skill, route.priority]));
  const probes = new Map(routing.probes.map(probe => [probe.id, probe]));
  const boundaries = [
    ['backend-contract-overlap', 'cabloy-backend-scaffold'],
    ['frontend-contract-overlap', 'cabloy-frontend-scaffold'],
    ['task-batch-boundary', 'cabloy-spec-execution-batch'],
    ['suite-pack-import-boundary', 'cabloy-suite-import'],
    ['removal-module-boundary', 'cabloy-backend-scaffold'],
    ['specialist-workflow-boundary', 'cabloy-workflow'],
  ];
  for (const [id, competingSkill] of boundaries) {
    const probe = probes.get(id);
    assert.ok(probe);
    assert.ok(probe.forbiddenSkills.includes(competingSkill));
    assert.ok(priority.get(probe.expectedSkill) <= priority.get(competingSkill));
  }
});
