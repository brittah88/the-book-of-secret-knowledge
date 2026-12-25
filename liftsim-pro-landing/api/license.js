'use strict';
// GET /api/license?session_id=cs_... -> signed license key for a paid Checkout Session.
// Stateless: the same paid session always yields the same key, so no database is needed.
const stripe = require('../lib/stripe');
const { findPlan } = require('../lib/plans');
const { loadPrivateKey, signLicense, licenseId } = require('../lib/license');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const id = String((req.query && req.query.session_id) || '');
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return res.status(400).json({ error: 'Missing or invalid session.' });
  try {
    const s = await stripe.get('checkout/sessions/' + id);
    if (s.payment_status !== 'paid') return res.status(402).json({ error: 'This payment is not complete yet.' });
    const test = !s.livemode;
    if (test && process.env.ALLOW_TEST_LICENSES !== '1') return res.status(403).json({ error: 'Test-mode payments do not issue licenses.' });
    const plan = findPlan(s.metadata && s.metadata.plan);
    const field = (s.custom_fields || []).find((f) => f.key === 'license_holder');
    const name = field && field.text && field.text.value;
    if (!plan || !name) return res.status(422).json({ error: 'This order is missing its plan or license holder name. Contact support.' });
    if (!process.env.LICENSE_PRIVATE_KEY_B64) return res.status(500).json({ error: 'Licensing is not configured.' });

    const qty = Math.min(50, Math.max(1, parseInt(s.metadata && s.metadata.qty, 10) || 1));
    const seats = plan.seats == null ? null : plan.seats * qty;
    const issued = s.created;
    const expires = test ? issued + 7 * 86400 : plan.termYears ? issued + Math.round(plan.termYears * 365 * 86400) : null;
    const key = signLicense({ id: licenseId(s.id), name, seats, issued, expires, test }, loadPrivateKey(process.env.LICENSE_PRIVATE_KEY_B64));
    res.status(200).json({ name: name.trim(), seats, plan: plan.name, expires, test, key });
  } catch (e) {
    res.status(e.status === 404 ? 404 : 500).json({ error: 'We could not load this license. Contact support with your receipt.' });
  }
};
