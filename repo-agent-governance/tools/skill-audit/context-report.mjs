import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SKILLS_DIR = join(ROOT_DIR, 'repo-agent-governance/skills');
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

function paragraphs(skill) {
  const path = join(SKILLS_DIR, skill, 'SKILL.md');
  return readFileSync(path, 'utf8')
    .split(/\n\s*\n/)
    .map(text => text.replace(/^#+\s.*$/m, '').trim())
    .filter(text => text.length >= MIN_PARAGRAPH_LENGTH)
    .map(text => ({ skill, text, preview: text.replace(/\s+/g, ' ').slice(0, 180) }));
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
  const exactDuplicates = [...exact.values()]
    .filter(group => new Set(group.map(item => item.skill)).size > 1)
    .map(group => ({
      skills: Array.from(new Set(group.map(item => item.skill))).toSorted(),
      preview: group[0].preview,
    }));
  const similar = [];
  for (let left = 0; left < all.length; left += 1) {
    for (let right = left + 1; right < all.length; right += 1) {
      if (all[left].skill === all[right].skill) continue;
      const score = similarity(all[left].text, all[right].text);
      if (score >= SIMILARITY_THRESHOLD) {
        similar.push({
          skills: [all[left].skill, all[right].skill],
          score: Number(score.toFixed(3)),
          left: all[left].preview,
          right: all[right].preview,
        });
      }
    }
  }
  similar.sort((left, right) => right.score - left.score);
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    thresholds: { minParagraphLength: MIN_PARAGRAPH_LENGTH, similarity: SIMILARITY_THRESHOLD },
    summary: {
      skills: names.length,
      paragraphs: all.length,
      exactDuplicates: exactDuplicates.length,
      similarPairs: similar.length,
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
  process.stdout.write(`Similar paragraph pairs: ${report.summary.similarPairs}\n`);
  for (const item of report.similarPairs.slice(0, 10)) {
    process.stdout.write(`Similarity ${item.score}: ${item.skills.join(' <-> ')}\n`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
