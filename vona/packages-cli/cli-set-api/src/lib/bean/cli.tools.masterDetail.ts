import type { IModule, IModuleInfo } from '@cabloy/module-info';

import { BeanCliBase } from '@cabloy/cli';
import { evaluateSimple } from '@cabloy/utils';
import fs from 'node:fs';
import path from 'node:path';

import { mergeMetaIndex } from '../mergeMetaIndex.ts';
import { assertCanonicalIdentifier, assertCanonicalResourceName } from '../resourceName.ts';
import { __ThisSetName__ } from '../this.ts';

type DetailMode = 'aggregate' | 'standalone';
type MasterDtoScene = 'Create' | 'Update' | 'View';
type LocaleName = 'en-us' | 'zh-cn';

declare module '@cabloy/cli' {
  interface ICommandArgv {
    module: string;
    moduleInfo: IModuleInfo;
    _module: IModule;
    resourceName: string;
    resourceNameCapitalize: string;
    detailModule: string;
    detailModuleInfo: IModuleInfo;
    _detailModule?: IModule;
    detailResourceName: string;
    detailResourceNameCapitalize: string;
    relationName: string;
    relationNameCapitalize: string;
    fk: string;
    detailMode: DetailMode;
    detailPackageName: string;
    detailModuleCapitalize: string;
    detailDtoBaseName: string;
    detailDtoMutateName: string;
    detailDtoViewName: string;
    detailDtoResItemName: string;
    detailFieldPrivateName: string;
    detailDialogTitleCapitalize: string;
    createdDetailModule?: boolean;
    createdDetailResource?: boolean;
    restAdminNpm: string;
    detailsModuleName: string;
    detailCrudCommand: string;
  }
}

export class CliToolsMasterDetail extends BeanCliBase {
  async execute() {
    const { argv } = this.context;
    assertCanonicalResourceName(argv.resourceName);
    assertCanonicalResourceName(argv.detailResourceName);
    if (argv.relationName) assertCanonicalIdentifier(argv.relationName, 'relation name');
    if (argv.fk) assertCanonicalIdentifier(argv.fk, 'foreign key name');
    await super.execute();
    this._prepareArgv();
    await this._ensureDetailModule();
    await this._ensureDetailResourceShape();
    await this._patchDetailModule();
    await this._renderMasterDetailDtos();
    await this._patchMasterModule();
    await this._refreshMetadata();
    await this._reportMcpFollowUp();
  }

  private _prepareArgv() {
    const { argv } = this.context;
    assertCanonicalResourceName(argv.resourceName);
    assertCanonicalResourceName(argv.detailResourceName);
    argv.detailMode = (argv.detailMode || 'aggregate') as DetailMode;
    if (argv.detailMode !== 'aggregate' && argv.detailMode !== 'standalone') {
      throw new Error(`mode is not valid: ${argv.detailMode}`);
    }
    argv.moduleInfo = this.helper.parseModuleInfoCanonical(argv.module, 'master module');
    const _module = this.helper.findModuleCanonical(argv.module, 'master module');
    argv._module = _module;
    argv.resourceNameCapitalize = this.helper.firstCharToUpperCase(argv.resourceName);

    argv.detailModuleInfo = this.helper.parseModuleInfoCanonical(
      argv.detailModule,
      'detail module',
    );
    argv._detailModule = this.helper.findModule(argv.detailModule);
    argv.detailResourceNameCapitalize = this.helper.firstCharToUpperCase(argv.detailResourceName);
    argv.relationName = argv.relationName || `${argv.detailResourceName}s`;
    assertCanonicalIdentifier(argv.relationName, 'relation name');
    argv.relationNameCapitalize = this.helper.firstCharToUpperCase(argv.relationName);
    argv.fk = argv.fk || `${argv.resourceName}Id`;
    assertCanonicalIdentifier(argv.fk, 'foreign key name');
    argv.detailPackageName = `vona-module-${argv.detailModuleInfo.relativeName}`;
    argv.detailModuleCapitalize = this.helper.stringToCapitalize(
      argv.detailModuleInfo.relativeName,
      '-',
    );
    argv.detailDtoBaseName = `detail${argv.detailResourceNameCapitalize}Base`;
    argv.detailDtoMutateName = `detail${argv.detailResourceNameCapitalize}Mutate`;
    argv.detailDtoViewName = `detail${argv.detailResourceNameCapitalize}View`;
    argv.detailDtoResItemName = `detail${argv.detailResourceNameCapitalize}ResItem`;
    argv.detailFieldPrivateName = `_${argv.relationName}`;
    argv.detailDialogTitleCapitalize = argv.detailModuleCapitalize;
    const editionName = fs.existsSync(path.join(argv.projectPath, '__CABLOY_START__'))
      ? 'start'
      : 'basic';
    argv.restAdminNpm = `zova-rest-cabloy-${editionName}-admin`;
    argv.detailsModuleName = `${editionName}-details`;
    argv.detailCrudCommand = `:tools:crud${this._capitalize(editionName)}`;
  }

