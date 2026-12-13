import type { VonaApplication } from 'vona';

import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';

// This marker is written into the bundle root by the stock Zova SSR build.
const marker = '.zova-static-client-v1';

export function getSsrBundleDir(app: VonaApplication, moduleName: string, bundlePath: string) {
  return app.util.getAssetPathPhysical(moduleName, 'site', path.join(bundlePath, ''));
}

export async function lookupSsrClientFile(bundleDir: string, filename: string) {
  try {
    if ((await readFile(path.join(bundleDir, marker), 'utf8')) !== 'client\n') return;
  } catch {
    return;
  }
  try {
    const bundleRoot = await realpath(bundleDir);
    const clientDir = path.join(bundleRoot, 'client');
    const candidate = path.resolve(clientDir, filename || 'index.html');
    if (!isInside(clientDir, candidate)) return {};
    const file = await realpath(candidate);
    if (!isInside(clientDir, file) || !(await stat(file)).isFile()) return {};
    return { file };
  } catch {
    return {};
  }
}

function isInside(dir: string, file: string) {
  const relative = path.relative(dir, file);
  return (
    relative &&
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}
