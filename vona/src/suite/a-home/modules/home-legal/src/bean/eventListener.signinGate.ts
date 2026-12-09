import type { TypeEventSigninGateData, TypeEventSigninGateResult } from 'vona-module-a-auth';
import type { IEventExecute, NextEvent } from 'vona-module-a-event';

import { BeanBase } from 'vona';
import { EventListener } from 'vona-module-a-event';

export interface ILegalSigninInput {
  legalVersion?: string;
  browserHash?: string;
}

@EventListener({ match: 'a-auth:signinGate' })
export class EventListenerSigninGate
  extends BeanBase
  implements IEventExecute<TypeEventSigninGateData, TypeEventSigninGateResult>
{
  async execute(
    data: TypeEventSigninGateData,
    next: NextEvent<TypeEventSigninGateData, TypeEventSigninGateResult>,
  ): Promise<TypeEventSigninGateResult> {
    const legal = this.scope.service.legal;
    const version = legal.currentVersion();
    if (version === undefined) return next();
    const user = data.passport.user;
    if (!user || user.anonymous) return this.app.throw(401);
    const input = data.state?.signinInput as ILegalSigninInput | undefined;
    if (data.state?.intention === 'register') {
      if (input?.legalVersion !== version) {
        return this.app.throw(409, 'Current legal acceptance is required');
      }
      await legal.acceptNewUser(user.id, version);
      return next();
    }
    if (await legal.getAcceptance(user.id)) return next();
    if (input?.legalVersion === version) {
      await legal.accept(user.id, version);
      return next();
    }
    if (input?.legalVersion && !data.viaStrategy) {
      return this.app.throw(409, 'Legal publication is no longer current');
    }
    return await this.scope.service.pendingSignin.issue(data, version, input?.browserHash);
  }
}
