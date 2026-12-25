#!/usr/bin/env node
'use strict';
// Builds LiftSim Pro v1.1 from your v1.0 HTML:
//   1. replaces the forgeable name-derived key check with signature verification (public key only),
//   2. adds "Copy for spreadsheet" next to "Copy record as text" on the training record.
//   node tools/build-app.js --in path/to/LiftSim-Pro.html --pub "$(cat private/license-public-key.b64)" --out path/to/LiftSim-Pro-v1.1.html
const fs = require('fs');
const path = require('path');

const a = {};
for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
if (!a.in || !a.pub || !a.out) { console.error('Usage: node tools/build-app.js --in v1.0.html --pub <public key base64> --out v1.1.html'); process.exit(1); }
if (Buffer.from(a.pub, 'base64').length !== 32) { console.error('Public key must be 32 bytes, base64.'); process.exit(1); }

let s = fs.readFileSync(a.in, 'utf8');
function swap(from, to, label) {
  const n = s.split(from).length - 1;
  if (n !== 1) throw new Error(`Patch "${label}" expected 1 match, found ${n}. Is this the v1.0 file?`);
  s = s.replace(from, () => to);
}

// 1. License verification
const oldOt = 'function ot(a,t){const e=String(t||"").toUpperCase().replace(/[^A-Z0-9]/g,""),i=it(a).replace(/-/g,"");return!!i&&e===i}';
const newOt = 'function ot(a,t){try{const m=String(t||"").replace(/\\s+/g,"").split(".");if(m.length!==3||m[0]!=="LSP1"||!Wt(a))return!1;const u=q=>{q=q.replace(/-/g,"+").replace(/_/g,"/");while(q.length%4)q+="=";const b=atob(q),r=new Uint8Array(b.length);for(let n=0;n<b.length;n++)r[n]=b.charCodeAt(n);return r};if(!nacl.sign.detached.verify(new TextEncoder().encode(m[0]+"."+m[1]),u(m[2]),u("' + a.pub.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '")))return!1;const p=JSON.parse(new TextDecoder().decode(u(m[1])));return p.v===1&&Wt(p.name)===Wt(a)&&!(p.expires&&Date.now()/1e3>p.expires)}catch(e){return!1}}';
swap(oldOt, newOt, 'verify');
swap('key:it(o),date:Date.now()', 'key:d.replace(/\\s+/g,""),date:Date.now()', 'store key');
swap('placeholder="LSP-XXXX-XXXX-XXXX-XXXX"', 'placeholder="Paste the license key from your license card"', 'placeholder');
swap('That key does not match this license holder name. Check the spelling on your license card, then try again.', 'That license key is not valid for this license holder name, or it has expired. Copy the name and the key exactly from your license card, then try again.', 'error text');

// 2. Spreadsheet copy
swap('<button class="btn primary" id="copyRec">Copy record as text</button>', '<button class="btn primary" id="copyRec">Copy record as text</button> <button class="btn" id="copyTsv">Copy for spreadsheet</button>', 'tsv button');
const tsv = 'a("#copyTsv").onclick=()=>{const c=v=>String(v).replace(/[\\t\\r\\n]+/g," ").trim(),rows=[],g=a("#recordBody");g.querySelectorAll("section.doc-s").forEach(S=>{const h=c((S.querySelector("h3")||{}).innerText||"");S.querySelectorAll("tr").forEach(r=>rows.push([h,...[...r.children].map(x=>c(x.innerText))].join("\\t")))});const k=rows.join("\\n"),M=()=>a("#copyMsg").textContent="Copied. Paste into Excel or Google Sheets.";try{navigator.clipboard.writeText(k).then(M,()=>{a("#copyMsg").textContent="Your browser blocked copying. Use Copy record as text."})}catch{a("#copyMsg").textContent="Your browser blocked copying. Use Copy record as text."}},';
swap('y(),a("#copyRec").onclick=', 'y(),' + tsv + 'a("#copyRec").onclick=', 'tsv handler');

// 3. Inline tweetnacl (public domain) before the app script
const nacl = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'tweetnacl', 'nacl-fast.min.js'), 'utf8');
swap('<script>', '<script>/* tweetnacl 1.0.3, public domain, signature verification only */' + nacl + '</script><script>', 'nacl insert');

fs.mkdirSync(path.dirname(path.resolve(a.out)), { recursive: true });
fs.writeFileSync(a.out, s);
console.log('Built ' + a.out + ' (' + Math.round(s.length / 1024) + ' KB)');
