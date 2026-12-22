import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SKILLS_DIR = join(ROOT_DIR, 'repo-agent-governance/skills');
const ALLOWLIST_PATH = join(ROOT_DIR, 'repo-agent-governance/context-allowlist.json');
const BASELINE_PATH = join(ROOT_DIR, 'repo-agent-governance/context-baseline.json');
const MIN_PARAGRAPH_LENGTH = 120;
const SIMILARITY_THRESHOLD = 0.72;

function words(text) {
  return new Set((text.toLowerCase().match(/[a-z0-9][a-z0-9_-]{2,}/g) ?? []).filter(Boolean));
}

function similarity(left, right) {
  const a = words(left);
  const b = words(right);
  if (!a.size || !b.size) return 0;
  let overlap = 0;
  for (const word of a) {
    if (b.has(word)) overlap += 1;
  }
  return overlap / (a.size + b.size - overlap);
}

function fingerprint(left, right) {
  const parts = [
    left.toLowerCase().replace(/\s+/g, ' ').trim(),
    right.toLowerCase().replace(/\s+/g, ' ').trim(),
  ].sort();
  return createHash('sha256').update(parts.join('\0')).digest('hex').slice(0, 16);
}

function topic(text) {
  const value = text.toLowerCase();
  if (/edition|caboy_basic|caboy_start|marker/.test(value)) return 'edition-detection';
  if (/verification|evidence|test|check/.test(value)) return 'verification';
  if (/approval|confirm|adr|todo\(confirm\)/.test(value)) return 'approval-boundary';
  if (/generated|metadata|zova-rest|build:rest|artifact/.test(value)) return 'generated-artifact';
  if (/ssr|flavor|site|hydration/.test(value)) return 'ssr-build';
  if (/contract|openapi|sdk|consumer/.test(value)) return 'contract-loop';
  if (/response pattern|report the|keep the response/.test(value)) return 'response-pattern';
  return 'general';
}

