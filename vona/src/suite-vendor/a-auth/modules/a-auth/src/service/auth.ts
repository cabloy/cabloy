import type { Constructable } from 'vona';
import type { IAuthUserProfile, IPassport, IUser } from 'vona-module-a-user';

import { combineQueries, isNil } from '@cabloy/utils';
import { TableIdentity } from 'table-identity';
import { BeanBase } from 'vona';
import { Service } from 'vona-module-a-bean';
import { Core } from 'vona-module-a-core';

import type { EntityAuthProvider } from '../entity/authProvider.ts';
import type { StrategyBase } from '../lib/strategyBase.ts';
import type { IAuthenticateResult, IAuthenticateStrategyState } from '../types/auth.ts';
import type {
  IAuthProviderClientOptions,
  IAuthProviderStrategy,
  IAuthProviderVerify,
  IDecoratorAuthProviderOptions,
  TypeStrategyOptions,
  TypeStrategyVerifyArgs,
} from '../types/authProvider.ts';

import { StrategyMock } from '../lib/strategyMock.ts';
import { getOauthRedirectDiagnostic } from '../lib/utils.ts';
import { isSigninGateChallenge } from '../types/auth.ts';

@Service()
export class ServiceAuth extends BeanBase {
  async authenticateCallback(
    entityAuthProvider: EntityAuthProvider,
    beanAuthProvider: IAuthProviderVerify,
    clientOptions: IAuthProviderClientOptions,
    onionOptions: IDecoratorAuthProviderOptions,
    state?: IAuthenticateStrategyState,
    strategyVerifyArgs?: TypeStrategyVerifyArgs,
  ): Promise<IAuthenticateResult> {
    const verifyAndIssue = async () => {
      const profileUser = await beanAuthProvider.verify(
        strategyVerifyArgs ?? [],
        clientOptions,
        onionOptions,
        state,
      );
      if (isNil(profileUser.confirmed)) profileUser.confirmed = clientOptions.confirmed;
      return await this.issuePassport(profileUser, entityAuthProvider, clientOptions, state);
    };
    const checkGate = async (passport: IPassport) => {
      this.bean.passport.ensureAccountActive(passport);
      if (!state?.interactive) return;
      return await this.scope.event.signinGate.emit({
        passport,
        state,
        viaStrategy: strategyVerifyArgs !== undefined,
        authToken: clientOptions.authTokenOptions,
      });
    };
    let passport: IPassport;
    if (state?.interactive && state.intention === 'register') {
      // A required registration acceptance belongs to the credential/account transaction.
      passport = await this.registerInteractive(verifyAndIssue, checkGate);
    } else {
      passport = await verifyAndIssue();
      const challenge = await checkGate(passport);
      if (challenge) return challenge;
    }
    return await this.bean.passport.signin(passport, { authToken: clientOptions.authTokenOptions });
  }

  @Core.transaction()
  async registerInteractive(
    verifyAndIssue: () => Promise<IPassport>,
    checkGate: (passport: IPassport) => Promise<unknown>,
  ): Promise<IPassport> {
    const passport = await verifyAndIssue();
    if (await checkGate(passport)) this.app.throw(409, 'Current legal acceptance is required');
    return passport;
  }

  @Core.transaction()
  async issuePassport(
    profileUser: IAuthUserProfile,
    entityAuthProvider: EntityAuthProvider,
    clientOptions: IAuthProviderClientOptions,
    state?: IAuthenticateStrategyState,
  ): Promise<IPassport> {
    // event: issuePassport
    const passport = await this.scope.event.issuePassport.emit(
      { profileUser, entityAuthProvider, clientOptions, state },
      async ({ profileUser, entityAuthProvider, clientOptions, state }) => {
        return await this._issuePassportInner(
          profileUser,
          entityAuthProvider,
          clientOptions,
          state,
        );
      },
    );
    if (passport.user) {
      passport.roles = await this.bean.role.findAllByUserId(passport.user.id);
    }
    return passport;
  }

