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

function validateEval(name, skillNames) {
  const path = join(CANONICAL_DIR, name, 'evals/evals.json');
  if (!existsSync(path)) fail(`Missing eval file: ${relative(ROOT_DIR, path)}`);
  const value = readJson(path);
  if (value.skill_name !== name || !Array.isArray(value.evals) || value.evals.length === 0) {
    fail(`Invalid eval contract: ${relative(ROOT_DIR, path)}`);
  }
  const ids = new Set();
  let behaviorCases = 0;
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
    if (item.checks !== undefined) {
      const checks = item.checks;
      if (!checks || typeof checks !== 'object' || Array.isArray(checks)) {
        fail(`Eval checks must be an object in ${relative(ROOT_DIR, path)}`);
      }
      if (checks.mustRouteTo !== undefined && typeof checks.mustRouteTo !== 'string') {
        fail(`Eval check mustRouteTo is invalid in ${relative(ROOT_DIR, path)}`);
      }
      if (
        checks.requiresConfirmation !== undefined &&
        typeof checks.requiresConfirmation !== 'boolean'
      ) {
        fail(`Eval check requiresConfirmation is invalid in ${relative(ROOT_DIR, path)}`);
      }
      for (const key of ['mustNotRoute', 'mustInclude', 'mustNotInclude', 'allowedWrites']) {
        if (
          checks[key] !== undefined &&
          (!Array.isArray(checks[key]) ||
            checks[key].some(entry => typeof entry !== 'string' || !entry.trim()))
        ) {
          fail(`Eval check ${key} is invalid in ${relative(ROOT_DIR, path)}`);
        }
      }
      if (checks.mustRouteTo !== undefined && checks.mustRouteTo !== name) {
        fail(`Eval mustRouteTo does not match skill in ${relative(ROOT_DIR, path)}`);
      }
      if (checks.mustNotRoute?.some(target => !skillNames.includes(target))) {
        fail(`Eval mustNotRoute references an unknown skill in ${relative(ROOT_DIR, path)}`);
      }
      if (checks.mustNotRoute?.includes(name)) {
        fail(`Eval forbids its own skill in ${relative(ROOT_DIR, path)}`);
      }
      behaviorCases += 1;
    }
    if (item.reviewRubric !== undefined) {
      const rubric = item.reviewRubric;
      if (
        !rubric ||
        typeof rubric !== 'object' ||
        Array.isArray(rubric) ||
        !Object.hasOwn(rubric, 'technicalDecision') ||
        Object.entries(rubric).some(
          ([key, criteria]) =>
            !['technicalDecision', 'codeExample'].includes(key) ||
            !Array.isArray(criteria) ||
            !criteria.length ||
            criteria.some(entry => typeof entry !== 'string' || !entry.trim()),
        )
      ) {
        fail(`Eval reviewRubric is invalid in ${relative(ROOT_DIR, path)}#${item.id}`);
      }
    }
    ids.add(item.id);
  }
  const minimumBehaviorCases = new Map([
    ['cabloy-worktree-environment', 4],
    ['cabloy-suite-pack', 3],
    ['cabloy-suite-import', 3],
    ['cabloy-module-removal', 3],
    ['cabloy-contract-loop', 4],
    ['cabloy-resource-field-update', 4],
    ['cabloy-spec-execution-task', 4],
    ['cabloy-spec-execution-batch', 4],
  ]);
  const minimum = minimumBehaviorCases.get(name) ?? 1;
  if (behaviorCases < minimum) {
    fail(`Eval contract needs at least ${minimum} behavior checks: ${relative(ROOT_DIR, path)}`);
  }
  return behaviorCases;
}

