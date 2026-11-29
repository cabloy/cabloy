import type { UIMessageChunk } from 'ai';
import type { TableIdentity as TypeTableIdentity } from 'table-identity';
import type { IControllerToolEntry, IDecoratorSsrSiteOptions } from 'vona-module-a-ssr';

import { TableIdentity } from 'table-identity';
import { assertTestAppIdentity, BeanBase, runWithZodQueryCoercion } from 'vona';
import { Service } from 'vona-module-a-bean';
import { roleSiteIdAll } from 'vona-module-a-openapiutils';
import { createControllerToolCatalog, resourcePageLinksToolName } from 'vona-module-a-ssr';

import type { EntityProposal } from '../entity/proposal.tsx';
import type { IChatProposalCandidate, TypeChatToolPayload } from '../lib/chatProposal.ts';
import type { IAiLimits } from '../types/aiScene.ts';

import { createAgentTools, normalizeControllerToolDisplayLabel } from '../lib/agentTools.ts';
import { chatToolPayloadSchema } from '../lib/chatProposal.ts';
import { loadSkillToolName } from '../lib/chatToolNames.ts';

@Service()
export class ServiceAgent extends BeanBase {
  private get testFixture() {
    const { env, isTest } = this.app.meta;
    const fixture = isTest && this.scope.config.agentFixture;
    if (
      fixture &&
      this.ctx.instanceName === fixture.instanceName &&
      assertTestAppIdentity(env.META_MODE, env.VONA_TEST_RUN_ID, this.app.name)
    ) {
      return fixture;
    }
  }

  modelMode(siteId: string, isScriptedTestModel: boolean) {
    const fixture = this.testFixture;
    if (!fixture) return 'ordinary';
    if (siteId !== fixture.siteId) return 'text';
    // The scripted Site can contain synthetic fixture prompts even on a brand-new turn.
    if (!isScriptedTestModel) this.app.throw(503, this.scope.locale.ChatCouldNotStart());
    return 'fixture';
  }

  async canDisclose(siteId: string, userId: TypeTableIdentity): Promise<boolean> {
    return !!(await this.currentRoles(siteId, userId));
  }

  private async currentRoles(siteId: string, userId: TypeTableIdentity) {
    const { appReady, appClose } = this.app.meta;
    const passport = this.bean.passport;
    const instanceName = this.ctx.instanceName;
    if (
      !appReady ||
      appClose ||
      !passport.isAuthenticated ||
      !passport.isActivated ||
      !passport.isAccountActive ||
      this.ctx.state.passportAuthTokenClient === 'mcpAccess' ||
      !TableIdentity.isEqual(passport.currentUser?.id, userId) ||
      passport.currentAuth?.id == null ||
      typeof instanceName !== 'string' ||
      !this.ctx.instance ||
      !this.$scope.ssr.service.ssr
        .getSitesEnabled(instanceName)
        .some(site => (site.beanOptions.options as IDecoratorSsrSiteOptions).siteId === siteId)
    ) {
      return;
    }

    const models = this.$scope.homeUser.model;
    const uncached = { disableCacheEntity: true, disableCacheQuery: true };
    const user = await models.user.get({ id: userId }, uncached);
    if (!user || !user.activated || user.accountStatus === 'disabled') return;
    const memberships = await models.roleUser.builderSelect().where({ userId }).select('roleId');
    if (!memberships.length) return;
    const roles = await models.role.select(
      { where: { id: memberships.map(item => item.roleId) } },
      uncached,
    );
    if (
      roles.some(role => role.aiChatAccess === true) &&
      roles.some(role => role.siteIds?.includes(siteId) || role.siteIds?.includes(roleSiteIdAll))
    ) {
      return roles;
    }
  }

  async withActor<T>(siteId: string, userId: TypeTableIdentity, operation: () => Promise<T>) {
    const state = this.ctx.state;
    const passport = state.passport;
    const roles = await this.currentRoles(siteId, userId);
    if (!roles || !passport || state.passport !== passport)
      throw new Error('CHAT_AGENT_DISCLOSURE_DENIED');
    // Native guards (including the systemAdmin shortcut) and child dispatch share this state.
    // Replace only the role snapshot, and only for the serialized catalog operation.
    state.passport = { ...passport, roles };
    try {
      return await operation();
    } finally {
      state.passport = passport;
    }
  }

  catalog(siteId: string) {
    const fixture = this.testFixture;
    return createControllerToolCatalog(this.app, {
      ssrSiteId: siteId,
      usage: 'agentFunction',
      reservedNames: [loadSkillToolName, resourcePageLinksToolName],
      ...(fixture && { includeTool: identity => !!fixture.toolPolicy(identity) }),
    });
  }