  private async _ensureDetailModule() {
    const { argv } = this.context;
    if (argv._detailModule) return;
    const args = [':create:module', argv.detailModule, '--nometadata'];
    if (argv._module.suite) {
      args.push(`--suite=${argv._module.suite}`);
    }
    await this.helper.invokeCli(args, { cwd: argv.projectPath });
    argv.createdDetailModule = true;
    argv._detailModule = this.helper.findModule(argv.detailModule);
    if (!argv._detailModule) {
      const root = this._resolveCreatedDetailModuleRoot();
      argv._detailModule = {
        name: argv.detailModuleInfo.relativeName,
        info: argv.detailModuleInfo,
        root,
        pkg: path.join(root, 'package.json'),
        package: await this.helper.loadJSONFile(path.join(root, 'package.json')),
        suite: argv._module.suite,
      } as IModule;
    }
  }

  private async _ensureDetailResourceShape() {
    const { argv } = this.context;
    const { hasCoreDetailFiles, hasStandaloneSurface } = this._detailModuleShape();

    if (!hasCoreDetailFiles) {
      await this._createDetailCoreResource();
      argv.createdDetailResource = true;
    }

    if (argv.detailMode === 'aggregate') {
      this._handleAggregateDetailMode(hasStandaloneSurface);
      return;
    }

    this._handleStandaloneDetailMode();
  }

  private async _patchDetailModule() {
    await this._runSequential(this._detailPatchTasks());
  }

  private async _patchDetailEntity() {
    const { argv } = this.context;
    await this._patchFileContent({
      fileName: this._detailPaths().entity,
      existsNeedle: `${argv.fk}: TableIdentity;`,
      patch: (content, fileName) => {
        content = this._patchDetailEntityImport(content);
        return this._patchDetailEntityField(content, fileName);
      },
    });
  }

  private _patchDetailEntityImport(content: string) {
    if (!content.includes("import type { TableIdentity } from 'table-identity';")) {
      content = `import type { TableIdentity } from 'table-identity';\n${content}`;
    }
    return content;
  }

  private _patchDetailEntityField(content: string, fileName: string) {
    const { argv } = this.context;
    const marker = `export class Entity${argv.detailResourceNameCapitalize} extends EntityBase {\n`;
    if (!content.includes(marker)) {
      throw new Error(`detail entity is not in the expected shape: ${fileName}`);
    }
    const fieldCode = `  @Api.field(v.required(), ZovaRender.visible(false))\n  ${argv.fk}: TableIdentity;\n\n`;
    return content.replace(marker, `${marker}${fieldCode}`);
  }

  private async _patchDetailMetaVersion() {
    const { argv } = this.context;
    await this._patchFileByMarker({
      fileName: this._detailPaths().metaVersion,
      existsNeedle: `entity${argv.detailResourceNameCapitalize}.${argv.fk}`,
      marker: '        table.basicFields();\n',
      line: this._detailMetaVersionLine(),
      shapeName: 'detail meta.version',
    });
  }

  private async _patchDetailMetaIndex() {
    const { argv } = this.context;
    const fileName = this._detailPaths().metaIndex;
    const content = this._readFile(fileName);
    const table = this.helper.combineModuleNameAndResource(
      argv.detailModuleInfo.relativeName,
      argv.detailResourceName,
    );
    const updated = mergeMetaIndex(content, table, argv.fk);
    if (updated !== content) await this._saveFile(fileName, updated);
  }

  private async _patchStandaloneDetailWriteColumns() {
    const { argv } = this.context;
    if (argv.detailCrudCommand !== ':tools:crudStart' || argv.detailMode !== 'standalone') return;
    for (const scene of ['Create', 'Update']) {
      const fileName = path.join(
        this._detailPaths().dtoDir,
        `${argv.detailResourceName}${scene}.tsx`,
      );
      const content = this._readFile(fileName);
      const columns = "columns: ['name', 'description']";
      if (content.includes(columns)) {
        await this._saveFile(
          fileName,
          content.replace(columns, `columns: ['name', 'description', '${argv.fk}']`),
        );
      }
    }
  }

  private _detailMetaVersionLine() {
    const { argv } = this.context;
    return `        table.tableIdentity(entity${argv.detailResourceNameCapitalize}.${argv.fk}).comment(entity${argv.detailResourceNameCapitalize}.$comment.${argv.fk});\n`;
  }

