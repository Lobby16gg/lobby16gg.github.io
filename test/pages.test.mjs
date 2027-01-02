import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { eventCard, buildPages, key, stamp, ROBOTS } from '../scripts/pages.mjs';

const read = f => readFile(new URL(f, import.meta.url), 'utf8');
const data = JSON.parse(await read('../store/data.json')), index = await read('../site/index.html');
const { pages, skipped, sitemap, quiet, cards, home } = buildPages(data, index);

test('every page is complete, with its own title and address', () => {
  assert.deepEqual(skipped, []);
  assert.ok(pages.size > 20);
  const titles = new Set();
  for (const [p, h] of pages) {
    assert.match(p, /^\/(404|live|points|schedule|news|about|rankings|answers|privacy|guide(\/hindi)?|(team|tournament)(\/[a-z0-9-]+)?)\/$/);
    assert.doesNotMatch(h.replace(/<script>[\s\S]*?<\/script>/g, ''), /undefined|NaN|\[object|Invalid Date/, p);
    assert.equal((h.match(/<h1/g) || []).length, 1, p);
    if (p !== '/404/') assert.ok(h.includes(`<link rel="canonical" href="https://lobby16.com${p}">`), p);
    titles.add(h.match(/<title>(.*?)<\/title>/)[1]);
    JSON.parse(h.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
    assert.equal(sitemap.includes(`lobby16.com${p}<`), !quiet.has(p), p); assert.equal(h.includes('content="noindex'), quiet.has(p), p);
    assert.equal((h.match(/property="og:image"/g) || []).length, 1, p);
  }
  assert.equal(titles.size, pages.size);
});

test('links between pages all lead somewhere', () => {
  for (const [p, h] of pages) for (const [, to] of h.matchAll(/href="(\/[a-z][^"#]*\/)(?:#\w+)?"/g)) assert.ok(pages.has(to), `${p} links to ${to}`);
});

test('teams are matched the same way as on the main site', async () => {
  const line = s => s.match(/const key = (n => .*);/)[1];
  assert.equal(line(await read('../site/app.js')), line(await read('../scripts/pages.mjs')));
  assert.equal(key('Team SouL'), 'soul');
});

test('names are made safe, and one odd entry does not stop the rest', () => {
  const d = structuredClone(data);
  d.honours.push({ year: 2026, event: 'BGIS 2026', place: '<script>x</script>', champion: 'Team SouL', runnerUp: '"><img src=x>' });
  d.tables.push({ eventId: 'odd', event: 'Odd Cup 2026', stage: 'Final', end: '2026-12-01', final: true, rows: [] });
  const r = buildPages(d, index);
  assert.ok(!r.pages.get('/team/team-soul/').includes('<script>x') && !r.pages.get('/team/team-soul/').includes('<img src=x>'));
  assert.ok(r.pages.size >= pages.size);
});

test('the guide teaches the right numbers in both languages', () => {
  const en = pages.get('/guide/'), hi = pages.get('/guide/hindi/'), scale = h => [...h.matchAll(/<li><b>(\d+)<\/b><i/g)].map(m => +m[1]);
  assert.match(hi, /<html lang="hi">/); assert.ok(index.includes('href="/guide/"') && index.includes('href="/guide/hindi/"'));
  for (const h of [en, hi]) { assert.deepEqual(scale(h), [10, 6, 5, 4, 3, 2, 1, 1]); assert.ok(h.includes('hreflang="en"') && h.includes('hreflang="hi"')); assert.equal((h.match(/class="gex"/g) || []).length, 3); }
  // The scale adds up to 32 a match, so an 18-match final must hold 576 placement points.
  const T = data.tables.filter(t => t.rows.length === 16 && t.rows[0].m === 18 && t.rows.every(r => r.pos != null)); assert.ok(T.length);
  for (const t of T) assert.equal(t.rows.reduce((n, r) => n + r.pos, 0), 18 * 32, t.event);
  // Level teams in our own tables follow the order the guide gives: match wins first, then placement points.
  for (const t of data.tables) t.rows.slice(1).forEach((b, i) => { const a = t.rows[i]; if (a.total === b.total && a.w != null && b.w != null && a.pos != null && b.pos != null) assert.ok(a.w > b.w || (a.w === b.w && a.pos >= b.pos), `${t.event}: ${a.team}, ${b.team}`); });
});

test('the privacy page says what YouTube and Kick ask for, and is linked everywhere', () => {
  const p = pages.get('/privacy/');
  for (const x of ['YouTube API Services', 'https://www.youtube.com/t/terms', 'https://policies.google.com/privacy', 'https://kick.com/privacy-policy', '30 days', '24 hours', 'https://forms.gle/']) assert.ok(p.includes(x), x);
  for (const [k, h] of pages) assert.ok(h.includes('href="/privacy/"'), k);
  assert.ok(index.includes('href="/privacy/"'));
});

test('every team the site links to has a page, at the address app.js expects', async () => {
  const app = (await read('../site/app.js')).replace(/\r/g, ''), cut = (from, to) => { const i = app.indexOf(from); return app.slice(i, app.indexOf(to, i)); };
  const code = cut('const season = ', '\nconst place') + '\n' + cut('let known; const everyone', '\nconst best') + '\n' + cut('const slug = ', '\n'), info = n => data.teams.find(t => key(t.name) === key(n)) || { name: n };
  const paths = new Function('D', 'key', 'info', code + '; return [...everyone().values()].map(n => `/team/${slug(n)}/`)')(data, key, info), made = [...pages.keys()].filter(p => /^\/team\/./.test(p));
  assert.equal(new Set(paths).size, paths.length); assert.deepEqual([...paths].sort(), made.sort());
});
test('old # addresses are gone from the site, and pages for search engines hold real text', () => {
  for (const [p, h] of pages) { assert.doesNotMatch(h, /href="\/?#(team|teams|points|schedule|watch|news|about|home)/, p); const text = h.slice(h.indexOf('<div id="pre">')).split('<section')[0].replace(/<[^>]+>/g, ' ').split(/\s+/).length; if (h.includes('id="pre"')) assert.ok(text > 20, `${p} ${text}`); }
  assert.equal(new Set(cards.map(c => c.file)).size, cards.length); for (const c of cards) assert.match(c.file, /^[a-z0-9-]+-[0-9a-f]{8}\.jpg$/);
});

test('event cards for Google hold only what is known', () => {
  const e = { id: 'x', name: 'Test Cup 2027', game: 'BGMI', official: true, place: 'Surat, India', currency: 'INR', start: '2027-01-15', end: '2027-04-04', stages: [{ name: 'Round 1', start: '2027-01-28', end: '2027-02-04' }, { name: 'Grand finals', start: '2027-04-02', end: '2027-04-04' }] };
  const card = (x = {}, rounds = []) => eventCard({ ...e, ...x }, null, rounds, 'TC 2027', '/tournament/tc-2027/', 'About');
  const c = card(); assert.equal(c.name, 'TC 2027 Grand finals'); assert.equal(c.startDate, '2027-04-02'); assert.equal(c.location.address.addressLocality, 'Surat'); assert.equal(c.offers, undefined); assert.equal(c.performer, undefined);
  assert.equal(card({ place: 'Online' }), null); assert.equal(card({ place: 'To be announced' }), null);
  assert.equal(card({}, [{ eventId: 'x', name: 'Quarter-finals', rows: [{ team: 'A' }] }]).performer, undefined, 'only the finalists');
  assert.deepEqual(card({}, [{ eventId: 'x', name: 'Grand finals', rows: [{ team: 'A' }, { team: 'B' }] }]).performer.map(p => p.name), ['A', 'B']);
  const o = card({ tickets: { url: 'https://t.example/', price: 0, from: '2027-03-10' } }).offers; assert.equal(o.price, 0); assert.equal(o.priceCurrency, 'INR'); assert.equal(o.validFrom, '2027-03-10');
  const live = [...pages.values()].flatMap(h => [...h.matchAll(/ld\+json">(.*?)<\/script>/g)].flatMap(m => JSON.parse(m[1]))).filter(x => x['@type'] === 'SportsEvent');
  for (const x of live) assert.equal(x.location['@type'], 'Place', x.name);
});

test('quick answers say what the data says, on their own page and on Home', () => {
  const d = structuredClone(data); d.checkedAt = '2027-01-02T16:00:00.000Z'; d.events.find(e => e.id === 'sky-champ-2026').stages.find(s => s.name === 'The Vanguard').start = '2027-01-02';
  const on = at => { const r = buildPages({ ...d, checkedAt: at }, index), L = JSON.parse(r.pages.get('/answers/').match(/ld\+json">(.*?)<\/script>/)[1]); return q => L.find(x => x['@type'] === 'FAQPage').mainEntity.find(x => q.test(x.name))?.acceptedAnswer.text; };
  const now = on('2027-01-02T16:00:00.000Z');
  assert.match(now(/^Who won BGIS 2026/), /^Team SouL\. .*173 points/); assert.match(now(/^How many trophies does Team SouL/), /^4 major BGMI titles\. .*CEGC 2025 and PMIS 2019/); assert.match(now(/^Is there a BGMI tournament match today/), /^Yes, The Vanguard/);
  assert.match(on('2027-01-09T06:00:00.000Z')(/match today/), /^No match today\. Nothing is planned for 9 January 2027\. Next up: The Grand Finale .* 11 January 2027/);
  assert.match(on('2027-01-01T20:00:00.000Z')(/match today/), /^Yes/, 'after midnight in India it is already the next day');
  const later = on('2028-06-01T06:00:00.000Z'); assert.match(later(/going on now/), /^None right now/); assert.equal(later(/squad join/), undefined);
  assert.match(home, /<div class="wrap sec" id="fans"><div/); assert.match(home, /Who won BGIS 2026\?/); assert.equal((home.match(/"WebSite"/g) || []).length, 1); assert.ok(!pages.get('/team/').includes('"WebSite"'));
  assert.match(pages.get('/team/team-soul/'), /Also won<\/h3>.*PMIS 2019, before BGMI existed/); assert.match(pages.get('/tournament/bgis-2026/'), /Who was the MVP of BGIS 2026\?/);
});

test('search engines hear about a page only when it really changed, and not too often', () => {
  const H = 36e5, t = Date.parse('2027-01-05T00:00:00Z'), page = (n, u = 1) => [['/x/', `<link href="/a.css?v=${u}"><p>${n}</p><p>Updated ${u} o'clock.</p>`]], go = (p, old, h) => stamp(p, old, new Date(t + h * H));
  const a = go(page('one'), {}, 0); assert.deepEqual(a.tell, ['/x/']); assert.match(a.sitemap, /<lastmod>2027-01-05T00:00:00.000Z<\/lastmod>/);
  const b = go(page('one', 2), a.seen, 1); assert.deepEqual(b.tell, []); assert.deepEqual(b.seen, a.seen);
  const c = go(page('two'), b.seen, 2); assert.deepEqual(c.tell, []); assert.match(c.sitemap, /T02:00/); assert.deepEqual(go(page('two'), c.seen, 7).tell, ['/x/'], 'told once the six hours are over');
  assert.deepEqual(go(page('one'), null, 0).tell, [], 'nobody is told when the live list could not be read');
  assert.match(ROBOTS, /^User-agent: \*\nAllow: \/\n/); assert.ok(!/OAI-SearchBot|PerplexityBot|Googlebot|bingbot/.test(ROBOTS));
});
