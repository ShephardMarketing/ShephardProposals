// Receives a client's response to a proposal and forwards it to Shephard.
// Delivery (any that are configured):
//   RESPONSE_WEBHOOK_URL  - any webhook (Slack incoming webhook, Zapier, Make). Gets {text, ...fields}.
//   RESEND_API_KEY + RESPONSE_EMAIL_TO (+ RESPONSE_EMAIL_FROM) - email via Resend.
// Returns {delivered:true} only if at least one delivery succeeded; the page falls back to email otherwise.
const crypto = require('crypto');

function token(secret) {
  return crypto.createHash('sha256').update('shephard-proposal:' + secret).digest('hex');
}
function cookie(req, name) {
  const raw = req.headers.cookie || '';
  const m = raw.split(/;\s*/).find((c) => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : null;
}
// Keep in sync with PASSCODE_ALIASES in middleware.js (short slug -> env suffix).
const PASSCODE_ALIASES = { meda: 'MEDA_AGENCY' };
const clean = (v) => String(v == null ? '' : Array.isArray(v) ? v.join(', ') : v).slice(0, 4000);

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const slug = String(body.slug || '');
  if (!/^[a-z0-9-]+$/.test(slug)) return res.status(400).json({ error: 'bad slug' });
  const secret = process.env['PASSCODE_' + (PASSCODE_ALIASES[slug] || slug.toUpperCase().replace(/-/g, '_'))];
  // Only visitors who unlocked this proposal can respond to it.
  if (!secret || cookie(req, 'sm_' + slug) !== token(secret)) return res.status(401).json({ error: 'locked' });

  const choice = clean(body.choice).slice(0, 80);
  const fields = body.fields && typeof body.fields === 'object' ? body.fields : {};
  const lines = Object.keys(fields).slice(0, 20).map((k) => `• ${clean(k).slice(0, 40)}: ${clean(fields[k])}`);
  const text = `Proposal response: ${slug}\nChoice: ${choice}\n${lines.join('\n')}`;
  console.log('[proposal-response]', JSON.stringify({ slug, choice, fields }));

  let delivered = false;
  const hook = process.env.RESPONSE_WEBHOOK_URL;
  if (hook) {
    try {
      const r = await fetch(hook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, slug, choice, fields, at: new Date().toISOString() }) });
      delivered = delivered || r.ok;
    } catch (e) { console.error('webhook failed', e); }
  }
  if (process.env.RESEND_API_KEY && process.env.RESPONSE_EMAIL_TO) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ from: process.env.RESPONSE_EMAIL_FROM || 'Proposals <onboarding@resend.dev>', to: process.env.RESPONSE_EMAIL_TO.split(','), subject: `${slug} proposal: ${choice}`, text }),
      });
      delivered = delivered || r.ok;
    } catch (e) { console.error('email failed', e); }
  }
  res.status(200).json({ delivered });
};
