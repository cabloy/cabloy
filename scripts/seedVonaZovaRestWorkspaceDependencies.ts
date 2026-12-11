import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function seedVonaZovaRestWorkspaceDependencies(vonaDir: string): boolean {
  const restDir = resolve(vonaDir, '.zova-rest');
  if (!existsSync(restDir)) return false;
  const pkgPath = resolve(vonaDir, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8')) as {
    dependencies?: Record<string, string>;
  };
  pkg.dependencies ??= {};
  let changed = false;
  for (const entry of readdirSync(restDir, { withFileTypes: true })) {
    // Like the Vona CLI's `*` glob, ignore hidden directories such as .zova-publish-*.
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const depName = `zova-rest-${entry.name}`;
    const depValue = 'workspace:^';
    if (pkg.dependencies[depName] === depValue) continue;
    pkg.dependencies[depName] = depValue;
    changed = true;
  }
  if (!changed) return false;
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  return true;
}