  private async _patchFileByMarker({
    fileName,
    existsNeedle,
    marker,
    line,
    shapeName,
  }: {
    fileName: string;
    existsNeedle: string;
    marker: string;
    line: string;
    shapeName: string;
  }) {
    let content = this._readFile(fileName);
    if (content.includes(existsNeedle)) return;
    if (!content.includes(marker)) {
      throw new Error(`${shapeName} is not in the expected shape: ${fileName}`);
    }
    content = content.replace(marker, `${marker}${line}`);
    await this._saveFile(fileName, content);
  }

  private async _patchFileContent({
    fileName,
    existsNeedle,
    patch,
  }: {
    fileName: string;
    existsNeedle: string;
    patch: (content: string, fileName: string) => string;
  }) {
    let content = this._readFile(fileName);
    if (content.includes(existsNeedle)) return;
    content = patch(content, fileName);
    await this._saveFile(fileName, content);
  }

  private async _renderMasterDetailDtos() {
    await this.helper.ensureDir(this._masterPaths().dtoDir);
    for (const [dtoBaseName, templateBaseName] of this._detailDtoTemplates()) {
      await this._renderMasterDetailDtoFile(dtoBaseName, templateBaseName);
    }
  }

  private async _patchMasterModule() {
    await this._runSequential(this._masterPatchTasks());
  }

  private _detailPatchTasks(): Array<() => Promise<void>> {
    return [
      () => this._patchDetailEntity(),
      () => this._patchDetailMetaVersion(),
      () => this._patchDetailMetaIndex(),
      () => this._patchStandaloneDetailWriteColumns(),
    ];
  }

  private _masterPatchTasks(): Array<() => Promise<void>> {
    return [
      () => this._patchMasterModel(),
      () => this._patchMasterService(),
      ...this._masterDtoScenes().map(scene => () => this._patchMasterDto(scene)),
      ...this._masterLocales().map(locale => () => this._patchMasterLocale(locale)),
    ];
  }

  private async _runSequential(tasks: Array<() => Promise<void>>) {
    for (const task of tasks) {
      await task();
    }
  }

  private async _patchMasterModel() {
    const { argv } = this.context;
    const fileName = this._masterPaths().model;
    let content = this._readFile(fileName);
    if (content.includes(`${argv.relationName}: $relation.hasMany(`)) return;
    content = this._patchMasterModelImport(content, fileName);
    content = this._patchMasterModelRelations(content, fileName);
    await this._saveFile(fileName, content);
  }

  private async _patchMasterService() {
    const { argv } = this.context;
    const fileName = this._masterPaths().service;
    const original = this._readFile(fileName);
    let content = original;
    if (!content.includes(`include: { ${argv.relationName}: true }`)) {
      for (const [search, replacement] of this._masterServiceIncludeReplacements()) {
        content = this._replaceStrict(content, search, replacement, fileName);
      }
    }
    if (this._usesScopeOwners()) {
      content = this._patchMasterServiceOwners(content, fileName);
    }
    if (content !== original) await this._saveFile(fileName, content);
  }

  private _hasScopeOwnerFields(moduleRoot: string, resourceName: string) {
    const fileName = path.join(moduleRoot, 'src/entity', `${resourceName}.tsx`);
    const content = this._readFile(fileName);
    return (
      /\bdepartmentId\s*:\s*TableIdentity\s*\|\s*null\s*;/.test(content) &&
      /\buserIdOwner\s*:\s*TableIdentity\s*;/.test(content)
    );
  }

  private _usesScopeOwners() {
    const { argv } = this.context;
    return (
      argv.detailCrudCommand === ':tools:crudStart' &&
      this._hasScopeOwnerFields(argv._module.root, argv.resourceName) &&
      this._hasScopeOwnerFields(argv._detailModule!.root, argv.detailResourceName)
    );
  }

