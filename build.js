// Builds one page per proposal: proposals/<slug>.json -> public/<slug>/index.html
// Content strings may contain simple inline HTML (authored by us, not by visitors).
const fs = require('fs');
const path = require('path');
const agency = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/agency.json'), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => String(s).replace(/<[^>]+>/g, '');

const head = (s) => `<div class="head reveal"><span class="eyebrow">${s.eyebrow}</span><h2>${s.title}</h2>${s.lede ? `<p class="lede">${s.lede}</p>` : ''}</div>`;
const sec = (s, inner, extra = '') => `<section${s.id ? ` id="${s.id}"` : ''} class="${s.dark ? 'dark' : ''} ${extra}"><div class="wrap">${head(s)}${inner}</div></section>`;
const list = (items, x) => `<ul class="list${x ? ' x' : ''}">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const num = (it) => it.static ? it.static : `<span data-count="${it.count}" data-prefix="${it.prefix || ''}" data-suffix="${it.suffix || ''}">${it.prefix || ''}0${it.suffix || ''}</span>`;
const pull = (s) => s.pull ? `<p class="pull reveal">${s.pull}</p>` : '';
const note = (s) => s.note ? `<p class="note reveal">${s.note}</p>` : '';

const R = {
  cards: (s) => sec(s, `<div class="grid g${s.cols || 3} stagger">${s.items.map(([i, t, p, bg]) => `<div class="card">${i.startsWith('/') ? `<div class="clogo" style="background:${bg || '#fff'}"><img src="${i}" alt=""></div>` : `<div class="ico">${i}</div>`}<h3>${t}</h3><p>${p}</p></div>`).join('')}</div>`),
  stats: (s) => sec(s, `<div class="grid g${s.items.length} stagger">${s.items.map((it) => `<div class="stat"><div class="big">${num(it)}</div><p>${it.text}</p></div>`).join('')}</div>` +
    (s.list ? `<div class="card reveal" style="margin-top:20px"><h3>${s.listTitle || ''}</h3>${list(s.list, !s.check)}</div>` : '') + pull(s), s.dark ? '' : 'light'),
  table: (s) => sec(s, `<div class="table-wrap reveal"><table class="table"><thead><tr>${s.head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${s.rows.map((r) => {
    const feat = r.length > s.head.length && r[r.length - 1] === 'feature';
    const cells = feat ? r.slice(0, -1) : r;
    return `<tr${feat ? ' class="feature"' : ''}>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
  }).join('')}</tbody></table></div>` + note(s) + pull(s)),
  split: (s) => sec(s, `<div class="split stagger">${[s.left, s.right].map((c) => `<div class="card"><h3>${c.title}</h3>${list(c.items, c.x)}</div>`).join('')}</div>`),
  path: (s) => sec(s, `<div class="path"><div class="bar"></div>${s.items.map(([t, p], i) => `<div class="p"><div class="dot">${i + 1}</div><h3>${t}</h3><p>${p}</p></div>`).join('')}</div>`),
  timeline: (s) => sec(s, `<div class="timeline n${s.phases.length}">${s.phases.map((p) => `<div class="phase"><div class="fill"></div><div class="tag">${p.tag}</div><h3>${p.title}</h3>${list(p.items)}</div>`).join('')}</div>${s.start ? `<div class="reveal"><span class="start-chip"><i></i>${s.start}</span></div>` : ''}`),
  steps: (s) => sec(s, `<div class="steps stagger">${s.items.map(([t, p]) => `<div class="card"><h3>${t}</h3><p>${p}</p></div>`).join('')}</div>` + pull(s)),
  compare: (s) => sec(s, `<div class="compare stagger">${s.items.map((it) => `<div class="cmp${it.free ? ' free' : ''}"><div class="cmp-main"><h3>${it.title}</h3><p>${it.text}</p></div><div class="cmp-price">${it.was ? `<del>${it.was}</del>` : ''}<div class="now">${it.now}</div>${it.tag ? `<span class="save">${it.tag}</span>` : ''}</div></div>`).join('')}</div>` +
    (s.total ? `<div class="cmp-total reveal"><span>${s.total.label}</span><del>${s.total.was}</del><b>${s.total.now}</b></div>` : '') + note(s) + pull(s)),
  // Content cascade: one shared shoot at the top, then stories moving across brands week by week.
  waterfall: (s) => sec(s, `<div class="wf reveal"><div class="wf-src"><b>${s.source[0]}</b><small>${s.source[1]}</small></div>
<div class="wf-grid" style="--n:${s.cols.length}"><div class="wf-h wf-corner"></div>${s.cols.map((c) => `<div class="wf-h">${c}</div>`).join('')}${s.rows.map((r) => `<div class="wf-b">${r.brand}</div>${r.cells.map(([t, k], i) => `<div class="wf-c ${k}" style="--d:${i}"><em>${s.cols[i]}</em>${t}</div>`).join('')}`).join('')}</div>
<div class="wf-key">${s.legend.map(([k, l]) => `<span class="${k}">${l}</span>`).join('')}</div></div>` + note(s) + pull(s)),
  // Pick-your-own plan. site.js keeps the total and the response form in sync with the choices.
  builder: (s) => {
    const m = (n) => '$' + n.toLocaleString('en-US');
    const row = (type, name, value, o, on) => `<label class="bopt"><input type="${type}" name="${name}" value="${esc(value)}" data-price="${o.price}" data-title="${esc(o.title)}"${o.bundle ? ` data-bundle="${o.bundle}"` : ''}${o.rate ? ` data-rate="${o.rate}"` : ''}${on ? ' checked' : ''}><span class="bbox"><i></i><span class="bt"><b>${o.title}</b><small>${o.text}</small></span><span class="bp">${o.bundle ? `<del>${m(o.price)}</del>` : ''}${o.price ? '<span class="bpn">' + m(o.bundle || o.price) + '</span><small>/month' + (o.rate ? ` + ${o.rate}%` : '') + '</small>' : ''}</span></span></label>`;
    return sec(s, `<div class="builder reveal" data-setup="${s.setup}"><div class="bcol">
<fieldset><legend>Social media</legend>${row('checkbox', 'b-social', 'social', s.social, true)}</fieldset>
<fieldset><legend>Meta ads <small>(pick one)</small></legend>${s.ads.map((a) => row('radio', 'b-ads', a.key, a, a.key === 'flat')).join('')}</fieldset>
<div class="bcalc" hidden><b>Try your own numbers for Option B</b><div class="brow"><label>Monthly revenue from ads<input type="number" min="0" step="500" value="${s.calc ? s.calc.rev : 20000}" data-calc="rev" inputmode="numeric"></label><label>Monthly ad spend<input type="number" min="0" step="500" value="${s.calc ? s.calc.spend : 2500}" data-calc="spend" inputmode="numeric"></label></div><p data-calc="out" aria-live="polite"></p></div>
${s.terms ? `<fieldset><legend>Term</legend>${s.terms.map((t, i) => `<label class="bopt"><input type="radio" name="b-term" value="${esc(t.title)}" data-setup="${t.setup}"${i ? '' : ' checked'}><span class="bbox"><i></i><span class="bt"><b>${t.title}</b><small>${t.text}</small></span></span></label>`).join('')}</fieldset>` : ''}
<fieldset><legend>Included</legend>${[].concat(s.included).map((x) => `<div class="binc"><b>${x.title}</b><span class="save">${x.value}</span></div>`).join('')}</fieldset>
</div><aside class="bsum" aria-live="polite"><div class="k">Your plan</div><div class="btotal" data-b="total"></div><div class="bper" data-b="per"></div><ul data-b="lines"></ul><div class="bset"><span>One-time setup fee</span><b data-b="setup">${m(s.setup)}</b></div><a class="btn btn-amber" href="#respond">Continue with this plan</a></aside></div>` + note(s));
  },
  prose: (s) => sec(s, `<div class="prose reveal">${s.paras.map((t) => `<p>${t}</p>`).join('')}</div>${s.sign ? `<p class="sign reveal">${s.sign}</p>` : ''}`),
  plans: (s) => sec(s, `<div class="plans n${s.items.length} stagger">${s.items.map((p) => `<div class="plan${p.rec ? ' rec' : ''}"><div class="k">${p.label}</div>${p.was ? `<div class="was"><del>${p.was}</del>${p.save ? ` <span class="save">${p.save}</span>` : ''}</div>` : ''}<div class="price">${p.price}<small> ${p.per}</small></div><h3>${p.title}</h3>${list(p.items)}</div>`).join('')}</div>`),
  payback: (s) => {
    const parts = [];
    s.items.forEach((it, i) => {
      parts.push(`<div class="stat reveal"><div class="eyebrow" style="justify-content:center">${it.k}</div><div class="big" style="margin-top:14px">${num(it)}</div><p>${it.text}</p></div>`);
      if (i < s.items.length - 1) parts.push(`<div class="op">${(s.ops || [])[i] || ''}</div>`);
    });
    return sec(s, `<div class="pay">${parts.join('')}</div>` + pull(s), s.light ? 'light' : '');
  },
  formula: (s) => {
    const parts = [];
    s.steps.forEach((it, i) => {
      parts.push(`<div class="stat fstep"><div class="eyebrow">${it.k}</div><div class="big">${num(it)}</div><p>${it.text}</p></div>`);
      if (i < s.steps.length - 1) parts.push(`<div class="farrow" aria-hidden="true">→</div>`);
    });
    const kpi = s.kpis ? `<div class="kpis reveal"><h3>${s.kpiTitle || 'KPIs'}</h3><div class="table-wrap"><table class="table"><thead><tr>${s.kpiHead.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${s.kpis.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>` : '';
    return sec(s, `<div class="formula stagger">${parts.join('')}</div>${kpi}` + pull(s) + note(s));
  },
  work: (s) => {
    const card = (k, rel) => { const c = agency.cases[k]; return `<div class="case${rel ? ' rel' : ''}">${rel ? '<span class="rel-tag">Most like you</span>' : ''}<div class="ind">${c.industry}</div><div class="big">${c.big}</div><h3>${c.name}</h3><p>${c.text}</p></div>`; };
    const player = (v) => {
      if (v.youtube) return `<button class="vplay" data-yt="${esc(v.youtube)}" aria-label="Play video from ${esc(v.person)}" style="background-image:url(https://i.ytimg.com/vi/${esc(v.youtube)}/hqdefault.jpg)"><span class="pbtn"></span></button>`;
      if (v.vimeo) return `<button class="vplay" data-vimeo="${esc(v.vimeo)}" aria-label="Play video from ${esc(v.person)}"${v.poster ? ` style="background-image:url(${esc(v.poster)})"` : ''}><span class="pbtn"></span></button>`;
      if (v.src) return `<video src="${esc(v.src)}"${v.poster ? ` poster="${esc(v.poster)}"` : ''} controls playsinline preload="none"></video>`;
      const ini = v.person.split(' ').map((w) => w[0]).join('').slice(0, 2);
      return `<div class="vph"><span class="ini">${esc(ini)}</span><small>Video coming soon</small></div>`;
    };
    const vcard = (k) => { const c = agency.cases[k]; const v = c.video || {}; return `<div class="vcase"><div class="vbox">${player(v)}</div><div class="vbody"><div class="ind">${c.industry}</div><div class="big">${c.big}</div><h3>${c.name}</h3><p>${c.text}</p><div class="who">${esc(v.person || '')}<small>${esc(v.role || '')}</small></div></div></div>`; };
    const logos = agency.logos.map(([n, u]) => `<img src="${u}" alt="${esc(n)}" loading="lazy" onerror="this.remove()">`).join('');
    return sec(s, `<div class="marquee reveal" aria-label="Clients"><div class="track">${logos}${logos.replace(/alt="[^"]*"/g, 'alt="" aria-hidden="true"')}</div></div>
${s.videos && s.videos.length ? `<div class="grid g3 stagger vgrid">${s.videos.map(vcard).join('')}</div>` : ''}
${s.relevant && s.relevant.length ? `<div class="grid g${Math.min(s.relevant.length, 4)} stagger" style="margin-top:20px">${s.relevant.map((k) => card(k, true)).join('')}</div>` : ''}
${s.more && s.more.length ? `<div class="grid g4 stagger" style="margin-top:20px">${s.more.map((k) => card(k)).join('')}</div>` : ''}
<div class="review reveal"><div class="stars">★★★★★</div><p class="quote">${agency.review.text}</p><div class="who">${agency.review.name}<small>${agency.review.role}</small></div></div>`);
  },
  respond: (s, p) => {
    const opts = p.sections.find((x) => x.type === 'plans');
    const built = p.sections.some((x) => x.type === 'builder') ? '<div class="bpick"><b data-b="summary"></b><a href="#investment">Change</a><input type="hidden" name="option" data-b="field"></div>' : '';
    const per = (o) => (o.per && !o.per.startsWith('/') ? ' ' : '') + (o.per || '');
    const optRadios = (opts ? opts.items : []).map((o, i) => `<label class="opt"><input type="radio" name="option" value="${esc(strip(o.label))} (${esc(strip(o.price))}${esc(per(o))})"${o.rec ? ' checked' : ''}><span><b>${o.label}</b><small>${o.title} · ${o.price}${per(o)}</small></span></label>`).join('');
    const steps = s.steps ? `<div class="steps-mini stagger">${s.steps.map(([t, d], i) => `<div class="card"><div class="eyebrow">0${i + 1}</div><h3 style="margin-top:10px">${t}</h3><p>${d}</p></div>`).join('')}</div>` : '';
    return `<section id="${s.id}" class="respond"><div class="wrap">${head(s)}${steps}
${s.confirm ? `<div class="choices two stagger" role="tablist">
  <button class="choice yes" data-panel="p-yes"><span class="ci">✓</span><b>${s.confirm.yes}</b><small>${s.confirm.yesSub || ''}</small></button>
  <button class="choice talk" data-panel="p-talk"><span class="ci">☕</span><b>${s.confirm.talk}</b><small>${s.confirm.talkSub || ''}</small></button>
</div>` : `<div class="choices stagger" role="tablist">
  <button class="choice yes" data-panel="p-yes"><span class="ci">✓</span><b>Let’s do this</b><small>I’m ready to get started.</small></button>
  <button class="choice talk" data-panel="p-talk"><span class="ci">☕</span><b>Let’s review it together</b><small>I’m interested. Let’s go through the proposal on a call.</small></button>
  <button class="choice no" data-panel="p-no"><span class="ci">↺</span><b>I’m going in a different direction</b><small>Tell us what doesn’t fit, so we can rework it.</small></button>
</div>`}

<form class="panel" id="p-yes" data-choice="${s.confirm ? esc(s.confirm.yesChoice || s.confirm.yes) : "Let's do this"}"${s.confirm && s.confirm.yesDone ? ` data-done-title="${esc(s.confirm.yesDone[0])}" data-done-text="${esc(s.confirm.yesDone[1])}"` : ''} hidden>
  <h3>${s.confirm && s.confirm.yesTitle ? s.confirm.yesTitle : s.yesTitle || 'Great. Which option would you like to start with?'}</h3>
  ${optRadios ? `<div class="opts">${optRadios}</div>` : ''}${built}
  <div class="row"><label>Your name<input name="name" required value="${esc(p.contact || '')}"></label><label>Best email or phone<input name="contact" required></label></div>
  <label>Anything we should know before we start? <span class="opt-l">(optional)</span><textarea name="message" rows="3"></textarea></label>
  <button class="btn btn-primary" type="submit">${s.confirm && s.confirm.yesButton ? s.confirm.yesButton : 'Confirm and send to Kyle'}</button>
  <p class="fine">${s.yesNext || ''}</p>
</form>
<form class="panel" id="p-talk" data-choice="${s.confirm ? esc(s.confirm.talkChoice || s.confirm.talk) : "Let's review it together"}"${s.confirm && s.confirm.talkDone ? ` data-done-title="${esc(s.confirm.talkDone[0])}" data-done-text="${esc(s.confirm.talkDone[1])}"` : ''} hidden>
  <h3>Let’s find a time to walk through it.</h3>${built}
  <div class="row"><label>Your name<input name="name" required value="${esc(p.contact || '')}"></label><label>Best email or phone<input name="contact" required></label></div>
  <label>Good days and times for a 30-minute call<input name="times" placeholder="e.g. Tuesday or Wednesday afternoon"></label>
  <label>Anything you’d like to dig into? <span class="opt-l">(optional)</span><textarea name="message" rows="3" placeholder="Pricing, scope, timing, a specific service..."></textarea></label>
  <div class="btns"><button class="btn btn-primary" type="submit">Send to Kyle</button><a class="btn btn-ghost" href="${agency.bookingUrl}" target="_blank" rel="noopener">Or book a call now</a></div>
</form>
${s.confirm ? '' : `<form class="panel" id="p-no" data-choice="Going in a different direction" hidden>
  <h3>Thanks for being straight with us. What didn’t work?</h3>
  <p class="fine" style="margin-top:0">Your honest feedback helps us improve, and if there’s a version of this that works for you, we’ll rework it.</p>
  <fieldset class="checks"><legend>What missed the mark? <span class="opt-l">(pick any)</span></legend>
    ${['Price or budget', 'Scope: too much or too little', 'Timing isn’t right', 'The approach or strategy', 'Going with another agency', 'Keeping it in-house', 'Something else'].map((t) => `<label><input type="checkbox" name="reasons" value="${esc(t)}"><span>${t}</span></label>`).join('')}
  </fieldset>
  <label>What would have made this a yes?<textarea name="message" rows="4" required placeholder="Be as blunt as you like."></textarea></label>
  <fieldset class="checks"><legend>Would you like to see a revised proposal?</legend>
    <label><input type="radio" name="revise" value="Yes, send a revised version"><span>Yes, send a revised version</span></label>
    <label><input type="radio" name="revise" value="Maybe, let's talk first"><span>Maybe, let’s talk first</span></label>
    <label><input type="radio" name="revise" value="No thanks"><span>No thanks</span></label>
  </fieldset>
  <div class="row"><label>Your name<input name="name" value="${esc(p.contact || '')}"></label><label>Email or phone <span class="opt-l">(optional)</span><input name="contact"></label></div>
  <button class="btn btn-primary" type="submit">Send feedback</button>
</form>`}
<div class="panel done" id="p-done" hidden><div class="ci big">✓</div><h3 id="done-title">Sent. Thank you.</h3><p id="done-text">Kyle has your response and will be in touch within one business day.</p></div>
</div></section>`;
  },
};

function page(p) {
  const nav = (p.nav || []).map(([id, l]) => `<a href="#${id}">${l}</a>`).join('');
  const h = p.hero;
  const pt = p.partner;
  const ptLogo = pt ? (pt.logo ? `<span class="pt"><img class="pt-logo${pt.tall ? ' tall' : ''}" src="${esc(pt.logo)}" alt="${esc(pt.name)}"></span>` : `<span class="pt">${pt.mark ? `<img class="pt-mark" src="${esc(pt.mark)}" alt="" onerror="this.remove()">` : ''}<span class="pt-word">${esc(pt.name)}</span></span>`) : '';
  const lockup = pt ? `<div class="lockup"><img src="${agency.logo}" alt="${esc(agency.name)}"><span class="x">×</span>${ptLogo}</div>` : '';
  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${esc(strip(p.title))} | ${esc(agency.name)}</title>
<meta name="description" content="${esc(strip(h.lede))}">
<meta property="og:title" content="${esc(strip(p.title))}"><meta property="og:description" content="A private proposal from ${esc(agency.name)}.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/video.css">${p.fonts ? `<link href="${esc(p.fonts)}" rel="stylesheet">` : ''}${p.theme ? `<link rel="stylesheet" href="/assets/themes/${esc(p.theme)}.css">` : ''}
</head><body class="${pt ? 'has-partner' : ''}${p.theme ? ' theme-' + esc(p.theme) : ''}" data-slug="${esc(p.slug)}" data-client="${esc(p.client)}" data-email="${esc(agency.email)}">
<div class="progress"></div>
<header class="nav"><div class="wrap">
  <a class="brand" href="#top"><img src="${agency.logo}" alt="${esc(agency.name)}" onerror="this.replaceWith(document.createTextNode('${esc(agency.name)}'))">${pt ? `<span class="x">×</span>${ptLogo}` : ''}</a>
  <nav class="nav-links">${nav}</nav>
  <a class="btn btn-primary" href="#respond">Respond</a>
</div></header>
<main id="top">
<section class="hero"><div class="blob a"></div><div class="blob b"></div><div class="wrap hero-grid">
  <div>${lockup}<span class="eyebrow">${h.eyebrow}</span>
  <h1>${h.lines.map((l) => `<span class="line"><span>${l}</span></span>`).join('')}</h1>
  <p class="lede">${h.lede}</p>
  <div class="hero-cta"><a class="btn btn-primary" href="#${p.hero.ctaHref || (p.nav && p.nav[0] && p.nav[0][0]) || 'respond'}">Read the proposal</a><a class="btn btn-ghost" href="#${p.hero.cta2Href || 'investment'}">${p.hero.cta2 || 'See the investment'}</a></div>
  <div class="hero-meta">${h.meta.map((m) => `<span>${m}</span>`).join('')}</div></div>
  <div class="hero-card"><div class="k">${h.cardTitle}</div><div class="flow">${h.flow.map(([t, d], i) => `<div class="step"><div class="num">${i + 1}</div><div><b>${t}</b><small>${d}</small></div></div>`).join('')}</div></div>
</div><div class="scroll-cue">Scroll</div></section>
${p.sections.map((s) => { if (!R[s.type]) throw new Error('Unknown section type ' + s.type); return R[s.type](s, p); }).join('\n')}
</main>
<footer><div class="wrap"><span>${esc(agency.owner)}, ${esc(agency.ownerTitle)} · <a href="mailto:${agency.email}">${agency.email}</a> · <a href="${agency.site}" target="_blank" rel="noopener">shephard.ai</a></span><span>${esc(agency.tagline)} · Confidential, prepared for ${esc(p.contact || p.client)}</span></div></footer>
<script src="/assets/site.js"></script><script src="/assets/video.js"></script>
</body></html>`;
}

const dir = path.join(__dirname, 'proposals');
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const p = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  if (!/^[a-z0-9-]+$/.test(p.slug)) throw new Error('Bad slug in ' + f);
  // An optional variant renders a second design of the same proposal at /<slug>/<variant>/ (same passcode).
  if (p.variant && !/^[a-z0-9-]+$/.test(p.variant)) throw new Error('Bad variant in ' + f);
  const out = path.join(__dirname, 'public', p.slug, p.variant || '');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), page(p));
  console.log('built /' + p.slug + '/' + (p.variant ? p.variant + '/' : ''));
}