  private async _issuePassportInner(
    profileUser: IAuthUserProfile,
    entityAuthProvider: EntityAuthProvider,
    _clientOptions: IAuthProviderClientOptions,
    state?: IAuthenticateStrategyState,
  ): Promise<IPassport> {
    // stateIntention
    const stateIntention = state?.intention || 'login';
    const authProviderId = entityAuthProvider.id;
    const profileId = profileUser.id;
    // passport
    const passport: IPassport = {};
    // auth
    let entityAuth = await this.scope.model.auth.get({ authProviderId, profileId });
    if (!entityAuth) {
      if (stateIntention === 'migrate') {
        return this.scope.error.TheAuthShouldBeEnabled.throw();
      }
      // create new auth
      entityAuth = await this.scope.model.auth.insert({
        authProviderId,
        profileId,
        profile: JSON.stringify(profileUser),
      });
    }
    // passport.auth ready
    passport.auth = entityAuth;
    // user
    if (stateIntention === 'migrate') {
      // should check user so as to create this current passport
      const userCurrent = await this._checkAuthTokenAndReturnCurrentUser(state?.accessToken);
      // migrate
      if (TableIdentity.isNotEqual(entityAuth.userId, userCurrent.id)) {
        await this.accountMigration(userCurrent.id, entityAuth.userId);
      }
      // user
      const user = await this.bean.user.findOneById(entityAuth.userId);
      // ready
      passport.user = user;
    } else if (stateIntention === 'associate') {
      // should check user so as to create this current passport
      const userCurrent = await this._checkAuthTokenAndReturnCurrentUser(state?.accessToken);
      // associated
      // force update auth's userId, maybe different
      if (TableIdentity.isNotEqual(entityAuth.userId, userCurrent.id)) {
        // accountMigration / update
        if (entityAuth.userId) {
          await this.accountMigration(entityAuth.userId, userCurrent.id);
          entityAuth.userId = userCurrent.id;
        } else {
          // delete old record
          await this.scope.model.auth.delete({
            authProviderId,
            userId: userCurrent.id,
          });
          await this.scope.model.auth.update({
            id: entityAuth.id,
            userId: userCurrent.id,
          });
          entityAuth.userId = userCurrent.id;
        }
      }
      // ready
      passport.user = userCurrent;
    } else if (stateIntention === 'login' || stateIntention === 'register') {
      // check if user exists
      let entityUser: IUser | undefined;
      if (entityAuth.userId) {
        entityUser = await this.bean.user.findOneById(entityAuth.userId);
      }
      if (!entityUser) {
        // register user
        entityUser = await this.bean.user.registerByProfile(profileUser, true);
        // update auth's userId
        await this.scope.model.auth.update({
          id: entityAuth.id,
          userId: entityUser.id,
        });
        entityAuth.userId = entityUser.id;
      }
      // ready
      passport.user = entityUser;
    }
    // ok
    return passport;
  }

  private async _checkAuthTokenAndReturnCurrentUser(accessToken?: string) {
    if (accessToken) {
      await this.bean.passport.checkAuthToken(accessToken, 'oauth');
    }
    const userCurrent = this.bean.passport.currentUser;
    if (!userCurrent) return this.app.throw(401);
    return userCurrent;
  }

  async accountMigration(userIdFrom: TableIdentity, userIdTo: TableIdentity) {
    return await this.scope.event.accountMigration.emit(
      { userIdFrom, userIdTo },
      async ({ userIdFrom, userIdTo }) => {
        return await this._accountMigrationInner(userIdFrom, userIdTo);
      },
    );
  }

  private async _accountMigrationInner(userIdFrom: TableIdentity, userIdTo: TableIdentity) {
    // aAuth: delete old records
    const list = await this.scope.model.auth.select({
      where: {
        userId: userIdFrom,
      },
    });
    for (const item of list) {
      await this.scope.model.auth.delete({
        userId: userIdTo,
        authProviderId: item.authProviderId,
      });
    }
    // aAuth: update records
    await this.scope.model.auth.update(
      {
        userId: userIdTo,
      },
      {
        where: {
          userId: userIdFrom,
        },
      },
    );
    // remove user
    await this.bean.user.removeById(userIdFrom);
  }