  private _patchMasterServiceOwners(content: string, fileName: string) {
    const { argv } = this.context;
    const helperName = `_prepare${argv.relationNameCapitalize}Owners`;
    if (content.includes(`  private ${helperName}<`)) return content;
    const ownerType = `Partial<Pick<Entity${argv.resourceNameCapitalize}, 'departmentId' | 'userIdOwner'>>`;
    const createArg = `${argv.resourceName}: Dto${argv.resourceNameCapitalize}Create`;
    const ownedCreateArg = new RegExp(
      `${argv.resourceName}:\\s*Dto${argv.resourceNameCapitalize}Create\\s*&\\s*Partial<\\s*Pick<\\s*Entity${argv.resourceNameCapitalize},\\s*'departmentId'\\s*\\|\\s*'userIdOwner'\\s*>,?\\s*>`,
    );
    if (!ownedCreateArg.test(content)) {
      content = this._replaceStrict(content, createArg, `${createArg} & ${ownerType}`, fileName);
    }
    const insert = `    return await this.scope.model.${argv.resourceName}.insert(${argv.resourceName}, { include: { ${argv.relationName}: true } });`;
    content = this._replaceStrict(
      content,
      insert,
      `    ${argv.resourceName} = {
      ...${argv.resourceName},
      ${argv.relationName}: this.${helperName}(${argv.resourceName}.${argv.relationName}, ${argv.resourceName}),
    };
${insert}`,
      fileName,
    );
    const update = `    return await this.scope.model.${argv.resourceName}.updateById(id, ${argv.resourceName}, {`;
    content = this._replaceStrict(
      content,
      update,
      `    if (${argv.resourceName}.${argv.relationName}?.length) {
      const data = await this.scope.model.${argv.resourceName}.getById(id);
      if (!data) return;
      ${argv.resourceName} = {
        ...${argv.resourceName},
        ${argv.relationName}: this.${helperName}(${argv.resourceName}.${argv.relationName}, data),
      };
    }
${update}`,
      fileName,
    );
    const classEnd = content.lastIndexOf('\n}');
    if (classEnd === -1)
      throw new Error(`master service is not in the expected shape: ${fileName}`);
    const helper = `

  private ${helperName}<T extends object>(
    items: T[] | undefined,
    owners: ${ownerType},
  ): T[] | undefined {
    if (!items?.length) return items;
    if (owners.departmentId === undefined || owners.userIdOwner === undefined || owners.userIdOwner === null) {
      this.app.throw(500, '${argv.resourceNameCapitalize} scope owner values are unavailable');
    }
    return items.map(item => ({
      ...item,
      departmentId: owners.departmentId,
      userIdOwner: owners.userIdOwner,
    }));
  }`;
    return content.slice(0, classEnd) + helper + content.slice(classEnd);
  }

  private _patchMasterModelImport(content: string, fileName: string) {
    if (content.includes("import { $relation, BeanModelBase, Model } from 'vona-module-a-orm';")) {
      return content;
    }
    return this._replaceStrict(
      content,
      "import { BeanModelBase, Model } from 'vona-module-a-orm';",
      "import { $relation, BeanModelBase, Model } from 'vona-module-a-orm';",
      fileName,
    );
  }

  private _patchMasterModelRelations(content: string, fileName: string) {
    const relationsBlockMarker = '  relations: {\n';
    if (content.includes(relationsBlockMarker)) {
      return content.replace(
        relationsBlockMarker,
        `${relationsBlockMarker}${this._masterModelRelationCode()}`,
      );
    }
    return this._patchMasterModelDecorator(content, fileName);
  }

  private _patchMasterModelDecorator(content: string, fileName: string) {
    const { argv } = this.context;
    const marker = `@Model<IModelOptions${argv.resourceNameCapitalize}>({ entity: Entity${argv.resourceNameCapitalize} })`;
    if (!content.includes(marker)) {
      throw new Error(`master model is not in the expected shape: ${fileName}`);
    }
    return content.replace(
      marker,
      `@Model<IModelOptions${argv.resourceNameCapitalize}>({\n  entity: Entity${argv.resourceNameCapitalize},\n  relations: {\n${this._masterModelRelationCode()}  },\n})`,
    );
  }

  private _masterModelRelationCode() {
    const { argv } = this.context;
    return `    ${argv.relationName}: $relation.hasMany('${argv.detailModuleInfo.relativeName}:${argv.detailResourceName}', '${argv.fk}', {\n      columns: ['id', 'name', 'description'],\n    }),\n`;
  }

  private _masterServiceIncludeReplacements() {
    const { argv } = this.context;
    return [
      [
        `    return await this.scope.model.${argv.resourceName}.insert(${argv.resourceName});`,
        `    return await this.scope.model.${argv.resourceName}.insert(${argv.resourceName}, { include: { ${argv.relationName}: true } });`,
      ],
      [
        `    return await this.scope.model.${argv.resourceName}.getById(id);`,
        `    return await this.scope.model.${argv.resourceName}.getById(id, { include: { ${argv.relationName}: true } });`,
      ],
      [
        `    return await this.scope.model.${argv.resourceName}.updateById(id, ${argv.resourceName});`,
        `    return await this.scope.model.${argv.resourceName}.updateById(id, ${argv.resourceName}, {\n      include: { ${argv.relationName}: true },\n    });`,
      ],
      [
        `    return await this.scope.model.${argv.resourceName}.deleteById(id);`,
        `    return await this.scope.model.${argv.resourceName}.deleteById(id, { include: { ${argv.relationName}: true } });`,
      ],
    ] as const;
  }

