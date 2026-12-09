import type { ISigninGateChallenge, TypeEventSigninGateData } from 'vona-module-a-auth';

import { createHash, randomBytes } from 'node:crypto';
import { TableIdentity } from 'table-identity';
import { BeanBase } from 'vona';
import { Service } from 'vona-module-a-bean';

@Service()
export class ServicePendingSignin extends BeanBase {
  async issue(
    data: TypeEventSigninGateData,
    version: string,
    browserHash?: string,
  ): Promise<ISigninGateChallenge> {
    const { user, auth } = data.passport;
    if (!user || !auth || !browserHash || !/^[a-f0-9]{64}$/.test(browserHash)) {
      return this.app.throw(409, 'Restart sign-in to accept the current legal publication');
    }
    const challenge = randomBytes(32).toString('hex');
    await this.scope.cacheRedis.pendingSignin.set(
      {
        userId: user.id,
        authId: auth.id,
        providerId: auth.authProviderId,
        authToken: data.authToken,
      },
      this._key(challenge, browserHash),
    );
    this.$logger.debug('home_legal.signin.pending');
    return { challenge, version };
  }

  async confirm(challenge: string, browserProof: string, version: string) {
    if (this.scope.service.legal.currentVersion() !== version) {
      return this.app.throw(409, 'Legal publication is no longer current');
    }
    const browserHash = hashSigninProof(browserProof);
    if (!browserHash || !/^[a-f0-9]{64}$/.test(challenge)) return this.app.throw(401);
    const pending = await this.scope.cacheRedis.pendingSignin.consume(
      this._key(challenge, browserHash),
    );
    if (!pending) return this.app.throw(401);
    const auth = await this.app.scope('a-auth').model.auth.get({ id: pending.authId });
    const user = await this.bean.user.findOneById(pending.userId);
    if (
      !user ||
      !auth ||
      !TableIdentity.isEqual(auth.userId, user.id) ||
      auth.authProviderId !== pending.providerId
    ) {
      return this.app.throw(401);
    }
    const provider = await this.app
      .scope('a-auth')
      .model.authProvider.get({ id: auth.authProviderId });
    if (
      !provider ||
      provider.disabled ||
      !this.bean.onion.authProvider.getOnionSliceEnabled(false, provider.providerName)
    ) {
      return this.app.throw(401);
    }
    const roles = await this.bean.role.findAllByUserId(user.id);
    const passport = { user, auth, roles };
    this.bean.passport.ensureAccountActive(passport);
    const legalAcceptance = await this.scope.service.legal.accept(user.id, version);
    const jwt = await this.bean.passport.signin(passport, { authToken: pending.authToken });
    this.$logger.debug('home_legal.signin.completed');
    return { jwt, legalAcceptance };
  }

  private _key(challenge: string, browserHash: string): string {
    return createHash('sha256').update(`${challenge}:${browserHash}`).digest('hex');
  }
}

export function hashSigninProof(proof?: string): string | undefined {
  if (!proof || !/^[a-f0-9]{64}$/.test(proof)) return;
  return createHash('sha256').update(proof).digest('hex');
}
