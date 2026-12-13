import type {
  IMetaVersionSeed,
  IMetaVersionSeedOptions,
  IMetaVersionUpdate,
  IMetaVersionUpdateOptions,
} from 'vona-module-a-version';

import { BeanBase } from 'vona';
import { Meta } from 'vona-module-a-meta';

@Meta()
export class MetaVersion extends BeanBase implements IMetaVersionSeed, IMetaVersionUpdate {
  async seed({ instanceName }: IMetaVersionSeedOptions) {
    if (!this.app.meta.isTest || !this.app.meta.env.VONA_TEST_RUN_ID || instanceName !== '') return;
    // Read-only fixture for Admin's referenced Provider conflict in a managed test database.
    const name = 'e2e-fixture:referenced-provider';
    await this.scope.model.aiProvider.insert({ name, overrides: { factory: 'test' } });
    await this.scope.model.aiModel.insert({
      name,
      overrides: { provider: name, modelId: 'test-model' },
    });
  }

  async update(options: IMetaVersionUpdateOptions) {
    if (options.version !== 1) return;

    for (const entity of [
      this.scope.entity.aiProvider,
      this.scope.entity.aiModel,
      this.scope.entity.aiScene,
    ]) {
      await this.bean.model.createTable(entity.$table, table => {
        table.basicFields();
        table.string(entity.name, 100).notNullable();
        table.json(entity.overrides).notNullable();
      });
    }

    const conversation = this.scope.entity.conversation;
    await this.bean.model.createTable(conversation.$table, table => {
      table.basicFields();
      table.userId(conversation.userId).notNullable();
      table.string(conversation.ssrSiteId, 255).notNullable();
      table.string(conversation.title, 120).notNullable();
      table.tableIdentity(conversation.activeRunId).nullable();
      table.boolean(conversation.pinned).defaultTo(false).notNullable();
    });

    const message = this.scope.entity.message;
    await this.bean.model.createTable(message.$table, table => {
      table.basicFields();
      table.userId(message.userId).notNullable();
      table.tableIdentity(message.conversationId).notNullable();
      table.tableIdentity(message.runId).notNullable();
      table.string(message.role, 16).notNullable();
      table.text(message.text).notNullable();
      table.json(message.resourceMutation).nullable();
    });

    const run = this.scope.entity.run;
    await this.bean.model.createTable(run.$table, table => {
      table.basicFields();
      table.userId(run.userId).notNullable();
      table.tableIdentity(run.conversationId).notNullable();
      table.string(run.requestKey, 100).notNullable();
      table.string(run.fingerprint, 64).notNullable();
      table.string(run.status, 24).notNullable();
      table.bigInteger(run.deadlineAt).notNullable();
      table.bigInteger(run.finishedAt).nullable();
      table.string(run.errorCode, 40).nullable();
      table.string(run.aiScene, 100).notNullable();
      table.string(run.aiProvider, 100).notNullable();
      table.string(run.aiModel, 100).notNullable();
      table.string(run.modelId, 200).notNullable();
      table.tableIdentity(run.sourceProposalId).nullable();
    });

    const proposal = this.scope.entity.proposal;
    await this.bean.model.createTable(proposal.$table, table => {
      table.basicFields();
      table.userId(proposal.userId).notNullable();
      table.tableIdentity(proposal.authId).notNullable();
      table.tableIdentity(proposal.conversationId).notNullable();
      table.tableIdentity(proposal.runId).notNullable();
      table.string(proposal.ssrSiteId, 255).notNullable();
      table.string(proposal.controller, 255).notNullable();
      table.string(proposal.action, 100).notNullable();
      table.string(proposal.toolName, 128).notNullable();
      table.json(proposal.args).notNullable();
      table.bigInteger(proposal.expiresAt).notNullable();
      table.string(proposal.status, 16).notNullable();
      table.json(proposal.result).nullable();
      table.json(proposal.image).nullable();
    });

    const usage = this.scope.entity.usage;
    await this.bean.model.createTable(usage.$table, table => {
      table.basicFields();
      table.userId(usage.userId).notNullable();
      table.tableIdentity(usage.conversationId).notNullable();
      table.tableIdentity(usage.runId).notNullable();
      table.bigInteger(usage.inputTokens).nullable();
      table.bigInteger(usage.outputTokens).nullable();
      table.bigInteger(usage.totalTokens).nullable();
      table.bigInteger(usage.cacheReadTokens).nullable();
      table.bigInteger(usage.cacheWriteTokens).nullable();
    });
  }
}
