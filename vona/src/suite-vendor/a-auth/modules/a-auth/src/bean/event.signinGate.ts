import type { IAuthTokenOptions, IPassport } from 'vona-module-a-user';

import { BeanEventBase, Event } from 'vona-module-a-event';

import type { IAuthenticateState, ISigninGateChallenge } from '../types/auth.ts';

export interface TypeEventSigninGateData {
  passport: IPassport;
  state?: IAuthenticateState;
  viaStrategy: boolean;
  authToken?: IAuthTokenOptions;
}

export type TypeEventSigninGateResult = ISigninGateChallenge | undefined;

@Event()
export class EventSigninGate extends BeanEventBase<
  TypeEventSigninGateData,
  TypeEventSigninGateResult
> {}