function paragraphs(skill) {
  const path = join(SKILLS_DIR, skill, 'SKILL.md');
  const content = readFileSync(path, 'utf8');
  let offset = 0;
  return content
    .split(/\n\s*\n/)
    .map(block => {
      const text = block.replace(/^#+\s.*$/m, '').trim();
      const start = offset;
      offset += block.length + 2;
      return {
        skill,
        path: relative(ROOT_DIR, path),
        line: content.slice(0, start).split('\n').length,
        text,
        preview: text.replace(/\s+/g, ' ').slice(0, 180),
      };
    })
    .filter(item => item.text.length >= MIN_PARAGRAPH_LENGTH);
}

export function createContextReport() {
  const names = readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();
  const all = names.flatMap(paragraphs);
  const exact = new Map();
  for (const paragraph of all) {
    const key = paragraph.text.toLowerCase().replace(/\s+/g, ' ').trim();
    const group = exact.get(key) ?? [];
    group.push(paragraph);
    exact.set(key, group);
  }
  const allowlist = JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8'));
  if (allowlist.schemaVersion !== 1 || !Array.isArray(allowlist.entries)) {
    throw new Error('Invalid context allowlist');
  }
  const exactDuplicates = [...exact.values()]
    .filter(group => new Set(group.map(item => item.skill)).size > 1)
    .map(group => ({
      skills: Array.from(new Set(group.map(item => item.skill))).toSorted(),
      preview: group[0].preview,
      allowlisted: allowlist.entries.some(
        entry => entry.type === 'exact' && entry.preview === group[0].preview,
      ),
      classification: allowlist.entries.some(
        entry => entry.type === 'exact' && entry.preview === group[0].preview,
      )
        ? 'intentional-shared'
        : 'possible-conflict',
    }));
  const similar = [];
  for (let left = 0; left < all.length; left += 1) {
    for (let right = left + 1; right < all.length; right += 1) {
      if (all[left].skill === all[right].skill) continue;
      if (
        all[left].text.toLowerCase().replace(/\s+/g, ' ').trim() ===
        all[right].text.toLowerCase().replace(/\s+/g, ' ').trim()
      ) {
        continue;
      }
      const score = similarity(all[left].text, all[right].text);
      if (score >= SIMILARITY_THRESHOLD) {
        const sameTopic = topic(all[left].text) === topic(all[right].text);
        const pairFingerprint = fingerprint(all[left].text, all[right].text);
        const accepted = allowlist.entries.find(
          entry => entry.type === 'similar' && entry.fingerprint === pairFingerprint,
        );
        similar.push({
          skills: [all[left].skill, all[right].skill],
          score: Number(score.toFixed(3)),
          topic: sameTopic ? topic(all[left].text) : 'mixed',
          classification:
            accepted?.classification ??
            (score >= 0.88 && sameTopic ? 'shared-candidate' : 'review'),
          allowlisted: Boolean(accepted),
          leftPath: all[left].path,
          leftLine: all[left].line,
          rightPath: all[right].path,
          rightLine: all[right].line,
          left: all[left].preview,
          right: all[right].preview,
          leftText: all[left].text,
          rightText: all[right].text,
          fingerprint: pairFingerprint,
        });
      }
    }
  }
  similar.sort((left, right) => right.score - left.score);
  const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
  if (baseline.schemaVersion !== 1 || !Array.isArray(baseline.similarFingerprints)) {
    throw new Error('Invalid context baseline');
  }
  const baselineFingerprints = new Set(baseline.similarFingerprints);
  const currentFingerprints = new Set(similar.map(item => item.fingerprint));
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    thresholds: { minParagraphLength: MIN_PARAGRAPH_LENGTH, similarity: SIMILARITY_THRESHOLD },
    summary: {
      skills: names.length,
      paragraphs: all.length,
      exactDuplicates: exactDuplicates.length,
      similarPairs: similar.length,
      unallowlistedExactDuplicates: exactDuplicates.filter(item => !item.allowlisted).length,
      acceptedSimilarPairs: similar.filter(item => item.allowlisted).length,
      unresolvedSimilarPairs: similar.filter(item => item.classification === 'possible-conflict')
        .length,
    },
    allowlist: { entries: allowlist.entries.length },
    baseline: {
      status: 'current',
      newSimilarPairs: similar.filter(item => !baselineFingerprints.has(item.fingerprint)).length,
      removedSimilarPairs: baseline.similarFingerprints.filter(
        item => !currentFingerprints.has(item),
      ).length,
    },
    exactDuplicates,
    similarPairs: similar,
  };
}

function main() {
  const report = createContextReport();
  if (process.argv.includes('--json')) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return;
  }
  process.stdout.write('Skill context report\n');
  process.stdout.write(`Skills: ${report.summary.skills}\n`);
  process.stdout.write(`Paragraphs scanned: ${report.summary.paragraphs}\n`);
  process.stdout.write(`Exact duplicate groups: ${report.summary.exactDuplicates}\n`);
  process.stdout.write(
    `Unallowlisted exact duplicate groups: ${report.summary.unallowlistedExactDuplicates}\n`,
  );
  process.stdout.write(`Similar paragraph pairs: ${report.summary.similarPairs}\n`);
  process.stdout.write(`Accepted similar pairs: ${report.summary.acceptedSimilarPairs}\n`);
  process.stdout.write(`Unresolved possible conflicts: ${report.summary.unresolvedSimilarPairs}\n`);
  process.stdout.write(
    `Baseline delta: +${report.baseline.newSimilarPairs} new, -${report.baseline.removedSimilarPairs} removed\n`,
  );
  for (const item of report.similarPairs.slice(0, 10)) {
    process.stdout.write(
      `Similarity ${item.score} [${item.classification}/${item.topic}]: ${item.skills.join(' <-> ')}\n`,
    );
  }
  if (report.summary.unallowlistedExactDuplicates || report.summary.unresolvedSimilarPairs) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
