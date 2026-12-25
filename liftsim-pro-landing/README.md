# LiftSim Pro site, checkout and licensing

Everything here is safe to keep in a public repo: **no secrets, no app code**. Your private signing key and the LiftSim Pro app files live only on your computer and in Vercel's environment settings.

## What is here
| Path | What it does |
|---|---|
| `index.html` | The brochure-style landing page. Photo slots read from `images/`. |
| `sales-sheet.html` → `LiftSim-Pro-Sales-Sheet.pdf` | One-page sales sheet. Rebuild with `node tools/build-sheet.js`. |
| `success.html` | Shown after payment. Displays the buyer's license key. |
| `api/plans.js`, `api/checkout.js`, `api/license.js` | Vercel functions: read prices from Stripe, start Checkout, issue the key. |
| `lib/license.js` | Signs and verifies license keys (Ed25519). |
| `config/plans.json` | **Example** plans. Edit names, seats and term to match your real offer. |
| `tools/keygen.js` | One-time: creates your signing key pair. |
| `tools/issue-license.js` | Issue a key by hand (for direct sales through your contacts). |
| `tools/build-app.js` | Builds LiftSim Pro v1.1 (signed-key check + spreadsheet copy) from your v1.0 file. |
| `tests/` | `npm test` checks licensing, the API handlers and the marketing claims. `tests/e2e-app.js` tests the built app in a real browser. |

## One-time setup
1. `npm install`
2. `node tools/keygen.js` on **your own computer**. Back up `private/license-private-key.b64` in a password manager. Never commit or share it. If you lose it you cannot issue new licenses, and if someone else gets it they can issue unlimited licenses.
3. Build the app people will receive:
   `node tools/build-app.js --in LiftSim-Pro.html --pub "$(cat private/license-public-key.b64)" --out LiftSim-Pro-v1.1.html`
   then run `APP=... KEY=... HOLDER=... node tests/e2e-app.js` (issue a test key first with `tools/issue-license.js`).
4. Stripe: create one Product + one Price per plan in `config/plans.json`. Put each Price ID in the matching `PRICE_ID_*` variable.
5. Vercel: import this folder as a project and set the variables in `.env.example` (`STRIPE_SECRET_KEY`, `LICENSE_PRIVATE_KEY_B64`, `SITE_URL`, price IDs). Use Stripe **test** keys and `ALLOW_TEST_LICENSES=1` first; test licenses expire in 7 days. Switch to live keys and remove `ALLOW_TEST_LICENSES` when ready.

## Selling without Stripe
`node tools/issue-license.js --name "Company LLC" --seats 25` prints a license card with the key. Each issue is appended to `private/issued-licenses.log`.

## Known limits
- Keys are checked offline in the app, so a key cannot be revoked after the fact. Use `termYears` (expiring keys) if you need that, and update the License Agreement's term to match.
- A buyer who loses their key needs you to reissue it with `issue-license.js` (use the same holder name).
- Existing v1.0 keys (`LSP-XXXX-...`) do not work in v1.1.
- Have a Nevada business attorney finish the License Agreement (it is marked "draft for attorney review") and review sales tax on software.
