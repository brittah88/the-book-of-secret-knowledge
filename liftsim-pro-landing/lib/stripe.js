'use strict';
// Minimal Stripe REST helper (no SDK, so the project has no runtime dependencies).
function flatten(obj, prefix, out) {
  out = out || [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((item, i) => (typeof item === 'object' ? flatten(item, `${key}[${i}]`, out) : out.push([`${key}[${i}]`, String(item)])));
    else if (typeof v === 'object') flatten(v, key, out);
    else out.push([key, String(v)]);
  }
  return out;
}

async function call(method, path, params) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) throw Object.assign(new Error('STRIPE_SECRET_KEY is not set'), { status: 500 });
  const init = { method, headers: { Authorization: 'Bearer ' + secret } };
  let url = 'https://api.stripe.com/v1/' + path;
  if (params) {
    const body = new URLSearchParams(flatten(params)).toString();
    if (method === 'GET') url += '?' + body;
    else { init.body = body; init.headers['Content-Type'] = 'application/x-www-form-urlencoded'; }
  }
  const r = await fetch(url, init);
  const data = await r.json();
  if (!r.ok) throw Object.assign(new Error((data.error && data.error.message) || 'Stripe error'), { status: r.status });
  return data;
}

module.exports = { flatten, get: (p, q) => call('GET', p, q), post: (p, b) => call('POST', p, b) };
