import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { toRound, sound, pagesFor, scores } from '../scripts/scores.mjs';
import { toNews, toZoneNews, keep, join, changed } from '../scripts/update.mjs';

// A small page in the same shape as the real one. Every team gets points in each of the matches played.
const names = Array.from({ length: 10 }, (_, i) => `Team ${i + 1}`), PLACE = [10, 6, 5, 4, 3, 2, 1, 1, 0, 0];
function page({ title = 'Test Cup 2027 - Grand Finals', done = 2, of = 3, when = '1 Apr 2027 – 3 Apr 2027', bad = 0 } = {}) {
  const rows = names.map((n, i) => ({ n, pos: PLACE[i] * done, fin: (12 - i) * done, w: i ? 0 : done })), c = '<!-- -->';
  return `<html><script>1</script><h1 class="tight">${title}</h1><p>${when} · Online</p><div class="fact"><span class="small">Matches</span><b class="tight">${done}<span style="x"> / ${c}${of}</span></b></div>
<table class="table st-table" style="x"><thead><tr><th>#</th><th>Team</th><th>WWCD</th><th class="c-place">Place</th><th>Elims</th><th>Pts</th></tr></thead><tbody>${done ? rows.map((r, i) => `<tr data-team-id="${i}" class="zone-up"><td class="rank">${i + 1}</td><td><a href="/x"><span class="name"><img src="/f"/>${r.n}</span><span class="move ${i === 1 ? 'up' : 'flat'}">${i === 1 ? '▲2' : '–'}</span></a></td><td>${r.w}</td><td class="c-place">${r.pos}</td><td>${r.fin}</td><td class="total">${r.pos + r.fin + (i ? 0 : bad)}</td></tr>`).join('') : ''}</tbody></table>
<span class="sg-z up"><i></i>Top${c} ${c}5${c} ${c}go to <a href="/y">The Final</a></span>
<p>Points each team scored per match.</p>${rows.map((r, i) => `<div class="heat" style="x"><span style="y"><span class="logo-ph"></span><span style="font-size:14px;a">${r.n}</span></span>${Array.from({ length: done }, () => `<span class="cell" style="z">${PLACE[i] + 12 - i}</span>`).join('')}<span>t</span></div>`).join('')}
${Array.from({ length: done }, (_, i) => `<div class="tm-row"><span class="tm-no tight">M${c}${done - i}</span><span class="tm-map">Rondo · Day 1</span><span class="tm-win"><a href="/x"><span class="logo-ph"></span>Team 1</a></span><span class="tm-mvp small">MVP Ace · 5 elims</span><span class="tm-k" style="q">12${c} elims</span></div>`).join('')}</html>`;
}

test('a points table is read in full', () => {
  const r = toRound(page()); assert.deepEqual([r.name, r.start, r.end, r.done, r.of, r.rows.length], ['Grand Finals', '2027-04-01', '2027-04-03', 2, 3, 10]);
  assert.deepEqual(r.rows[0], { team: 'Team 1', rank: 1, total: 44, pos: 20, fin: 24, w: 2, by: [22, 22] }); assert.equal(r.rows[1].mv, 2);
  assert.deepEqual(r.matches[1], { n: 2, map: 'Rondo', day: 1, team: 'Team 1', fin: 12, mvp: 'Ace', mf: 5 }); assert.deepEqual(r.up, { n: 5, to: 'The Final' }); assert.ok(sound(r));
});
test('a table that does not add up, or loses matches, is refused', () => {
  assert.equal(sound(toRound(page({ bad: 3 }))), false); assert.equal(sound(toRound(page({ done: 0 }))), false); assert.equal(toRound('<h1>Maintenance</h1>'), null);
  assert.equal(sound(toRound(page({ done: 1 })), { done: 3 }), false); assert.equal(sound({ ...toRound(page()), of: 1 }), false);
});
test('the right pages are found for a tournament', () => {
  const all = ['bgis-2027-grand-finals', 'bgis-2026-grand-finals', 'test-cup-2027', 'test-cup-2027-round-1', 'test-cup-2027-grand-finals', 'pmgc-2027'];
  assert.deepEqual(pagesFor({ name: 'Battlegrounds Mobile India Series 2027', short: 'BGIS 2027', start: '2027-01-15' }, all), ['bgis-2027-grand-finals']);
  assert.deepEqual(pagesFor({ name: 'Test Cup 2027', start: '2027-04-01' }, all), ['test-cup-2027-round-1', 'test-cup-2027-grand-finals']);
});

