import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { describe, it } from 'node:test';
import { acquireTestLock, app } from 'vona-mock';
import { ControllerPassport } from 'vona-module-home-user';

const password = 'test-password';

function withPublication<T>(fn: (version: string) => Promise<T>, version = 'test-v1') {
  return app.bean.executor.mockCtx(async () => {
    const config = app.ctx.config;
    Object.defineProperty(app.ctx, 'config', {
      value: {
        ...config,
        modules: {
          ...config.modules,
          'home-legal': { enabled: true, publication: { version } },
        },
      },
    });
    return await fn(version);
  });
}

function hasCode(code: number) {
  return (error: { code?: number }) => error.code === code;
}

async function removeUser(username: string) {
  const user = await app.bean.user.findOneByName(username);
  if (!user) return;
  await app.bean.passport.kickOut(user);
  const { model, cacheRedis } = app.scope('home-user');
  const activation = await cacheRedis.activationCurrent.get(user.id);
  if (activation) await cacheRedis.activation.del(activation);
  await cacheRedis.activationCurrent.del(user.id);
  await app.scope('home-legal').model.legalAcceptance.delete({ userId: user.id });
  await model.roleUser.delete({ userId: user.id });
  const provider = await app.bean.authProvider.get({
    providerName: 'auth-simple:simple',
    clientName: 'default',
  });
  const authModel = app.scope('a-auth').model.auth;
  const auth = await authModel.get({ userId: user.id, authProviderId: provider.id });
  if (auth) {
    await authModel.deleteById(auth.id);
    await app.scope('auth-simple').model.authSimple.deleteById(auth.profileId);
  }
  await app.bean.user.removeById(user.id);
}

