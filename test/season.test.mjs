import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildPages } from '../scripts/pages.mjs';

const read = f => readFile(new URL(f, import.meta.url), 'utf8');
const data = JSON.parse(await read('../store/data.json')), index = await read('../site/index.html'), P = '/tournament/bgis-2027/';
const at = (day, rounds = []) => { const d = structuredClone(data); d.checkedAt = `${day}T12:00:00.000Z`; d.rounds = rounds; d.tables = d.tables.filter(t => t.event !== 'BGIS 2027'); const r = buildPages(d, index); assert.deepEqual(r.skipped, []); return r.pages.get(P); };
const teams = Array.from({ length: 48 }, (_, i) => `Squad ${i + 1}`);
const round = (name, start, end, done, of) => ({ eventId: 'bgis-2027', slug: name, url: 'https://zonestandings.com/tournaments/bgis-2027', name, start, end, done, of, up: { n: 6, to: 'Grand Finals' },
  matches: Array.from({ length: done }, (_, i) => ({ n: i + 1, map: 'Erangel', day: Math.floor(i / 2) + 1, team: 'Squad 1', fin: 3 })), rows: teams.map((team, i) => ({ team, rank: i + 1, total: (48 - i) * done, pos: 0, fin: (48 - i) * done, w: i ? 0 : done, by: Array(done).fill(48 - i) })) });

test('the BGIS page follows the season by itself', () => {
  const now = at('2027-01-08'); assert.match(now, /On now: Registration\./); assert.match(now, /2 days left/); assert.match(now, /All still free/);
  assert.match(at('2027-01-10'), /Last day/); assert.doesNotMatch(at('2027-01-11'), /Can your squad play/);
  assert.match(at('2027-01-12'), /In-game qualifiers start in 3 days/);
  const mid = at('2027-03-12', [round('Quarter-Finals', '2027-03-11', '2027-03-14', 4, 8)]);
  assert.match(mid, /<title>BGIS 2027 points table Day 2: Quarter-Finals standings/); assert.match(mid, /Day 1 points, 2 matches/); assert.match(mid, /After match 4 of 8/); assert.match(mid, /All still free/);
  assert.equal(mid.match(/<tr class="up">/g).length, 6);
});

test('a seat in the final is given only when the stage is really over', () => {
  assert.match(at('2027-03-14', [round('Quarter-Finals', '2027-03-11', '2027-03-14', 7, 8)]), /All still free/);
  const done = at('2027-03-15', [round('Quarter-Finals', '2027-03-11', '2027-03-14', 8, 8)]); assert.match(done, /6 of 16 are taken/); assert.equal(done.match(/<span class="on">/g).length, 6);
});

test('the numbers on the road to the final fit together', () => {
  const e = data.events.find(e => e.id === 'bgis-2027'), s = n => e.stages.find(x => x.name === n);
  assert.equal(s('Round 1').go + s('Round 2').join, s('Round 2').teams); assert.equal(s('Round 2').go + s('Round 3').join, s('Round 3').teams); assert.equal(s('Round 3').go + s('Round 4').join, s('Round 4').teams);
  assert.equal(s('Round 4').go + s('Grind Lane 2').go, s('Quarter-finals').teams); assert.equal(s('Quarter-finals').go, s('Semi-finals').teams); assert.equal(s('Semi-finals').go, s('Survival stage').teams);
  assert.equal(e.stages.reduce((a, x) => a + (x.seats || 0), 0), s('Grand finals').teams); for (const x of e.stages) assert.ok(x.start <= x.end, x.name);
});
