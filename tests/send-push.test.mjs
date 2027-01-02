import test from 'node:test';
import assert from 'node:assert/strict';
import * as webpush from 'web-push';
import handler, { resolveVapidConfig } from '../api/send-push.ts';

function createMockRes() {
  return {
    statusCode: 200,
    headers: new Map(),
    body: null,
    ended: false,
    setHeader(name, value) {
      this.headers.set(name.toLowerCase(), value);
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      this.ended = true;
      return this;
    },
    end() {
      this.ended = true;
      return this;
    },
  };
}

test('resolveVapidConfig derives public key from VAPID_PRIVATE_KEY and trims surrounding quotes/whitespace', () => {
  const keys = webpush.generateVAPIDKeys();
  const cfg = resolveVapidConfig({
    VAPID_PRIVATE_KEY: `  "${keys.privateKey}" \n`,
  });

  assert.equal(cfg.configured, true);
  assert.equal(cfg.publicKey, keys.publicKey);
  if (cfg.configured) {
    assert.equal(cfg.privateKey, keys.privateKey);
  }
});

test('resolveVapidConfig detects mismatched VAPID_PUBLIC_KEY and missing VAPID_PRIVATE_KEY', () => {
  const missing = resolveVapidConfig({});
  assert.equal(missing.configured, false);
  if (!missing.configured) {
    assert.match(missing.error, /Push delivery is not configured/);
  }

  const pairA = webpush.generateVAPIDKeys();
  const pairB = webpush.generateVAPIDKeys();
  const mismatch = resolveVapidConfig({
    VAPID_PRIVATE_KEY: pairA.privateKey,
    VAPID_PUBLIC_KEY: pairB.publicKey,
  });
  assert.equal(mismatch.configured, false);
  assert.equal(mismatch.publicKey, pairA.publicKey);
  if (!mismatch.configured) {
    assert.match(mismatch.error, /does not match/);
  }
});

test('GET /api/send-push reports active configuration status and public key without leaking private key', async () => {
  const prevPriv = process.env.VAPID_PRIVATE_KEY;
  const prevPub = process.env.VAPID_PUBLIC_KEY;
  try {
    delete process.env.VAPID_PRIVATE_KEY;
    delete process.env.VAPID_PUBLIC_KEY;

    const unconfiguredRes = createMockRes();
    await handler({ method: 'GET' }, unconfiguredRes);
    assert.equal(unconfiguredRes.statusCode, 200);
    assert.equal(unconfiguredRes.body.configured, false);
    assert.ok(typeof unconfiguredRes.body.publicKey === 'string');
    assert.equal('privateKey' in unconfiguredRes.body, false);

    const keys = webpush.generateVAPIDKeys();
    process.env.VAPID_PRIVATE_KEY = keys.privateKey;

    const configuredRes = createMockRes();
    await handler({ method: 'GET' }, configuredRes);
    assert.equal(configuredRes.statusCode, 200);
    assert.equal(configuredRes.body.configured, true);
    assert.equal(configuredRes.body.publicKey, keys.publicKey);
    assert.equal('privateKey' in configuredRes.body, false);
  } finally {
    if (prevPriv === undefined) delete process.env.VAPID_PRIVATE_KEY;
    else process.env.VAPID_PRIVATE_KEY = prevPriv;
    if (prevPub === undefined) delete process.env.VAPID_PUBLIC_KEY;
    else process.env.VAPID_PUBLIC_KEY = prevPub;
  }
});

test('POST /api/send-push returns 503 when VAPID_PRIVATE_KEY is missing', async () => {
  const prevPriv = process.env.VAPID_PRIVATE_KEY;
  try {
    delete process.env.VAPID_PRIVATE_KEY;
    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        body: { title: 'Test', body: 'Hello' },
      },
      res
    );
    assert.equal(res.statusCode, 503);
    assert.match(res.body.error, /Push delivery is not configured/);
  } finally {
    if (prevPriv === undefined) delete process.env.VAPID_PRIVATE_KEY;
    else process.env.VAPID_PRIVATE_KEY = prevPriv;
  }
});