  public async authCallback(
    strategyState: IAuthenticateStrategyState,
  ): Promise<IAuthenticateResult> {
    // clientOptions
    const { entityAuthProvider, disabled, beanFullName, onionOptions, clientOptions } =
      await this.bean.authProvider.getClientOptions(
        {
          id: strategyState.authProviderId,
        },
        strategyState.clientOptions,
      );
    if (!entityAuthProvider || disabled) return this.app.throw(403);
    // execute
    const beanAuthProvider = this.app.bean._getBean<IAuthProviderVerify & IAuthProviderStrategy>(
      beanFullName as any,
    );
    // strategy
    if (!beanAuthProvider.strategy) return this.app.throw(401);
    const strategyOptions: TypeStrategyOptions = {
      ...clientOptions,
      callbackURL: strategyState.callbackURL,
    };
    const Strategy = await this.getStrategyConstructable(
      beanAuthProvider,
      clientOptions,
      onionOptions,
    );
    // strategy.authenticate
    return new Promise((resolve, reject) => {
      const strategy = new Strategy(strategyOptions, async (...args: TypeStrategyVerifyArgs) => {
        try {
          // Validate the target before provisioning or signing in.
          if (!clientOptions.mockUsername && !strategyState.redirect) {
            this._logOauthRedirectRejected(entityAuthProvider, strategyState, 'redirect_missing');
            return reject(new Error('redirect not specified'));
          }
          const redirect = strategyState.redirect;
          if (redirect && !this._isOauthRedirectAllowed(redirect)) {
            this._logOauthRedirectRejected(entityAuthProvider, strategyState, 'origin_disallowed');
            return this.app.throw(403);
          }
          const result = await this.scope.service.auth.authenticateCallback(
            entityAuthProvider,
            beanAuthProvider,
            clientOptions,
            onionOptions,
            strategyState,
            args,
          );
          if (clientOptions.mockUsername || !redirect) return resolve(result);
          if (isSigninGateChallenge(result)) {
            this.ctx.set('Cache-Control', 'no-store');
            return this.ctx.redirect(
              `${redirect.split('#')[0]}#x-vona-signin-challenge=${encodeURIComponent(result.challenge)}`,
            );
          }
          const code = await this.bean.passport.createOauthCodeFromOauthAuthToken(
            result.accessToken,
          );
          return this.ctx.redirect(
            combineQueries(redirect, { [this.scope.config.oauthCodeField]: code }),
          );
        } catch (err) {
          reject(err);
        }
      });
      strategy.error = (err: Error) => {
        reject(err);
      };
      strategy.authenticate(this.ctx.request, strategyOptions);
    });
  }

  private _isOauthRedirectAllowed(redirect: string): boolean {
    // Reject characters a URL parser may discard or normalize before validating the origin.
    // oxlint-disable-next-line eslint/no-control-regex
    if (/[\\\x00-\x20\x7F]/.test(redirect)) return false;
    if (redirect.startsWith('/')) return !redirect.startsWith('//');
    return !!this.bean.security.checkOrigin(redirect, this.app.util.host);
  }

  private _logOauthRedirectRejected(
    entityAuthProvider: EntityAuthProvider,
    strategyState: IAuthenticateStrategyState,
    reason: 'origin_disallowed' | 'redirect_missing',
  ) {
    const redirectDiagnostic = strategyState.redirect
      ? getOauthRedirectDiagnostic(strategyState.redirect)
      : { redirectKind: 'missing' as const };
    const onionCors = this.bean.onion.middlewareSystem.getOnionSlice('a-security:cors');
    const whiteList = onionCors?.beanOptions.options?.whiteList;
    const whiteListEntries =
      typeof whiteList === 'string' ? whiteList.split(',').filter(Boolean) : whiteList;
    this.$logger.warn('OAuth callback final redirect rejected', {
      event: 'auth.oauth_final_redirect_rejected',
      stage: 'redirect_validation',
      outcome: 'rejected',
      reason,
      authProviderId: entityAuthProvider.id,
      providerName: entityAuthProvider.providerName,
      clientName: entityAuthProvider.clientName,
      intention: strategyState.intention ?? 'login',
      instanceName: strategyState.instanceName,
      mockMode: !!strategyState.clientOptions?.mockUsername,
      requestHost: this.app.util.host,
      requestProtocol: this.app.util.protocol,
      serveHost: this.ctx.config.server.serve.host || null,
      serveProtocol: this.ctx.config.server.serve.protocol || null,
      proxyEnabled: this.app.proxy,
      hostMatches:
        redirectDiagnostic.redirectHost === undefined
          ? undefined
          : redirectDiagnostic.redirectHost === this.app.util.host,
      whiteListConfigured: Array.isArray(whiteList) ? whiteList.length > 0 : !!whiteList,
      whiteListKind: Array.isArray(whiteList) ? 'array' : typeof whiteList,
      whiteListEntryCount: Array.isArray(whiteListEntries) ? whiteListEntries.length : 0,
      whiteListWildcard: whiteList === '*',
      ...redirectDiagnostic,
    });
  }

  public async getStrategyConstructable(
    beanAuthProvider: IAuthProviderVerify & IAuthProviderStrategy,
    clientOptions: IAuthProviderClientOptions,
    onionOptions: IDecoratorAuthProviderOptions,
  ): Promise<Constructable<StrategyBase>> {
    const Strategy =
      clientOptions.mockUsername || (this.app.meta.isDev && onionOptions.useMockForDev !== false)
        ? StrategyMock
        : await beanAuthProvider.strategy(clientOptions, onionOptions);
    return Strategy;
  }
}
