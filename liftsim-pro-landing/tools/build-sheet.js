#!/usr/bin/env node
'use strict';
// Renders sales-sheet.html to LiftSim-Pro-Sales-Sheet.pdf (US Letter, one page). Needs Playwright.
//   node tools/build-sheet.js
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const root = path.join(__dirname, '..');
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.join(root, 'sales-sheet.html'));
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.pdf({ path: path.join(root, 'LiftSim-Pro-Sales-Sheet.pdf'), format: 'Letter', printBackground: true, preferCSSPageSize: true });
  await b.close();
  console.log('Wrote LiftSim-Pro-Sales-Sheet.pdf');
})();
