import type { IInstanceRecord, ILocaleRecord, PowerPartial } from 'vona';
import type { IJwtToken } from 'vona-module-a-jwt';

import type { IAuthProviderClientOptions, IDecoratorAuthProviderOptions } from './authProvider.ts';

export type TypeAuthenticateIntention = 'register' | 'login' | 'associate' | 'migrate';

export interface IAuthenticateState {
  intention?: TypeAuthenticateIntention;
  redirect?: string;
  interactive?: boolean;
  signinInput?: unknown;
}

export interface ISigninGateChallenge {
  challenge: string;
  version: string;
}

export type IAuthenticateResult = IJwtToken | ISigninGateChallenge;

export function isSigninGateChallenge(result: IAuthenticateResult): result is ISigninGateChallenge {
  return 'challenge' in result;
}

export interface IAuthenticateStrategyState extends IAuthenticateState {
  accessToken?: string;
  browserNonceHash?: string;
  callbackURL?: string;
  authProviderId: number;
  instanceName: keyof IInstanceRecord;
  locale: keyof ILocaleRecord;
  tz?: string;
  clientOptions?: IAuthProviderClientOptions;
}

export interface IAuthenticateOptions<
  T extends IDecoratorAuthProviderOptions = IDecoratorAuthProviderOptions,
  K extends keyof NonNullable<T['clients']> = keyof NonNullable<T['clients']>,
> {
  state?: IAuthenticateState;
  requireStrategy?: boolean;
  clientName?: K;
  clientOptions?: NonNullable<T['clients']>[K] extends undefined
    ? PowerPartial<T['base']>
    : PowerPartial<NonNullable<T['clients']>[K]>;
}
