import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { toFinal, toWinners, clean } from '../scripts/wiki.mjs';
import { update } from '../scripts/update.mjs';

const read = async f => JSON.parse(await readFile(new URL(f, import.meta.url)));
const { wikipedia, ...rest } = await read('../config.json'), data = await read('../store/data.json');
const row = (i, name, pos, fin, total = pos + fin) => `|-\n| ${i}\n| style="text-align:left" | {{Flagicon|KOR}} ''[[${name} (esports)|${name}]]''\n| 1\n| ${pos}\n| ${fin}\n| '''${total}'''\n`;
const page = (rows, end = 'December 13, 2026') => `{{Infobox\n|end_date          = ${end}\n}}\n== Grand Finals ==\n=== Grand Finals standings ===\nText.<ref name="a" />\n\n{| class="wikitable"\n|-\n! Rank\n! Team\n! WWCD\n! Placements\n! Elims\n! Total points\n${rows}|}\n\n== Final standings ==\nmore`;
const good = Array.from({ length: 16 }, (_, i) => row(i + 1, `Side ${i + 1}`, 40 - i, 90 - i)).join('');
const about = { id: 'pmgc-2026', event: 'PMGC 2026' };

test('reads a full final table', () => {
  const t = toFinal(page(good), about);
  assert.equal(t.rows.length, 16); assert.equal(t.end, '2026-12-13'); assert.equal(t.kind, 'world');
  assert.deepEqual(t.rows[0], { team: 'Side 1', country: 'KR', w: 1, pos: 40, fin: 90, total: 130 });
});
test('refuses tables that are short, wrong or out of order', () => {
  const ten = Array.from({ length: 10 }, (_, i) => row(i + 1, `Side ${i + 1}`, 40 - i, 90 - i)).join('');
  assert.equal(toFinal(page(ten), about), null);
  assert.equal(toFinal(page(good.replace("'''130'''", "'''999'''")), about), null, 'sums must add up');
  assert.equal(toFinal(page(row(1, 'Odd', 1, 2) + good), about), null, 'highest first');
  assert.equal(toFinal('nothing here', about), null);
  assert.equal(clean("[[A|B]] ''c''<script>x</script>{{d}}"), 'B c x');
});
const wikiFetch = (texts, seen = []) => async u => { seen.push(u); if (u.includes('talkesport')) return { ok: true, text: async () => '' }; return { ok: true, json: async () => ({ query: { pages: Object.entries(texts).map(([title, content]) => ({ title, revisions: [{ slots: { main: { content } } }] })) } }) }; };
const go = (texts, prev = structuredClone(data), now = '2026-12-28T06:00:00Z', seen) => { delete prev.fetched.wikipedia; return update({ config: { ...rest, wikipedia }, prev, env: {}, fetchImpl: wikiFetch(texts, seen), now: Date.parse(now), pause: 0 }); };
const series = r => `intro\n== Results ==\n{| class="wikitable"\n! Sr\n! Year\n${r}|}\n`;

test('fills a world championship and a new BGIS winner, and never changes a known one', async () => {
  const won = series("|-\n|7\n|2026\n|[[Hall]]\n|{{flagicon|IND}}[[Chennai]], [[India]]\n|₹4\n|Wrong Team\n|Other\n|Third\n|MVP\n|-\n|8\n|2027\n|[[Hall]]\n|{{flagicon|IND}}[[Surat]], [[India]]\n|₹4\n|New Champs\n|Second Side\n|Third\n|MVP\n");
  assert.equal(toWinners(won, 'BGIS').length, 2);
  const { data: d } = await go({ 'PUBG Mobile Global Championship 2026': page(good), 'Battlegrounds Mobile India Series': won });
  assert.equal(d.tables.filter(t => t.eventId === 'pmgc-2026').length, 1); assert.equal(d.sources.find(s => s.name === 'Wikipedia').status, 'ok');
  assert.equal(d.honours.find(h => h.event === 'BGIS 2026').champion, 'Team SouL'); assert.equal(d.honours.find(h => h.event === 'BGIS 2027').champion, 'New Champs'); assert.equal(d.honours.find(h => h.event === 'BGIS 2027').place, 'Surat');
});
test('asks Wikipedia once, then waits', async () => {
  const seen = [], first = await go({}, undefined, undefined, seen); const again = [];
  await update({ config: { ...rest, wikipedia }, prev: first.data, env: {}, fetchImpl: wikiFetch({}, again), now: Date.parse('2026-12-28T07:00:00Z'), pause: 0 });
  assert.equal(seen.filter(u => u.includes('wikipedia')).length, 1); assert.equal(again.filter(u => u.includes('wikipedia')).length, 0);
});
test('says when a finished tournament has no result', async () => {
  const none = await go({}); assert.deepEqual(none.data.gaps, []);
  const late = await go({}, undefined, '2027-01-17T06:00:00Z'); assert.match(late.data.gaps.join(), /Skyesports Championship 2026 finished on 2027-01-14/);
  const old = await go({}, undefined, '2027-02-20T06:00:00Z'); assert.match(old.data.gaps.join(), new RegExp(`ranking is from ${data.rankings.asOf}`));
});
