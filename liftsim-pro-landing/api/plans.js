'use strict';
// GET /api/plans -> plans with live prices read from Stripe, so prices live in one place only.
const stripe = require('../lib/stripe');
const { plans } = require('../lib/plans');

module.exports = async (req, res) => {
  try {
    const out = [];
    for (const p of plans) {
      const priceId = process.env[p.priceEnv];
      if (!priceId) continue;
      const price = await stripe.get('prices/' + encodeURIComponent(priceId));
      out.push({ id: p.id, name: p.name, seats: p.seats, blurb: p.blurb, termYears: p.termYears, amount: price.unit_amount, currency: price.currency });
    }
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    res.status(200).json({ plans: out });
  } catch (e) {
    res.status(e.status || 500).json({ error: 'Pricing is not available right now.' });
  }
};