  private async _patchMasterDto(scene: MasterDtoScene) {
    const { argv } = this.context;
    const fileName = path.join(argv._module.root, 'src/dto', `${argv.resourceName}${scene}.tsx`);
    let content = this._readFile(fileName);
    const detailDtoResItemCapitalize = this._detailDtoResItemCapitalize();
    const detailDtoClassCapitalize = this._detailDtoClassCapitalize(scene);

    if (content.includes(`${argv.detailFieldPrivateName}?: Dto${detailDtoResItemCapitalize}[];`)) {
      return;
    }

    content = this._patchMasterDtoImports(
      content,
      fileName,
      scene,
      detailDtoClassCapitalize,
      detailDtoResItemCapitalize,
    );
    content = this._patchMasterDtoFields(content, fileName, scene);
    content = this._patchMasterDtoClass(
      content,
      fileName,
      scene,
      detailDtoClassCapitalize,
      detailDtoResItemCapitalize,
    );
    await this._saveFile(fileName, content);
  }

  private async _patchMasterLocale(locale: LocaleName) {
    const fileName = path.join(this._masterPaths().localeDir, `${locale}.ts`);
    let content = this._readFile(fileName);
    content = this._patchLocaleAdditions(content, this._masterLocaleAdditions(locale));
    await this._saveFile(fileName, content);
  }

  private async _refreshMetadata() {
    const { argv } = this.context;
    for (const moduleName of this._metadataModules()) {
      await this.helper.invokeCli([':tools:metadata', moduleName], {
        cwd: argv.projectPath,
      });
    }
  }

  private _patchLocaleAdditions(content: string, additions: string[]) {
    for (const addition of additions) {
      const key = this._localeAdditionKey(addition);
      if (content.includes(`${key}:`)) continue;
      content = content.replace('};\n', `  ${addition},\n};\n`);
    }
    return content;
  }

  private _localeAdditionKey(addition: string) {
    return addition.split(':')[0];
  }

  private _metadataModules() {
    const { argv } = this.context;
    return [argv.detailModule, argv.module] as const;
  }

  private async _renderMasterDetailDtoFile(dtoBaseName: string, templateBaseName: string) {
    const targetFile = path.join(this._masterPaths().dtoDir, `${dtoBaseName}.tsx`);
    if (fs.existsSync(targetFile)) return;
    const templateFile = this.template.resolveTemplatePath(
      __ThisSetName__,
      `tools/masterDetail/boilerplate/dto/${templateBaseName}`,
    );
    const templateContent = fs.readFileSync(templateFile).toString('utf8');
    const renderedContent = await this.template.renderContent({ content: templateContent });
    await this._saveFile(targetFile, renderedContent);
  }

  private _patchMasterDtoImports(
    content: string,
    fileName: string,
    scene: MasterDtoScene,
    detailDtoClassCapitalize: string,
    detailDtoResItemCapitalize: string,
  ) {
    const { argv } = this.context;
    if (!content.includes("import { $makeMetadata, Api, v } from 'vona-module-a-openapiutils';")) {
      content = this._replaceStrict(
        content,
        "import { $Dto } from 'vona-module-a-orm';",
        "import { $makeMetadata, Api, v } from 'vona-module-a-openapiutils';\nimport { $Dto } from 'vona-module-a-orm';",
        fileName,
      );
    }
    if (!content.includes("import { $locale } from '../.metadata/locales.ts';")) {
      content = this._replaceStrict(
        content,
        `import { ZovaRender } from '${argv.restAdminNpm}';\n`,
        `import { ZovaRender } from '${argv.restAdminNpm}';\n\nimport { $locale } from '../.metadata/locales.ts';\n`,
        fileName,
      );
    }
    const importMarker = `import { Model${argv.resourceNameCapitalize} } from '../model/${argv.resourceName}.ts';\n`;
    if (!content.includes(`import { Dto${detailDtoClassCapitalize} } from './`)) {
      content = this._replaceStrict(
        content,
        importMarker,
        `${importMarker}${this._masterDtoDetailImports(scene, detailDtoClassCapitalize, detailDtoResItemCapitalize)}`,
        fileName,
      );
    }
    return content;
  }