  async prepareTools(options: {
    siteId: string;
    userId: TypeTableIdentity;
    toolNames?: readonly string[];
    skillPaths?: readonly string[];
    limits: IAiLimits;
    deadlineAt: number;
    signal: AbortSignal;
    confirmedSource?: Pick<EntityProposal, 'authId' | 'toolName' | 'controller' | 'action'>;
  }) {
    const { siteId, userId, toolNames, skillPaths, limits, deadlineAt, signal, confirmedSource } =
      options;
    if (toolNames?.length === 0) return;
    const fixture = this.testFixture;
    if (fixture && fixture.siteId !== siteId) {
      if (toolNames) throw new Error('CHAT_TOOL_UNAVAILABLE');
      return;
    }
    const selection = toolNames && [...toolNames];
    const selectedSkillPaths = skillPaths && [...skillPaths];
    const skillRoot = this.app.util.getAssetPathPhysical('cabloy-ai', 'skills');
    const catalog = await this.catalog(siteId);
    // Open the catalog before taking SSE ownership; resolve visibility when the run starts.
    return (emit: (chunk: UIMessageChunk) => void) =>
      createAgentTools({
        catalog,
        toolNames: selection,
        limits,
        deadlineAt,
        signal,
        emit,
        withActor: operation => this.withActor(siteId, userId, operation),
        allowsTool: entry => this.allowsTool(entry),
        prepareProposal: (entry, args) => this.prepareProposal(entry, args),
        skillRoot,
        skillPaths: selectedSkillPaths,
        confirmedSource,
        sameAuth:
          confirmedSource &&
          (() => TableIdentity.isEqual(this.bean.passport.currentAuth?.id, confirmedSource.authId)),
        resourceOrigin: () => {
          // The model and incoming Host/forwarded headers do not choose a link's origin.
          const { protocol, host } = this.ctx.config.server.serve;
          if (this.app.meta.isProd && (!protocol || !host)) return;
          if (protocol && protocol !== 'https' && protocol !== 'http') return;
          const port = this.app.meta.env.SERVER_LISTEN_PORT;
          return {
            protocol: protocol || 'http',
            host: host || (port ? `localhost:${port}` : 'localhost'),
          };
        },
      });
  }

  allowsTool(entry: IControllerToolEntry): boolean {
    const fixture = this.testFixture;
    return !fixture || fixture.toolPolicy(entry.identity)?.readOnly === entry.readOnly;
  }

  async prepareProposal(
    entry: IControllerToolEntry,
    rawArgs: unknown,
  ): Promise<IChatProposalCandidate | undefined> {
    if (entry.readOnly || !this.allowsTool(entry)) return;
    const parsed = runWithZodQueryCoercion(false, () => chatToolPayloadSchema.safeParse(rawArgs));
    if (!parsed.success) return;
    const policy = this.testFixture?.toolPolicy(entry.identity);
    if (
      policy?.readOnly === false &&
      !runWithZodQueryCoercion(false, () => policy.accepts(parsed.data))
    ) {
      return;
    }
    await entry.validate(parsed.data);
    return { ...entry.identity, toolName: entry.declaration.name, args: parsed.data };
  }

  async proposalDisplayLabel(
    siteId: string,
    userId: TypeTableIdentity,
    proposal: Pick<EntityProposal, 'toolName' | 'controller' | 'action'>,
  ): Promise<string | undefined> {
    return await this.withActor(siteId, userId, async () => {
      const catalog = await this.catalog(siteId);
      const entry = await catalog.visibleTool(
        proposal.toolName,
        item =>
          !item.readOnly &&
          item.identity.controller === proposal.controller &&
          item.identity.action === proposal.action &&
          this.allowsTool(item),
      );
      return normalizeControllerToolDisplayLabel(entry?.displayLabel);
    });
  }

  async bindProposal(siteId: string, userId: TypeTableIdentity, proposal: IChatProposalCandidate) {
    await this.withActor(siteId, userId, () => this.resolveProposal(siteId, proposal));
  }

  private async resolveProposal(siteId: string, proposal: IChatProposalCandidate) {
    const fixture = this.testFixture;
    if (fixture && fixture.siteId !== siteId) throw new Error('CHAT_TOOL_UNAVAILABLE');
    const catalog = await this.catalog(siteId);
    const entry = await catalog.visibleTool(proposal.toolName, item => this.allowsTool(item));
    if (
      !entry ||
      entry.identity.controller !== proposal.controller ||
      entry.identity.action !== proposal.action ||
      !(await this.prepareProposal(entry, proposal.args))
    ) {
      throw new Error('CHAT_TOOL_UNAVAILABLE');
    }
    return entry;
  }

  async dispatchProposal(
    siteId: string,
    userId: TypeTableIdentity,
    proposal: IChatProposalCandidate,
    deadlineAt: number,
  ): Promise<TypeChatToolPayload> {
    return await this.withActor(siteId, userId, async () => {
      const entry = await this.resolveProposal(siteId, proposal);
      const result = await entry.call(proposal.args, {
        beforeDispatch: () => {
          if (Date.now() >= deadlineAt) throw new Error('CHAT_PROPOSAL_EXPIRED');
        },
      });
      if (!result.ok) throw new Error('CHAT_PROPOSAL_UNACKNOWLEDGED');
      return runWithZodQueryCoercion(false, () => chatToolPayloadSchema.parse(result.data));
    });
  }
}
