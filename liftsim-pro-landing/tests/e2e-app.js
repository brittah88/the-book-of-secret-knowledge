'use strict';
// End-to-end check of a built LiftSim Pro v1.1 file in a real browser (Chromium via Playwright).
//   APP=/path/to/LiftSim-Pro-v1.1.html KEY="LSP1...." HOLDER="Example Training Co." [SHOTS=/dir] node tests/e2e-app.js
// Verifies activation (good, wrong-name, tampered, old-style keys), the counts the website quotes,
// and the spreadsheet/text record copy. Optionally saves product screenshots.
const { chromium } = require('playwright');
const assert = require('assert');
const { APP, KEY, HOLDER, SHOTS } = process.env;
if (!APP || !KEY || !HOLDER) { console.error('Set APP, KEY and HOLDER.'); process.exit(1); }

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  const shot = async (n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` });
  await p.goto('file://' + APP);

  const activate = async (name, key) => {
    await p.fill('#actName', name); await p.fill('#actKey', key);
    if (!(await p.isChecked('#actAgree'))) await p.check('#actAgree');
    await p.click('#actGo'); await p.waitForTimeout(250);
    return (await p.textContent('#actErr')).trim();
  };
  const parts = KEY.split('.');
  assert.match(await activate('Other Company', KEY), /not valid/, 'wrong holder name must be refused');
  assert.match(await activate(HOLDER, parts[0] + '.' + parts[1].slice(0, -2) + 'AA.' + parts[2]), /not valid/, 'tampered key must be refused');
  assert.match(await activate(HOLDER, 'LSP-ABCD-EFGH-JKLM-NPQR'), /not valid/, 'old-style key must be refused');
  assert.equal(await activate(HOLDER, KEY), '', 'valid key must activate');
  await p.waitForTimeout(400);
  assert.match(await p.textContent('#mastR'), /Licensed to/);

  // Facts quoted on the website
  const home = await p.evaluate(() => document.body.innerText);
  assert.match(home, /0 of 12 lessons/); assert.match(home, /20 questions · pass at 80%/); assert.match(home, /0 of 6 completed/);
  for (const t of ['Counterbalance', 'Reach truck', 'Order picker', 'Pallet truck']) assert.ok(home.includes(t), 'truck missing: ' + t);
  assert.match(home, /rated 5,000 lb at 24 in · max lift 15′ 7″/);
  assert.equal(await p.locator('#lessonNav button, #lessonNav a').count(), 0, 'lesson nav is only built when classroom opens');

  await p.fill('#tName', 'Sample Trainee'); await p.fill('#tEmp', HOLDER); await p.fill('#tId', '1042');
  await shot('home');
  const step = (i) => p.locator('li.step').nth(i);
  await step(0).click(); await p.waitForTimeout(400);
  assert.equal(await p.locator('#lessonNav button, #lessonNav a').count(), 12, '12 lessons');
  await shot('classroom'); await p.click('#lessonBack');
  await step(1).click(); await p.waitForTimeout(400); await shot('quiz'); await p.click('#quizBack');
  await step(2).click(); await p.waitForTimeout(2500); await shot('inspection');
  assert.match(await p.textContent('body'), /0 of 16 items checked/); await p.click('#stageExit'); await p.waitForTimeout(500);
  await step(3).click(); await p.waitForTimeout(2000); await p.click('#briefGo'); await p.waitForTimeout(800);
  await p.keyboard.press('e'); await p.keyboard.press('b');
  await p.keyboard.down('i'); await p.waitForTimeout(1200); await p.keyboard.up('i'); await p.waitForTimeout(400);
  await shot('simulator'); await p.keyboard.press('Escape'); await p.click('#pmQuit'); await p.waitForTimeout(600);

  await step(6).click(); await p.waitForTimeout(600); await shot('record');
  await p.click('#copyTsv'); await p.waitForTimeout(300);
  assert.match(await p.textContent('#copyMsg'), /Copied/);
  const tsv = await p.evaluate(() => navigator.clipboard.readText());
  assert.ok(tsv.split('\n').length > 5 && tsv.includes('\t'), 'spreadsheet copy has tab-separated rows');
  assert.ok(/Simulator final evaluation/.test(tsv));
  await p.click('#copyRec'); await p.waitForTimeout(300);
  assert.match(await p.textContent('#copyMsg'), /Copied/);
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /Sample Trainee/);
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS: activation, facts, record copy (text + spreadsheet)');
  await b.close();
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
