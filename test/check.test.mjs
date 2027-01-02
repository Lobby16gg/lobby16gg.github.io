import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { look, pageProblems, problems } from '../scripts/check.mjs';

const data = JSON.parse(await readFile(new URL('../store/data.json', import.meta.url), 'utf8')), at = Date.parse(data.checkedAt) + 6e5;
const broken = f => { const d = structuredClone(data); f(d); return problems(d, at).join(' | '); };

test('the data we publish passes its own check', () => assert.deepEqual(problems({ ...data, sources: [] }, at), []));

test('the site check notices what a visitor would call a mess', () => {
  assert.match(broken(d => d.rankings.rows.reverse()), /team ranking is not in order/);
  assert.match(broken(d => { d.rankings.players[1].name = d.rankings.players[0].name; }), /player ranking lists .* twice/);
  assert.match(broken(d => { d.tables[0].rows[0].total = 1; }), /not in order|add up/);
  assert.match(broken(d => { d.honours.find(h => h.event === 'BGIS 2026').champion = 'Orangutan'; }), /BGIS 2026: the trophy room says Orangutan/);
  assert.match(broken(d => { d.events[0].end = '2020-01-01'; }), /ends before it starts/);
  assert.match(problems(data, at + 864e5).join(), /last refreshed/);
  assert.equal(pageProblems('/x/', '<title>A good title</title><p>fine</p></html>').length, 0);
  assert.match(pageProblems('/x/', '<title>A good title</title><p>undefined points</p></html>')[0], /shows "undefined"/);
});

test('a page that does not open is reported, and nothing crashes', async () => {
  const page = '<title>A good title</title></html>', urls = Array.from({ length: 41 }, (_, i) => `<loc>https://s.example/p${i}/</loc>`).join('');
  const r = await look('https://s.example', async u => (u.endsWith('data.json') ? { ok: true, json: async () => ({ ...data, checkedAt: new Date().toISOString(), sources: [] }) } : u.endsWith('sitemap.xml') ? { ok: true, text: async () => urls } : u.endsWith('/p3/') ? { ok: false, status: 404 } : { ok: true, text: async () => page }));
  assert.deepEqual(r.bad, ['/p3/ does not open (answer 404)']);
});