  private _patchMasterDtoFields(content: string, fileName: string, scene: MasterDtoScene) {
    const fieldCode = this._masterDtoFieldCode(scene);
    if (content.includes('  fields: {\n')) {
      return content.replace('  fields: {\n', `  fields: {\n${fieldCode}`);
    }
    const decoratorMarker = '  ],\n})';
    if (!content.includes(decoratorMarker)) {
      throw new Error(`master dto decorator is not in the expected shape: ${fileName}`);
    }
    return content.replace(decoratorMarker, `  ],\n  fields: {\n${fieldCode}  },\n})`);
  }

  private _patchMasterDtoClass(
    content: string,
    fileName: string,
    scene: MasterDtoScene,
    detailDtoClassCapitalize: string,
    detailDtoResItemCapitalize: string,
  ) {
    const { argv } = this.context;
    const kind = scene === 'Create' ? 'create' : scene === 'Update' ? 'update' : 'get';
    const projected = new RegExp(
      `export class Dto${argv.resourceNameCapitalize}${scene} extends \\$Dto\\.${kind}\\(\\(\\) => Model${argv.resourceNameCapitalize},\\s*\\{\\s*columns: \\['name', 'description'\\],?\\s*\\},?\\s*\\) \\{\\}`,
    );
    const bare = this._masterDtoClassReplaceSource(scene);
    const source = scene !== 'View' ? (content.match(projected)?.[0] ?? bare) : bare;
    if (!content.includes(source)) {
      throw new Error(`master dto class is not in the expected generated shape: ${fileName}`);
    }
    const writeColumns = scene !== 'View' && (source !== bare || this._usesScopeOwners());
    return content.replace(
      source,
      this._masterDtoClassReplaceTarget(
        scene,
        detailDtoClassCapitalize,
        detailDtoResItemCapitalize,
        writeColumns,
      ),
    );
  }

  private _masterDtoDetailImports(
    scene: MasterDtoScene,
    detailDtoClassCapitalize: string,
    detailDtoResItemCapitalize: string,
  ) {
    const { argv } = this.context;
    return `import { Dto${detailDtoClassCapitalize} } from './${scene === 'View' ? argv.detailDtoViewName : argv.detailDtoMutateName}.tsx';\nimport { Dto${detailDtoResItemCapitalize} } from './${argv.detailDtoResItemName}.tsx';\n`;
  }

  private _masterDtoFieldCode(scene: MasterDtoScene) {
    const { argv } = this.context;
    return `    ${argv.relationName}: $makeMetadata(\n      v.title($locale('${argv.relationNameCapitalize}')),\n      ZovaRender.order(5),\n      ZovaRender.field('${argv.detailsModuleName}:formFieldDetails'),\n${scene === 'Create' ? '      v.optional(),\n' : ''}    ),\n`;
  }

  private _masterDtoClassReplaceSource(scene: MasterDtoScene) {
    const { argv } = this.context;
    const kind = scene === 'Create' ? 'create' : scene === 'Update' ? 'update' : 'get';
    return `export class Dto${argv.resourceNameCapitalize}${scene} extends $Dto.${kind}(() => Model${argv.resourceNameCapitalize}) {}`;
  }

  private _masterDtoClassReplaceTarget(
    scene: MasterDtoScene,
    detailDtoClassCapitalize: string,
    detailDtoResItemCapitalize: string,
    writeColumns: boolean,
  ) {
    const { argv } = this.context;
    const kind = scene === 'Create' ? 'create' : scene === 'Update' ? 'update' : 'get';
    const columns = writeColumns ? "  columns: ['name', 'description'],\n" : '';
    return `export class Dto${argv.resourceNameCapitalize}${scene} extends $Dto.${kind}(() => Model${argv.resourceNameCapitalize}, {\n${columns}  include: { ${argv.relationName}: { dtoClass: Dto${detailDtoClassCapitalize} } },\n}) {\n  @Api.field(ZovaRender.visible(false), v.optional(), v.array(Dto${detailDtoResItemCapitalize}))\n  ${argv.detailFieldPrivateName}?: Dto${detailDtoResItemCapitalize}[];\n}`;
  }

  private _detailDtoClassCapitalize(scene: MasterDtoScene) {
    const { argv } = this.context;
    return scene === 'View'
      ? this._capitalize(argv.detailDtoViewName)
      : this._capitalize(argv.detailDtoMutateName);
  }

