import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { seedVonaZovaRestWorkspaceDependencies } from './seedVonaZovaRestWorkspaceDependencies.ts';

test('seeds visible REST bundles without adding or changing publication backups', () => {
  const vonaDir = mkdtempSync(join(tmpdir(), 'cabloy-rest-bootstrap-'));
  const pkgPath = join(vonaDir, 'package.json');
  const restDir = join(vonaDir, '.zova-rest');
  const previous = join(restDir, '.zova-publish-test', 'previous');
  const backupPkgPath = join(previous, 'package.json');
  const backupPkg = '{"name":"zova-rest-cabloy-basic-web"}\n';
  try {
    writeFileSync(pkgPath, '{"dependencies":{"vona":"workspace:^"}}\n');
    mkdirSync(join(restDir, 'cabloy-basic-web'), { recursive: true });
    mkdirSync(previous, { recursive: true });
    mkdirSync(join(restDir, '.other-hidden'));
    writeFileSync(join(restDir, 'README.md'), 'REST bundles\n');
    writeFileSync(backupPkgPath, backupPkg);

    assert.equal(seedVonaZovaRestWorkspaceDependencies(vonaDir), true);
    assert.deepEqual(JSON.parse(readFileSync(pkgPath, 'utf-8')).dependencies, {
      'vona': 'workspace:^',
      'zova-rest-cabloy-basic-web': 'workspace:^',
    });
    assert.equal(readFileSync(backupPkgPath, 'utf-8'), backupPkg);
    assert.equal(seedVonaZovaRestWorkspaceDependencies(vonaDir), false);
  } finally {
    rmSync(vonaDir, { recursive: true, force: true });
  }
});
