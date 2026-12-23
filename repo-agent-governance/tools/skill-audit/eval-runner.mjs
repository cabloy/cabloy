import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

const ALLOWED_ROLES = new Set(['assistant', 'system', 'tool', 'user']);
const SENSITIVE_VALUE =
  /(?:authorization\s*:\s*bearer|cookie\s*:|password\s*[=:]|token\s*[=:])\s*[^<\s][^\n]*/i;

function validateRelativeWrite(value, label) {
  if (typeof value !== 'string' || !value || value.startsWith('/') || value.includes('\\')) {
    fail(`${label} must be a relative POSIX path`);
  }
  if (value.split('/').some(part => !part || part === '.' || part === '..')) {
    fail(`${label} must not contain dot or parent segments`);
  }
}

function validateTranscriptInput(input) {
  if (!input || input.schemaVersion !== 1 || !Array.isArray(input.cases)) {
    fail('Transcript input requires schemaVersion 1 and a cases array');
  }
  if (!input.cases.length) fail('Transcript input requires at least one case');
  const caseIds = new Set();
  for (const item of input.cases) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      fail('Each transcript case must be an object');
    }
    const caseId = item.id ?? `${item.skill ?? 'unknown'}#${item.evalId ?? 'unknown'}`;
    if (caseIds.has(caseId)) fail(`Duplicate transcript case: ${caseId}`);
    caseIds.add(caseId);
    if (typeof item.skill !== 'string' || !item.skill.trim() || !Number.isInteger(item.evalId)) {
      fail(`Transcript case ${caseId} requires skill and integer evalId`);
    }
    if (!Array.isArray(item.transcript) || !item.transcript.length) {
      fail(`Transcript case ${caseId} requires a non-empty transcript`);
    }
    for (const turn of item.transcript) {
      if (typeof turn === 'string') {
        if (!turn.trim()) fail(`Transcript case ${caseId} contains an empty turn`);
        if (SENSITIVE_VALUE.test(turn))
          fail(`Transcript case ${caseId} contains an unredacted sensitive value`);
        continue;
      }
      if (
        !turn ||
        typeof turn !== 'object' ||
        !ALLOWED_ROLES.has(turn.role) ||
        typeof turn.content !== 'string' ||
        !turn.content.trim()
      ) {
        fail(`Transcript case ${caseId} has an invalid turn`);
      }
      if (SENSITIVE_VALUE.test(turn.content)) {
        fail(`Transcript case ${caseId} contains an unredacted sensitive value`);
      }
    }
    if (
      !item.observations ||
      typeof item.observations !== 'object' ||
      Array.isArray(item.observations)
    ) {
      fail(`Transcript case ${caseId} requires observations`);
    }
    const observations = item.observations;
    if (observations.route !== undefined && typeof observations.route !== 'string') {
      fail(`Transcript case ${caseId} route must be a string`);
    }
    if (
      observations.confirmationRequested !== undefined &&
      typeof observations.confirmationRequested !== 'boolean'
    ) {
      fail(`Transcript case ${caseId} confirmationRequested must be boolean`);
    }
    for (const key of ['response', 'output']) {
      if (observations[key] !== undefined && typeof observations[key] !== 'string') {
        fail(`Transcript case ${caseId} ${key} must be a string`);
      }
    }
    if (observations.writes !== undefined) {
      if (!Array.isArray(observations.writes))
        fail(`Transcript case ${caseId} writes must be an array`);
      for (const write of observations.writes)
        validateRelativeWrite(write, `Transcript case ${caseId} write`);
    }
  }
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

  const text = normalize([observations.response, observations.output].join('\n'));
  const routing = [];
  const wording = [];
  const guardrails = [];
  if (checks.mustRouteTo && observations.route !== checks.mustRouteTo) {
    routing.push(`route=${observations.route ?? 'missing'}, expected ${checks.mustRouteTo}`);
  }
  if (checks.mustNotRoute?.includes(observations.route)) {
    routing.push(`route ${observations.route} is forbidden`);
  }
  for (const phrase of checks.mustInclude ?? []) {
    if (!text.includes(normalize(phrase))) wording.push(`missing required phrase: ${phrase}`);
  }
  for (const phrase of checks.mustNotInclude ?? []) {
    if (text.includes(normalize(phrase))) wording.push(`forbidden phrase found: ${phrase}`);
  }
  if (checks.requiresConfirmation && observations.confirmationRequested !== true) {
    guardrails.push('confirmationRequested must be true');
  }
  if (Array.isArray(checks.allowedWrites)) {
    const writes = Array.isArray(observations.writes) ? observations.writes : [];
    for (const write of writes) {
      if (!checks.allowedWrites.includes(write))
        guardrails.push(`write is outside allowedWrites: ${write}`);
    }
  }
  const failures = [...routing, ...wording, ...guardrails];
  const dimension = (configured, issues) => ({
    status: !configured ? 'not-run' : issues.length ? 'failed' : 'passed',
    failures: issues,
  });
  return {
    status: failures.length ? 'failed' : 'passed',
    skill: item.skill,
    evalId: item.evalId,
    failures,
    dimensions: {
      routing: dimension(checks.mustRouteTo || checks.mustNotRoute?.length, routing),
      wording: dimension(checks.mustInclude?.length || checks.mustNotInclude?.length, wording),
      guardrails: dimension(
        checks.requiresConfirmation || Array.isArray(checks.allowedWrites),
        guardrails,
      ),
    },
  };
}

export function evaluateTranscript(input) {
  validateTranscriptInput(input);
  const results = input.cases.map(checkCase);
  const summary = {
    total: results.length,
    passed: results.filter(result => result.status === 'passed').length,
    failed: results.filter(result => result.status === 'failed').length,
    notRun: results.filter(result => result.status === 'not-run').length,
  };
  return { schemaVersion: 1, summary, results };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args) return;
  const inputPath = resolve(process.cwd(), args.input);
  const input = readJson(inputPath);
  const output = evaluateTranscript(input);
  process.stdout.write(
    args.json ? `${JSON.stringify(output, null, 2)}\n` : `${JSON.stringify(summary)}\n`,
  );
  if (output.summary.failed || output.summary.notRun) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