describe('legalSignin.test.ts', { concurrency: false }, () => {
  it('requires current acceptance inside password registration and keeps email activation separate', async () => {
    const username = `legal-register-${crypto.randomUUID()}`;
    const email = `${username}@example.test`;
    const releaseMail = await acquireTestLock('a-mail');
    const mail = app.bean.mail;
    const send = mail.send;
    let activationSent = false;
    mail.send = async () => {
      activationSent = true;
    };
    try {
      await withPublication(async () => {
        const controller = app.bean._getBean(ControllerPassport);
        const data = {
          username,
          email,
          password,
          passwordConfirm: password,
          consumerUrl: app.util.getAbsoluteUrl('/home/user/activation'),
          captcha: { id: 'unused', token: 'unused' },
        };
        await assert.rejects(() => controller.register(data), hasCode(409));
        // Exercise the gate itself after password verification and uncommitted account creation.
        await assert.rejects(
          () =>
            app.bean.auth.authenticate('auth-simple:simple', {
              clientName: 'default',
              clientOptions: data,
              state: { intention: 'register', interactive: true },
            }),
          hasCode(409),
        );
        assert.equal(Boolean(app.bean.passport.current?.auth), false);
        assert.equal(activationSent, false);
      });
      await withPublication(async version => {
        assert.equal(Boolean(await app.bean.user.findOneByName(username)), false);
        const result = await app.bean._getBean(ControllerPassport).register({
          username,
          email,
          password,
          passwordConfirm: password,
          consumerUrl: app.util.getAbsoluteUrl('/home/user/activation'),
          captcha: { id: 'unused', token: 'unused' },
          legalVersion: version,
        });
        assert.equal(result.passport.user.activated, false);
        assert.equal(result.legalAcceptance?.legalVersion, version);
        const { entity, model } = app.scope('home-legal');
        for (const column of ['label', 'legalLocale', 'termsService', 'privacyPolicy']) {
          assert.equal(
            await app.bean.model.schema.hasColumn(entity.legalAcceptance.$table, column),
            false,
          );
        }
        const acceptance = await model.legalAcceptance.get({ userId: result.passport.user.id });
        assert.equal(acceptance?.legalVersion, version);
        assert.equal(String(acceptance?.id), result.legalAcceptance?.legalId);
        assert.equal(activationSent, true);
      });
    } finally {
      mail.send = send;
      releaseMail();
      await app.bean.executor.mockCtx(() => removeUser(username));
    }
  });

  it('uses the authenticated account receipt or a one-time continuation; rejects a stale checkbox', async () => {
    const acceptedName = `legal-existing-${crypto.randomUUID()}`;
    const otherName = `legal-other-${crypto.randomUUID()}`;
    const browserProof = randomBytes(32).toString('hex');
    let pendingKey: string | undefined;
    let acceptedId: string | undefined;
    let firstVersion: string | undefined;
    const login = (username: string, legalVersion?: string) =>
      app.bean._getBean(ControllerPassport).login({
        username,
        password,
        captcha: { id: 'unused', token: 'unused' },
        browserProof,
        legalVersion,
      });
    try {
      await withPublication(async version => {
        const acceptedUser = await app.bean.user.register({ name: acceptedName }, true);
        const otherUser = await app.bean.user.register({ name: otherName }, true);
        for (const user of [acceptedUser, otherUser]) {
          await app.scope('auth-simple').service.authSimple.createForUser(user.id, password);
        }
        app.ctx.locale = 'en-us';
        const receipt = await app
          .scope('home-legal')
          .service.legal.accept(acceptedUser.id, version);
        acceptedId = receipt.legalId;
        firstVersion = version;
        app.ctx.locale = 'zh-cn';
        const result = await login(acceptedName);
        assert.ok('passport' in result);
        assert.equal(result.legalAcceptance?.legalId, acceptedId);
      });
      const continuation = await withPublication(async version => {
        const pending = await login(otherName);
        assert.ok('challenge' in pending);
        const browserHash = createHash('sha256').update(browserProof).digest('hex');
        pendingKey = createHash('sha256')
          .update(`${pending.challenge}:${browserHash}`)
          .digest('hex');
        assert.equal('jwt' in pending || 'passport' in pending, false);
        assert.equal(Boolean(app.bean.passport.current?.auth), false);
        assert.equal(pending.version, version);
        return { challenge: pending.challenge, legalVersion: version, browserProof };
      });
      const revisedVersion = 'test-v2';
      const confirm = (proof: string, legalVersion = continuation.legalVersion) =>
        app.bean
          ._getBean(ControllerPassport)
          .continueSignin({ ...continuation, browserProof: proof, legalVersion });
      await withPublication(async version => {
        await assert.rejects(() => confirm(browserProof), hasCode(409));
        assert.equal(Boolean(app.bean.passport.current?.auth), false);
        await assert.rejects(() => confirm(randomBytes(32).toString('hex'), version), hasCode(401));
        const result = await confirm(browserProof, version);
        assert.equal(result.passport.user.name, otherName);
        assert.ok(result.jwt.accessToken);
        assert.equal(result.legalAcceptance?.legalVersion, version);
        assert.ok(result.legalAcceptance.legalId !== acceptedId);
        const records = await app.scope('home-legal').model.legalAcceptance.select({
          where: { userId: result.passport.user.id },
        });
        assert.equal(records.length, 1);
        assert.equal(String(records[0].id), result.legalAcceptance.legalId);
        assert.equal(records[0].legalVersion, version);
      }, revisedVersion);
      await withPublication(async version => {
        await assert.rejects(() => confirm(browserProof, version), hasCode(401));
        assert.equal(Boolean(app.bean.passport.current?.auth), false);
      }, revisedVersion);
      await withPublication(async version => {
        assert.notEqual(version, firstVersion);
        await assert.rejects(() => login(acceptedName, firstVersion), hasCode(409));
        assert.equal(Boolean(app.bean.passport.current?.auth), false);
      }, revisedVersion);
    } finally {
      await app.bean.executor.mockCtx(async () => {
        if (pendingKey) await app.scope('home-legal').cacheRedis.pendingSignin.del(pendingKey);
        await removeUser(otherName);
        await removeUser(acceptedName);
      });
    }
  });
});