  private _masterLocaleAdditions(locale: LocaleName) {
    const { argv } = this.context;
    if (locale === 'en-us') {
      return [
        `${argv.relationNameCapitalize}: '${this._titleize(argv.relationName)}'`,
        `Add${argv.detailDialogTitleCapitalize}: 'Add ${this._titleize(argv.detailModuleInfo.relativeName)}'`,
        `Edit${argv.detailDialogTitleCapitalize}: 'Edit ${this._titleize(argv.detailModuleInfo.relativeName)}'`,
        `View${argv.detailDialogTitleCapitalize}: 'View ${this._titleize(argv.detailModuleInfo.relativeName)}'`,
      ];
    }
    return [
      `${argv.relationNameCapitalize}: '明细'`,
      `Add${argv.detailDialogTitleCapitalize}: '添加明细'`,
      `Edit${argv.detailDialogTitleCapitalize}: '编辑明细'`,
      `View${argv.detailDialogTitleCapitalize}: '查看明细'`,
    ];
  }

  private async _createDetailCoreResource() {
    const { argv } = this.context;
    const existingLocaleKeys = new Map<LocaleName, Set<string>>();
    if (argv.detailMode === 'aggregate') {
      for (const locale of this._masterLocales()) {
        const fileName = path.join(this._detailPaths().localeDir, `${locale}.ts`);
        const content = fs.existsSync(fileName) ? this._readFile(fileName) : 'export default {};';
        const values = evaluateSimple(content.replace('export default', '').replace(';', ''));
        existingLocaleKeys.set(locale, new Set(Object.keys(values)));
      }
    }
    await this.helper.invokeCli(
      [
        argv.detailCrudCommand,
        argv.detailResourceName,
        `--module=${argv.detailModule}`,
        '--nometadata',
      ],
      { cwd: argv.projectPath },
    );
    if (argv.detailMode === 'aggregate') {
      await this._removeGeneratedDetailMcpDescriptions(existingLocaleKeys);
    }
  }

