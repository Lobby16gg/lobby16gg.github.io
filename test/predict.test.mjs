import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Runs the real prediction rules from app.js.
const read = f => readFile(new URL(f, import.meta.url), 'utf8'), app = (await read('../site/app.js')).replace(/\r/g, ''), data = JSON.parse(await read('../store/data.json'));
const line = s => { const l = app.split('\n').find(l => l.startsWith(s)); assert.ok(l, s); return l; };
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, a); return app.slice(i, j); };
const { finale, lockOn, verdict } = new Function(`${line('const key = n =>')}\n${cut('const finale = e =>', "let kept = '[]'")}\nreturn { finale, lockOn, verdict };`)();
const stage = (name, start, side) => ({ name, start, end: start, side });

test('a pick closes when the last main stage begins', () => {
  const e = { start: '2027-01-15', stages: [stage('Finals', '2027-04-02'), stage('Qualifiers', '2027-01-15'), stage('Survival', '2027-04-05', true)] };
  assert.equal(finale(e).name, 'Finals'); assert.equal(lockOn(e), '2027-04-02');
  assert.equal(lockOn({ start: '2027-01-15' }), '2027-01-15');
  assert.equal(lockOn({ start: '2027-01-15', stages: [stage('Only', '2027-01-15')] }), '2027-01-15');
});

test('picks are judged by final tables only', () => {
  const t = { event: 'BGIS 2030', eventId: 'x', final: true, end: '2030-04-04', rows: [{ team: 'Team SouL' }, { team: 'GodLike Esports' }] }, D = { tables: [t], honours: [] };
  assert.deepEqual(verdict({ event: 'BGIS 2030', team: 'SouL' }, D), { won: 'Team SouL', right: true, place: 1, end: '2030-04-04' });
  assert.equal(verdict({ id: 'x', event: 'Renamed', team: 'GodLike' }, D).place, 2);
  assert.equal(verdict({ event: 'BGIS 2030', team: 'K9 Esports' }, D).place, 0);
  assert.equal(verdict({ event: 'BGIS 2030', team: 'SouL' }, { tables: [{ ...t, final: false }], honours: [] }), null);
  assert.equal(verdict({ event: 'Other', team: 'SouL' }, D), null);
});

test('a past winner in our data is recognised', () => {
  for (const h of data.honours) assert.equal(verdict({ event: h.event, team: h.champion }, data)?.right, true, h.event);
});
