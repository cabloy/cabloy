import type { IAuthenticateOptions, IAuthProviderRecord } from 'vona-module-a-auth';
import type { IDecoratorControllerOptions } from 'vona-module-a-web';

import { BeanBase } from 'vona';
import { isSigninGateChallenge } from 'vona-module-a-auth';
import { Core } from 'vona-module-a-core';
import { DtoJwtToken } from 'vona-module-a-jwt';
import { $schema, Api, v } from 'vona-module-a-openapiutils';
import { Passport } from 'vona-module-a-user';
import { Arg, Controller, Web } from 'vona-module-a-web';
import { hashSigninProof } from 'vona-module-home-legal';
import { z } from 'zod';

import type { EntityUser } from '../entity/user.ts';

import { DtoContinueSignin } from '../dto/continueSignin.tsx';
import { DtoLogin } from '../dto/login.ts';
import { DtoPassport } from '../dto/passport.ts';
import { DtoPassportJwt } from '../dto/passportJwt.ts';
import { DtoPendingSignin } from '../dto/pendingSignin.tsx';
import { DtoRegister } from '../dto/register.ts';

export interface IControllerOptionsPassport extends IDecoratorControllerOptions {}

@Controller<IControllerOptionsPassport>('passport')
export class ControllerPassport extends BeanBase {
  @Web.get('current')
  @Passport.public()
  @Api.body(v.optional(), v.object(DtoPassport))
  async current(): Promise<DtoPassport | undefined> {
    return await this.scope.service.passport.combineDtoPassport();
  }

  @Web.post('logout')
  @Passport.activated('noCheck')
  async logout() {
    return await this.bean.passport.signout();
  }

  @Web.post('register')
  @Passport.public()
  @Core.captchaVerify({ scene: 'captcha-simple:simple' })
  @Api.body(v.object(DtoPassportJwt))
  async register(@Arg.body() data: DtoRegister) {
    const version = this.$scope.homeLegal.service.legal.currentVersion();
    if (version !== undefined && data.legalVersion !== version) {
      this.app.throw(409, 'Current legal acceptance is required');
    }
    const result = await this.bean.auth.authenticate('auth-simple:simple', {
      clientOptions: data,
      state: {
        intention: 'register',
        interactive: true,
        signinInput: { legalVersion: data.legalVersion },
      },
      clientName: 'default',
    });
    if (result && isSigninGateChallenge(result))
      this.app.throw(409, 'Current legal acceptance is required');
    const user = this.bean.passport.current?.user as EntityUser | undefined;
    if (user && !user.activated && user.email) {
      await this.scope.service.account.issueActivationLink(user.id, data.consumerUrl);
    }
    return this.scope.service.passport.combineDtoPassportJwt(result, true);
  }

  @Web.post('login')
  @Passport.public()
  @Core.captchaVerify({ scene: 'captcha-simple:simple' })
  @Api.body(() => z.union([$schema(DtoPassportJwt), $schema(DtoPendingSignin)]))
  async login(@Arg.body() data: DtoLogin): Promise<DtoPassportJwt | DtoPendingSignin> {
    const { legalVersion, browserProof, ...clientOptions } = data;
    const result = await this.bean.auth.authenticate('auth-simple:simple', {
      clientOptions,
      state: {
        intention: 'login',
        interactive: true,
        signinInput: { legalVersion, browserHash: hashSigninProof(browserProof) },
      },
      clientName: 'default',
    });
    if (result && isSigninGateChallenge(result)) {
      this.ctx.set('Cache-Control', 'no-store');
      return result;
    }
    return this.scope.service.passport.combineDtoPassportJwt(result, true);
  }

  @Web.post('continueSignin')
  @Passport.public()
  @Api.body(v.object(DtoPassportJwt))
  async continueSignin(@Arg.body() data: DtoContinueSignin): Promise<DtoPassportJwt> {
    this.ctx.set('Cache-Control', 'no-store');
    const { jwt, legalAcceptance } = await this.$scope.homeLegal.service.pendingSignin.confirm(
      data.challenge,
      data.browserProof,
      data.legalVersion,
    );
    const result = await this.scope.service.passport.combineDtoPassportJwt(jwt);
    return { ...result, legalAcceptance };
  }

