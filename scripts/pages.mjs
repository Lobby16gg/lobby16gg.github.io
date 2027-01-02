// Makes a ready page for every address of the site from site/data.json, plus a sitemap, so search engines and link previews can read them.
// Teams, Points, Schedule, Live, News and About are index.html with their content already in place, and app.js then takes over.
// Tournaments, the guide and the privacy page are plain pages. Runs on every publish; the pages are never saved in the repository. No dependencies.
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { answers, tourAnswers, indiaDay } from './answers.mjs';

const SITE = 'https://lobby16.com';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const link = u => (/^https:\/\//.test(u || '') ? esc(u) : '#');
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const th = i => i + (i % 10 === 1 && i % 100 !== 11 ? 'st' : i % 10 === 2 && i % 100 !== 12 ? 'nd' : i % 10 === 3 && i % 100 !== 13 ? 'rd' : 'th');
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
const n0 = v => Number(v || 0).toLocaleString('en-IN');
const M = 'January February March April May June July August September October November December'.split(' ');
const date = (s, year = true) => (s.length < 10 ? '' : +s.slice(8, 10) + ' ') + M[+s.slice(5, 7) - 1] + (year ? ' ' + s.slice(0, 4) : '');
const span = (a, b) => (a === b ? date(a) : `${date(a, a.slice(0, 4) !== b.slice(0, 4))} to ${date(b)}`);
const day = (s, y) => (s.length < 10 ? '' : +s.slice(8, 10) + ' ') + M[+s.slice(5, 7) - 1].slice(0, 3) + (y ? ' ' + s.slice(0, 4) : ''), brief = (a, b) => (a === b ? day(a, 1) : a.length === 10 && a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8, 10)}–${day(b, 1)}` : `${day(a, a.slice(0, 4) !== b.slice(0, 4))} – ${day(b, 1)}`);
const money = e => (!e.prize ? '' : (e.currency === 'INR' ? (e.prize >= 1e7 ? `₹${+(e.prize / 1e7).toFixed(2)} crore` : `₹${+(e.prize / 1e5).toFixed(1)} lakh`) : `$${e.prize.toLocaleString('en-US')}`) + (e.prizeNote === 'or more' ? ' or more' : e.prizeNote ? ` (${e.prizeNote})` : ''));
// The same rule app.js uses to match one team written several ways. A test keeps the two in step.
export const key = n => String(n).toLowerCase().replace(/\b(team|esports?|gaming|iqoo|hero|xtreme|blitz|infinix|official|kiwoom)\b/g, '').replace(/[^a-z0-9]/g, '') || String(n).toLowerCase().replace(/[^a-z0-9]/g, '');

const SERIES = {
  BGIS: 'Battlegrounds Mobile India Series', BMPS: 'Battlegrounds Mobile India Pro Series', BGMS: 'BGMI Masters Series',
  BMSD: 'Battlegrounds Mobile India Showdown', BMIC: 'Battlegrounds Mobile India International Cup',
}, LONG = { ...SERIES, CEGC: 'Chennai Esports Global Championship', PMGC: 'PUBG Mobile Global Championship', PMWC: 'PUBG Mobile World Cup' };
const CUPS = { BGIS: 'bgis', BMPS: 'bmps', BGMS: 'bgms', BMSD: 'bmsd', BMIC: 'bmic', CEGC: 'cegc', PMGC: 'world', PMWC: 'world' };
const series = name => String(name).split(' ')[0];
const cup = h => `<img class="cup" src="/cups/${CUPS[series(h.event)] || 'cup'}.webp" alt="" width="280" height="380" loading="lazy">`;

// The event card Google reads. It takes only events people can go to, so online-only tournaments and ones with no place yet
// are left out, and the card is about the last stage, the one played in front of fans. Teams are added by themselves once
// they are in the grand final. Tickets need `tickets: { url, price, from }` on the event, and only when they are really on sale
// (price 0 means free, `from` is the day sales open). Never guess either: false details can get a site punished.
export function eventCard(e, table, rounds, name, path, about) {
  const last = e?.stages?.filter(s => !s.side).at(-1), stage = last && /final/i.test(last.name) ? last : e;
  if (!e || stage.start.length !== 10 || stage.end.length !== 10 || !e.place || /online|announced/i.test(e.place)) return null;
  const rows = (table?.final ? table : rounds.find(r => r.eventId === e.id && /grand final/i.test(r.name)))?.rows || [], [city, country] = e.place.split(', '), k = e.tickets;
  return { '@context': 'https://schema.org', '@type': 'SportsEvent', name: stage === e ? e.name : `${name} ${last.name}`, startDate: stage.start, endDate: stage.end, sport: 'Esports', eventStatus: 'https://schema.org/EventScheduled', url: SITE + path, description: about, image: `${SITE}/share.jpg`,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: e.venue || e.place, address: country ? { '@type': 'PostalAddress', addressLocality: city, addressCountry: country === 'India' ? 'IN' : country } : e.place },
    ...(e.official && e.game === 'BGMI' ? { organizer: { '@type': 'Organization', name: 'KRAFTON India Esports', url: 'https://www.kraftonindiaesports.com/' } } : {}),
    ...(rows.length ? { performer: rows.map(r => ({ '@type': 'SportsTeam', name: r.team })) } : {}),
    ...(k?.url && k.price != null ? { offers: { '@type': 'Offer', url: k.url, price: k.price, priceCurrency: e.currency || 'INR', availability: 'https://schema.org/InStock', ...(k.from ? { validFrom: k.from } : {}) } } : {}) };
}

export function buildPages(D, index, made = null) {
  const pages = new Map(), skipped = [], quiet = new Set(), cards = [];
  // A preview picture for each page, drawn by tools/cards.mjs. Its name changes with what is on it, so WhatsApp never keeps an old one. Raise the number in it when the drawing itself changes.
  const card = c => { const file = `${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${createHash('sha1').update(JSON.stringify([2, c])).digest('hex').slice(0, 8)}.jpg`; if (!cards.some(x => x.file === file)) cards.push({ file, ...c }); return !made || made.has(file) ? `${SITE}/og/${file}` : `${SITE}/share.jpg`; };
  const css = index.match(/href="(style\.css[^"]*)"/)?.[1] || 'style.css';
  const fonts = index.match(/<link rel="stylesheet" href="https:\/\/fonts[^>]+>/)?.[0] || '';
  const mark = index.match(/<a class="logo"[^>]*>([\s\S]*?)<\/a>/)?.[1] || 'Lobby16', mode = index.match(/<button class="mode"[\s\S]*?<\/button>/)?.[0] || '';

  /* ---------- what there is to say ---------- */
  const known = new Map(D.teams.map(t => [key(t.name), t])), rows = D.rankings.rows;
  const teams = new Map();
  for (const n of [...rows.map(r => r.team), ...D.tables.filter(t => t.kind !== 'world').flatMap(t => t.rows.map(r => r.team)), ...D.honours.map(h => h.champion)]) {
    const k = key(n); if (teams.has(k)) continue;
    const t = known.get(k) || { name: n };
    teams.set(k, { k, name: t.name, color: /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#1487a0', logo: t.logo, channel: t.channel,
      tag: t.tag || n.replace(/^team /i, '').split(/\s+/).map(w => w[0]).join('').slice(0, 4).toUpperCase(),
      rank: rows.findIndex(r => key(r.team) === k) + 1, wins: D.honours.filter(h => key(h.champion) === k), seconds: D.honours.filter(h => key(h.runnerUp) === k),
      finals: D.tables.map(t => { const i = t.rows.findIndex(r => key(r.team) === k); return i < 0 ? null : { t, row: t.rows[i], place: t.rows[i].rank || i + 1 }; }).filter(Boolean) });
  }
  // A page with only one fact on it helps nobody, so those teams stay on the main site only.
  const worth = [...teams.values()].filter(t => !!t.rank + t.wins.length + t.seconds.length + t.finals.length >= 2);
  // The teams that have a page: the same rule as everyone() in app.js, and a test checks that both agree.
  const major = D.tables.filter(t => t.final && (t.kind === 'major' || t.kind === 'international')), year = major.map(t => t.end.slice(0, 4)).sort().at(-1), season = new Set(major.filter(t => t.end.startsWith(year)).flatMap(t => t.rows.map(r => key(r.team))));
  const open = [...teams.values()].filter(t => worth.includes(t) || t.rank || t.wins.length || season.has(t.k) || t.finals.filter(f => f.t.kind !== 'world').length > 1);
  const teamPath = new Map(open.map(t => [t.k, `/team/${slug(t.name)}/`]));
  const eventName = e => (/\d{4}/.test(e.short || '') ? e.short : e.name), tours = new Map();
  for (const t of D.tables) if (t.rows.length > 1) tours.set(slug(t.event), { name: t.event, table: t });
  for (const e of D.events) if (e.stages?.length) { const s = slug(eventName(e)); tours.set(s, { ...tours.get(s), name: eventName(e), event: e }); }
  const runs = Object.keys(SERIES).map(s => ({ s, won: D.honours.filter(h => series(h.event) === s) })).filter(r => r.won.length > 1);
  const tourPath = name => (tours.has(slug(name)) ? `/tournament/${slug(name)}/` : '');

  /* ---------- shared pieces ---------- */
  const logo = t => `<span class="lg" style="--c:${t.color}" aria-hidden="true">${esc(t.tag)}${t.logo ? `<img src="${link(t.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
  const teamLink = (n, small = '') => { const t = teams.get(key(n)), p = teamPath.get(key(n)), met = known.get(key(n)), plain = { tag: n.replace(/^team /i, '').split(/\s+/).map(w => w[0]).join('').slice(0, 4).toUpperCase(), color: '#1487a0' }, inner = `${logo(t || { ...plain, ...met })}<b>${esc(n)}${small ? `<small>${esc(small)}</small>` : ''}</b>`; return p ? `<a class="tm" href="${p}">${inner}</a>` : `<span class="tm">${inner}</span>`; };
  const tourLink = n => { const p = tourPath(n); return p ? `<a href="${p}">${esc(n)}</a>` : esc(n); };
  const kv = (a, b) => `<div class="kv"><span>${a}</span><b>${b}</b></div>`;
  const updated = new Date(D.checkedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  const credit = D.events.some(e => e.page) || D.sources.some(s => s.name === 'Liquipedia' && s.status !== 'waiting') || D.rankings.source === 'Liquipedia';
  const add = (path, { title, about, trail, body, tab, data, lang, app, hide, image }) => {
    const img = image ? card(image) : `${SITE}/share.jpg`; if (hide) quiet.add(path);
    const crumbs = [['Lobby16', '/'], ...trail];
    const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })) }, ...(Array.isArray(data) ? data : data ? [data] : [])];
    if (app) {
      const filled = body.replace('<!--crumbs-->', `<p class="crumb">${crumbs.slice(0, -1).map(([n, p]) => `<a href="${p}">${esc(n)}</a>`).join(' / ')}</p>`), swap = (h, re, to) => { if (!re.test(h)) throw new Error(`index.html has no ${re}`); return h.replace(re, () => to); };
      let h = index.replace(/\r/g, '').replace(/<meta name="claude:search"[^>]*>\n?/, '');
      for (const [re, to] of [[/<title>.*?<\/title>/, `<title>${esc(title)}</title>`], [/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(about)}">${hide ? '<meta name="robots" content="noindex,follow">' : ''}`],
        [/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}">`], [/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(about)}">`], [/<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${img}">`], [/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${SITE}${path}">`],
        [/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${SITE}${path}">`], [/<\/head>/, `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n</head>`],
        [/<section id="v-home">/, '<section id="v-home" hidden>'], [/<h1>([\s\S]*?)<\/h1>/, '<div class="h1" role="heading" aria-level="2">Drop into BGMI esports</div>'], [new RegExp(`(<a href="[^"]*"(?: id="nlive")?)>(<svg[^>]*>(?:(?!</svg>)[\\s\\S])*</svg>${tab}</a>)`), null]]) h = to === null ? h.replace(re, '$1 aria-current="page">$2') : swap(h, re, to);
      h = app === 'about' ? swap(swap(h, /<section id="v-about" hidden>/, '<section id="v-about">'), /<h2>About and contact<\/h2>/, '<h1>About and contact</h1>') : swap(h, /<main id="main" class="wait">/, `<main id="main" class="wait"><div id="pre">${filled}</div>`);
      return pages.set(path, h);
    }
    const html = `<!DOCTYPE html>
<html lang="${lang || 'en'}"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0f2433">
<meta name="description" content="${esc(about)}">${hide ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${SITE}${path}">`}${lang ? `<link rel="alternate" hreflang="en" href="${SITE}/guide/"><link rel="alternate" hreflang="hi" href="${SITE}/guide/hindi/">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="Lobby16"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(about)}"><meta property="og:image" content="${img}"><meta property="og:url" content="${SITE}${path}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon-192.png"><link rel="apple-touch-icon" href="/icon-192.png"><link rel="manifest" href="/app.webmanifest">
${lang === 'hi' ? fonts.replace('&display=swap', '&family=Hind:wght@400;500;600;700&display=swap') : fonts}
<link rel="stylesheet" href="/${css}">
<script>try{const m=localStorage.getItem('l16-mode');if(m)document.documentElement.dataset.theme=m}catch{}</script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head><body>
<header class="top"><div class="wrap"><a class="logo" href="/">${mark}</a>
<nav aria-label="Main">${[...index.matchAll(/<a href="([\w/]+)"(?: id="nlive")?>(<svg[\s\S]*?<\/svg>)(\w+)<\/a>/g)].map(([, to, icon, t]) => `<a href="${to}"${t === tab ? ' aria-current="true"' : ''}>${icon}${t}</a>`).join('')}</nav>
<a class="mode find" href="/#search" aria-label="Search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21"/></svg></a>${mode}</div></header>
<main>
${body.replace('<!--crumbs-->', `<p class="crumb">${crumbs.slice(0, -1).map(([n, p]) => `<a href="${p}">${esc(n)}</a>`).join(' / ')}</p>`)}
</main>
<footer><div class="wrap"><div><p>Updated ${esc(updated)}.</p>${D.tables.some(t => t.source === 'Wikipedia') ? '<p style="margin-top:8px">World championship results from <a href="https://en.wikipedia.org/wiki/PUBG_Mobile_Global_Championship_2026">Wikipedia</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>' : ''}${credit ? '<p style="margin-top:8px">' + (D.events.some(e => e.page) ? 'Tournament data' : 'India ranking') + ' from <a href="https://liquipedia.net/pubgmobile/BGMI_Esports/KIE_Global_Leaderboard">Liquipedia</a>, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</p>' : ''}<p style="margin-top:8px"><a href="/team/">All teams</a>, <a href="/rankings/">rankings</a>, <a href="/tournament/">all tournaments</a>, <a href="/answers/">quick answers</a>, <a href="/guide/">how points work</a></p></div><p>Lobby16 is an independent fan project, not affiliated with KRAFTON or PUBG MOBILE. Team names and logos belong to their owners. <a href="/about/">About and contact</a>, <a href="/privacy/">privacy and terms</a></p></div></footer>
<script>(()=>{const r=document.documentElement,q=matchMedia('(prefers-color-scheme:dark)'),n=()=>(r.dataset.theme||(q.matches?'dark':'light'))==='dark',d=()=>r.toggleAttribute('data-night',n());d();q.addEventListener('change',d);document.getElementById('mode')?.addEventListener('click',()=>{const v=n()?'light':'dark';r.dataset.theme=v;try{localStorage.setItem('l16-mode',v)}catch{}d()})})()</script>
<script data-goatcounter="https://lobby16.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body></html>
`;
    pages.set(path, html);
  };
  // Where players are today, so old lists never pass for current ones.
  const Q = D.squads || {}, nowAt = new Map([...Object.entries(Q.teams || {}), ...Object.entries(Q.part || {})].flatMap(([t, L]) => L.map(p => [p, t]))), pickOf = (o, k) => Object.entries(o || {}).find(x => key(x[0]) === k)?.[1];
  // The career lines say who plays for a team without a confirmed squad, and which teams a player had before.
  const paths = D.careers?.players || {}, span4 = ([, a, b]) => (b === 0 ? `since ${a}` : a === b ? `${a}` : `${a}–${String(b).slice(2)}`);
  for (const [p, L] of Object.entries(paths)) if (!nowAt.has(p) && L.length && !L.at(-1)[2]) nowAt.set(p, L.at(-1)[0]);
  const before = (p, n) => { const L = [...(paths[p] || [])].reverse().filter(x => x[2]); return L.length ? `Before: ${L.slice(0, 4).map(x => `${esc(x[0])} ${span4(x)}`).join(', ')}` : ''; };
  const moved = (p, n) => (nowAt.has(p) && key(nowAt.get(p)) !== key(n) ? `, now ${esc(nowAt.get(p))}` : '');
  const attempt = (what, f) => { try { f(); } catch (err) { skipped.push(`${what}: ${err.message}`); } }; // one odd entry never stops the site from publishing

  /* ---------- quick answers ---------- */
  const faq = Q => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: Q.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  const say = { date, span, money, key, th, list, n0, series: SERIES, teamTo: n => teamPath.get(key(n)), tourTo: n => tourPath(n) || (runs.some(r => r.s === n) ? `/tournament/${slug(n)}/` : '') };
  // Trophies outside the major list: open finals in our tables, and older ones kept by hand in `also`.
  const alsoWon = k => [...(D.also || []).filter(x => key(x.team) === k), ...D.tables.filter(t => t.final && t.kind === 'open' && t.rows[0] && key(t.rows[0].team) === k)].sort((a, b) => b.end.localeCompare(a.end));

  /* ---------- teams ---------- */
  for (const t of open) attempt(t.name, () => {
    const points = t.rank ? rows[t.rank - 1].points : 0, squad = Object.entries(D.rosters?.teams || {}).find(x => key(x[0]) === t.k)?.[1] || [];
    const line = pickOf(Q.teams, t.k) || pickOf(Q.part, t.k), last = !line && !squad.length && pickOf(D.lineups, t.k);
    const shown = new Set([...(line || []), ...squad, ...(last ? last[1] : [])]), old = Object.entries(paths).filter(([p, L]) => !shown.has(p) && L.some(x => key(x[0]) === t.k)).map(([p, L]) => [p, L.filter(x => key(x[0]) === t.k)]).sort((a, b) => b[1].at(-1)[2] - a[1].at(-1)[2]);
    const stars = (D.players?.rows || []).filter(p => key(p.team) === t.k), prizes = (D.awards || []).flatMap(a => a.list.filter(x => key(x[2]) === t.k).map(x => [a.event, x[0], x[1]]));
    const facts = [
      t.wins.length ? `${t.name} has won ${t.wins.length === 1 ? 'one major BGMI trophy' : `${t.wins.length} major BGMI trophies`}: ${list(t.wins.map(h => h.event))}.${alsoWon(t.k).length ? ` It also won ${list(alsoWon(t.k).map(x => x.event))}.` : ''}` : t.seconds.length ? `The best major result of ${t.name} is runner-up at ${list(t.seconds.map(h => h.event))}.` : '',
      t.rank ? `${t.name} is ranked ${th(t.rank)} in India with ${n0(points)} KIE points, as of ${date(D.rankings.asOf)}.` : '',
      t.finals.length ? `In its latest final in our records, ${t.finals[0].t.event}, it finished ${th(t.finals[0].place)}.` : '',
    ].filter(Boolean);
    const has = [t.wins.length && 'trophies', t.finals.length && 'results', (line || squad.length || last) && 'squad', t.rank && 'ranking'].filter(Boolean);
    add(teamPath.get(t.k), {
      app: 'team', hide: !worth.includes(t), image: { kind: 'team', name: t.name, color: t.color, tag: t.tag, line: [t.rank ? `#${t.rank} in India` : '', t.wins.length ? `${t.wins.length} major ${t.wins.length === 1 ? 'title' : 'titles'}` : ''].filter(Boolean).join(', ') || 'BGMI team', cups: t.wins.slice(-5).map(h => CUPS[series(h.event)] || 'cup') },
      title: `${t.name} ${t.wins.length > 1 ? `trophies list${has.length > 1 ? `, ${list(has.slice(1))}` : ""} in BGMI` : `BGMI: ${list(has) || 'results and squad'}`} | Lobby16`, about: facts.slice(0, 2).join(' ').slice(0, 300) || `${t.name} in BGMI esports: results, players and squad.`, tab: 'Teams', trail: [['Teams', '/team/'], [t.name, teamPath.get(t.k)]],
      body: `<div class="th1" style="--c:${t.color}"><div class="wrap">${logo(t)}<div><h1>${esc(t.name)}</h1><p>${t.rank ? `Ranked ${th(t.rank)} in India with ${n0(points)} points` : t.wins.length ? `${t.wins.length} major ${t.wins.length === 1 ? 'title' : 'titles'}` : 'BGMI esports team'}.</p><div class="row"><span class="btn">Follow this team</span><span class="btn">Share picture</span>${t.channel ? `<a class="btn" href="https://www.youtube.com/channel/${esc(t.channel)}" target="_blank" rel="noopener">YouTube</a>` : ''}</div></div></div></div>
<div class="wrap sec late"><!--crumbs--><p class="lede">${facts.map(esc).join(' ')}</p><div class="duo"><div><h2>Trophies</h2>${t.wins.length ? [...t.wins].reverse().map(h => `<div class="won">${cup(h)}<div><b>${tourLink(h.event)}</b><span>${esc(h.place)}. Beat ${esc(h.runnerUp)}${h.points ? ` with ${h.points} points` : ''}</span></div></div>`).join('') : '<p>No major title yet.</p>'}${alsoWon(t.k).length ? `<h3>${t.wins.length ? 'Also won' : 'Other titles'}</h3>${alsoWon(t.k).map(x => kv(tourLink(x.event) + (x.note ? `, ${esc(x.note)}` : ''), date(x.end.slice(0, 7)))).join('')}` : ''}${t.seconds.length ? `<h3>Runner-up</h3>${[...t.seconds].reverse().map(h => kv(tourLink(h.event), `Lost to ${esc(h.champion)}`)).join('')}` : ''}</div>
<div>${t.finals.length ? `<h2>Recent finals</h2>${t.finals.map(f => kv(tourLink(f.t.event), `${th(f.place)}, ${n0(f.row.total)} points`)).join('')}` : ''}${line ? `<h3>Squad now</h3>${line.map(p => kv(esc(p) + (Q.igl?.includes(p) ? ', in-game leader' : ''), before(p))).join('')}<p class="note">${pickOf(Q.teams, t.k) ? `After the transfer window closed on ${date(Q.window)}.` : 'The rest of the line-up is not confirmed yet.'}</p>` : ''}${squad.length ? `<h3>Squad at ${esc(D.rosters.event)}</h3>${squad.map(p => { const s = stars.find(x => x.name === p), w = nowAt.get(p); return kv(esc(p) + (s ? `, ${n0(s.fin)} finishes` : ''), w ? (key(w) === t.k ? 'Still here' : `Now ${esc(w)}`) : pickOf(Q.teams, t.k) || Q.left?.includes(p) ? 'Has left' : 'Not confirmed'); }).join('')}` : ''}${last ? `<h3>Squad at ${esc(last[0])}</h3>${last[1].map(p => kv(esc(p), nowAt.has(p) && key(nowAt.get(p)) !== t.k ? `Now ${esc(nowAt.get(p))}` : '')).join('')}` : ''}${old.length ? `<h3>Played here before</h3>${old.map(([p, L]) => kv(`${esc(p)}, ${L.map(span4).join(', ')}`, nowAt.has(p) && key(nowAt.get(p)) !== t.k ? `Now ${esc(nowAt.get(p))}` : '')).join('')}` : ''}${prizes.length ? `<h3>Awards</h3>${prizes.map(a => kv(`${esc(a[1])}, ${esc(a[0])}`, esc(a[2]))).join('')}` : ''}</div></div></div>`,
    });
  });

  /* ---------- tournaments ---------- */
  // `cut` marks the teams that go through, `from` starts further down the table.
  const standings = (t, cut = 0, from = 0) => {
    const full = t.rows.every(r => r.fin != null && r.pos != null), wins = t.rows.every(r => r.w != null);
    return `<div class="stdw"><table class="std"><thead><tr><th>#</th><th>Team</th>${wins ? '<th class="r opt">Wins</th>' : ''}${full ? '<th class="r">Placement</th><th class="r">Finishes</th>' : ''}<th class="r">Points</th></tr></thead><tbody>${t.rows.map((r, i) => i < from ? '' : `<tr${i < cut ? ' class="up"' : ''}><td>${r.rank || i + 1}</td><td>${teamLink(r.team)}</td>${wins ? `<td class="r opt">${n0(r.w)}</td>` : ''}${full ? `<td class="r">${n0(r.pos)}</td><td class="r">${n0(r.fin)}</td>` : ''}<td class="r"><b>${n0(r.total)}</b></td></tr>`).join('')}</tbody></table></div>`;
  };
  const days = indiaDay(D.checkedAt), till = d => Math.round((Date.parse(d) - Date.parse(days)) / 864e5), inDays = d => { const n = till(d); return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; };
  // The points of one day, added up from the matches played on it. Only when every match has its points for every team.
  const daily = r => { const R = r.rows, M2 = r.matches || []; if (!R.every(x => x.by?.length === r.done) || M2.length !== r.done || M2.some(m => !m.day)) return []; return [...new Set(M2.map(m => m.day))].sort((a, b) => b - a).map(d => { const L = M2.filter(m => m.day === d); return { d, n: L.length, rows: R.map(x => ({ team: x.team, total: L.reduce((a, m) => a + x.by[m.n - 1], 0) })).sort((a, b) => b.total - a.total) }; }); };
  // One big season on one page: what is on now, the tables, the road to the final and who has a seat in it. Used for events whose stages say how many teams go through (`go`, `seats`).
  const roadmap = (e, name, rounds, before) => {
    const S = e.stages, main = S.filter(x => x.path !== 'grind'), grind = S.filter(x => x.path === 'grind'), on = S.filter(x => x.start <= days && x.end >= days), next = S.filter(x => x.start > days).sort((a, b) => a.start.localeCompare(b.start))[0], over = e.end < days;
    const seats = S.filter(x => x.seats), full = seats.reduce((a, x) => a + x.seats, 0), nameOf = x => x.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    // A seat gets a name only once its stage is finished and the table says who went through.
    const taken = seats.map(x => { const r = rounds.find(r => nameOf(r) === nameOf(x) && r.done >= r.of && r.end <= days); return { x, teams: r ? r.rows.slice(0, x.seats).map(q => q.team) : [] }; }), known2 = taken.flatMap(x => x.teams);
    const nowLine = over ? `${name} is over.` : on.length ? `On now: ${list(on.map(x => x.name))}.` : next ? `${next.name} ${till(next.start) === 0 ? 'starts today' : `${/s$/.test(next.name) ? 'start' : 'starts'} ${inDays(next.start)}`}.` : '';
    const then = !over && next && on.length ? `Next: ${next.name}, ${inDays(next.start)}.` : '';
    const stop = x => `<li class="${x.end < days ? 'done' : x.start <= days ? 'now' : ''}"><div class="rdm" aria-hidden="true"></div><div class="rdt"><p class="rdd">${brief(x.start, x.end)}${x.start <= days && x.end >= days ? '<b>Now</b>' : ''}</p><h3>${esc(x.name)}</h3>${x.teams ? `<div class="rdb" style="--n:${Math.max(7, Math.log2(x.teams) * 10)}%"><span>${n0(x.teams)} teams</span></div>` : ''}<p>${x.join ? `${x.join} teams from The Grind join here. ` : ''}${x.seats ? `<b class="rds">${x.seats} seats in the final</b>${x.go ? `, ${x.go} teams go on to ${esc(x.to)}` : ''}` : x.go ? `${n0(x.go)} go on to ${esc(x.to)}` : x.note ? esc(x.note) : ''}</p></div></li>`;
    const joined = before ? `<a href="${tourPath(before.event) || '#'}">${esc(before.event)}</a>` : '', Q = [
      [`When does ${name} start?`, `The in-game qualifiers run from ${span(S.find(x => /qualif/i.test(x.name))?.start || e.start, S.find(x => /qualif/i.test(x.name))?.end || e.start)}. The final is on ${span(S.at(-1).start, S.at(-1).end)}.`],
      [`Where is the ${name} final?`, `In ${e.city || e.place}. ${e.venue ? `The venue is ${e.venue}.` : 'The venue and tickets have not been announced yet.'}`],
      [`What is the ${name} prize pool?`, `It starts at ₹${+(e.prize / 1e7).toFixed(2)} crore and can grow with viewer participation. How it will be split has not been announced.`],
      [`Where can I watch ${name}?`, `On the YouTube channel of KRAFTON India Esports. Lobby16 shows the stream and the points on the live page.`],
      ['What is The Grind?', 'A separate path for 64 invited teams. The best eight go straight to the quarter-finals. The other 56 are not out: they join rounds 2, 3 and 4.'],
      ...(before ? [[`Who won ${before.event}?`, `${before.champion}${before.points ? ` won with ${before.points} points` : ''}, ahead of ${before.runnerUp}.`]] : [])];
    return { Q, html: `<div class="bga"><div class="wrap">${'<!--crumbs-->'}<div class="bgr">${cup({ event: name })}<div><p class="bgn">${esc(nowLine)}</p><h1 class="ttl">${esc(name)}</h1><p class="long">${esc(e.name)}</p><dl>${[['Dates', span(e.start, e.end)], ['Final', `${e.city || e.place}, ${brief(S.at(-1).start, S.at(-1).end)}`], ['Prize pool', money(e)], ['Defending champion', before ? before.champion : '']].filter(x => x[1]).map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><div class="row"><a class="btn hot" href="/live/">${rounds.length ? 'Live centre' : 'Where to watch'}</a><a class="btn" href="#road">The road to ${esc(e.city || 'the final')}</a></div>${then ? `<p class="bgx">${esc(then)}</p>` : ''}</div></div></div></div>
<div class="wrap sec">${rounds.length ? rounds.map((r, i) => { const d = daily(r); return `<section class="bgt2"${i ? '' : ' id="points"'}><h2>${esc(name)} ${esc(r.name)} points table</h2><p class="note">${r.done < r.of ? `After match ${r.done} of ${r.of}` : `Final standings after ${r.done} matches`}${r.up ? `. The top ${r.up.n}, marked in green, go on to ${/final/i.test(r.up.to) ? 'the ' : ''}${esc(r.up.to.replace(/^[A-Z]/, c => /final|stage/i.test(r.up.to) ? c.toLowerCase() : c))}` : ''}. Points from <a href="${link(r.url)}" target="_blank" rel="noopener">Zone Standings</a>.</p>${i ? `<details><summary>See all ${r.rows.length} teams</summary>${standings(r, r.up?.n)}</details>` : `${standings({ ...r, rows: r.rows.slice(0, 16) }, r.up?.n)}${r.rows.length > 16 ? `<details><summary>Places 17 to ${r.rows.length}</summary>${standings(r, r.up?.n, 16)}</details>` : ''}`}${d.length > 1 ? d.map(x => `<details><summary>Day ${x.d} points, ${x.n} ${x.n === 1 ? 'match' : 'matches'}</summary>${standings(x)}</details>`).join('') : ''}</section>`; }).join('') : ''}
${!over && e.entry && e.entry.closes >= days ? `<section class="bgj"><div><h2>Can your squad play?</h2><p>Yes, if everyone fits these rules. Joining is free.</p><p class="bgc2"><b>${till(e.entry.closes) === 0 ? 'Last day' : `${till(e.entry.closes)} ${till(e.entry.closes) === 1 ? 'day' : 'days'} left`}</b>Sign-up closes on ${date(e.entry.closes, false)} at 11:59 PM</p><a class="btn hot" href="${link(e.entry.url)}" target="_blank" rel="noopener">Sign up on KRAFTON's site</a></div><ul>${e.entry.rules.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>` : ''}
<section id="road" class="gap"><h2>The road to ${esc(e.city || 'the final')}</h2><p class="lede">Two paths lead to the quarter-finals. From there, everyone plays for 16 seats.</p><div class="rdw"><div><h3 class="rdh">Open path<small>Any squad can start here</small></h3><ol>${main.filter(x => !x.seats && x !== S.at(-1)).map(stop).join('')}</ol></div><div><h3 class="rdh">The Grind<small>64 invited teams${e.invited ? '' : ', names not announced yet'}</small></h3><ol>${grind.map(stop).join('')}</ol></div><div class="rdz"><h3 class="rdh">Everyone together<small>48 teams become one champion</small></h3><ol>${main.filter(x => x.seats || x === S.at(-1)).map(stop).join('')}</ol></div></div></section>
<section class="gap"><h2>16 seats in the final</h2><p class="lede">${known2.length ? `${known2.length} of ${full} are taken.` : 'All still free. Teams appear here by themselves as soon as they qualify.'}</p><div class="st16">${taken.map(({ x, teams: T }) => `<div><h3>${esc(x.name)}<small>${brief(x.start, x.end)}</small></h3><div>${Array.from({ length: x.seats }, (_, i) => (T[i] ? `<span class="on">${teamLink(T[i])}</span>` : '<i aria-hidden="true"></i>')).join('')}</div><p class="sr">${T.length ? '' : `${x.seats} seats, still free`}</p></div>`).join('')}</div></section>
<section class="gap"><h2>Quick answers</h2><dl class="gw">${Q.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><div class="row gap">${before ? `<a class="btn" href="/tournament/${slug(series(name))}/">All ${esc(series(name))} winners</a>${tourPath(before.event) ? `<a class="btn" href="${tourPath(before.event)}">${esc(before.event)} results</a>` : ''}` : ''}<a class="btn" href="/rankings/">India rankings</a></div><p class="note">Dates and rules as announced by KRAFTON India Esports, last compared with other reports on ${date(e.checked)}. They can still change.</p></section></div>` };
  };
  for (const [s, { name, event: e, table: t }] of tours) attempt(name, () => {
    const code = series(name), run = runs.find(r => r.s === code), long = e ? e.name : LONG[code] ? `${LONG[code]} ${name.slice(code.length + 1)}` : name, top = t?.rows[0], path = `/tournament/${s}/`;
    const round = e && (D.rounds || []).find(r => r.eventId === e.id), prize = e && money(e), before = run?.won.filter(h => h.event !== name).at(-1);
    const facts = [
      e ? `${e.name} runs from ${span(e.start, e.end)}${/announced/i.test(e.place || '') || !e.place ? '' : /online/i.test(e.place) ? ', online' : `, with the final in ${e.city || e.place}`}.` : '',
      e && prize ? `The prize pool is ${prize}.` : '',
      top ? (t.final ? `${top.team} won ${name} with ${n0(top.total)} points, ahead of ${t.rows[1]?.team} on ${n0(t.rows[1]?.total)}.` : `${top.team} leads ${name} with ${n0(top.total)} points.`) : '',
      !t && round ? `${round.rows[0].team} ${round.done < round.of ? 'leads' : 'finished first in'} ${round.name} with ${n0(round.rows[0].total)} points after ${round.done} of ${round.of} matches.` : '',
      t?.final && !e ? `The final ended on ${date(t.end)}.` : '',
      e && !t && before ? `${before.champion} won the last edition, ${before.event}.` : '',
    ].filter(Boolean);
    if (e && !t && e.stages.some(x => x.seats)) {
      const mine2 = (D.rounds || []).filter(r => r.eventId === e.id), { Q, html } = roadmap(e, name, mine2, before), r0 = mine2[0], lastDay = r0 && daily(r0)[0]?.d;
      return add(path, { title: r0 ? `${name} points table${lastDay ? ` Day ${lastDay}` : ''}: ${r0.name} standings | Lobby16` : `${name} schedule, format, points table and teams | Lobby16`, about: (r0 ? [facts.find(f => f.includes(' matches.')), ...facts] : facts).filter((x, i, a) => x && a.indexOf(x) === i).join(' ').slice(0, 300), tab: 'Schedule', trail: [['Tournaments', '/tournament/'], [name, path]], image: { kind: 'cup', name, cup: CUPS[series(name)] || 'cup', line: span(e.start, e.end) },
        data: [eventCard(e, t, D.rounds || [], name, path, facts.join(' ')), faq(Q)].filter(Boolean), body: html });
    }
    const awards = (D.awards || []).find(a => a.event === name)?.list || [], stars = D.players?.event?.startsWith(name) ? D.players.rows.slice(0, 10) : [];
    const Q = tourAnswers(D, { name, e, t }, say);
    add(path, {
      title: e && !t ? (round ? `${name} points table, results and schedule | Lobby16` : `${name} schedule, dates, format and prize pool | Lobby16`) : `${name} ${t.final ? 'winner, points table and results' : 'points table'} | Lobby16`, about: facts.join(' ').slice(0, 300), tab: t ? 'Points' : 'Schedule',
      image: { kind: 'cup', name, cup: CUPS[series(name)] || 'cup', line: t?.final ? `${t.rows[0].team} won` : e ? span(e.start, e.end) : 'Points table' },
      trail: [['Tournaments', '/tournament/'], [name, path]],
      data: [eventCard(e, t, D.rounds || [], name, path, facts.join(' ')), Q.length && faq(Q)].filter(Boolean),
      body: `<div class="wrap sec"><!--crumbs--><div class="ttlc">${cup({ event: name })}<div><h1 class="ttl">${esc(name)}</h1>${long !== name ? `<p class="long">${esc(long)}</p>` : ''}</div></div><p class="lede">${facts.map(esc).join(' ')}</p><div class="row">${e?.watch ? `<a class="btn hot" href="/live/">Where to watch</a>` : ''}<a class="btn" href="/${t ? 'points' : 'schedule'}/">${t ? 'All points tables' : 'Full schedule'}</a>${run ? `<a class="btn" href="/tournament/${slug(code)}/">All ${esc(code)} winners</a>` : ''}</div>
${t ? `<h2 class="gap">${esc(t.stage)} standings</h2>${standings(t)}${t.source === 'Zone Standings' ? `<p class="note">Points from <a href="${esc(t.url)}" target="_blank" rel="noopener">Zone Standings</a>.</p>` : ''}` : ''}${e ? (D.rounds || []).filter(r => r.eventId === e.id && !(t && r.url === t.url)).map(r => `<h2 class="gap">${esc(r.name)} points table</h2><p class="note">After match ${r.done} of ${r.of}. Points from <a href="${esc(r.url)}" target="_blank" rel="noopener">Zone Standings</a>.</p>${standings(r)}`).join('') : ''}${e ? `<h2 class="gap">Stages and dates</h2>${e.stages.map(x => `<div class="sg"><span>${brief(x.start, x.end)}</span><span><b>${esc(x.name)}</b>${x.note ? '<br>' + esc(x.note) : ''}</span><span>${x.teams ? n0(x.teams) + ' teams' : ''}</span></div>`).join('')}` : ''}${awards.length || stars.length ? `<div class="duo gap">${stars.length ? `<div><h2>Top players</h2>${stars.map((p, i) => kv(`${i + 1}. ${esc(p.name)}, ${esc(p.team)}${moved(p.name, p.team)}`, `${n0(p.fin)} finishes`)).join('')}</div>` : ''}${awards.length ? `<div><h2>Awards</h2>${awards.map(a => kv(esc(a[0]), `${esc(a[1])}, ${esc(a[2])}`)).join('')}</div>` : ''}</div>` : ''}${Q.length ? `<section class="gap"><h2>Quick answers</h2><dl class="gw">${Q.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><div class="row gap"><a class="btn" href="/answers/">More answers</a></div></section>` : ''}</div>`,
    });
  });
  for (const { s, won } of runs) attempt(s, () => {
    const count = new Map(); won.forEach(h => count.set(key(h.champion), [h.champion, (count.get(key(h.champion))?.[1] || 0) + 1]));
    const [best, n] = [...count.values()].sort((a, b) => b[1] - a[1])[0], now = won.at(-1), path = `/tournament/${slug(s)}/`;
    const facts = [`${now.champion} won ${now.event}, beating ${now.runnerUp}.`, n > 1 ? `${best} has won ${s} ${n} times, more than any other team.` : `No team has won ${s} more than once.`].filter((x, i) => i === 0 || n < 2 || [...count.values()].filter(c => c[1] === n).length === 1);
    add(path, {
      title: `${s} winners list: every champion since ${won[0].year} | Lobby16`, about: `${SERIES[s]} (${s}) winners and runners-up. ${facts.join(' ')}`.slice(0, 300), tab: 'Teams', trail: [['Tournaments', '/tournament/'], [`${s} winners`, path]],
      body: `<div class="wrap sec"><!--crumbs--><div class="ttlc">${cup({ event: s })}<div><h1 class="ttl">${s} winners</h1><p class="long">${esc(SERIES[s])}</p></div></div><p class="lede">${facts.map(esc).join(' ')}</p><div id="fame">${[...won].reverse().map(h => `<div class="fr">${cup(h)}<span><b>${tourLink(h.event)}</b><br><small>${esc(h.place)}, ${h.year}</small></span>${teamLink(h.champion, 'Champion')}${teamLink(h.runnerUp, 'Runner-up')}</div>`).join('')}</div></div>`,
    });
  });

  /* ---------- lists ---------- */
  add('/team/', { app: 'teams', image: { kind: 'page', name: 'Teams', art: 'teams', line: 'Rankings, trophies and squads' }, title: 'BGMI teams: rankings, trophies and squads | Lobby16', about: `Every BGMI esports team with its India ranking, trophies and results. ${rows[0]?.team} is ranked first in India.`, tab: 'Teams', trail: [['Teams', '/team/']],
    body: `<div class="wrap sec" style="--art:url(/maps/b-teams.webp)"><div class="head pgh"><h1>Teams</h1></div><div class="late"><p class="lede">Tap a team for its trophies, results and squad.</p><div class="tl">${[...open].sort((a, b) => (a.rank || 99) - (b.rank || 99) || b.wins.length - a.wins.length).map(t => teamLink(t.name, [t.rank ? `#${t.rank} in India` : '', t.wins.length ? `${t.wins.length} ${t.wins.length === 1 ? 'title' : 'titles'}` : ''].filter(Boolean).join(', '))).join('')}</div></div></div>` });
  /* ---------- rankings ---------- */
  // KRAFTON India Esports' points, as kept up to date by Liquipedia (CC BY-SA). KRAFTON's own page can be months behind. Read by a person until there is a key for the API.
  const K = D.rankings, big = K.rows[0]?.points || 1, star = K.players?.[0]?.points || 1, krow = (i, n, small, v, max, c, art) => `<li style="--c:${c};--w:${v / max * 100}%">${art}<b class="krn">${i + 1}</b><span class="krt"><strong>${n}</strong>${small ? `<small>${small}</small>` : ''}<i></i></span><b class="krp">${v.toLocaleString('en-IN')}</b></li>`;
  if (K.players?.length) attempt('Rankings', () => add('/rankings/', { title: `BGMI rankings ${D.checkedAt.slice(0, 4)}: top teams and players in India (KIE) | Lobby16`, tab: 'Teams', trail: [['Teams', '/team/'], ['Rankings', '/rankings/']],
    about: `KIE rankings of ${date(K.asOf)}. Top BGMI team: ${K.rows[0].team} with ${n0(big)} points. Top player: ${K.players[0].name} with ${star}. See the top ${K.rows.length} teams and players.`, image: { kind: 'page', name: 'India rankings', art: 'teams', line: `1. ${K.rows[0].team}, 2. ${K.rows[1].team}` },
    body: `<div class="wrap sec"><!--crumbs--><h1 class="ttl">BGMI rankings</h1><p class="lede">India's teams and players in order of their KRAFTON India Esports (KIE) points. ${esc(K.rows[0].team)} and ${esc(K.players[0].name)} lead.</p>
<div class="g2"><section><h2>Top teams</h2><ol class="krk">${K.rows.map((r, i) => { const t = teams.get(key(r.team)), p = teamPath.get(key(r.team)); return krow(i, p ? `<a href="${p}">${esc(r.team)}</a>` : esc(r.team), t?.wins.length ? `${t.wins.length} major ${t.wins.length === 1 ? 'title' : 'titles'}` : '', r.points, big, t?.color || '#1487a0', logo(t)); }).join('')}</ol></section>
<section><h2>Top players</h2><ol class="krk">${K.players.map((r, i) => { const w = nowAt.get(r.name), t = w && (teams.get(key(w)) || known.get(key(w))); return krow(i, esc(r.name), w ? esc(w) : 'Team not confirmed', r.points, star, t?.color || '#1487a0', logo(t ? { tag: w.slice(0, 2).toUpperCase(), ...t } : { tag: '?', color: '#1487a0' })); }).join('')}</ol></section></div>
<section class="gs"><h2>How a team or player climbs</h2><p>Points come from grand finals: placement, finishes and special awards. New results count more than old ones.</p><div class="krd"><p style="--h:100%"><b>100%</b><span>First 6 months</span></p><p style="--h:55%"><b>Falling</b><span>Months 7 to 12</span></p><p style="--h:10%"><b>10%</b><span>After a year</span></p></div></section>
<p class="note">Points from <a href="${link(K.url)}" target="_blank" rel="noopener">${esc(K.source)}</a>, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>, as of ${date(K.asOf)}, with the team each player is in today. BGIS, BMPS and BMSD count. KRAFTON's own ranking page is sometimes updated later, so it can show another order.</p><div class="row gap"><a class="btn hot" href="/team/">All teams</a><a class="btn" href="/points/">Points tables</a></div></div>` }));
  const have = p => pages.has(p);
  add('/tournament/', { title: 'BGMI tournaments: points tables, dates and winners | Lobby16', about: 'BGMI tournaments with points tables, dates, formats and prize pools, and every BGIS, BMPS, BGMS, BMSD and BMIC winner.', tab: 'Schedule', trail: [['Tournaments', '/tournament/']],
    body: `<div class="wrap sec"><!--crumbs--><h1 class="ttl">BGMI tournaments</h1><div class="duo gap"><div><h2>Now and next</h2>${[...tours].filter(([s, x]) => x.event && have(`/tournament/${s}/`)).map(([s, x]) => kv(`<a href="/tournament/${s}/">${esc(x.name)}</a>`, span(x.event.start, x.event.end))).join('')}<h2 class="gap">Winners lists</h2>${runs.filter(r => have(`/tournament/${slug(r.s)}/`)).map(r => kv(`<a href="/tournament/${slug(r.s)}/">All ${r.s} winners</a>`, `${r.won.length} editions`)).join('')}</div><div><h2>Points tables</h2>${[...tours].filter(([s, x]) => x.table && have(`/tournament/${s}/`)).map(([s, x]) => kv(`<a href="/tournament/${s}/">${esc(x.name)}</a>`, x.table.final ? `${esc(x.table.rows[0].team)} won` : 'Live')).join('')}</div></div></div>` });

  /* ---------- live, points, schedule, news and about ---------- */
  const banner = (art, h, p, rest) => `<div class="wrap sec" style="--art:url(/maps/b-${art}.webp)"><div class="head pgh"><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div><div class="late">${rest}</div></div>`;
  const today = indiaDay(D.checkedAt), going = (D.rounds || []).find(r => r.start <= today && r.end >= today) || (D.rounds || [])[0], ev = going && D.events.find(e => e.id === going.eventId), soon = D.events.filter(e => (e.end.length < 10 ? e.end + '-31' : e.end) >= today).sort((a, b) => a.start.localeCompare(b.start)), tables = D.tables.filter(t => t.rows.length > 1), when = e => `${e.start.length < 10 ? date(e.start) : span(e.start, e.end)}${/announced/i.test(e.place || '') || !e.place ? '' : `, ${e.place}`}`;
  const on = soon.filter(e => e.game === 'BGMI' && e.start <= today && e.end.length === 10);
  const lead = going ? `${going.rows[0].team} ${going.done < going.of ? 'leads' : 'finished first in'} ${going.name} with ${n0(going.rows[0].total)} points after ${going.done} of ${going.of} matches.` : 'Watch BGMI live and see the points after every match.';
  add('/live/', { app: 'watch', tab: 'Live', trail: [['Live', '/live/']], title: `${ev ? `${eventName(ev)} live scores and points table` : 'BGMI live scores and streams'} | Lobby16`, about: `${lead} Standings, match winners and streams, updated after every match.`, image: { kind: 'page', name: 'Live scores', art: 'live', line: ev ? eventName(ev) : 'Points after every match' },
    body: banner('live', 'Live centre', 'Watch the match, and see the points after each one.', going ? `<h2>${esc(going.name)}</h2><p class="lede">${esc(lead)}</p>${standings(going)}<p class="note">Points from <a href="${link(going.url)}" target="_blank" rel="noopener">Zone Standings</a>.</p>` : '<p class="lede">Nothing is being played right now.</p>') });
  add('/points/', { app: 'points', tab: 'Points', trail: [['Points', '/points/']], title: 'BGMI points tables: latest standings and winners | Lobby16', about: `Points tables of ${tables.length} BGMI and PUBG Mobile tournaments, with finishes, placement points and winners. Newest: ${tables.slice(0, 3).map(t => t.event).join(', ')}.`, image: { kind: 'page', name: 'Points tables', art: 'points', line: 'Finishes, placement and winners' },
    body: banner('points', 'Points tables', '', `<div class="ptb">${tables.map(t => `<div><h2>${tourLink(t.event)}</h2>${t.rows.slice(0, 5).map((r, i) => kv(`${r.rank || i + 1}. ${esc(r.team)}`, n0(r.total))).join('')}</div>`).join('')}</div>`) });
  add('/schedule/', { app: 'schedule', tab: 'Schedule', trail: [['Schedule', '/schedule/']], title: `BGMI tournament today and ${today.slice(0, 4)} schedule | Lobby16`, about: `${on.length ? `Going on now: ${list(on.map(e => `${eventName(e)} (${span(e.start, e.end)})`))}. ` : ''}Upcoming BGMI and PUBG Mobile tournaments with dates, places and prize pools: ${soon.filter(e => !on.includes(e)).slice(0, 3).map(eventName).join(', ')} and more.`, image: { kind: 'page', name: 'Schedule', art: 'schedule', line: 'Dates, stages and prize pools' },
    body: banner('schedule', 'Schedule', '', soon.map(e => `<h2 class="gap">${tourPath(eventName(e)) ? `<a href="${tourPath(eventName(e))}">${esc(e.name)}</a>` : esc(e.name)}</h2><p>${esc(when(e))}${money(e) ? `. Prize pool ${money(e)}` : ''}.</p>`).join('')) });
  // The stories belong to other sites, so this page is not offered to search engines.
  add('/news/', { app: 'news', hide: true, tab: 'News', trail: [['News', '/news/']], title: 'BGMI news headlines | Lobby16', about: 'BGMI headlines from TalkEsport and Zone Standings, each with a link to the full story.', image: { kind: 'page', name: 'BGMI news', art: 'news', line: 'Headlines from other sites' },
    body: banner('news', 'BGMI news', 'Headlines from other sites. Tap one to read it there.', (D.news || []).slice(0, 20).map(n => kv(`<a href="${link(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a>`, esc(n.source))).join('')) });
  add('/about/', { app: 'about', tab: 'About', trail: [['About', '/about/']], title: 'About Lobby16: sources and contact', about: 'Lobby16 is a free, independent BGMI and PUBG Mobile fan site. Where its information comes from, and how to report a problem.', body: '' });
  add('/404/', { hide: true, tab: '', trail: [], title: 'Page not found | Lobby16', about: 'This page does not exist.', body: `<div class="wrap sec"><h1 class="ttl">You landed off the map</h1><p class="lede">There is no page at this address. It may have moved.</p><div class="row"><a class="btn hot" href="/">Go to Home</a><a class="btn" href="/team/">All teams</a><a class="btn" href="/tournament/">All tournaments</a></div></div>` });

  /* ---------- what fans ask ---------- */
  const asked = answers(D, say), face = x => (x.team ? logo(teams.get(key(x.team)) || { tag: '', color: '#1487a0' }) : x.cup ? cup({ event: x.cup }) : ''), full = x => `${x.a}. ${x.more}`.trim();
  const ask = (x, h = 'h3') => `<article class="qr" id="${slug(x.q)}"><${h}>${esc(x.q)}</${h}><div><p class="qa">${face(x)}<strong>${esc(x.a)}</strong></p>${x.more ? `<p>${esc(x.more)}</p>` : ''}${x.to ? `<a href="${x.to[0]}">${esc(x.to[1])}</a>` : ''}</div></article>`;
  const byId = Object.fromEntries(asked.map(g => [g.id, g.items])), first = asked[0];
  attempt('Answers', () => add('/answers/', { title: 'BGMI esports questions and answers: winners, dates, trophies | Lobby16', about: [byId.today?.[0], byId.bgis?.[0], byId.players?.[0]].filter(Boolean).map(x => `${x.q} ${x.a}.`).join(' ').slice(0, 300), tab: '', trail: [['Quick answers', '/answers/']], image: { kind: 'page', name: 'Quick answers', art: 'points', line: 'Winners, dates, trophies and rules' },
    data: faq(asked.flatMap(g => g.items.map(x => [x.q, full(x)]))),
    body: `<div class="bga qtop"><div class="wrap"><!--crumbs--><h1 class="ttl">Quick answers</h1><p class="long">What BGMI fans ask most. Updated ${esc(updated)}.</p><div class="row qj" role="group" aria-label="Topics">${asked.slice(1).map(g => `<a class="btn" href="#${g.id}">${esc(g.title)}</a>`).join('')}</div><div class="qnow">${first.items.map(x => ask(x, 'h2')).join('')}</div></div></div>
<div class="wrap sec qs">${asked.slice(1).map(g => `<section id="${g.id}"><h2>${esc(g.title)}</h2>${g.items.map(x => ask(x)).join('')}</section>`).join('')}<p class="note">Worked out from the tables and dates on this site. Something wrong? <a href="https://forms.gle/X4xad4sfARygoRiw7" target="_blank" rel="noopener">Tell us</a> and we will fix it.</p></div>` }));
  // Home is index.html itself. Assistants and some search engines do not run its scripts, so the most asked answers are put into it as plain text. Everybody sees them.
  const front = [byId.today?.[0], byId.bgis?.[0], byId.bgis?.find(x => /start\?$/.test(x.q)), byId.players?.[0], byId.players?.find(x => /number 1 BGMI team/.test(x.q)), byId.rules?.[1]].filter(Boolean);
  const site = [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Lobby16', alternateName: ['Lobby16 BGMI', 'lobby16.com'], url: SITE + '/' }, { '@context': 'https://schema.org', '@type': 'Organization', name: 'Lobby16', url: SITE + '/', logo: `${SITE}/icon-512.png`, description: 'Independent fan site for BGMI and PUBG Mobile esports.' }];
  const home = index.replace(/\r/g, '').replace('<div class="wrap sec" id="fans" hidden></div>', () => `<div class="wrap sec" id="fans"><div class="head"><h2>Fans ask</h2><p>Short answers, always up to date.</p></div><div class="qh">${front.map(x => `<article><h3>${esc(x.q)}</h3><p class="qa">${face(x)}<strong>${esc(x.a)}</strong></p>${x.more ? `<p>${esc(x.more)}</p>` : ''}</article>`).join('')}</div><a class="btn" href="/answers/">More answers</a></div>`).replace('</head>', () => `<script type="application/ld+json">${JSON.stringify(site).replace(/</g, '\\u003c')}</script>\n</head>`);

  /* ---------- how points work, in English and Hindi ---------- */
  // Scale and tie-breaks: official rulebook of Google Play Arena 2026 (section 6). The examples come from our own tables, so they stay current.
  const RULES = 'https://services.google.com/fh/files/events/google_play_arena_bgmi_playbook.pdf', PLACE = [10, 6, 5, 4, 3, 2, 1, 1];
  const eg = D.tables.find(t => t.kind === 'major' && t.final && t.rows.length > 2 && t.rows.slice(0, 3).every(r => r.fin != null && r.pos != null && !r.bonus));
  const ties = D.tables.filter(t => t.final).flatMap(t => t.rows.slice(1).map((b, i) => ({ t, a: t.rows[i], b, at: t.rows[i].rank || i + 1 }))).filter(x => x.a.total === x.b.total && x.a.w != null && x.b.w != null && x.a.pos != null && x.b.pos != null);
  const byWins = ties.find(x => x.a.w > x.b.w && x.a.pos < x.b.pos) || ties.find(x => x.a.w > x.b.w), byPlace = ties.find(x => x.a.w === x.b.w && x.a.pos > x.b.pos && x.t.kind === 'major') || ties.find(x => x.a.w === x.b.w && x.a.pos > x.b.pos);
  const GUIDE = {
    en: { path: '/guide/', title: 'How points work in BGMI: placement, finishes and the Smash Rule | Lobby16', about: 'The BGMI points system in two minutes: placement points, finish points, what happens when teams are level, and the Smash Rule.', crumb: 'How points work',
      h1: 'How points work', lede: 'Sixteen teams, one lobby, many matches. Every match gives points for two things: how long a team survives, and how many finishes it gets.',
      place: 'Placement points', placeP: 'The longer a team survives, the more it earns. First place gets 10. From 9th to 16th there is nothing.', col: i => th(i + 1),
      fin: 'Finish points', finP: 'Every finish is 1 point. It counts whether the team wins the match or not.', eq: ['1st place', '8 finishes', 'points for this match'],
      quiz: 'Who scored more?', quizP: 'Take a guess, then tap.', opt: ['4th place with 10 finishes', '1st place with 3 finishes'], yes: 'Right!', no: 'Not this time.', why: '4 + 10 = 14, and 10 + 3 = 13. Winning a match is big, but finishes can beat it.',
      real: e => `How ${e} was won`, realP: m => `${m ? `All ${m} matches` : 'Every match'} added up. These are the top three.`, key: ['Placement', 'Finishes'],
      more: (c, r, d) => `${r} earned more placement points, but ${c} made ${d} more finishes. That decided the trophy.`, less: (c, r, d) => `${r} made more finishes, but ${c} earned ${d} more placement points. That decided the trophy.`, both: (c, r) => `${c} beat ${r} on both.`,
      tie: 'Level on points?', tieP: 'Then these are checked, in this order:', order: ['More match wins (Chicken Dinners)', 'More placement points', 'More finishes', 'The better place in the latest match'],
      t1: (e, a, b, n, x, y) => `At ${e}, ${a} and ${b} both had ${n} points. ${a} had ${x} match ${x === 1 ? 'win' : 'wins'} to ${y}, so it finished higher.`, t2: (e, a, b, n, x, y) => `At ${e}, ${a} and ${b} both had ${n} points and the same number of wins. ${a} had ${x} placement points to ${y}, so it finished higher.`,
      smash: 'The Smash Rule', smashP: 'On the last day of some big finals, leading the table is not enough. BGMS Season 5, BMSD 2026 and PMGC 2026 were played this way.', steps: ['A target is set. It is usually the leader’s points after 12 matches, plus 10.', 'A team has to reach that target.', 'After that, it has to win a match. The first team to do it is champion on the spot, even if another team has more points.'], smashE: 'If nobody manages it by the end, the team with the most points wins.',
      words: 'Words you will hear', terms: [['Finish', 'Knocking an opponent out of the match for good.'], ['Chicken Dinner', 'Winning a match. Also written WWCD.'], ['Lobby', 'All the teams in one match, usually 16.'], ['Grand finals', 'The last stage. The points start again from zero.']],
      note: (a) => `The points and the tie order are from the ${a('official Google Play Arena 2026 rulebook')}. Every tournament has its own rulebook, and that one always decides. BGMS, for example, also gives bonus points.`, go: ['See the points tables', 'Pick a winner'] },
    hi: { path: '/guide/hindi/', title: 'BGMI पॉइंट्स सिस्टम हिंदी में: प्लेसमेंट, फ़िनिश और स्मैश रूल | Lobby16', about: 'BGMI का पॉइंट्स सिस्टम दो मिनट में: प्लेसमेंट पॉइंट्स, फ़िनिश पॉइंट्स, बराबरी होने पर क्या होता है, और स्मैश रूल।', crumb: 'पॉइंट्स कैसे मिलते हैं',
      h1: 'पॉइंट्स कैसे मिलते हैं?', lede: 'एक लॉबी, 16 टीमें और कई मैच। हर मैच में पॉइंट्स दो चीज़ों से मिलते हैं: टीम कितनी देर टिकी, और उसने कितने फ़िनिश किए।',
      place: 'प्लेसमेंट पॉइंट्स', placeP: 'टीम जितनी देर टिकेगी, उतने ज़्यादा पॉइंट्स। पहले नंबर पर 10 मिलते हैं। 9वें से 16वें नंबर तक कुछ नहीं मिलता।', col: i => '#' + (i + 1),
      fin: 'फ़िनिश पॉइंट्स', finP: 'हर फ़िनिश का 1 पॉइंट। टीम मैच जीते या हारे, ये पॉइंट्स जुड़ते ही हैं।', eq: ['पहला नंबर', '8 फ़िनिश', 'इस मैच के पॉइंट्स'],
      quiz: 'किसे ज़्यादा पॉइंट्स मिले?', quizP: 'पहले सोचिए, फिर दबाइए।', opt: ['चौथा नंबर और 10 फ़िनिश', 'पहला नंबर और 3 फ़िनिश'], yes: 'सही जवाब!', no: 'इस बार नहीं।', why: '4 + 10 = 14, और 10 + 3 = 13। मैच जीतना बड़ी बात है, पर फ़िनिश उससे भी आगे ले जा सकते हैं।',
      real: e => `${e} कैसे जीता गया`, realP: m => `${m ? `सभी ${m} मैचों` : 'सभी मैचों'} के पॉइंट्स जोड़कर। ये हैं टॉप तीन टीमें।`, key: ['प्लेसमेंट', 'फ़िनिश'],
      more: (c, r, d) => `${r} को प्लेसमेंट के पॉइंट्स ज़्यादा मिले, लेकिन ${c} ने ${d} फ़िनिश ज़्यादा किए। ट्रॉफ़ी यहीं तय हुई।`, less: (c, r, d) => `${r} ने फ़िनिश ज़्यादा किए, लेकिन ${c} को प्लेसमेंट के ${d} पॉइंट्स ज़्यादा मिले। ट्रॉफ़ी यहीं तय हुई।`, both: (c, r) => `${c} दोनों में ${r} से आगे रही।`,
      tie: 'पॉइंट्स बराबर हो जाएँ तो?', tieP: 'तब इसी क्रम में देखा जाता है:', order: ['किसने ज़्यादा मैच जीते (चिकन डिनर)', 'किसके प्लेसमेंट पॉइंट्स ज़्यादा हैं', 'किसके फ़िनिश ज़्यादा हैं', 'आख़िरी मैच में कौन आगे रहा'],
      t1: (e, a, b, n, x, y) => `${e} में ${a} और ${b}, दोनों के ${n} पॉइंट्स थे। जीते हुए मैच: ${a} ${x}, ${b} ${y}। इसलिए ${a} ऊपर रही।`, t2: (e, a, b, n, x, y) => `${e} में ${a} और ${b}, दोनों के ${n} पॉइंट्स थे, और दोनों ने बराबर मैच जीते थे। प्लेसमेंट पॉइंट्स: ${a} ${x}, ${b} ${y}। इसलिए ${a} ऊपर रही।`,
      smash: 'स्मैश रूल', smashP: 'कुछ बड़े फ़ाइनल के आख़िरी दिन, टेबल में सबसे ऊपर होना काफ़ी नहीं होता। BGMS Season 5, BMSD 2026 और PMGC 2026 ऐसे ही खेले गए।', steps: ['एक लक्ष्य तय होता है। आम तौर पर यह 12 मैचों के बाद सबसे आगे वाली टीम के पॉइंट्स में 10 जोड़कर बनता है।', 'टीम को उस लक्ष्य तक पहुँचना होता है।', 'उसके बाद उसे एक मैच जीतना होता है। जो टीम यह सबसे पहले कर ले, वह उसी वक़्त चैंपियन है, चाहे किसी और के पॉइंट्स ज़्यादा हों।'], smashE: 'अगर अंत तक कोई ऐसा न कर पाए, तो सबसे ज़्यादा पॉइंट्स वाली टीम जीतती है।',
      words: 'ये शब्द आप सुनेंगे', terms: [['फ़िनिश', 'विरोधी खिलाड़ी को मैच से पूरी तरह बाहर कर देना।'], ['चिकन डिनर', 'मैच जीतना। इसे WWCD भी लिखते हैं।'], ['लॉबी', 'एक मैच की सभी टीमें, आम तौर पर 16।'], ['ग्रैंड फ़ाइनल', 'आख़िरी दौर। इसमें पॉइंट्स फिर शून्य से शुरू होते हैं।']],
      note: (a) => `पॉइंट्स और बराबरी के नियम ${a('Google Play Arena 2026 की आधिकारिक नियम पुस्तिका')} से हैं। हर टूर्नामेंट के अपने नियम होते हैं, और फ़ैसला उन्हीं से होता है। जैसे, BGMS में बोनस पॉइंट्स भी मिलते हैं।`, go: ['पॉइंट्स टेबल देखें', 'विजेता चुनें'] },
  };
  for (const [lang, g] of Object.entries(GUIDE)) attempt(g.path, () => {
    const top = eg?.rows.slice(0, 3) || [], [c, r] = top, most = Math.max(...top.map(x => x.total)), b = s => `<b>${esc(s)}</b>`;
    const story = !c ? '' : r.pos > c.pos ? g.more(b(c.team), b(r.team), c.fin - r.fin) : r.fin > c.fin ? g.less(b(c.team), b(r.team), c.pos - r.pos) : g.both(b(c.team), b(r.team));
    const tieLine = (x, f, k) => (x ? `<p class="gex">${f(tourLink(x.t.event), b(x.a.team), b(x.b.team), x.a.total, x.a[k], x.b[k])}</p>` : '');
    add(g.path, { title: g.title, about: g.about, tab: 'Points', lang, trail: [[g.crumb, g.path]],
      body: `<div class="wrap sec gd"><!--crumbs--><div class="gdh"><h1 class="ttl">${g.h1}</h1><div class="chips" role="group" aria-label="Language"><a class="btn" href="/guide/" lang="en" hreflang="en"${lang === 'en' ? ' aria-current="page"' : ''}>English</a><a class="btn" href="/guide/hindi/" lang="hi" hreflang="hi"${lang === 'hi' ? ' aria-current="page"' : ''}>हिन्दी</a></div></div><p class="lede">${g.lede}</p>
<div class="g2"><section class="gc"><h2>${g.place}</h2><p>${g.placeP}</p><ol class="gb">${PLACE.map((n, i) => `<li><b>${n}</b><i style="height:${n * 13}px"></i><span>${g.col(i)}</span></li>`).join('')}</ol></section>
<section class="gc"><h2>${g.fin}</h2><p>${g.finP}</p><div class="ge"><p class="p"><b>10</b>${g.eq[0]}</p><i>+</i><p class="f"><b>8</b>${g.eq[1]}</p><i>=</i><p class="s"><b>18</b>${g.eq[2]}</p></div></section></div>
<section class="gq"><h2>${g.quiz}</h2><p>${g.quizP}</p><div class="gqo">${g.opt.map((o, i) => `<button type="button" data-a="${i}"><span>${o}</span><b hidden>${[14, 13][i]}</b></button>`).join('')}</div><p class="gqa" role="status" data-yes="${esc(g.yes)}" data-no="${esc(g.no)}" data-why="${esc(g.why)}"></p></section>
${c ? `<section class="gs"><h2>${g.real(tourLink(eg.event))}</h2><p>${g.realP(c.m)}</p><p class="gk"><span class="p">${g.key[0]}</span><span class="f">${g.key[1]}</span></p>${top.map(x => `<div class="gr">${teamLink(x.team)}<div class="grb"><i class="p" style="width:${x.pos / most * 100}%">${n0(x.pos)}</i><i class="f" style="width:${x.fin / most * 100}%">${n0(x.fin)}</i></div><b>${n0(x.total)}</b></div>`).join('')}<p class="gex">${story}</p></section>` : ''}
<div class="g2"><section><h2>${g.tie}</h2><p>${g.tieP}</p><ol class="gl">${g.order.map(o => `<li>${o}</li>`).join('')}</ol>${tieLine(byWins, g.t1, 'w')}${tieLine(byPlace, g.t2, 'pos')}</section>
<section class="gm"><h2>${g.smash}</h2><p>${g.smashP}</p><ol class="gl">${g.steps.map(o => `<li>${o}</li>`).join('')}</ol><p>${g.smashE}</p></section></div>
<section class="gs"><h2>${g.words}</h2><dl class="gw">${g.terms.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl></section>
<div class="row gap"><a class="btn hot" href="/points/">${g.go[0]}</a><a class="btn" href="/#predict">${g.go[1]}</a></div><p class="note">${g.note(t => `<a href="${RULES}" target="_blank" rel="noopener">${t}</a>`)}</p></div>
<script>(()=>{const q=document.querySelector('.gq'),a=q.querySelector('.gqa');q.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const ok=b.dataset.a==='0';q.querySelectorAll('[data-a]').forEach(x=>{x.querySelector('b').hidden=false;x.className=x.dataset.a==='0'?'w':'l';x.setAttribute('aria-pressed',x===b)});a.innerHTML='<b></b> <span></span>';a.firstChild.textContent=ok?a.dataset.yes:a.dataset.no;a.lastChild.textContent=a.dataset.why})})()</script>` });
  });

  /* ---------- privacy and terms ---------- */
  // YouTube and Kick both ask for this page. Change it whenever the site starts to use a new service or stores something new.
  const out = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`, REPORT = 'https://forms.gle/X4xad4sfARygoRiw7';
  add('/privacy/', { title: 'Privacy and terms | Lobby16', about: 'What Lobby16 collects, which services it uses, and the terms for using it. No accounts, no ads and no cookies of our own.', tab: '', trail: [['Privacy and terms', '/privacy/']],
    body: `<div class="wrap sec legal"><!--crumbs--><h1 class="ttl">Privacy and terms</h1><p class="long">Last changed 28 December 2026</p>
<div class="keyp"><p><b>No accounts</b>We never ask who you are.</p><p><b>No ads</b>We do not sell or trade anything about you.</p><p><b>No cookies of our own</b>YouTube and Kick may set theirs once you press play.</p></div>
<h2>What we collect</h2>
<p>We count visits with ${out('https://www.goatcounter.com/help/privacy', 'GoatCounter')}: which page was opened, which site you came from, your browser, system, language, screen size and country. It uses no cookies and does not store your name or IP address, and we cannot tell who you are.</p>
<p>If you send our ${out(REPORT, 'report form')}, we get what you type there, including contact details if you choose to add them. We use it only to answer you and fix the problem.</p>
<h2>What stays on your device</h2>
<p>Your browser remembers your followed team, the winners you predict, day or night mode, and a saved copy of the site for when you are offline. This is never sent to us. Search also runs on your device, so we never see what you type there. Clear your browser data for Lobby16 to remove it.</p>
<h2>YouTube</h2>
<p>Lobby16 uses <b>YouTube API Services</b> to show team logos from the teams' own channels, new videos and live streams. We do not ask for access to your YouTube or Google account. What we get from YouTube is refreshed every day, and is never kept longer than 30 days without a refresh.</p>
<p>By using Lobby16 you agree to the ${out('https://www.youtube.com/t/terms', 'YouTube Terms of Service')}. Google explains how it handles data in the ${out('https://policies.google.com/privacy', 'Google Privacy Policy')}. The player loads only when you press play, in YouTube's privacy-enhanced mode. Pictures come from Google's servers, which see your IP address.</p>
<h2>Kick</h2>
<p>We ask Kick which channels are live, about every 10 minutes, and do not keep the answer for more than 24 hours. The Kick player loads only when you press play. Kick may then collect data and set cookies, as its ${out('https://kick.com/privacy-policy', 'privacy policy')} and ${out('https://kick.com/terms-of-service', 'terms')} explain.</p>
<h2>Other services</h2>
<p>Like any website, the companies that deliver parts of the page can see your IP address: ${out('https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement', 'GitHub')} hosts the site, Google delivers the fonts and the report form, and ${out('https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net', 'jsDelivr')} delivers the 3D library and flags. Headlines link to TalkEsport and Zone Standings, points after each match come from Zone Standings, and world results come from Wikipedia. Those sites have their own rules.</p>
<h2>Your choices</h2>
<p>Ask us to delete a report you sent, or anything else about you, through the ${out(REPORT, 'report form')}. We act within 7 days. To stop your own visits being counted, use the <a href="/about/#visits">switch on the About page</a>. It works for the browser you use, and you can turn counting back on there.</p>
<h2>Terms for using Lobby16</h2>
<ul><li>Lobby16 is an independent fan project. It is not made, checked or endorsed by KRAFTON, PUBG MOBILE, YouTube, Kick or any team or organiser.</li><li>It is free, and provided as it is. We try to keep everything correct, but check official channels before relying on a date or result.</li><li>The news page is a list of headlines and short summaries written by other sites, shown with their name and a link. We do not write, check or endorse those stories, and the site named on each one is responsible for it. If one is wrong, unfair or about you, tell us and we will look at it and remove it where needed.</li><li>Live scores are entered by a fan site from the broadcast and can be late or wrong. The organiser's own result always counts.</li><li>Names, logos and videos belong to their owners. If something of yours should not be here, tell us and we will correct or remove it.</li><li>Our code is open source under the ${out('https://github.com/Lobby16gg/lobby16gg.github.io', 'AGPL licence')}. The Lobby16 name and logo are not: please do not use them for your own site or app.</li><li>Lobby16 is not aimed at children under 16.</li><li>If we change this page, the date at the top changes too.</li></ul>
<h2>Contact</h2>
<p>For privacy, corrections or removals, use the ${out(REPORT, 'report form')}. No sign-in is needed.</p></div>` });
  return { pages, skipped, quiet, cards, home, sitemap: siteMap(['/', ...[...pages.keys()].filter(p => !quiet.has(p))]) };
}

const siteMap = (paths, when = {}) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(p => `<url><loc>${SITE}${p}</loc>${when[p] ? `<lastmod>${when[p]}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;

// When each page last really changed, for the sitemap, and which ones to tell search engines about. A new "Updated" time alone is no change,
// and nobody is told about the same page more than once in six hours. `old` is what the live site says, or null when it could not be read.
export function stamp(pages, old, now = new Date()) {
  const at = now.toISOString(), seen = {}, tell = [];
  for (const [p, h] of pages) {
    const hash = createHash('sha1').update(h.replace(/Updated [^<]*/g, '').replace(/\?v=\w+/g, '')).digest('hex').slice(0, 12), was = old?.[p] || []; let [, , told, when] = was;
    if (!old) [told, when] = [hash, at]; else if (hash !== told && !(now - Date.parse(when) < 216e5)) { tell.push(p); [told, when] = [hash, at]; }
    seen[p] = [hash, was[0] === hash ? was[1] : at, told, when];
  }
  return { seen, tell, sitemap: siteMap(Object.keys(seen), Object.fromEntries(Object.entries(seen).map(([p, x]) => [p, x[1]]))) };
}

// Search engines and the search side of AI assistants are welcome, because they send people here. Robots that only collect text to train models are asked to stay out.
export const ROBOTS = `User-agent: *\nAllow: /\n\n${['GPTBot', 'ClaudeBot', 'CCBot', 'Bytespider'].map(b => `User-agent: ${b}`).join('\n')}\nDisallow: /\n\nSitemap: ${SITE}/sitemap.xml\n`;

// `node scripts/pages.mjs` fills site/. With a folder (the publish gives one) it also fills in Home, which would otherwise change a file we keep.
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const into = process.argv[2], site = into ? into.replace(/\/?$/, '/') : fileURLToPath(new URL('../site/', import.meta.url));
  const { pages, skipped, quiet, home } = buildPages(JSON.parse(await readFile(site + 'data.json', 'utf8')), await readFile(site + 'index.html', 'utf8'), new Set(await readdir(site + 'og').catch(() => [])));
  for (const d of ['team', 'tournament', 'privacy', 'guide', 'live', 'points', 'schedule', 'news', 'about', 'rankings', 'answers']) await rm(site + d, { recursive: true, force: true });
  for (const [p, html] of pages) { const f = p === '/404/' ? `${site}404.html` : `${site}${p.slice(1)}index.html`; await mkdir(dirname(f), { recursive: true }); await writeFile(f, html); }
  if (into) await writeFile(site + 'index.html', home);
  const old = !process.env.CI ? {} : await fetch(`${SITE}/seen.json?${Date.now()}`, { signal: AbortSignal.timeout(15000) }).then(r => (r.ok ? r.json() : r.status === 404 ? {} : null)).catch(() => null);
  const { seen, tell, sitemap } = stamp([['/', home], ...[...pages].filter(([p]) => !quiet.has(p))], old);
  await writeFile(site + 'sitemap.xml', sitemap); await writeFile(site + 'seen.json', JSON.stringify(seen)); await writeFile(site + 'robots.txt', ROBOTS);
  if (process.env.CI) await writeFile(new URL('../tell.json', import.meta.url), JSON.stringify(tell));
  skipped.forEach(s => console.log(`Skipped ${s}`));
  console.log(`${pages.size} pages made, ${tell.length} changed`);
}