function validateRouting(skillNames) {
  const path = join(CANONICAL_DIR, 'cabloy-workflow/references/routing.json');
  if (!existsSync(path)) fail(`Missing routing contract: ${relative(ROOT_DIR, path)}`);
  const value = readJson(path);
  if (value.schemaVersion !== 1 || !Array.isArray(value.routes) || !Array.isArray(value.probes)) {
    fail(`Invalid routing contract: ${relative(ROOT_DIR, path)}`);
  }

  const known = new Set(skillNames);
  const routed = new Set();
  for (const route of value.routes) {
    if (!route || typeof route.skill !== 'string' || !known.has(route.skill)) {
      fail(`Routing contract references an unknown skill: ${relative(ROOT_DIR, path)}`);
    }
    if (routed.has(route.skill)) fail(`Routing contract repeats a skill: ${route.skill}`);
    routed.add(route.skill);
    if (!Number.isInteger(route.priority) || route.priority < 1) {
      fail(`Routing priority is invalid for ${route.skill}`);
    }
    for (const key of ['positiveSignals', 'negativeSignals', 'handoffTargets']) {
      if (
        !Array.isArray(route[key]) ||
        route[key].some(item => typeof item !== 'string' || !item.trim())
      ) {
        fail(`Routing ${key} is invalid for ${route.skill}`);
      }
    }
    for (const target of route.handoffTargets) {
      if (!known.has(target))
        fail(`Routing handoff target is unknown: ${route.skill} -> ${target}`);
    }
  }
  if (routed.size !== known.size) {
    const missing = skillNames.filter(name => !routed.has(name));
    fail(`Routing contract omits skills: ${missing.join(', ')}`);
  }

  const probeIds = new Set();
  for (const probe of value.probes) {
    if (!probe || typeof probe.id !== 'string' || !probe.id.trim() || probeIds.has(probe.id)) {
      fail(`Invalid or duplicate routing probe in ${relative(ROOT_DIR, path)}`);
    }
    probeIds.add(probe.id);
    if (
      typeof probe.prompt !== 'string' ||
      !probe.prompt.trim() ||
      !known.has(probe.expectedSkill)
    ) {
      fail(`Invalid routing probe target in ${relative(ROOT_DIR, path)}`);
    }
    if (
      !Array.isArray(probe.forbiddenSkills) ||
      probe.forbiddenSkills.some(name => !known.has(name))
    ) {
      fail(`Invalid routing probe exclusions in ${relative(ROOT_DIR, path)}`);
    }
    if (probe.forbiddenSkills.includes(probe.expectedSkill)) {
      fail(`Routing probe forbids its expected skill: ${probe.id}`);
    }
  }
  return value.probes.length;
}

