import type { IInstanceRecord } from 'vona';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { get } from 'node:http';
import { describe, it } from 'node:test';
import { app } from 'vona-mock';

const staticPath = '/api/static/a/core/img/vona.svg';

function requestAsset(host: string, instanceName?: string) {
  const address = app.server?.address();
  assert.ok(app.meta.isTest && address && typeof address !== 'string');
  assert.ok(['::', '::1', '0.0.0.0', '127.0.0.1'].includes(address.address));
  return new Promise<{ status: number | undefined; body: string }>((resolve, reject) => {
    const req = get(
      {
        hostname: address.address === '::1' ? '::1' : '127.0.0.1',
        port: address.port,
        path: staticPath,
        agent: false,
        headers: {
          host,
          'accept': 'application/json',
          'x-vona-locale': 'en-us',
          ...(instanceName !== undefined && { 'x-vona-instance-name': instanceName }),
        },
        signal: AbortSignal.timeout(10_000),
      },
      res => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', chunk => (body += chunk));
        res.on('error', reject);
        res.on('end', () => resolve({ status: res.statusCode, body }));
      },
    );
    req.on('error', reject);
  });
}

describe('instance admission', { concurrency: false }, () => {
  it('keeps 423 generic and reports the actual rejection reason only in diagnostics', async () => {
    const suffix = randomUUID();
    const instanceName = `disabled-${suffix}` as keyof IInstanceRecord;
    const subdomainOffset = app.subdomainOffset!;
    const labels = [
      `unknown-${suffix}`,
      'region',
      ...Array.from({ length: subdomainOffset }).fill('test'),
    ];
    const host = labels.join('.');
    const logger = app.bean.logger.default;
    const events: Record<string, unknown>[] = [];
    const observe = (info: Record<string, unknown>) => {
      if (info.message === 'instance.admission.rejected' && info.path === staticPath) {
        events.push(info);
      }
    };
    const model = () => app.scope('a-instance').model.instance;
    const disabled = await app.bean.executor.mockCtx(() =>
      model().insert({ name: instanceName, title: 'Disabled instance fixture', disabled: true }),
    );
    try {
      assert.ok(disabled.id);
      logger.on('data', observe);
      for (const [selector, reason, source] of [
        [undefined, 'not_found', 'subdomains'],
        [`missing-${suffix}`, 'not_found', 'header'],
        [instanceName, 'disabled', 'prebound'],
      ] as const) {
        events.length = 0;
        const response = await requestAsset(host, selector);
        assert.equal(response.status, 423);
        assert.deepEqual(JSON.parse(response.body), { code: 423, message: 'Locked' });
        assert.equal(events.length, 1);
        const event = events[0];
        assert.equal(event.reason, reason);
        assert.equal(event.source, source);
        if (source === 'subdomains') {
          assert.equal(event.subdomainOffset, subdomainOffset);
          assert.equal(event.hostnameLabelCount, labels.length);
          assert.match(
            String(event.hint),
            new RegExp(`SERVER_SUBDOMAINOFFSET=${labels.length}\\b`),
          );
        } else {
          assert.ok(!('subdomainOffset' in event) && !('hostnameLabelCount' in event));
          assert.doesNotMatch(String(event.hint), /SERVER_SUBDOMAINOFFSET/);
        }
        assert.ok(!JSON.stringify(event).includes(suffix));
      }
    } finally {
      logger.off('data', observe);
      await app.bean.executor.mockCtx(() =>
        model().delete({ id: disabled.id }, { disableDeleted: true }),
      );
    }
  });
});
