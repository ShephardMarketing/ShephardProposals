// Passcode gate for every proposal page. A proposal at /<slug>/ is only served
// when the env var PASSCODE_<SLUG> (dashes as underscores) is set; otherwise 404.
export const config = {
  matcher: ['/((?!assets/|api/|robots\\.txt|favicon).+)'],
};

// Short slugs that reuse another page's passcode env var (slug -> env suffix).
const PASSCODE_ALIASES = { meda: 'MEDA_AGENCY' };
const CLIENT_NAMES = { meda: 'MEDA Agency', dcf: 'DCF Exchange & Secondary Annuities', homelife: 'HomeLife Benchmark Realty', tsawwassen: 'Tsawwassen Springs' };
// Old links that now live at a shorter slug.
const MOVED = { 'meda-agency': '/meda/' };

const titleCase = (slug) => slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

async function token(secret) {
  const data = new TextEncoder().encode('shephard-proposal:' + secret);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function readCookie(req, name) {
  const raw = req.headers.get('cookie') || '';
  const m = raw.split(/;\s*/).find((c) => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : null;
}

function gatePage(client, error) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Private proposal | Shephard Marketing</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:Inter,Arial,sans-serif;background:#1C1B3A;color:#F7F6FB}
.card{width:min(420px,90vw);background:#F7F6FB;color:#1C1B3A;border-radius:20px;padding:40px 36px;box-shadow:0 30px 80px rgba(0,0,0,.35);animation:up .6s cubic-bezier(.2,.7,.2,1)}
@keyframes up{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
.eyebrow{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#3F3D90;font-weight:700}
h1{font-size:26px;line-height:1.2;margin:10px 0 8px;letter-spacing:-.02em}p{margin:0 0 24px;color:#55547a;font-size:15px;line-height:1.5}
input{width:100%;padding:14px 16px;border:1.5px solid #d9d7ea;border-radius:12px;font:inherit;font-size:16px;outline:none;transition:border .2s}
input:focus{border-color:#3F3D90}button{margin-top:14px;width:100%;padding:14px;border:0;border-radius:999px;background:#3F3D90;color:#fff;font:inherit;font-weight:700;font-size:15px;cursor:pointer;transition:transform .15s,background .2s}
button:hover{background:#2f2d75;transform:translateY(-1px)}.err{color:#b4412b;font-size:14px;margin:12px 0 0}.foot{margin-top:22px;font-size:13px;color:#8a89a6}.foot a{color:#3F3D90}
</style></head><body><form class="card" method="POST">
<div class="eyebrow">Shephard Marketing</div><h1>A private proposal for ${client}</h1>
<p>Enter the passcode Kyle sent you to view it.</p>
<input name="code" type="password" autocomplete="current-password" placeholder="Passcode" required autofocus>
<button type="submit">View proposal</button>${error ? '<div class="err">That passcode did not match. Please try again.</div>' : ''}
<div class="foot">Need a hand? <a href="mailto:kk@shephard.ai">kk@shephard.ai</a></div>
</form></body></html>`;
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const slug = url.pathname.split('/')[1] || '';
  if (!/^[a-z0-9-]+$/.test(slug)) return new Response('Not found', { status: 404 });
  if (MOVED[slug]) return Response.redirect(new URL(MOVED[slug], request.url), 308);
  const base = '/' + slug;
  const gate = { cookie: 'sm_' + slug, client: CLIENT_NAMES[slug] || titleCase(slug) };
  const secret = process.env['PASSCODE_' + (PASSCODE_ALIASES[slug] || slug.toUpperCase().replace(/-/g, '_'))];
  if (!secret) return new Response('Not found', { status: 404 });
  const expected = await token(secret);

  if (request.method === 'POST') {
    const form = await request.formData();
    const code = String(form.get('code') || '').trim();
    if (code && (await token(code)) === expected) {
      return new Response(null, {
        status: 303,
        headers: {
          Location: base + '/',
          'Set-Cookie': `${gate.cookie}=${expected}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    }
    return new Response(gatePage(gate.client, true), { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }

  if (readCookie(request, gate.cookie) === expected) {
    return new Response(null, { headers: { 'x-middleware-next': '1' } });
  }
  return new Response(gatePage(gate.client, false), { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