function validateMetadata(skillNames) {
  const routingPath = join(CANONICAL_DIR, 'cabloy-workflow/references/routing.json');
  const routing = readJson(routingPath);
  const routeTargets = new Map(routing.routes.map(route => [route.skill, route.handoffTargets]));
  const known = new Set(skillNames);
  const allowedRisk = new Set(['low', 'medium', 'high']);
  const allowedWriteScope = new Set([
    'read-only',
    'source',
    'source-and-records',
    'source-and-generated',
    'environment',
    'archive',
  ]);
  const today = new Date().toISOString().slice(0, 10);

  for (const name of skillNames) {
    const path = join(CANONICAL_DIR, name, 'metadata.json');
    if (!existsSync(path)) fail(`Missing skill metadata: ${relative(ROOT_DIR, path)}`);
    const value = readJson(path);
    if (
      value.schemaVersion !== 1 ||
      value.skill !== name ||
      value.owner !== 'repo-agent-governance'
    ) {
      fail(`Invalid skill metadata identity: ${relative(ROOT_DIR, path)}`);
    }
    if (!/^\d+\.\d+\.\d+$/.test(value.version)) {
      fail(`Invalid skill metadata version: ${relative(ROOT_DIR, path)}`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value.lastReviewed) || value.lastReviewed > today) {
      fail(`Invalid skill metadata review date: ${relative(ROOT_DIR, path)}`);
    }
    if (!Number.isInteger(value.reviewIntervalDays) || value.reviewIntervalDays < 1) {
      fail(`Invalid skill metadata review interval: ${relative(ROOT_DIR, path)}`);
    }
    if (
      !Array.isArray(value.editionScope) ||
      value.editionScope.length === 0 ||
      value.editionScope.some(edition => !['basic', 'start'].includes(edition))
    ) {
      fail(`Invalid skill metadata edition scope: ${relative(ROOT_DIR, path)}`);
    }
    if (!allowedRisk.has(value.riskLevel) || !allowedWriteScope.has(value.writeScope)) {
      fail(`Invalid skill metadata risk or write scope: ${relative(ROOT_DIR, path)}`);
    }
    if (
      !Array.isArray(value.handoffTargets) ||
      value.handoffTargets.some(target => !known.has(target))
    ) {
      fail(`Invalid skill metadata handoff targets: ${relative(ROOT_DIR, path)}`);
    }
    if (JSON.stringify(value.handoffTargets) !== JSON.stringify(routeTargets.get(name))) {
      fail(
        `Skill metadata handoff targets drift from routing contract: ${relative(ROOT_DIR, path)}`,
      );
    }
    const ageDays =
      (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${value.lastReviewed}T00:00:00Z`)) / 86400000;
    if (ageDays > value.reviewIntervalDays) {
      fail(`Skill metadata review is overdue: ${relative(ROOT_DIR, path)}`);
    }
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
      ) {
        continue;
      }
      const target = resolve(dirname(path), destination);
      if (!existsSync(target)) {
        fail(`Missing skill reference: ${relative(ROOT_DIR, path)} -> ${destination}`);
      }
    }
  }
}

function validateCommandReferences() {
  const packageScripts = new Map([
    ['root', new Set(Object.keys(readJson(join(ROOT_DIR, 'package.json')).scripts ?? {}))],
    // Workspace package.json files are generated and ignored. The authored
    // package.original.json manifests are the durable command sources and are
    // available in a clean checkout.
    [
      'vona',
      new Set(Object.keys(readJson(join(ROOT_DIR, 'vona/package.original.json')).scripts ?? {})),
    ],
    [
      'zova',
      new Set(Object.keys(readJson(join(ROOT_DIR, 'zova/package.original.json')).scripts ?? {})),
    ],
  ]);
  const editionSpecific = /cabloy(?:Basic|Start)/;
  for (const path of canonicalFiles()) {
    if (!path.endsWith('.md')) continue;
    const content = readFileSync(path, 'utf8');
    for (const match of content.matchAll(
      /(?:\bcd\s+(vona|zova)\s*&&\s*)?\bnpm\s+run\s+([\w:-]+)/g,
    )) {
      const context = match[1] ?? 'root';
      const script = match[2];
      if (script === '--silent' || script.includes('<') || editionSpecific.test(script)) continue;
      if (!packageScripts.get(context).has(script)) {
        fail(
          `Skill references missing ${context} script: ${relative(ROOT_DIR, path)} -> npm run ${script}`,
        );
      }
    }
    for (const match of content.matchAll(/(?:\bcd\s+(vona|zova)\s*&&\s*)?\bnpm\s+test\b/g)) {
      const context = match[1] ?? 'root';
      if (!packageScripts.get(context).has('test')) {
        fail(`Skill references missing ${context} test command: ${relative(ROOT_DIR, path)}`);
      }
      if (context === 'vona') {
        fail(
          `Skill must use a root test wrapper instead of cd vona && npm test: ${relative(ROOT_DIR, path)}`,
        );
      }
    }
  }
}

function validateSemanticBoundaries() {
  const workflowPath = join(CANONICAL_DIR, 'cabloy-workflow/SKILL.md');
  const contractPath = join(CANONICAL_DIR, 'cabloy-contract-loop/SKILL.md');
  const contractMapPath = join(
    CANONICAL_DIR,
    'cabloy-contract-loop/references/contract-loop-map.md',
  );
  const worktreePath = join(CANONICAL_DIR, 'cabloy-worktree-environment/SKILL.md');
  const workflow = readFileSync(workflowPath, 'utf8');
  const contract = readFileSync(contractPath, 'utf8');
  const contractMap = readFileSync(contractMapPath, 'utf8');
  const worktree = readFileSync(worktreePath, 'utf8');

  if (/^- "Cabloy"$/m.test(workflow)) {
    fail('Workflow skill must not use bare Cabloy as a fullstack trigger');
  }
  if (/one of four modes/.test(contract) || /same four-way diagnosis model/.test(contractMap)) {
    fail(
      'Contract-loop mode definitions must distinguish four drift modes from independent SSR-site orchestration',
    );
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
  let behaviorCases = 0;
  for (const name of names) {
    validateSkillFrontMatter(name);
    behaviorCases += validateEval(name, names);
  }
  const routingProbes = validateRouting(names);
  validateMetadata(names);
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
    `Skill contract audit passed (${names.length} skills, ${behaviorCases} behavior cases, ${routingProbes} routing probes, ${sha256(names.join('\n')).slice(0, 12)}).${warningText}\n`,
  );
}

main();
