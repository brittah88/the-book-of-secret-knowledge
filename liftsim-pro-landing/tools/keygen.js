#!/usr/bin/env node
'use strict';
// One-time: create YOUR signing key pair. Run this on your own computer.
//   node tools/keygen.js
// Writes private/license-private-key.b64 (SECRET: back it up, never share, never commit)
// and private/license-public-key.b64 (goes into the app build; safe to share).
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { publicKeyRawB64 } = require('../lib/license');

const dir = path.join(process.cwd(), 'private');
const privFile = path.join(dir, 'license-private-key.b64');
if (fs.existsSync(privFile)) { console.error('A private key already exists at ' + privFile + '. Not overwriting it. Losing or replacing it invalidates every license you have issued.'); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const { privateKey } = crypto.generateKeyPairSync('ed25519');
fs.writeFileSync(privFile, privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'), { mode: 0o600 });
fs.writeFileSync(path.join(dir, 'license-public-key.b64'), publicKeyRawB64(privateKey));
console.log('Created private/license-private-key.b64 (SECRET) and private/license-public-key.b64.\nBack up the private key somewhere safe (password manager). Anyone who has it can issue unlimited licenses.');