const now = Date.parse('2027-04-03T12:00:00Z'), today = '2027-04-03';
const start = () => ({ events: [{ id: 'tc', name: 'Test Cup 2027', game: 'BGMI', start: '2027-04-01', end: '2027-04-03' }], streams: [], tables: [], fetched: {} });
const site = (opt, calls = []) => async u => { calls.push(u); if (u.endsWith('sitemap.xml')) return '<loc>https://z.example/tournaments/test-cup-2027</loc><loc>https://z.example/tournaments/test-cup-2027-grand-finals</loc>'; if (opt.fail) throw new Error('HTTP 500'); return page(opt); };
test('scores fill in by themselves, and the finished final becomes a points table', async () => {
  const data = start(), calls = []; await scores({ data, site: 'https://z.example', get: site({ done: 2 }, calls), now, today });
  assert.equal(data.rounds[0].done, 2); assert.equal(data.rounds[0].eventId, 'tc'); assert.equal(data.tables.length, 0); assert.equal(calls.length, 2);
  await scores({ data, site: 'https://z.example', get: site({ done: 3 }), now: now + 6e5, today }); assert.equal(data.rounds.length, 1); assert.equal(data.rounds[0].done, 3);
  assert.deepEqual([data.tables[0].event, data.tables[0].final, data.tables[0].rows[0].team, data.tables[0].rows[0].m, data.tables[0].rows[0].by], ['Test Cup 2027', true, 'Team 1', 3, undefined]);
});
test('nothing is asked for when no tournament is on, and a failure keeps the last table', async () => {
  const idle = start(), calls = []; idle.events[0].start = '2027-06-01'; idle.events[0].end = '2027-06-03'; await scores({ data: idle, site: 'https://z.example', get: site({}, calls), now, today }); assert.equal(calls.length, 0);
  const data = start(); await scores({ data, site: 'https://z.example', get: site({ done: 2 }), now, today }); const good = structuredClone(data.rounds);
  await assert.rejects(scores({ data, site: 'https://z.example', get: site({ fail: true }), now: now + 6e5, today })); assert.deepEqual(data.rounds, good);
  await scores({ data, site: 'https://z.example', get: site({ done: 3, bad: 1 }), now: now + 12e5, today }); assert.deepEqual(data.rounds, good);
});
test('when a page was last read is not a reason to save again', () => {
  const a = { ...start(), teams: [], fetched: { scores: { x: '1' }, zonenews: '1' } }, b = { ...a, fetched: { scores: { x: '2' }, zonenews: '2' } };
  assert.equal(changed(a, b), false); assert.deepEqual(join(keep(b), b).fetched, b.fetched);
});

const item = (t, d, c = 'BGMI') => `<item><title>${t}</title><link>https://t.example/${t.length}</link><pubDate>Sat, 03 Apr 2027 10:00:00 +0000</pubDate><category>${c}</category><description><![CDATA[<p>${d}</p><p>The post <a href="x">${t}</a> appeared first on <a href="y">T</a>.</p>]]></description></item>`;
test('news keeps the headline and the short summary only, and leaves out private matters and other games', () => {
  const src = { name: 'T', site: 'https://t.example/', match: 'bgmi' }, L = toNews(item('SouL win the BGMI final', 'A short line. [&#8230;]') + item('Star questioned by police over BGMI remark', 'x') + item('BGMI player accused of assault', 'x') + item('Free Fire passes BGMI', 'x'), src);
  assert.deepEqual(L.map(n => [n.title, n.about]), [['SouL win the BGMI final', 'A short line.…']]);
  const z = toZoneNews('<a class="card nw-card" href="/news/a-b"><span class="nw-title">BGMI moves</span><span class="nw-sum">All of them.</span><span class="nw-meta">27 Dec<!-- --> 2026<!-- --> · 3 min</span></a>', { name: 'Z', site: 'https://z.example', match: 'bgmi' });
  assert.deepEqual(z, [{ title: 'BGMI moves', url: 'https://z.example/news/a-b', at: '2026-12-27T00:00:00.000Z', source: 'Z', about: 'All of them.' }]);
});
test('every kept headline names its source and links to it', async () => {
  const D = JSON.parse(await readFile(new URL('../store/data.json', import.meta.url))), c = JSON.parse(await readFile(new URL('../config.json', import.meta.url)));
  for (const n of D.news) { const s = c.news.find(x => x.name === n.source); assert.ok(s && n.url.startsWith(s.site), n.title); assert.ok(!n.about || n.about.length <= 261); assert.ok(!('image' in n) && !('text' in n)); }
});
