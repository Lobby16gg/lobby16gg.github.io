import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildPages, key } from '../scripts/pages.mjs';

const read = f => readFile(new URL(f, import.meta.url), 'utf8'), D = JSON.parse(await read('../store/data.json')), Q = D.squads;
const known = new Set([...D.rankings.rows.map(r => r.team), ...D.tables.flatMap(t => t.rows.map(r => r.team)), ...D.honours.map(h => h.champion)].map(key));

test('current squads are sound: real teams, and nobody in two places', () => {
  const all = [...Object.entries(Q.teams), ...Object.entries(Q.part)], names = all.flatMap(x => x[1]);
  assert.equal(new Set(names).size, names.length, 'a player is in two squads');
  for (const [t, L] of all) { assert.ok(known.has(key(t)), t); assert.ok(L.length && L.length < 8, t); }
  for (const L of Object.values(Q.teams)) assert.ok(L.length >= 4);
  for (const p of [...Q.igl, ...Object.keys(Q.from)]) assert.ok(names.includes(p), p);
  for (const p of Q.left) assert.ok(!names.includes(p), p);
  for (const t of Object.values(Q.from)) assert.ok(known.has(key(t)), t);
});

test('search engine pages say where players are now', async () => {
  const { pages } = buildPages(D, await read('../site/index.html')), god = pages.get('/team/godlike-esports/'), bgis = pages.get('/tournament/bgis-2026/');
  const there = Object.entries(Q.teams).find(x => x[1].includes('Jonathan'))[0];
  assert.ok(god.includes('Squad now') && god.includes(`Now ${there}`)); assert.ok(bgis.includes(`Jonathan, GodLike Esports, now ${there}`));
});

test('careers are in order, and agree with the squads', () => {
  const C = D.careers.players, year = +D.careers.asOf.slice(0, 4), now = new Map(Object.entries({ ...Q.teams, ...Q.part }).flatMap(([t, L]) => L.map(p => [p, t])));
  for (const [p, L] of Object.entries(C)) {
    assert.ok(L.length, p);
    L.forEach(([t, a, b], i) => { assert.ok(t && a >= 2017 && a <= year && (b === 0 || (b >= a && b <= year)), `${p}: ${t} ${a} ${b}`); if (b === 0) assert.equal(i, L.length - 1, `${p} has a team after the current one`); if (i) assert.ok(a >= L[i - 1][1] && a >= L[i - 1][2] - 1, `${p}: ${t} is out of order`); });
    if (now.has(p)) { assert.equal(L.at(-1)[2], 0, `${p} plays today`); assert.equal(key(L.at(-1)[0]), key(now.get(p)), `${p} is somewhere else in the squads`); }
    if (Q.left.includes(p)) assert.notEqual(L.at(-1)[2], 0, p);
  }
  for (const p of now.keys()) assert.ok(C[p], `${p} has no career`);
});

test('the team a player had at the last big finals is in their career', () => {
  for (const [t, L] of Object.entries(D.rosters.teams)) for (const p of L) if (D.careers.players[p]) assert.ok(D.careers.players[p].some(x => key(x[0]) === key(t) && x[1] <= 2026 && (!x[2] || x[2] === 2026)), `${p} at ${t}`);
});

test('every team page shows players', async () => {
  const { pages } = buildPages(D, await read('../site/index.html')), teams = [...pages].filter(([p]) => /^\/team\/./.test(p) && p !== '/team/'); assert.ok(teams.length > 20);
  for (const [p, html] of teams) assert.ok(/<h3>(Squad (now|at)|Played here before)/.test(html), p);
});

test('the maps on the first page are complete', async () => {
  for (const m of ['miramar', 'rondo']) { const j = JSON.parse(await read(`../site/maps/${m}.json`)); assert.ok(j.towns.length >= 8 && j.trees.length > 200 && j.houses.length > 50); for (const f of ['png', 'webp']) assert.ok((await readFile(new URL(`../site/maps/${m}.${f}`, import.meta.url))).length > 9000); }
});

test('playing styles come from full tables only, and are left out when there is too little to go on', async () => {
  const app = (await read('../site/app.js')).replace(/\r/g, ''), i = app.indexOf('function fights(k) {'), code = app.slice(i, app.indexOf('\n}', i) + 2), fights = (d, k) => new Function('D', 'key', code + '; return fights')(d, key)(k);
  const row = (team, fin, pos) => ({ team, fin, pos, total: fin + pos }), t = (end, f, p) => ({ event: end, end, final: true, rows: [row('Hot', f, p), ...Array.from({ length: 9 }, (_, i) => row('T' + i, 60, 40))] });
  const two = { tables: [t('2026-01-01', 90, 10), t('2026-02-01', 80, 20)] }, s = fights(two, 'hot'); assert.deepEqual([s.word, s.share, s.n, s.from], ['Fighters', 85, 2, '2026-01-01']); assert.ok(s.norm > 60 && s.norm < 65 && s.at > 50 && s.at <= 94);
  assert.equal(fights({ tables: two.tables.slice(1) }, 'hot'), null); assert.equal(fights({ tables: two.tables.map(x => ({ ...x, rows: x.rows.map(r => ({ team: r.team, total: r.total })) })) }, 'hot'), null); assert.equal(fights(two, 't1').word, 'Balanced');
});
