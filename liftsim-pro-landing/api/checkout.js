'use strict';
// POST /api/checkout {plan} -> {url} of a Stripe Checkout page.
const stripe = require('../lib/stripe');
const { findPlan } = require('../lib/plans');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const plan = findPlan(body.plan);
    const priceId = plan && process.env[plan.priceEnv];
    if (!plan || !priceId) return res.status(400).json({ error: 'Unknown plan.' });
    const qty = Math.min(50, Math.max(1, Math.floor(Number(body.quantity)) || 1));
    const site = (process.env.SITE_URL || '').replace(/\/$/, '');
    if (!site) return res.status(500).json({ error: 'SITE_URL is not set.' });

    const session = await stripe.post('checkout/sessions', {
      mode: 'payment',
      line_items: [{ price: priceId, quantity: qty }],
      custom_fields: [{
        key: 'license_holder',
        label: { type: 'custom', custom: 'License holder (company or person)' },
        type: 'text',
        text: { minimum_length: 2, maximum_length: 120 },
      }],
      custom_text: { submit: { message: 'Your license key appears on the next page. The name above must match the license holder exactly when you activate LiftSim Pro.' } },
      billing_address_collection: 'required',
      tax_id_collection: { enabled: true },
      allow_promotion_codes: true,
      metadata: { plan: plan.id, qty: String(qty) },
      success_url: site + '/success.html?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: site + '/#pricing',
    });
    res.status(200).json({ url: session.url });
  } catch (e) {
    res.status(e.status || 500).json({ error: 'Checkout could not start. Please try again or request a demo.' });
  }
};
