#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { isPrerequisiteSatisfied, parseProgress, parseWbs } from '../spec-charts/spec-parser.mjs';

function validateScope(tasks, { phase = [], task = [], skip = [] }) {
  if (phase.length && task.length) throw new Error('Choose either --phase or --task.');
  for (const number of phase) {
    if (!tasks.some(item => item.phase.number === number))
      throw new Error(`Unknown phase ${number}.`);
  }
  for (const id of task) {
    if (!tasks.some(item => item.id === id)) throw new Error(`Unknown task ${id}.`);
  }
  const scope = new Set(
    tasks
      .filter(
        item =>
          (!phase.length || phase.includes(item.phase.number)) &&
          (!task.length || task.includes(item.id)),
      )
      .map(item => item.id),
  );
  for (const id of skip) {
    if (!scope.has(id)) throw new Error(`Cannot skip ${id} outside the selected scope.`);
  }
  return scope;
}

export function createNextWbsReport({ suite, wbs, progress, options = {} }) {
  const { tasks: definitions, semanticIssues = [] } = parseWbs(wbs, { file: 'pdp-wbs.md' });
  if (semanticIssues.length) {
    throw new Error(semanticIssues.map(issue => `${issue.task.id}: ${issue.message}`).join('\n'));
  }
  const { rows, reviewed } = parseProgress(progress, { file: 'progress.md' });
  const scope = validateScope(definitions, options);
  const tasks = definitions.map(task => {
    const status = rows.get(task.id);
    if (!status) throw new Error(`${task.id} has no progress status row.`);
    if ((task.status && task.status !== status) || (task.deferred && status !== 'deferred')) {
      throw new Error(`${task.id} conflicts with progress status ${status}.`);
    }
    if (status === 'planning-complete' && !isPrerequisiteSatisfied(task, status)) {
      throw new Error(`${task.id} requires Completion mode: planning-only.`);
    }
    return {
      id: task.id,
      title: task.title,
      phase: task.phase,
      status,
      dependencyIds: task.dependencyIds,
      dependencyGate: task.dependencyGate,
      completionMode: task.completionMode,
      taskKind: task.taskKind,
      resourceOwner: task.resourceOwner,
      contractPredecessor: task.contractPredecessor,
      implementationLayers: task.implementationLayers,
      atps: task.atps,
      inScope: scope.has(task.id),
    };
  });
  if (rows.size !== tasks.length) throw new Error('Unknown WBS row in progress.md.');

  // Scope controls dispatch only. Dependencies always use the full register.
  const satisfied = new Set(
    tasks.filter(task => isPrerequisiteSatisfied(task, task.status)).map(task => task.id),
  );
  for (const task of tasks) {
    if (!satisfied.has(task.id) && task.status !== 'implementation-complete') continue;
    const missing = task.dependencyIds.find(id => !satisfied.has(id));
    if (missing) throw new Error(`${task.id} has an unfinished prerequisite: ${missing}.`);
  }
  const scoped = tasks.filter(task => task.inScope);
  const deferred = scoped.filter(task => task.status === 'deferred').map(task => task.id);
  const active = scoped.filter(task => task.status !== 'deferred');
  const remaining = active.filter(task => !satisfied.has(task.id));
  const candidates = [];
  const blocked = [];
  for (const task of remaining) {
    const unmetDependencies = task.dependencyIds
      .filter(id => !satisfied.has(id))
      .map(id => ({ id, status: rows.get(id) }));
    let reason;
    if (task.status === 'blocked' || task.status === 'waived') reason = 'status';
    else if (unmetDependencies.length) reason = 'dependencies';
    else if (options.skip?.includes(task.id)) reason = 'skip';
    if (reason) blocked.push({ id: task.id, status: task.status, reason, unmetDependencies });
    else candidates.push(task);
  }
  return {
    suite,
    reviewed,
    total: active.length,
    completed: active.length - remaining.length,
    remaining: remaining.length,
    finished: remaining.length === 0,
    candidates,
    next: candidates[0] ?? null,
    blocked,
    deferred,
    tasks,
  };
}

async function main() {
  const repeated = { type: 'string', multiple: true };
  const { values, positionals } = parseArgs({
    options: { json: { type: 'boolean' }, phase: repeated, task: repeated, skip: repeated },
    allowPositionals: true,
  });
  const [target] = positionals;
  if (positionals.length !== 1 || !target) {
    throw new Error('Usage: next-wbs.mjs <suite> [--json] [--phase N | --task ID] [--skip ID]');
  }
  const directory = resolve(
    target.includes('/') || target.includes('\\') ? target : `repo-specs/${target}`,
  );
  const report = createNextWbsReport({
    suite: basename(directory),
    wbs: await readFile(resolve(directory, 'pdp-wbs.md'), 'utf8'),
    progress: await readFile(resolve(directory, 'progress.md'), 'utf8'),
    options: values,
  });
  if (values.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return;
  }
  const lines = [
    `Suite: ${report.suite}`,
    `Progress: ${report.completed}/${report.total} active tasks complete by status`,
    `Next: ${report.next?.id ?? 'none'}`,
    `Candidates: ${report.candidates.map(task => task.id).join(', ') || 'none'}`,
    `Deferred: ${report.deferred.join(', ') || 'none'}`,
    ...report.blocked.map(
      item =>
        `${item.id} waiting (${item.reason}): ${item.unmetDependencies.map(dep => `${dep.id}=${dep.status}`).join(', ') || item.status}`,
    ),
    'Check approval, evidence and descriptive gates before execution.',
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
}

if (import.meta.main) {
  main().catch(error => {
    process.stderr.write(`spec:next failed: ${error.message}\n`);
    process.exitCode = 1;
  });
}
