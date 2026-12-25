'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const L = require('../lib/license');

const { privateKey } = crypto.generateKeyPairSync('ed25519');
const pub = L.publicKeyRawB64(privateKey);
const now = Math.floor(Date.now() / 1000);
const mk = (o = {}) => L.signLicense({ id: 'LS-TEST', name: 'Desert Expo Services LLC', seats: 25, issued: now, ...o }, privateKey);

test('valid key verifies, ignoring case and punctuation in the name', () => {
  assert.ok(L.verifyLicense(mk(), 'desert expo services, llc', pub).ok);
});
test('wrong holder name fails', () => assert.equal(L.verifyLicense(mk(), 'Someone Else Inc', pub).reason, 'name'));
test('tampered payload fails', () => {
  const [h, p, s] = mk().split('.');
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, 'base64url')), seats: 9999 })).toString('base64url');
  assert.equal(L.verifyLicense([h, forged, s].join('.'), 'Desert Expo Services LLC', pub).reason, 'signature');
});
test('key from a different signer fails', () => {
  const other = crypto.generateKeyPairSync('ed25519').privateKey;
  const k = L.signLicense({ id: 'x', name: 'Desert Expo Services LLC', issued: now }, other);
  assert.equal(L.verifyLicense(k, 'Desert Expo Services LLC', pub).reason, 'signature');
});
test('expired key fails', () => assert.equal(L.verifyLicense(mk({ expires: now - 10 }), 'Desert Expo Services LLC', pub).reason, 'expired'));
test('private key round-trips through base64 DER', () => {
  const b64 = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');
  assert.equal(L.publicKeyRawB64(L.loadPrivateKey(b64)), pub);
});

// API handlers with Stripe stubbed
function res() { return { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.c = c; return this; }, json(b) { this.b = b; return this; } }; }
test('license API: paid live session issues a key that verifies; unpaid and test sessions are refused', async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_x';
  process.env.LICENSE_PRIVATE_KEY_B64 = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');
  const handler = require('../api/license');
  const session = (o) => ({ id: 'cs_live_abc123', created: now, livemode: true, payment_status: 'paid', metadata: { plan: 'annual-10', qty: '3' }, custom_fields: [{ key: 'license_holder', text: { value: ' Desert Expo Services LLC ' } }], ...o });
  const run = async (s, id = 'cs_live_abc123') => { global.fetch = async () => ({ ok: true, json: async () => s }); const r = res(); await handler({ query: { session_id: id } }, r); return r; };

  const ok = await run(session());
  assert.equal(ok.c, 200); assert.equal(ok.b.seats, 30);
  assert.equal(L.verifyLicense(ok.b.key, 'Desert Expo Services LLC', pub).payload.expires, now + 365 * 86400, 'expires one year after purchase');
  assert.ok(L.verifyLicense(ok.b.key, 'Desert Expo Services LLC', pub).ok);
  assert.equal((await run(session())).b.key, ok.b.key, 'same order gives the same key');
  assert.equal((await run(session({ payment_status: 'unpaid' }))).c, 402);
  assert.equal((await run(session({ livemode: false }), 'cs_test_abc')).c, 403);
  assert.equal((await run(session(), 'not-a-session')).c, 400);
  assert.equal((await run(session({ metadata: { plan: 'bogus' } }))).c, 422);
});
test('checkout API builds a Stripe session for a known plan only', async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_x'; process.env.SITE_URL = 'https://example.test/'; process.env.PRICE_ID_ANNUAL_10 = 'price_123';
  const handler = require('../api/checkout');
  let sent;
  global.fetch = async (url, init) => { sent = new URLSearchParams(init.body); return { ok: true, json: async () => ({ url: 'https://checkout.stripe.com/c/pay/xyz' }) }; };
  const r = res(); await handler({ method: 'POST', body: { plan: 'annual-10', quantity: 3 } }, r);
  assert.equal(r.b.url, 'https://checkout.stripe.com/c/pay/xyz');
  assert.equal(sent.get('line_items[0][price]'), 'price_123');
  assert.equal(sent.get('line_items[0][quantity]'), '3');
  assert.equal(sent.get('metadata[qty]'), '3');
  assert.equal(sent.get('custom_fields[0][key]'), 'license_holder');
  assert.equal(sent.get('success_url'), 'https://example.test/success.html?session_id={CHECKOUT_SESSION_ID}');
  const bad = res(); await handler({ method: 'POST', body: { plan: 'nope' } }, bad); assert.equal(bad.c, 400);
});
