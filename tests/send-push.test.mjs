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

test('POST /api/send-push omits Bearer header for sb_secret_ keys and falls back to client DB credentials if service key query fails', async (t) => {
  const keys = webpush.generateVAPIDKeys();
  const prevEnv = {
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
  };

  Object.assign(process.env, {
    VAPID_PRIVATE_KEY: keys.privateKey,
    SUPABASE_URL: 'https://primary.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_primary_test',
    VITE_SUPABASE_URL: 'https://client.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'sb_publishable_client_test',
  });

  const seenCalls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const headers = new Headers(init?.headers);
    const apiKey = headers.get('apikey');
    const auth = headers.get('Authorization');
    seenCalls.push({ url: String(url), apiKey, auth });

    if (apiKey === 'sb_secret_primary_test') {
      assert.equal(auth, null, 'sb_secret_ key must not send Authorization: Bearer');
      return new Response(JSON.stringify({ message: 'permission denied for table push_subscriptions' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify([]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  try {
    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        body: { title: 'Test Alert', body: 'Checking DB fallback' },
      },
      res
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.total, 0);
    assert.ok(seenCalls.some((c) => c.apiKey === 'sb_publishable_client_test'));
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

