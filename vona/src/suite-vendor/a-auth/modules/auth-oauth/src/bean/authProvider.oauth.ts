import type { Constructable } from 'vona';
import type {
  IAuthProviderClientRecord,
  IAuthProviderOauth2ClientOptions,
  IDecoratorAuthProviderOptions,
  StrategyBase,
} from 'vona-module-a-auth';

import StrategyGithub from 'passport-github';
import { assertTestAppIdentity, useApp } from 'vona';
import { AuthProvider, BeanAuthProviderOauth2Base } from 'vona-module-a-auth';

export interface IAuthProviderOauthClientOptionsGithub extends IAuthProviderOauthClientOptions {
  userProfileURL?: string;
  userAgent?: string;
}

export interface IAuthProviderOauthClientRecord extends IAuthProviderClientRecord {
  github: IAuthProviderOauthClientOptionsGithub;
}

export interface IAuthProviderOauthClientOptions extends IAuthProviderOauth2ClientOptions {
  Strategy?: Constructable<StrategyBase>;
}

export interface IAuthProviderOptionsOauth extends IDecoratorAuthProviderOptions<
  IAuthProviderOauthClientRecord,
  IAuthProviderOauthClientOptions
> {}

const app = useApp();
const fixturePort = process.env.CABLOY_LOCAL_OAUTH_CHECK_PORT;
const fixtureOrigin =
  app.meta.isTest &&
  process.env.CABLOY_HOME_LEGAL_E2E === '1' &&
  assertTestAppIdentity(app.meta.env.META_MODE, app.meta.env.VONA_TEST_RUN_ID, app.name) &&
  fixturePort &&
  /^\d{1,5}$/.test(fixturePort)
    ? `http://127.0.0.1:${fixturePort}`
    : undefined;

@AuthProvider<IAuthProviderOptionsOauth>({
  base: {
    confirmed: true,
    clientID: 'Shoule specify clientID',
    clientSecret: 'Shoule specify clientSecret',
  },
  clients: {
    github: {
      Strategy: StrategyGithub,
      ...(fixtureOrigin
        ? {
            clientID: 'managed-test-client',
            clientSecret: 'managed-test-secret',
            authorizationURL: `${fixtureOrigin}/authorize`,
            tokenURL: `${fixtureOrigin}/token`,
            userProfileURL: `${fixtureOrigin}/profile`,
          }
        : {
            clientID: app.meta.env.AUTH_GITHUB_CLIENTID || 'Shoule specify clientID',
            clientSecret: app.meta.env.AUTH_GITHUB_CLIENTSECRET || 'Shoule specify clientSecret',
          }),
    },
  },
  useMockForDev: app.meta.env.AUTH_USEMOCKFORDEV !== 'false',
})
export class AuthProviderOauth extends BeanAuthProviderOauth2Base {
  async strategy(
    clientOptions: IAuthProviderOauthClientOptions,
    _options: IAuthProviderOptionsOauth,
  ): Promise<Constructable<StrategyBase>> {
    if (!clientOptions.Strategy) throw new Error('Should specify Strategy for oauth provider');
    return clientOptions.Strategy;
  }
}
