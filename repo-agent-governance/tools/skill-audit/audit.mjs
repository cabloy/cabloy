import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const GOVERNANCE_DIR = join(ROOT_DIR, 'repo-agent-governance');
const CANONICAL_DIR = join(GOVERNANCE_DIR, 'skills');
const ADAPTER_ROOTS = ['.agents/skills', '.claude/skills', '.cursor/skills', '.workbuddy/skills'];
const LEGACY_SKILLS = new Set(['cabloy-spec-execution', 'cabloy-spec-execution-all']);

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

function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

function canonicalSkills() {
  return readdirSync(CANONICAL_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();
}

function validateSkillFrontMatter(name) {
  const path = join(CANONICAL_DIR, name, 'SKILL.md');
  if (!existsSync(path) || !lstatSync(path).isFile()) fail(`Missing canonical SKILL.md: ${name}`);
  const content = readFileSync(path, 'utf8');
  const match = content.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) fail(`Missing YAML front matter: ${relative(ROOT_DIR, path)}`);
  const frontMatter = match[1].split('\n');
  const declaredName = frontMatter
    .find(line => line.startsWith('name: '))
    ?.slice(6)
    .trim();
  const description = frontMatter
    .find(line => line.startsWith('description: '))
    ?.slice(13)
    .trim();
  if (declaredName !== name || !description) {
    fail(`Invalid front matter for ${relative(ROOT_DIR, path)}`);
  }
}

function validateEval(name) {
  const path = join(CANONICAL_DIR, name, 'evals/evals.json');
  if (!existsSync(path)) fail(`Missing eval file: ${relative(ROOT_DIR, path)}`);
  const value = readJson(path);
  if (value.skill_name !== name || !Array.isArray(value.evals) || value.evals.length === 0) {
    fail(`Invalid eval contract: ${relative(ROOT_DIR, path)}`);
  }
  const ids = new Set();
  for (const item of value.evals) {
    if (!item || !Number.isInteger(item.id) || ids.has(item.id)) {
      fail(`Invalid or duplicate eval id in ${relative(ROOT_DIR, path)}`);
    }
    if (typeof item.prompt !== 'string' || !item.prompt.trim()) {
      fail(`Eval prompt is missing in ${relative(ROOT_DIR, path)}`);
    }
    if (typeof item.expected_output !== 'string' || !item.expected_output.trim()) {
      fail(`Eval expected_output is missing in ${relative(ROOT_DIR, path)}`);
    }
    if (item.files !== undefined && !Array.isArray(item.files)) {
      fail(`Eval files must be an array in ${relative(ROOT_DIR, path)}`);
    }
    ids.add(item.id);
  }
}

function canonicalFiles() {
  const files = [];
  function walk(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((left, right) =>
      left.name.localeCompare(right.name),
    )) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) files.push(path);
    }
  }
  walk(CANONICAL_DIR);
  return files;
}

function validateReferencePaths() {
  for (const path of canonicalFiles()) {
    if (!path.endsWith('.md')) continue;
    const content = readFileSync(path, 'utf8');
    for (const match of content.matchAll(/\]\(([^)]+)\)/g)) {
      const destination = match[1].split('#', 1)[0];
      if (
        !destination ||
        destination.startsWith('#') ||
        destination.includes('<') ||
        destination.includes('>') ||
        /^[a-z][a-z0-9+.-]*:/i.test(destination)
      )
        continue;
      const target = resolve(dirname(path), destination);
      if (!existsSync(target)) {
        fail(`Missing skill reference: ${relative(ROOT_DIR, path)} -> ${destination}`);
      }
    }
  }
}

function validateCommandReferences() {
  const vonaPackagePath = join(ROOT_DIR, 'vona/package.json');
  if (!existsSync(vonaPackagePath)) return;
  const vonaPackage = readJson(vonaPackagePath);
  const scripts = new Set(Object.keys(vonaPackage.scripts ?? {}));
  for (const path of canonicalFiles()) {
    if (!path.endsWith('.md')) continue;
    const content = readFileSync(path, 'utf8');
    for (const match of content.matchAll(/\bcd\s+vona\s*&&\s*npm\s+run\s+([A-Za-z0-9:_-]+)/g)) {
      if (!scripts.has(match[1])) {
        fail(`Skill references missing Vona script: ${relative(ROOT_DIR, path)} -> npm run ${match[1]}`);
      }
    }
    for (const match of content.matchAll(/\bcd\s+vona\s*&&\s*npm\s+test\b/g)) {
      fail(`Skill must use a root test wrapper instead of cd vona && npm test: ${relative(ROOT_DIR, path)}`);
    }
  }
}

