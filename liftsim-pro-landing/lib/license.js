'use strict';
// Signed license keys for LiftSim Pro.
// Format: LSP1.<base64url JSON payload>.<base64url Ed25519 signature over "LSP1.<payload>">
// The private key never leaves the issuing machine/server. The app only holds the public key,
// so a customer can read the key format but cannot make a new valid key.
const crypto = require('crypto');

const PREFIX = 'LSP1';
const b64u = (buf) => Buffer.from(buf).toString('base64url');

// Must match the app's own name normalizer (function Wt): trim, upper-case, collapse non-alphanumerics.
function normalizeName(s) {
  return String(s || '').trim().toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
}

function loadPrivateKey(b64) {
  return crypto.createPrivateKey({ key: Buffer.from(b64, 'base64'), format: 'der', type: 'pkcs8' });
}

function publicKeyRawB64(privateKey) {
  const spki = crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'der' });
  return spki.subarray(spki.length - 32).toString('base64');
}

function signLicense(fields, privateKey) {
  const name = String(fields.name || '').trim();
  if (!normalizeName(name)) throw new Error('License holder name is required');
  const payload = {
    v: 1,
    id: fields.id,
    name,
    seats: fields.seats == null ? null : Number(fields.seats),
    issued: Number(fields.issued),
  };
  if (fields.expires) payload.expires = Number(fields.expires);
  if (fields.test) payload.test = true;
  const head = PREFIX + '.' + b64u(JSON.stringify(payload));
  const sig = crypto.sign(null, Buffer.from(head), privateKey);
  return head + '.' + b64u(sig);
}

// Server-side verifier (the app has its own copy built on tweetnacl). Used by tests and tools.
function verifyLicense(token, holderName, publicKeyRawB64String, nowSeconds = Math.floor(Date.now() / 1000)) {
  try {
    const parts = String(token || '').replace(/\s+/g, '').split('.');
    if (parts.length !== 3 || parts[0] !== PREFIX) return { ok: false, reason: 'format' };
    const spkiPrefix = Buffer.from('302a300506032b6570032100', 'hex');
    const pub = crypto.createPublicKey({
      key: Buffer.concat([spkiPrefix, Buffer.from(publicKeyRawB64String, 'base64')]),
      format: 'der',
      type: 'spki',
    });
    const okSig = crypto.verify(null, Buffer.from(parts[0] + '.' + parts[1]), pub, Buffer.from(parts[2], 'base64url'));
    if (!okSig) return { ok: false, reason: 'signature' };
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (payload.v !== 1) return { ok: false, reason: 'version' };
    if (!normalizeName(holderName) || normalizeName(holderName) !== normalizeName(payload.name)) return { ok: false, reason: 'name' };
    if (payload.expires && nowSeconds > payload.expires) return { ok: false, reason: 'expired' };
    return { ok: true, payload };
  } catch (e) {
    return { ok: false, reason: 'error' };
  }
}

function licenseId(seed) {
  return 'LS-' + crypto.createHash('sha256').update(String(seed)).digest('hex').slice(0, 10).toUpperCase();
}

module.exports = { PREFIX, normalizeName, loadPrivateKey, publicKeyRawB64, signLicense, verifyLicense, licenseId };
