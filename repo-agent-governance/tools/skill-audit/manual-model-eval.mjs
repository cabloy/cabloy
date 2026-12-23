import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  blindRequestFor,
  evaluateModelResponse,
  modelReviewFor,
  requestFor,
} from './model-eval.mjs';

function usage() {
  process.stderr.write(
    'Usage: npm run skill:eval:model:manual -- --skill <name> --eval <id> [--blind] [--request-file <file>] [--response-file <file>] [--report-file <file>] [--review-file <file>] [--json]\n',
  );
  process.exitCode = 2;
}

function parseArgs(argv) {
  const args = { json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--json') args.json = true;
    else if (value === '--blind') args.blind = true;
    else if (value === '--skill' && argv[index + 1]) args.skill = argv[++index];
    else if (value === '--eval' && argv[index + 1]) args.evalId = Number(argv[++index]);
    else if (value === '--request-file' && argv[index + 1]) args.requestFile = argv[++index];
    else if (value === '--response-file' && argv[index + 1]) args.responseFile = argv[++index];
    else if (value === '--report-file' && argv[index + 1]) args.reportFile = argv[++index];
    else if (value === '--review-file' && argv[index + 1]) args.reviewFile = argv[++index];
    else return usage();
  }
  if (
    !args.skill ||
    !Number.isInteger(args.evalId) ||
    (!args.requestFile && !args.responseFile) ||
    (args.reviewFile && !args.responseFile)
  ) {
    return usage();
  }
  return args;
}

function writeJson(path, value) {
  const output = resolve(process.cwd(), path);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, `${JSON.stringify(value, null, 2)}\n`);
}

function readResponse(path) {
  return JSON.parse(readFileSync(resolve(process.cwd(), path), 'utf8'));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args) return;
  const request = args.blind
    ? blindRequestFor(args.skill, args.evalId)
    : requestFor(args.skill, args.evalId);
  if (args.requestFile) writeJson(args.requestFile, request);
  if (!args.responseFile) {
    const output = {
      schemaVersion: 1,
      experimental: true,
      manual: true,
      phase: 'request',
      request,
    };
    process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
    return;
  }
  const response = readResponse(args.responseFile);
  const evaluated = evaluateModelResponse({ skill: args.skill, evalId: args.evalId, response });
  const review = modelReviewFor(
    args.skill,
    args.evalId,
    args.reviewFile ? readResponse(args.reviewFile) : undefined,
  );
  const report = {
    schemaVersion: 1,
    experimental: true,
    manual: true,
    providerMode: args.blind ? 'external-manual-blind' : 'external-manual',
    skill: args.skill,
    evalId: args.evalId,
    evaluation: evaluated.evaluation,
    ...(Object.keys(review).length && { review }),
  };
  if (args.reportFile) writeJson(args.reportFile, report);
  process.stdout.write(
    args.json
      ? `${JSON.stringify(report, null, 2)}\n`
      : `${JSON.stringify(report.evaluation.summary)}\n`,
  );
  if (report.evaluation.summary.failed || report.evaluation.summary.notRun) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
