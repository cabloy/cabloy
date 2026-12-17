import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';

import { check, GOVERNANCE_DIR, ROOT_DIR } from '../scripts/governance.mjs';
import {
  analyze,
  buildMessages,
  isCodeFile,
  resolveEdition,
} from '../tools/contract-loop/core.mjs';

function createFixture() {
  const root = mkdtempSync(resolve(tmpdir(), 'cabloy-agent-governance-'));
  cpSync(GOVERNANCE_DIR, resolve(root, 'repo-agent-governance'), { recursive: true });
  writeFileSync(resolve(root, '__CABLOY_BASIC__'), '');
  return root;
}

function runNode(root, executable, ...args) {
  const result = spawnSync(process.execPath, [executable, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      CABLOY_GOVERNANCE_ROOT: root,
    },
  });
  return {
    status: result.status,
    output: `${result.stdout}${result.stderr}`,
  };
}

function runGovernance(root, ...args) {
  return runNode(root, resolve(root, 'repo-agent-governance/scripts/governance.mjs'), ...args);
}

function readState(root) {
  return JSON.parse(readFileSync(resolve(root, '.cabloy-agent-governance-state.json'), 'utf8'));
}

function modifyPolicy(root, addition) {
  const policyPath = resolve(root, 'repo-agent-governance/policies/repository.md');
  writeFileSync(policyPath, `${readFileSync(policyPath, 'utf8').trimEnd()}\n\n${addition}\n`);
}

