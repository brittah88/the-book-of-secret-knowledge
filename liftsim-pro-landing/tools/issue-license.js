#!/usr/bin/env node
'use strict';
// Issue a license by hand (for direct sales to your own contacts, no Stripe needed).
//   node tools/issue-license.js --name "Desert Expo Services LLC" --seats 25 [--years 1]
// Reads the private key from private/license-private-key.b64 or $LICENSE_PRIVATE_KEY_B64.
const fs = require('fs');
const path = require('path');
const { loadPrivateKey, signLicense, licenseId } = require('../lib/license');

const a = {};
for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
if (!a.name) { console.error('Usage: node tools/issue-license.js --name "Holder name" [--seats 25] [--years 1]'); process.exit(1); }
const keyFile = path.join(process.cwd(), 'private', 'license-private-key.b64');
const b64 = process.env.LICENSE_PRIVATE_KEY_B64 || (fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8').trim() : '');
if (!b64) { console.error('No private key found. Run: node tools/keygen.js'); process.exit(1); }
const issued = Math.floor(Date.now() / 1000);
const expires = a.years ? issued + Math.round(Number(a.years) * 365 * 86400) : null;
const id = licenseId(a.name + '|' + issued);
const key = signLicense({ id, name: a.name, seats: a.seats ? Number(a.seats) : null, issued, expires }, loadPrivateKey(b64));
const log = path.join(process.cwd(), 'private', 'issued-licenses.log');
fs.mkdirSync(path.dirname(log), { recursive: true });
fs.appendFileSync(log, JSON.stringify({ id, name: a.name, seats: a.seats || null, issued: new Date(issued * 1000).toISOString(), expires: expires ? new Date(expires * 1000).toISOString() : null }) + '\n');
console.log(['LIFTSIM PRO LICENSE', 'License holder: ' + a.name, 'Trainees/devices: ' + (a.seats || 'per purchase record'), 'License ID: ' + id, 'Expires: ' + (expires ? new Date(expires * 1000).toDateString() : 'does not expire'), '', 'License key (copy all of it):', key].join('\n'));
