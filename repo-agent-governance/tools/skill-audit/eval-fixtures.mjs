import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { evaluateTranscript } from './eval-runner.mjs';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FIXTURE_DIR = join(ROOT_DIR, 'repo-agent-governance/evals/transcripts');

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`Unable to parse ${relative(ROOT_DIR, path)}: ${error.message}`);
  }
}

function main() {
  const files = readdirSync(FIXTURE_DIR)
    .filter(file => file.endsWith('.json'))
    .sort();
  if (!files.length) throw new Error('No skill behavior fixtures found');
  const reports = files.map(file => ({
    file,
    report: evaluateTranscript(readJson(join(FIXTURE_DIR, file))),
  }));
  const summary = reports.reduce(
    (result, entry) => {
      result.total += entry.report.summary.total;
      result.passed += entry.report.summary.passed;
      result.failed += entry.report.summary.failed;
      result.notRun += entry.report.summary.notRun;
      return result;
    },
    { total: 0, passed: 0, failed: 0, notRun: 0 },
  );
  process.stdout.write(
    `${JSON.stringify({ schemaVersion: 1, fixtures: reports, summary }, null, 2)}\n`,
  );
  if (summary.failed || summary.notRun) process.exitCode = 1;
}

main();