function removePolicyTarget(root, target) {
  const manifestPath = resolve(root, 'repo-agent-governance/manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.policy.targets = manifest.policy.targets.filter(item => item.target !== target);
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

function withFixture(callback) {
  const root = createFixture();
  try {
    callback(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('committed governance adapters match their canonical sources', () => {
  const result = check();
  assert.deepEqual(result.problems, []);
  assert.ok(result.assets.length > 0);
  assert.ok(existsSync(resolve(GOVERNANCE_DIR, 'managed-assets.json')));
});

test('all generated skill bundles retain their source identity', () => {
  for (const asset of check().assets.filter(
    asset => asset.category === 'skill' && asset.target.endsWith('/SKILL.md'),
  )) {
    const source = `${readFileSync(resolve(GOVERNANCE_DIR, asset.source), 'utf8')
      .replace(/\r\n?/g, '\n')
      .replace(/\n*$/, '')}\n`;
    const target = readFileSync(resolve(ROOT_DIR, asset.target), 'utf8');
    assert.equal(target, source, asset.target);
    assert.match(target, /^---\nname: [^\n]+\ndescription: [^\n]+\n---\n/);
  }
});

test('WorkBuddy projects complete skill bundles and no platform runtime assets', () => {
  const { assets } = check();
  const codexSkills = assets.filter(
    asset => asset.adapter === 'codex' && asset.category === 'skill',
  );
  assert.ok(codexSkills.length > 0);
  assert.deepEqual(
    assets.filter(asset => asset.adapter === 'workbuddy' || asset.target.startsWith('.workbuddy/')),
    codexSkills.map(asset => ({
      ...asset,
      adapter: 'workbuddy',
      target: asset.target.replace(/^\.agents\//, '.workbuddy/'),
    })),
  );
});

test('governance adoption creates state and is idempotent', () => {
  withFixture(root => {
    assert.equal(runGovernance(root, 'adopt', '--apply').status, 0);
    const state = readState(root);
    assert.ok(state.assets.length > 0);
    assert.equal(runGovernance(root, 'adopt', '--apply').status, 0);
    assert.match(runGovernance(root, 'adopt', '--apply').output, /No governance adoption changes/);
  });
});

test('evidence commands are distributed through both governance reconciliation paths', () => {
  const packageJson = JSON.parse(readFileSync(resolve(ROOT_DIR, 'package.json'), 'utf8'));
  const bootstrap = readFileSync(resolve(ROOT_DIR, 'scripts/bootstrapAgentGovernance.mjs'), 'utf8');
  const upgrade = readFileSync(resolve(ROOT_DIR, 'scripts/upgrade.ts'), 'utf8');
  const bootstrapList = bootstrap.match(/const GOVERNANCE_SCRIPT_NAMES = \[([\s\S]*?)\];/)[1];
  const upgradeList = upgrade.match(/const governanceScripts = \[([\s\S]*?)\];/)[1];
  for (const mode of ['sanitize', 'check']) {
    const name = `evidence:${mode}`;
    assert.equal(
      packageJson.scripts[name],
      `node repo-agent-governance/tools/evidence-paths/sanitize.mjs ${mode}`,
    );
    assert.ok(bootstrapList.includes(`'${name}'`));
    assert.ok(upgradeList.includes(`'${name}'`));
  }
});

test('initializer adopts canonical adapters for a fresh transition package', () => {
  withFixture(root => {
    const scriptsDirectory = resolve(root, 'scripts');
    mkdirSync(scriptsDirectory);
    const bootstrap = resolve(ROOT_DIR, 'scripts/bootstrapAgentGovernance.mjs');
    const fixtureBootstrap = resolve(scriptsDirectory, 'bootstrapAgentGovernance.mjs');
    const content = readFileSync(bootstrap, 'utf8').replace(
      "const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');",
      'const ROOT_DIR = process.env.CABLOY_GOVERNANCE_ROOT;',
    );
    writeFileSync(fixtureBootstrap, content);
    const result = runNode(root, fixtureBootstrap);
    assert.equal(result.status, 0, result.output);
    assert.ok(existsSync(resolve(root, 'CLAUDE.md')));
    const state = readState(root);
    const { assets } = check();
    assert.equal(state.assets.length, assets.length);
    for (const asset of assets.filter(asset => asset.adapter === 'workbuddy')) {
      assert.equal(readFileSync(resolve(root, asset.target), 'utf8'), asset.content);
      assert.ok(
        state.assets.some(entry => entry.target === asset.target),
        asset.target,
      );
    }
  });
});

test('initializer preserves legacy-customized adapters and local WorkBuddy files during a staged upgrade', () => {
  withFixture(root => {
    const scriptsDirectory = resolve(root, 'scripts');
    mkdirSync(scriptsDirectory);
    const bootstrap = resolve(ROOT_DIR, 'scripts/bootstrapAgentGovernance.mjs');
    const fixtureBootstrap = resolve(scriptsDirectory, 'bootstrapAgentGovernance.mjs');
    const content = readFileSync(bootstrap, 'utf8').replace(
      "const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');",
      'const ROOT_DIR = process.env.CABLOY_GOVERNANCE_ROOT;',
    );
    writeFileSync(fixtureBootstrap, content);
    writeFileSync(resolve(root, 'CLAUDE.md'), 'legacy project customization\n');
    const workBuddyFiles = {
      '.workbuddy/skills/cabloy-contract-loop/SKILL.md': 'legacy skill customization\n',
      '.workbuddy/skills/project-local/SKILL.md': 'project-local skill\n',
      '.workbuddy/settings.local.json': '{}\n',
      '.workbuddy/memory/project.md': 'local project memory\n',
    };
    for (const [target, contents] of Object.entries(workBuddyFiles)) {
      const path = resolve(root, target);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, contents);
    }
    const projectPackage = JSON.parse(readFileSync(resolve(ROOT_DIR, 'package.json'), 'utf8'));
    delete projectPackage.scripts['spec:check'];
    delete projectPackage.scripts['spec:next'];
    delete projectPackage.scripts['test:spec-execution'];
    delete projectPackage.scripts['evidence:sanitize'];
    projectPackage.scripts['evidence:check'] = 'node obsolete-evidence-check.mjs';
    projectPackage.scripts['project:custom'] = 'node project-owned.mjs';
    writeFileSync(resolve(root, 'package.json'), JSON.stringify(projectPackage));

    const upgradeRoot = resolve(root, 'node_modules/.cabloy-upgrade');
    cpSync(GOVERNANCE_DIR, resolve(upgradeRoot, 'repo-agent-governance'), { recursive: true });
    writeFileSync(
      resolve(upgradeRoot, 'package.json'),
      readFileSync(resolve(ROOT_DIR, 'package.json')),
    );
    modifyPolicy(upgradeRoot, 'Staged governance source.');

    const result = runNode(root, fixtureBootstrap);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /locally modified or legacy adapter outputs/);
    assert.equal(
      readFileSync(resolve(root, 'CLAUDE.md'), 'utf8'),
      'legacy project customization\n',
    );
    assert.match(
      readFileSync(resolve(root, 'repo-agent-governance/policies/repository.md'), 'utf8'),
      /Staged governance source/,
    );
    assert.match(readFileSync(resolve(root, 'AGENTS.md'), 'utf8'), /Staged governance source/);
    const adoptedTargets = new Set(readState(root).assets.map(asset => asset.target));
    for (const [target, contents] of Object.entries(workBuddyFiles)) {
      assert.equal(readFileSync(resolve(root, target), 'utf8'), contents);
      assert.ok(!adoptedTargets.has(target), target);
    }
    assert.ok(adoptedTargets.has('.workbuddy/skills/cabloy-workflow/SKILL.md'));
    const updatedPackage = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
    assert.equal(
      updatedPackage.scripts['spec:next'],
      'node ./repo-agent-governance/tools/spec-execution/next-wbs.mjs',
    );
    assert.equal(
      updatedPackage.scripts['test:spec-execution'],
      'node --test repo-agent-governance/tools/spec-execution/*.test.mjs',
    );
    assert.equal(
      updatedPackage.scripts['spec:check'],
      'node ./repo-agent-governance/tools/spec-audit/audit.mjs',
    );
    for (const mode of ['sanitize', 'check']) {
      assert.equal(
        updatedPackage.scripts[`evidence:${mode}`],
        `node repo-agent-governance/tools/evidence-paths/sanitize.mjs ${mode}`,
      );
    }
    assert.equal(updatedPackage.scripts['project:custom'], 'node project-owned.mjs');
  });
});

for (const scenario of [
  { name: 'adopts a missing command', incoming: true },
  {
    name: 'leaves a matching command byte-identical',
    incoming: true,
    command: 'node scripts/generateOpenapiIsolated.ts',
  },
  {
    name: 'reports and preserves a customized command',
    incoming: true,
    command: 'node project-contract.mjs',
  },
  { name: 'reports and preserves an empty customized command', incoming: true, command: '' },
  { name: 'tolerates an older staged package without the command', incoming: false },
]) {
  test(`staged initializer isolated contract bridge ${scenario.name}`, () => {
    withFixture(root => {
      const name = 'contract:generate:isolated';
      const incomingCommand = 'node scripts/generateOpenapiIsolated.ts';
      const fixtureBootstrap = resolve(root, 'scripts/bootstrapAgentGovernance.mjs');
      mkdirSync(dirname(fixtureBootstrap));
      cpSync(resolve(ROOT_DIR, 'scripts/bootstrapAgentGovernance.mjs'), fixtureBootstrap);

      const upgradeRoot = resolve(root, 'node_modules/.cabloy-upgrade');
      cpSync(GOVERNANCE_DIR, resolve(upgradeRoot, 'repo-agent-governance'), { recursive: true });
      const sourcePackage = JSON.parse(readFileSync(resolve(ROOT_DIR, 'package.json'), 'utf8'));
      delete sourcePackage.scripts[name];
      const projectPackage = structuredClone(sourcePackage);
      projectPackage.scripts['project:custom'] = 'node project-owned.mjs';
      if (Object.hasOwn(scenario, 'command')) projectPackage.scripts[name] = scenario.command;
      if (scenario.incoming) sourcePackage.scripts[name] = incomingCommand;
      writeFileSync(resolve(upgradeRoot, 'package.json'), JSON.stringify(sourcePackage));
      const projectPackagePath = resolve(root, 'package.json');
      const before = `${JSON.stringify(projectPackage)}\n`;
      writeFileSync(projectPackagePath, before);

      const result = runNode(root, fixtureBootstrap);
      assert.equal(result.status, 0, result.output);
      const customized = Object.hasOwn(scenario, 'command') && scenario.command !== incomingCommand;
      const adopted = scenario.incoming && !Object.hasOwn(scenario, 'command');
      const updated = JSON.parse(readFileSync(projectPackagePath, 'utf8'));
      if (adopted) {
        assert.match(result.output, /Added missing.*contract:generate:isolated/);
        assert.deepEqual(updated, {
          ...projectPackage,
          scripts: { ...projectPackage.scripts, [name]: incomingCommand },
        });
      } else {
        assert.equal(readFileSync(projectPackagePath, 'utf8'), before);
      }
      if (customized) {
        assert.match(result.output, /Preserved customized.*contract:generate:isolated/);
        assert.ok(result.output.includes(incomingCommand), result.output);
      } else {
        assert.doesNotMatch(result.output, /Preserved customized.*contract:generate:isolated/);
      }
      const first = readFileSync(projectPackagePath, 'utf8');
      const second = runNode(root, fixtureBootstrap);
      assert.equal(second.status, 0, second.output);
      assert.equal(readFileSync(projectPackagePath, 'utf8'), first);
      assert.doesNotMatch(second.output, /Added missing.*contract:generate:isolated/);
    });
  });
}

test('governance adoption adopts byte-identical legacy outputs', () => {
  withFixture(root => {
    assert.equal(runGovernance(root, 'render').status, 0);
    assert.equal(existsSync(resolve(root, '.cabloy-agent-governance-state.json')), false);
    assert.equal(runGovernance(root, 'adopt', '--apply').status, 0);
    assert.equal(readState(root).assets.length, check().assets.length);
  });
});

test('governance adoption preserves modified legacy outputs and records other ownership', () => {
  withFixture(root => {
    const policyPath = resolve(root, 'CLAUDE.md');
    writeFileSync(policyPath, 'project-owned policy\n');
    const result = runGovernance(root, 'adopt', '--apply');
    assert.equal(result.status, 2);
    assert.match(result.output, /conflicts: CLAUDE\.md/);
    assert.equal(readFileSync(policyPath, 'utf8'), 'project-owned policy\n');
    const state = readState(root);
    assert.equal(
      state.assets.some(asset => asset.target === 'CLAUDE.md'),
      false,
    );
    assert.equal(
      state.assets.some(asset => asset.target === 'AGENTS.md'),
      true,
    );
  });
});

test('governance adoption updates unchanged owned outputs and preserves later user edits', () => {
  withFixture(root => {
    assert.equal(runGovernance(root, 'adopt', '--apply').status, 0);
    modifyPolicy(root, 'Fixture-owned change.');
    assert.equal(runGovernance(root, 'adopt', '--apply').status, 0);
    assert.match(readFileSync(resolve(root, 'CLAUDE.md'), 'utf8'), /Fixture-owned change/);

    writeFileSync(resolve(root, 'CLAUDE.md'), 'locally customized adapter\n');
    modifyPolicy(root, 'A newer canonical change.');
    const result = runGovernance(root, 'adopt', '--apply');
    assert.equal(result.status, 2);
    assert.match(result.output, /conflicts: CLAUDE\.md/);
    assert.equal(readFileSync(resolve(root, 'CLAUDE.md'), 'utf8'), 'locally customized adapter\n');
  });
});

test('governance adoption deletes only unchanged retired outputs', () => {
  withFixture(root => {
    assert.equal(runGovernance(root, 'adopt', '--apply').status, 0);
    removePolicyTarget(root, 'AGENTS.md');
    assert.equal(runGovernance(root, 'adopt', '--apply').status, 0);
    assert.equal(existsSync(resolve(root, 'AGENTS.md')), false);
    assert.equal(
      readState(root).assets.some(asset => asset.target === 'AGENTS.md'),
      false,
    );
  });
});

test('render and adoption retire managed contract-loop hooks and preserve modified files', () => {
  const retiredTargets = [
    '.claude/settings.json',
    '.claude/hooks/contract-loop-gate.ts',
    '.codex/hooks.json',
    '.codex/hooks/contract-loop-gate.mjs',
    '.cursor/hooks.json',
    '.cursor/hooks/contract-loop-gate.mjs',
  ];
  for (const command of ['render', 'adopt']) {
    withFixture(root => {
      assert.equal(
        runGovernance(root, command, ...(command === 'adopt' ? ['--apply'] : [])).status,
        0,
      );
      const recordsPath = resolve(
        root,
        command === 'render'
          ? 'repo-agent-governance/managed-assets.json'
          : '.cabloy-agent-governance-state.json',
      );
      const records = JSON.parse(readFileSync(recordsPath, 'utf8'));
      const legacy = 'legacy contract-loop adapter\n';
      const sha256 = createHash('sha256').update(legacy).digest('hex');
      for (const target of retiredTargets) {
        const path = resolve(root, target);
        assert.equal(existsSync(path), false, target);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, legacy);
        records.assets.push({ target, sha256 });
      }
      writeFileSync(recordsPath, JSON.stringify(records));

      const customized = resolve(root, '.claude/settings.json');
      writeFileSync(customized, 'project-owned configuration\n');
      const result = runGovernance(root, command, ...(command === 'adopt' ? ['--apply'] : []));
      assert.equal(result.status, command === 'adopt' ? 2 : 0, result.output);
      for (const target of retiredTargets.slice(1)) {
        assert.equal(existsSync(resolve(root, target)), false, target);
      }
      assert.equal(readFileSync(customized, 'utf8'), 'project-owned configuration\n');
    });
  }
});

test('governance adoption preserves modified retired outputs', () => {
  withFixture(root => {
    assert.equal(runGovernance(root, 'adopt', '--apply').status, 0);
    writeFileSync(resolve(root, 'AGENTS.md'), 'locally customized retired adapter\n');
    removePolicyTarget(root, 'AGENTS.md');
    const result = runGovernance(root, 'adopt', '--apply');
    assert.equal(result.status, 2);
    assert.match(result.output, /conflicts: AGENTS\.md/);
    assert.equal(
      readFileSync(resolve(root, 'AGENTS.md'), 'utf8'),
      'locally customized retired adapter\n',
    );
  });
});

test('governance adoption preserves unmanaged siblings and rejects malformed state', () => {
  withFixture(root => {
    const siblingPath = resolve(root, '.claude/skills/project-local/SKILL.md');
    mkdirSync(dirname(siblingPath), { recursive: true });
    writeFileSync(siblingPath, 'project-local skill\n');
    assert.equal(runGovernance(root, 'adopt', '--apply').status, 0);
    assert.equal(readFileSync(siblingPath, 'utf8'), 'project-local skill\n');

    writeFileSync(
      resolve(root, '.cabloy-agent-governance-state.json'),
      '{"schemaVersion":1,"assets":[{"target":"../../outside","sha256":"bad"}]}\n',
    );
    const result = runGovernance(root, 'adopt', '--apply');
    assert.equal(result.status, 1);
    assert.match(result.output, /Unable to parse governance installer state/);
  });
});

test('governance adoption force-updates one explicitly named target', () => {
  withFixture(root => {
    writeFileSync(resolve(root, 'CLAUDE.md'), 'locally customized adapter\n');
    assert.equal(runGovernance(root, 'adopt', '--apply').status, 2);
    assert.equal(runGovernance(root, 'adopt', '--apply', '--force', 'CLAUDE.md').status, 0);
    assert.notEqual(
      readFileSync(resolve(root, 'CLAUDE.md'), 'utf8'),
      'locally customized adapter\n',
    );
  });
});

test('contract-loop analysis preserves forward and reverse guidance', () => {
  const resolution = resolveEdition(ROOT_DIR);
  assert.equal(resolution.kind, 'resolved');
  const forward = analyze(
    '/repo/vona/src/module/demo/src/controller/demo.ts',
    '@Api.field()',
    resolution.edition,
  );
  assert.equal(forward.forwardReason, 'Backend contract source may have changed.');
  assert.equal(forward.reverseReason, null);
  const reverse = analyze(
    '/repo/zova/src/suite/demo/modules/demo/src/.metadata/index.ts',
    '',
    resolution.edition,
  );
  assert.equal(reverse.forwardReason, null);
  assert.equal(
    reverse.reverseReason,
    'Frontend-owned resources or metadata may affect backend consumers.',
  );
  assert.match(buildMessages(reverse, resolution), /affected Zova SSR\/REST pairs/);
  assert.match(buildMessages(reverse, resolution), /npm run deps:vona/);
});

test('contract-loop recognizes supported vendor and suite source paths', () => {
  assert.equal(isCodeFile('/repo/zova/src/module-vendor/demo/src/bean/demo.ts'), true);
  assert.equal(
    isCodeFile('/repo/zova/src/suite-vendor/demo/modules/demo/src/component/demo.tsx'),
    true,
  );
  assert.equal(isCodeFile('/repo/vona/src/module/demo/src/service/demo.ts'), true);
  assert.equal(isCodeFile('/repo/repo-docs/ai/agent-governance.md'), false);
});