  @Web.post('login/:module/:providerName/:clientName?')
  @Passport.public()
  async loginOauth<T extends keyof IAuthProviderRecord>(
    @Arg.param('module') module: string,
    @Arg.param('providerName') providerName: string,
    @Arg.param('clientName', z.string().optional()) clientName: IAuthenticateOptions<
      IAuthProviderRecord[T]
    >['clientName'],
    @Arg.body('redirect', z.string().max(4096)) redirect: string,
    @Arg.body('legalVersion', z.string().min(1).max(128).optional()) legalVersion?: string,
    @Arg.body(
      'browserProof',
      z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
    )
    browserProof?: string,
  ) {
    const callback = this._getOauthCallback(redirect);
    this.ctx.set('Cache-Control', 'no-store');
    await this.bean.auth.authenticate(`${module}:${providerName}` as T, {
      requireStrategy: true,
      state: {
        intention: 'login',
        interactive: true,
        redirect: callback,
        signinInput: { legalVersion, browserHash: hashSigninProof(browserProof) },
      },
      clientName,
    });
  }

  private _getOauthCallback(redirect: string): string {
    const origin = this.ctx.get('Origin');
    let url: URL;
    try {
      url = new URL(redirect);
    } catch {
      return this.app.throw(403);
    }
    const path = '/home/base/authCallback';
    const isCallbackPath =
      url.pathname === path ||
      this.app
        .scope('a-ssr')
        .service.ssr.getSitesEnabled()
        .some(site => {
          const mount = String(site.beanOptions.options?.publicPath ?? '');
          return !!mount && url.pathname === `/${mount}${path}`;
        });
    const rawPath = redirect.match(/^https?:\/\/[^/?#]*(\/[^?#]*)?(?:[?#]|$)/i)?.[1];
    // Reject characters a URL parser may discard or normalize before validating the origin.
    // oxlint-disable-next-line eslint/no-control-regex
    const invalidUrlCharacter = /[\\\x00-\x20\x7F]/;
    if (
      invalidUrlCharacter.test(redirect) ||
      rawPath !== url.pathname ||
      url.origin !== origin ||
      url.username ||
      url.password ||
      url.hash ||
      !isCallbackPath ||
      this.bean.security.checkOriginExact(origin, this.app.util.host) !== origin
    ) {
      return this.app.throw(403);
    }
    // Only keep the site's relative post-sign-in navigation target.
    const returnTo = url.searchParams.get('returnTo');
    url.search = '';
    if (
      returnTo?.startsWith('/') &&
      !returnTo.startsWith('//') &&
      !invalidUrlCharacter.test(returnTo)
    ) {
      url.searchParams.set('returnTo', returnTo);
    }
    return url.href;
  }

  @Web.get('associate/:module/:providerName/:clientName?')
  @Api.body(v.object(DtoPassportJwt))
  async associate<T extends keyof IAuthProviderRecord>(
    @Arg.param('module') module: string,
    @Arg.param('providerName') providerName: string,
    @Arg.param('clientName', z.string().optional()) clientName?: IAuthenticateOptions<
      IAuthProviderRecord[T]
    >['clientName'],
    @Arg.query('redirect', v.optional()) redirect?: string,
  ): Promise<DtoPassportJwt> {
    const jwt = await this.bean.auth.authenticate(`${module}:${providerName}` as T, {
      state: { intention: 'associate', redirect },
      clientName,
    });
    return this.scope.service.passport.combineDtoPassportJwt(jwt);
  }

  @Web.get('migrate/:module/:providerName/:clientName?')
  @Api.body(v.object(DtoPassportJwt))
  async migrate<T extends keyof IAuthProviderRecord>(
    @Arg.param('module') module: string,
    @Arg.param('providerName') providerName: string,
    @Arg.param('clientName', z.string().optional()) clientName?: IAuthenticateOptions<
      IAuthProviderRecord[T]
    >['clientName'],
    @Arg.query('redirect', v.optional()) redirect?: string,
  ): Promise<DtoPassportJwt> {
    const jwt = await this.bean.auth.authenticate(`${module}:${providerName}` as T, {
      state: { intention: 'migrate', redirect },
      clientName,
    });
    return this.scope.service.passport.combineDtoPassportJwt(jwt);
  }

  @Web.post('refreshAuthToken')
  @Passport.public()
  @Api.body(v.object(DtoJwtToken))
  async refreshAuthToken(@Arg.body('refreshToken') refreshToken: string): Promise<DtoJwtToken> {
    return await this.bean.passport.refreshAuthToken(refreshToken);
  }

  @Web.post('createPassportJwtFromOauthCode')
  @Passport.public()
  @Api.body(v.object(DtoPassportJwt))
  async createPassportJwtFromOauthCode(@Arg.body('code') code: string): Promise<DtoPassportJwt> {
    const jwt = await this.bean.passport.createAuthTokenFromOauthCode(code);
    return this.scope.service.passport.combineDtoPassportJwt(jwt, true);
  }

  @Web.post('createTempAuthToken')
  @Api.body(z.string())
  async createTempAuthToken(@Arg.query('path', v.optional()) path?: string): Promise<string> {
    return await this.bean.passport.createTempAuthToken({ path });
  }
}