  private async _removeGeneratedDetailMcpDescriptions(
    existingLocaleKeys: Map<LocaleName, Set<string>>,
  ) {
    const resource = this.context.argv.detailResourceNameCapitalize;
    const keys = new Set(
      ['Create', 'Select', 'Group', 'Aggregate', 'View', 'Update', 'Delete', 'DeleteBulk'].map(
        action => `${resource}${action}Description`,
      ),
    );
    for (const [locale, existingKeys] of existingLocaleKeys) {
      const fileName = path.join(this._detailPaths().localeDir, `${locale}.ts`);
      const content = this._readFile(fileName);
      const updated = content.replace(
        /^[ \t]*\/\/ TODO\(mcp-description\): (\w+) - refine using the actual Action, DTO and Service behavior\.\r?\n[ \t]*(\w+):\s*'(?:\\.|[^'\\])*',\r?\n/gm,
        (entry, markerKey: string, key: string) => {
          return markerKey === key && keys.has(key) && !existingKeys.has(key) ? '' : entry;
        },
      );
      if (updated !== content) await this._saveFile(fileName, updated);
    }
  }

  private async _reportMcpFollowUp() {
    const { argv } = this.context;
    const detail = `${argv.detailModule}:${argv.detailResourceName}`;
    const modeMessage =
      argv.detailMode === 'aggregate'
        ? `${detail} has no standalone MCP Actions; the earlier child CRUD description reminder does not apply to removed Actions.`
        : `Review retained standalone MCP Actions for ${detail}, including the ${argv.fk} ownership context and bulk delete.`;
    await this.console.log(
      `Final MCP description follow-up (${argv.detailMode}): ${modeMessage} Review already MCP-enabled parent Actions for ${argv.module}:${argv.resourceName}, especially create/view/update/delete affected by ${argv.relationName}. After implementing business behavior, inspect the actual Action, DTO and Service and refine descriptions in every locale. Review ancestor Actions only where their actual DTO/Service path exposes the changed nested contract. Recheck readOnly; do not assume deleteBulk has the single-delete relation behavior. Preserve authored text and existing MCP opt-in decisions; resolve only completed TODO(mcp-description) entries and report unresolved descriptions as unfinished.`,
    );
  }

  private _handleAggregateDetailMode(hasStandaloneSurface: boolean) {
    const { argv } = this.context;
    if (hasStandaloneSurface && !argv.createdDetailResource) {
      throw new Error(
        `detail module already has a standalone resource surface: ${argv.detailModule}:${argv.detailResourceName}`,
      );
    }
    if (this._hasStandaloneDetailSurface()) {
      this._removeStandaloneDetailSurface();
    }
  }

  private _handleStandaloneDetailMode() {
    const { argv } = this.context;
    if (!this._hasStandaloneDetailSurface()) {
      throw new Error(
        `detail module does not have a standalone resource surface: ${argv.detailModule}:${argv.detailResourceName}`,
      );
    }
  }

  private _detailModuleShape() {
    const files = this._detailPaths();
    return {
      hasCoreDetailFiles: fs.existsSync(files.entity) && fs.existsSync(files.model),
      hasStandaloneSurface: this._hasStandaloneDetailSurface(),
    };
  }

  private _masterPaths() {
    const { argv } = this.context;
    const masterRoot = argv._module.root;
    return {
      root: masterRoot,
      model: path.join(masterRoot, 'src/model', `${argv.resourceName}.ts`),
      service: path.join(masterRoot, 'src/service', `${argv.resourceName}.ts`),
      dtoDir: path.join(masterRoot, 'src/dto'),
      localeDir: path.join(masterRoot, 'src/config/locale'),
    };
  }

  private _detailPaths() {
    const { argv } = this.context;
    const detailRoot = argv._detailModule!.root;
    return {
      root: detailRoot,
      localeDir: path.join(detailRoot, 'src/config/locale'),
      entity: path.join(detailRoot, 'src/entity', `${argv.detailResourceName}.tsx`),
      model: path.join(detailRoot, 'src/model', `${argv.detailResourceName}.ts`),
      controller: path.join(detailRoot, 'src/controller', `${argv.detailResourceName}.ts`),
      service: path.join(detailRoot, 'src/service', `${argv.detailResourceName}.ts`),
      dtoDir: path.join(detailRoot, 'src/dto'),
      test: path.join(detailRoot, 'test', `${argv.detailResourceName}.test.ts`),
      analysisTest: path.join(detailRoot, 'test', `${argv.detailResourceName}Analysis.test.ts`),
      analysis: path.join(detailRoot, 'src/lib', `${argv.detailResourceName}Analysis.ts`),
      query: path.join(detailRoot, 'src/lib', `${argv.detailResourceName}Query.ts`),
      metaVersion: path.join(detailRoot, 'src/bean', 'meta.version.ts'),
      metaIndex: path.join(detailRoot, 'src/bean', 'meta.index.ts'),
    };
  }

  private _hasStandaloneDetailSurface() {
    const files = this._detailPaths();
    return (
      fs.existsSync(files.controller) || fs.existsSync(files.service) || fs.existsSync(files.dtoDir)
    );
  }

  private _removeStandaloneDetailSurface() {
    const files = this._detailPaths();
    for (const file of [
      files.controller,
      files.service,
      files.test,
      files.analysisTest,
      files.analysis,
      files.query,
    ]) {
      if (fs.existsSync(file)) {
        fs.rmSync(file, { force: true });
      }
    }
    if (fs.existsSync(files.dtoDir)) {
      fs.rmSync(files.dtoDir, { recursive: true, force: true });
    }
  }

  private _detailDtoResItemCapitalize() {
    return this._capitalize(this.context.argv.detailDtoResItemName);
  }

  private _detailDtoTemplates() {
    const { argv } = this.context;
    return [
      [argv.detailDtoBaseName, '{{detailDtoBaseName}}.tsx_'],
      [argv.detailDtoMutateName, '{{detailDtoMutateName}}.tsx_'],
      [argv.detailDtoViewName, '{{detailDtoViewName}}.tsx_'],
      [argv.detailDtoResItemName, '{{detailDtoResItemName}}.tsx_'],
    ] as const;
  }

  private _masterDtoScenes() {
    return ['Create', 'Update', 'View'] as const satisfies readonly MasterDtoScene[];
  }

  private _masterLocales() {
    return ['en-us', 'zh-cn'] as const satisfies readonly LocaleName[];
  }

  private _resolveCreatedDetailModuleRoot() {
    const { argv } = this.context;
    if (argv._module.suite) {
      return path.join(
        argv.projectPath,
        'src/suite',
        argv._module.suite,
        'modules',
        argv.detailModule,
      );
    }
    return path.join(argv.projectPath, 'src/module', argv.detailModule);
  }

  private _capitalize(name: string) {
    return this.helper.firstCharToUpperCase(name);
  }

  private _titleize(name: string) {
    return this.helper
      .stringToCapitalize(name, '-')
      .replace(/([A-Z])/g, ' $1')
      .trim();
  }

  private _readFile(fileName: string) {
    if (!fs.existsSync(fileName)) {
      throw new Error(`file does not exist: ${fileName}`);
    }
    return fs.readFileSync(fileName).toString('utf8');
  }

  private async _saveFile(fileName: string, content: string) {
    fs.writeFileSync(fileName, content);
    await this.helper.formatFile({ fileName, logPrefix: 'format: ' });
  }

  private _replaceStrict(content: string, search: string, replacement: string, fileName: string) {
    if (!content.includes(search)) {
      throw new Error(`file is not in the expected shape: ${fileName}`);
    }
    return content.replace(search, replacement);
  }
}
