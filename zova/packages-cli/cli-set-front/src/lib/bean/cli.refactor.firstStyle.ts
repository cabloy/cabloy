import type { NameMeta } from '@cabloy/cli';
import type { IModuleInfo } from '@cabloy/module-info';

import { BeanCliBase } from '@cabloy/cli';
import fs from 'node:fs';
import path from 'node:path';

import { assertSafeComponentOrPageName } from '../common/inputValidation.ts';
import { __ThisSetName__ } from '../this.ts';

declare module '@cabloy/cli' {
  interface ICommandArgv {
    module: string;
    moduleInfo: IModuleInfo;
    componentName: string;
    styleName: string;
    styleNameCapitalize: string;
    styleClassName: string;
    controllerClassName: string;
    nameMeta: NameMeta;
  }
}

export class CliRefactorFirstStyle extends BeanCliBase {
  async execute() {
    const { argv } = this.context;
    const componentName = argv.componentName;
    assertSafeComponentOrPageName(componentName, 'component name');
    // super
    await super.execute();
    // module name/info
    const moduleName = argv.module;
    argv.moduleInfo = this.helper.parseModuleInfoCanonical(moduleName);
    const _module = this.helper.findModuleCanonical(moduleName);
    // target dir
    const targetDir = await this.helper.ensureDir(_module.root);
    // nameMeta
    argv.nameMeta = this.helper.parseNameMeta(componentName, ['component', 'page']);
    argv.styleName = 'style';
    argv.styleNameCapitalize = this.helper.firstCharToUpperCase(argv.styleName);
    argv.styleClassName = `Style${argv.nameMeta.directory === 'page' ? 'Page' : ''}${argv.nameMeta.shortCapitalize}`;
    argv.controllerClassName = `Controller${argv.nameMeta.directory === 'page' ? 'Page' : ''}${argv.nameMeta.shortCapitalize}`;
    // directory
    const componentDir = path.join(targetDir, 'src', argv.nameMeta.original);
    if (!fs.existsSync(componentDir)) {
      throw new Error(`component not exists: ${componentDir}`);
    }
    const styleFile = path.join(componentDir, `${argv.styleName}.ts`);
    if (fs.existsSync(styleFile)) {
      throw new Error(`style exists: ${styleFile}`);
    }
    // render file must exists
    const renderFile = path.join(componentDir, 'render.tsx');
    if (!fs.existsSync(renderFile)) {
      await this.helper.invokeCli(
        [':refactor:firstRender', argv.componentName, `--module=${moduleName}`],
        {
          cwd: argv.projectPath,
        },
      );
    }
    // render boilerplate
    await this.template.renderBoilerplateAndSnippets({
      targetDir: componentDir,
      setName: __ThisSetName__,
      snippetsPath: null,
      boilerplatePath: 'refactor/firstStyle/boilerplate',
    });
    // tools.metadata
    if (!argv.nometadata) {
      await this.helper.invokeCli([':tools:metadata', moduleName], { cwd: argv.projectPath });
    }
  }
}
