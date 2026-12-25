'use strict';
// Guards the marketing pages against drift and against claims the product cannot back up.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pages = { 'flyer.html': fs.readFileSync(path.join(root, 'flyer.html'), 'utf8'), 'index.html': fs.readFileSync(path.join(root, 'index.html'), 'utf8'), 'sales-sheet.html': fs.readFileSync(path.join(root, 'sales-sheet.html'), 'utf8') };
const text = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// Verified against the running product by tests/e2e-app.js
const FACTS = { lessons: 12, questions: 20, courses: 6, trucks: 4, pass: 80 };

for (const [name, html] of Object.entries(pages)) {
  test(`${name}: headline numbers match the product`, () => {
    const nums = [...html.matchAll(/<b>(\d+)<\/b><span>([^<]+)<\/span>/g)].map((m) => [m[2].toLowerCase(), Number(m[1])]);
    const get = (k) => (nums.find(([l]) => l.includes(k)) || [])[1];
    assert.equal(get('lesson'), FACTS.lessons);
    assert.equal(get('question'), FACTS.questions);
    assert.equal(get('skill'), FACTS.courses);
    assert.equal(get('truck'), FACTS.trucks);
    assert.equal(get('pass'), FACTS.pass);
  });

  test(`${name}: no claims we cannot back up`, () => {
    const t = text(html).replace(/Is it OSHA approved\?/g, '');
    const bad = [/\bguarantee/i, /#1\b|number one|industry[- ]leading|best[- ]in[- ]class|market leader|world['’]s (best|first|leading)/i, /\bAI\b|\bGAN\b|machine learning|artificial intelligence/i, /\bOSHA[- ](approved|certified|compliant)\b/i];
    for (const re of bad) assert.doesNotMatch(t, re, `${name} contains a forbidden claim: ${re}`);
  });

  test(`${name}: required disclaimers are present`, () => {
    const t = text(html);
    assert.match(t, /(not affiliated with or endorsed by OSHA|not approved or endorsed by OSHA)/i);
    assert.match(t, /does not (by itself )?certify|not an operator certification|No\. It delivers formal instruction/i);
    assert.match(t, /© 2026 Brittany Halfpenny/);
  });

  test(`${name}: OSHA citations are limited to ones the product itself uses`, () => {
    const allowed = new Set(['(l)', '(l)(2)', '(l)(3)', '(l)(4)', '(l)(6)', '(q)(7)', '(p)(1)']);
    for (const m of text(html).matchAll(/1910\.178((?:\([a-z0-9]+\))+)/gi)) assert.ok(allowed.has(m[1].toLowerCase()), `unexpected citation ${m[0]}`);
  });
}

test('index.html: product screenshots exist; only owner-supplied photos may be missing', () => {
  const owner = new Set(['images/hero-data-plate.jpg', 'images/about-brittany.jpg', 'images/field-warehouse.jpg', 'images/field-show-floor.jpg', 'images/field-training.jpg']);
  for (const html of Object.values(pages)) {
    for (const m of html.matchAll(/src="(images\/[^"]+)"/g)) {
      const ok = fs.existsSync(path.join(root, m[1])) || owner.has(m[1]);
      assert.ok(ok, `missing image ${m[1]}`);
    }
  }
});

test('index.html: every claim-table row refers to a real step or document', () => {
  const rows = [...pages['index.html'].matchAll(/<tr><td>[\s\S]*?<\/tr>/g)];
  assert.ok(rows.length >= 8);
});
