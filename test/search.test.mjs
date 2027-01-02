import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Runs the real matching code from app.js on a small list.
const app = (await readFile(new URL('../site/app.js', import.meta.url), 'utf8')).replace(/\r/g, '');
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, a); return app.slice(i, j); };
const { seek, low, tight } = new Function(`${cut('const low = s =>', 'function things()')}${cut('function slips(', 'let finder')}return { seek, low, tight };`)();
const item = (type, name, more = '', w = 0) => ({ type, name, w, a: tight(name), words: low(`${name} ${more}`).split(/[^a-z0-9]+/).filter(Boolean), all: tight(`${name} ${more}`) });
const list = [item('Teams', 'Team SouL', 'SOUL', 39), item('Teams', 'GodLike Esports', 'GODL', 38), item('Teams', 'Team 8Bit', '8BIT', 30), item('Teams', 'Gladiators Esports', '', 37),
  item('Players', 'Jonathan', 'GodLike Esports', 20), item('Players', 'Goblin', 'Team SouL', 10), item('Tournaments', 'BGIS 2027', 'Battlegrounds Mobile India Series', 24),
  item('Tournaments', 'BGIS 2026', 'Battlegrounds Mobile India Series', 12), item('Tournaments', 'PMWC 2026', 'PUBG Mobile World Cup', 10)];
const first = q => seek(q, list)[0]?.name;

test('search finds full names, short names and long names', () => {
  for (const [q, name] of [['team soul', 'Team SouL'], ['SOUL', 'Team SouL'], ['god like', 'GodLike Esports'], ['8 bit', 'Team 8Bit'], ['bgis 2026', 'BGIS 2026'], ['world cup', 'PMWC 2026'], ['jona', 'Jonathan']]) assert.equal(first(q), name, q);
});

test('search forgives small spelling mistakes, but does not invent results', () => {
  for (const [q, name] of [['jonathn', 'Jonathan'], ['jonahtan', 'Jonathan'], ['gldiators', 'Gladiators Esports'], ['gobln', 'Goblin']]) assert.equal(first(q), name, q);
  for (const q of ['zzzzqq', '', '   ', '!!!', 'liverpool']) assert.deepEqual(seek(q, list), [], q);
});

test('a player search also brings up the team by its name', () => {
  assert.deepEqual(seek('godlike', list).map(x => x.name), ['GodLike Esports', 'Jonathan']);
});
