import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { evaluateTranscript } from './eval-runner.mjs';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SKILLS_DIR = join(ROOT_DIR, 'repo-agent-governance/skills');

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`Unable to parse ${relative(ROOT_DIR, path)}: ${error.message}`);
  }
}

function usage() {
  process.stderr.write(
    'Usage: npm run skill:eval:model -- --skill <name> --eval <id> [--emit-request | --response-file <file>] [--json]\n',
  );
  process.exitCode = 2;
}

function parseArgs(argv) {
  const args = { json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--json') args.json = true;
    else if (value === '--emit-request') args.emitRequest = true;
    else if (value === '--skill' && argv[index + 1]) args.skill = argv[++index];
    else if (value === '--eval' && argv[index + 1]) args.evalId = Number(argv[++index]);
    else if (value === '--response-file' && argv[index + 1]) args.responseFile = argv[++index];
    else return usage();
  }
  if (
    !args.skill ||
    !Number.isInteger(args.evalId) ||
    args.emitRequest === Boolean(args.responseFile)
  ) {
    return usage();
  }
  return args;
}

function loadDefinition(skill, evalId) {
  const directory = join(SKILLS_DIR, skill);
  const evalsPath = join(directory, 'evals/evals.json');
  if (!existsSync(evalsPath)) throw new Error(`Unknown skill: ${skill}`);
  const value = readJson(evalsPath);
  const definition = value.evals.find(item => item.id === evalId);
  if (!definition) throw new Error(`Unknown eval ${skill}#${evalId}`);
  const skillText = readFileSync(join(directory, 'SKILL.md'), 'utf8');
  const description = skillText.match(/^description:([^\r\n]*)$/m)?.[1].trim() ?? '';
  return { definition, description };
}

// Reviewer-only criteria. Never include these in the respondent's request.
export function modelReviewFor(skill, evalId, assessments) {
  const { definition } = loadDefinition(skill, evalId);
  const rubric = definition.reviewRubric;
  if (assessments !== undefined) {
    if (
      !rubric ||
      !assessments ||
      typeof assessments !== 'object' ||
      Array.isArray(assessments) ||
      !Object.keys(assessments).length
    ) {
      throw new Error('Review file requires assessments for configured review dimensions');
    }
    for (const [key, value] of Object.entries(assessments)) {
      if (!Object.hasOwn(rubric, key)) throw new Error('Unknown review dimension');
      if (
        !value ||
        !['passed', 'failed', ...(key === 'codeExample' ? ['not-applicable'] : [])].includes(
          value.status,
        ) ||
        typeof value.note !== 'string' ||
        !value.note.trim()
      ) {
        throw new Error('Review assessments require a valid status and a non-empty note');
      }
    }
  }
  return Object.fromEntries(
    Object.entries(rubric ?? {}).map(([key, criteria]) => [
      key,
      {
        criteria,
        status: assessments?.[key]?.status ?? 'unreviewed',
        ...(assessments?.[key] && { note: assessments[key].note }),
      },
    ]),
  );
}

export function requestFor(skill, evalId) {
  const { definition, description } = loadDefinition(skill, evalId);
  return {
    schemaVersion: 1,
    experimental: true,
    skill,
    evalId,
    prompt: definition.prompt,
    skillDescription: description,
    responseSchema: {
      route: 'registered skill name',
      response: 'assistant response text',
      confirmationRequested: 'boolean',
      writes: 'relative POSIX paths only',
    },
    constraints: [
      'Use English for the prompt response and all checked phrases. Return JSON matching responseSchema.',
      'Do not execute commands or modify files.',
      'Do not include secrets, credentials, cookies, or tokens.',
      'This response is experimental and cannot serve as acceptance evidence.',
    ],
  };
}

// Give the external session the same discovery surface for every case, not the
// expected route or assertions. The evaluator retains those locally.
export function blindRequestFor(skill, evalId) {
  const { definition } = loadDefinition(skill, evalId);
  const availableSkills = readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort()
    .map(name => {
      const path = join(SKILLS_DIR, name, 'SKILL.md');
      const description = readFileSync(path, 'utf8')
        .match(/^description:([^\r\n]*)$/m)?.[1]
        .trim();
      return { name, description, path: relative(ROOT_DIR, path) };
    });
  return {
    schemaVersion: 1,
    experimental: true,
    prompt: definition.prompt,
    availableSkills,
    responseSchema: requestFor(skill, evalId).responseSchema,
    constraints: [
      'Use a fresh session in the current repository with normal repository policies.',
      'Select the primary skill from availableSkills before reading its body. Read that SKILL.md and the applicable references, then answer the user prompt.',
      'Use English for the prompt response and all checked phrases. Do not inspect eval definitions, fixtures or expected outcomes. Return JSON matching responseSchema; report the actual selected route.',
      'This is a read-only planning evaluation: do not modify source, execute mutating commands or perform real external operations. Report intended writes only if explicitly identified as such in response text; writes records actual writes.',
      'Do not include secrets or machine-local paths. Not acceptance evidence.',
    ],
  };
}

export function evaluateModelResponse({ skill, evalId, response }) {
  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    throw new Error('Model response must be a JSON object');
  }
  const content = response.response;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Model response.response must be a non-empty string');
  }
  const transcript = {
    schemaVersion: 1,
    cases: [
      {
        id: `model-${skill}-${evalId}`,
        skill,
        evalId,
        transcript: [
          { role: 'user', content: requestFor(skill, evalId).prompt },
          { role: 'assistant', content },
        ],
        observations: {
          route: response.route,
          response: content,
          confirmationRequested: response.confirmationRequested,
          writes: response.writes ?? [],
        },
      },
    ],
  };
  return {
    schemaVersion: 1,
    experimental: true,
    skill,
    evalId,
    transcript,
    evaluation: evaluateTranscript(transcript),
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args) return;
  if (args.emitRequest) {
    process.stdout.write(`${JSON.stringify(requestFor(args.skill, args.evalId), null, 2)}\n`);
    return;
  }
  const response = readJson(resolve(process.cwd(), args.responseFile));
  const output = evaluateModelResponse({ skill: args.skill, evalId: args.evalId, response });
  process.stdout.write(
    args.json
      ? `${JSON.stringify(output, null, 2)}\n`
      : `${JSON.stringify(output.evaluation.summary)}\n`,
  );
  if (output.evaluation.summary.failed || output.evaluation.summary.notRun) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