function validateSemanticBoundaries() {
  const workflowPath = join(CANONICAL_DIR, 'cabloy-workflow/SKILL.md');
  const contractPath = join(CANONICAL_DIR, 'cabloy-contract-loop/SKILL.md');
  const contractMapPath = join(CANONICAL_DIR, 'cabloy-contract-loop/references/contract-loop-map.md');
  const worktreePath = join(CANONICAL_DIR, 'cabloy-worktree-environment/SKILL.md');
  const workflow = readFileSync(workflowPath, 'utf8');
  const contract = readFileSync(contractPath, 'utf8');
  const contractMap = readFileSync(contractMapPath, 'utf8');
  const worktree = readFileSync(worktreePath, 'utf8');

  if (/^- "Cabloy"$/m.test(workflow)) {
    fail('Workflow skill must not use bare Cabloy as a fullstack trigger');
  }
  if (/one of four modes/.test(contract) || /same four-way diagnosis model/.test(contractMap)) {
    fail('Contract-loop mode definitions must distinguish four drift modes from independent SSR-site orchestration');
  }
  if (/Only the linked branch offers `npm run init`/.test(worktree)) {
    fail('Worktree skill must distinguish npm run init availability from follow-up policy');
  }
}

function validateAdapters(skillNames) {
  const expected = new Set(skillNames);
  for (const root of ADAPTER_ROOTS) {
    const path = join(ROOT_DIR, root);
    if (!existsSync(path)) fail(`Missing adapter root: ${root}`);
    const entries = readdirSync(path, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || !LEGACY_SKILLS.has(entry.name)) continue;
      fail(`Legacy skill directory remains under ${root}: ${entry.name}`);
    }
    for (const name of expected) {
      const skillPath = join(path, name, 'SKILL.md');
      if (!existsSync(skillPath)) fail(`Missing adapter skill: ${root}/${name}/SKILL.md`);
      const canonical = readFileSync(join(CANONICAL_DIR, name, 'SKILL.md'), 'utf8');
      if (readFileSync(skillPath, 'utf8') !== canonical) {
        fail(`Stale adapter skill: ${root}/${name}/SKILL.md`);
      }
    }
  }
}

function validateState(skillNames) {
  const statePath = join(ROOT_DIR, '.cabloy-agent-governance-state.json');
  if (!existsSync(statePath)) return;
  const state = readJson(statePath);
  const known = new Set(skillNames);
  for (const asset of state.assets ?? []) {
    const match = asset.target.match(/skills\/([^/]+)/);
    if (match && !known.has(match[1])) {
      fail(`Governance state references an obsolete skill: ${match[1]}`);
    }
  }
}

function reportWorktreeWarnings() {
  const worktreeRoot = join(ROOT_DIR, '.claude/worktrees');
  if (!existsSync(worktreeRoot)) return [];
  const warnings = [];
  for (const entry of readdirSync(worktreeRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    for (const legacy of LEGACY_SKILLS) {
      const path = join(worktreeRoot, entry.name, '.agents/skills', legacy, 'SKILL.md');
      if (existsSync(path)) warnings.push(`${entry.name}/${legacy}`);
    }
  }
  return warnings;
}

function main() {
  const names = canonicalSkills();
  if (names.length === 0) fail('No canonical skills found');
  for (const name of names) {
    validateSkillFrontMatter(name);
    validateEval(name);
  }
  validateAdapters(names);
  validateState(names);
  validateReferencePaths();
  validateCommandReferences();
  validateSemanticBoundaries();
  const warnings = reportWorktreeWarnings();
  const warningText = warnings.length
    ? `\nWarnings: stale linked-worktree skills ${warnings.join(', ')}`
    : '';
  process.stdout.write(
    `Skill contract audit passed (${names.length} skills, ${sha256(names.join('\n')).slice(0, 12)}).${warningText}\n`,
  );
}

main();
