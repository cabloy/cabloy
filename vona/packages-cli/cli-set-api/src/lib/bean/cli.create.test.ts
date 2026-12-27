import type { NameMeta } from '@cabloy/cli';
import type { IModuleInfo } from '@cabloy/module-info';

import { BeanCliBase } from '@cabloy/cli';
import fs from 'node:fs';
import path from 'node:path';

import { assertSafeTestName } from '../resourceName.ts';
import { __ThisSetName__ } from '../this.ts';

declare module '@cabloy/cli' {
  interface ICommandArgv {
    module: string;
    moduleInfo: IModuleInfo;
    name: string;
    nameCapitalize: string;
    nameMeta: NameMeta;
  }
}

export class CliCreateTest extends BeanCliBase {
  async execute() {
    const { argv } = this.context;
    assertSafeTestName(argv.name);
    // super
    await super.execute();
    const nameMeta = this.helper.parseNameMeta(argv.name, ['test']);
    // module name/info
    const moduleName = argv.module;
    argv.moduleInfo = this.helper.parseModuleInfoCanonical(moduleName);
    const _module = this.helper.findModuleCanonical(moduleName);
    // target dir
    const targetDir = await this.helper.ensureDir(_module.root);
    // name
    argv.nameMeta = nameMeta;
    argv.name = nameMeta.short;
    argv.nameCapitalize = this.helper.firstCharToUpperCase(argv.name);
    // directory
    const testDir = path.join(targetDir, 'test', nameMeta.directory);
    const testFile = path.join(testDir, `${argv.name}.test.ts`);
    if (fs.existsSync(testFile)) {
      throw new Error(`test exists: ${testFile}`);
    }
    await this.helper.ensureDir(testDir);
    // render boilerplate
    await this.template.renderBoilerplateAndSnippets({
      targetDir: testDir,
      setName: __ThisSetName__,
      snippetsPath: null,
      boilerplatePath: 'create/test/boilerplate',
    });
  }
}
