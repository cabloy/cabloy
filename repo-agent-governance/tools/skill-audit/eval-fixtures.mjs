import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

export function createFixtureReport() {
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
  return { schemaVersion: 1, fixtures: reports, summary };
}

function main() {
  const report = createFixtureReport();
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.summary.failed || report.summary.notRun) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
