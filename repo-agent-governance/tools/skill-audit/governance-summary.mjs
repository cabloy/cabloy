import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--input' && argv[index + 1]) args.input = argv[++index];
    else throw new Error(`Unknown argument: ${argv[index]}`);
  }
  if (!args.input) throw new Error('--input is required');
  return args;
}

function readJson(path) {
  return JSON.parse(readFileSync(resolve(process.cwd(), path), 'utf8'));
}

export function renderGovernanceSummary(report) {
  const modelReplayBySkill = Object.entries(report.summary.modelReplay?.bySkill ?? {}).sort(
    ([left], [right]) => left.localeCompare(right),
  );
  const lines = [
    '## Agent governance',
    '',
    `**Status:** ${report.status}`,
    '',
    '| Metric | Value |',
    '| --- | ---: |',
    `| Behavior cases | ${report.summary.behaviorCases} |`,
    `| Fixture passed | ${report.summary.fixtures.passed}/${report.summary.fixtures.total} |`,
    `| Model replay matched | ${report.summary.modelReplay?.matched ?? 0}/${report.summary.modelReplay?.fixtures ?? 0} |`,
    `| Model replay expected passes | ${report.summary.modelReplay?.expectedByStatus?.passed ?? 0} |`,
    `| Model replay expected rejections | ${report.summary.modelReplay?.expectedByStatus?.failed ?? 0} |`,
    `| Model replay route coverage | ${report.summary.modelReplay?.routingCoverage?.covered ?? 0}/${report.summary.modelReplay?.routingCoverage?.registered ?? 0} |`,
    `| Routing probes passed | ${report.summary.routingProbes?.passed ?? 0}/${report.summary.routingProbes?.probes ?? 0} |`,
    `| Routing signal conflicts | ${report.summary.routingSignals?.crossRouteConflicts ?? 0} |`,
    `| Routing signal audit date | ${report.summary.routingSignals?.auditDate ?? 'unknown'} |`,
    `| Routing signals resolved | ${report.summary.routingSignals?.resolved ?? 0}/${report.summary.routingSignals?.crossRouteConflicts ?? 0} |`,
    `| Routing signal resolutions | ${report.summary.routingSignals?.resolutionRecords ?? 0} |`,
    `| Routing signal resolution issues | ${report.summary.routingSignals?.resolutionIssues ?? 0} |`,
    `| Routing resolution stale | ${report.summary.routingSignals?.stale ?? 0} |`,
    `| Routing resolutions active | ${report.summary.routingSignals?.active ?? 0} |`,
    `| Routing resolutions expiring | ${report.summary.routingSignals?.expiring ?? 0} |`,
    `| Routing resolutions overdue | ${report.summary.routingSignals?.overdue ?? 0} |`,
    `| Routing signal unresolved | ${report.summary.routingSignals?.unresolved ?? 0} |`,
    `| Command references | ${report.summary.commands.total} |`,
    `| Missing commands | ${report.summary.commands.missing} |`,
    `| Semantic issues | ${report.summary.commands.semanticIssues} |`,
    `| Context similar pairs | ${report.summary.context.similarPairs} |`,
    `| Context unresolved conflicts | ${report.summary.context.unresolvedSimilarPairs} |`,
    `| Baseline changes accepted | ${report.summary.baselineChanges?.accepted ?? 0} |`,
    `| Baseline changes invalid | ${report.summary.baselineChanges?.invalid ?? 0} |`,
    `| Failures | ${report.failures.length} |`,
    `| Warnings | ${report.warnings.length} |`,
    `| Review items | ${report.review.length} |`,
    '',
  ];
  if (modelReplayBySkill.length) {
    lines.push(
      '### Model replay by skill',
      '',
      '| Skill | Matched | Expected passes | Expected rejections |',
      '| --- | ---: | ---: | ---: |',
      ...modelReplayBySkill.map(
        ([skill, stats]) =>
          `| ${skill} | ${stats.matched}/${stats.total} | ${stats.expected.passed} | ${stats.expected.failed} |`,
      ),
      '',
    );
  }
  const routingCoverage = report.summary.modelReplay?.routingCoverage;
  if (routingCoverage?.missing?.length || routingCoverage?.extra?.length) {
    lines.push(
      '### Model replay route coverage issues',
      '',
      ...(routingCoverage.missing?.length
        ? [`- Missing fixtures: ${routingCoverage.missing.join(', ')}`]
        : []),
      ...(routingCoverage.extra?.length
        ? [`- Unregistered fixtures: ${routingCoverage.extra.join(', ')}`]
        : []),
      '',
    );
  }
  if (report.summary.routingProbes?.failed || report.summary.routingProbes?.failures) {
    lines.push(
      '### Routing probe failures',
      '',
      `- Failed probes: ${report.summary.routingProbes.failed}`,
      `- Input failures: ${report.summary.routingProbes.failures}`,
      '',
    );
  }
  if (report.summary.routingSignals?.review) {
    lines.push(
      '### Routing signal review items',
      '',
      `- Boundary-resolved cross-signal conflicts: ${report.summary.routingSignals.review}`,
      '',
    );
  }
  if (report.summary.routingSignals?.resolved) {
    lines.push(
      '### Routing signal resolutions',
      '',
      `- Registered boundary resolutions: ${report.summary.routingSignals.resolved}`,
      '',
    );
  }
  if (report.failures.length) {
    lines.push('### Failures', '', ...report.failures.map(item => `- \`${item.type}\``), '');
  }
  if (report.warnings.length) {
    lines.push('### Warnings', '', ...report.warnings.map(item => `- \`${item.type}\``), '');
  }
  if (report.review.length) {
    lines.push(
      '### Review items',
      '',
      ...report.review.map(item => `- \`${item.type}\` (${item.count ?? 1})`),
      '',
    );
  }
  return `${lines.join('\n')}\n`;
}

function main() {
  const report = readJson(parseArgs(process.argv.slice(2)).input);
  process.stdout.write(renderGovernanceSummary(report));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
