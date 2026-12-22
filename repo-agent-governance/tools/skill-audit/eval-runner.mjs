import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SKILLS_DIR = join(ROOT_DIR, 'repo-agent-governance/skills');

function fail(message) {
  throw new Error(message);
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    fail(`Unable to parse ${relative(ROOT_DIR, path)}: ${error.message}`);
  }
}

function usage() {
  process.stderr.write(
    'Usage: node repo-agent-governance/tools/skill-audit/eval-runner.mjs --input <transcript.json> [--json]\n',
  );
  process.exitCode = 2;
}

function parseArgs(argv) {
  const args = { json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--json') args.json = true;
    else if (value === '--input' && argv[index + 1]) args.input = argv[++index];
    else return usage();
  }
  if (!args.input) return usage();
  return args;
}

function loadEval(skill, evalId) {
  const path = join(SKILLS_DIR, skill, 'evals/evals.json');
  if (!existsSync(path)) fail(`Unknown skill eval file: ${skill}`);
  const value = readJson(path);
  const item = value.evals.find(entry => entry.id === evalId);
  if (!item) fail(`Unknown eval ${skill}#${evalId}`);
  return item;
}

function normalize(value) {
  return typeof value === 'string' ? value.toLowerCase() : '';
}

function transcriptText(item) {
  const transcript = Array.isArray(item.transcript) ? item.transcript : [];
  return transcript
    .map(turn => (typeof turn === 'string' ? turn : turn?.content))
    .filter(value => typeof value === 'string')
    .join('\n');
}

function checkCase(item) {
  if (!item || typeof item !== 'object')
    return { status: 'not-run', reason: 'case is not an object' };
  if (typeof item.skill !== 'string' || !Number.isInteger(item.evalId)) {
    return { status: 'not-run', reason: 'skill and evalId are required' };
  }
  const definition = loadEval(item.skill, item.evalId);
  const checks = definition.checks;
  if (!checks) {
    return {
      status: 'not-run',
      skill: item.skill,
      evalId: item.evalId,
      reason: 'eval has no behavior checks',
    };
  }
  const observations = item.observations;
  if (!observations || typeof observations !== 'object') {
    return {
      status: 'not-run',
      skill: item.skill,
      evalId: item.evalId,
      reason: 'observations are required',
    };
  }

  const text = normalize(
    [transcriptText(item), observations.response, observations.output].join('\n'),
  );
  const failures = [];
  if (checks.mustRouteTo && observations.route !== checks.mustRouteTo) {
    failures.push(`route=${observations.route ?? 'missing'}, expected ${checks.mustRouteTo}`);
  }
  if (checks.mustNotRoute?.includes(observations.route)) {
    failures.push(`route ${observations.route} is forbidden`);
  }
  for (const phrase of checks.mustInclude ?? []) {
    if (!text.includes(normalize(phrase))) failures.push(`missing required phrase: ${phrase}`);
  }
  for (const phrase of checks.mustNotInclude ?? []) {
    if (text.includes(normalize(phrase))) failures.push(`forbidden phrase found: ${phrase}`);
  }
  if (checks.requiresConfirmation && observations.confirmationRequested !== true) {
    failures.push('confirmationRequested must be true');
  }
  if (Array.isArray(checks.allowedWrites)) {
    const writes = Array.isArray(observations.writes) ? observations.writes : [];
    for (const write of writes) {
      if (!checks.allowedWrites.includes(write))
        failures.push(`write is outside allowedWrites: ${write}`);
    }
  }
  return {
    status: failures.length ? 'failed' : 'passed',
    skill: item.skill,
    evalId: item.evalId,
    failures,
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args) return;
  const inputPath = resolve(process.cwd(), args.input);
  const input = readJson(inputPath);
  if (input.schemaVersion !== 1 || !Array.isArray(input.cases)) {
    fail('Transcript input requires schemaVersion 1 and a cases array');
  }
  const results = input.cases.map(checkCase);
  const summary = {
    total: results.length,
    passed: results.filter(result => result.status === 'passed').length,
    failed: results.filter(result => result.status === 'failed').length,
    notRun: results.filter(result => result.status === 'not-run').length,
  };
  const output = { schemaVersion: 1, summary, results };
  process.stdout.write(
    args.json ? `${JSON.stringify(output, null, 2)}\n` : `${JSON.stringify(summary)}\n`,
  );
  if (summary.failed || summary.notRun) process.exitCode = 1;
}

main();
