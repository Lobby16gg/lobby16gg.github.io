import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { update, keep, join, changed, trust, toStreams, toKickStreams, toNews, toVideos } from '../scripts/update.mjs';

const prev = JSON.parse(await readFile(new URL('fixture.json', import.meta.url)));
const { wikipedia, scores: _, ...config } = JSON.parse(await readFile(new URL('../config.json', import.meta.url))); // Wikipedia and the scores have their own tests
config.news = config.news.filter(n => n.feed);
const now = Date.parse('2027-04-03T12:00:00Z');
const teams = Array.from({ length: 16 }, (_, i) => `Team ${i + 1}`);
const page = 'Battlegrounds_Mobile_India_Series/2027';
const tournament = { pagename: page, name: 'Battlegrounds Mobile India Series 2027', shortname: 'BGIS 2027', startdate: '2027-01-15', enddate: '2027-04-04',
  organizers: 'KRAFTON', prizepool: 216471, liquipediatier: '2', type: 'Offline', locations: { city1: 'Surat', country1: 'India' } };
const opp = teams.map(name => ({ name }));
const game = { opponents: teams.map((_, i) => ({ placement: i + 1, scoreBreakdown: { placePoints: i < 8 ? 10 - i : 0, killPoints: 16 - i } })) };
const match = { section: 'Grand Finals', date: '2027-04-02 12:00:00', match2opponents: opp, match2games: [game] };
const entries = teams.map((t, i) => ({ opponentname: t, placement: i + 1, standingsindex: 0, roundindex: 1, scoreboard: { points: (i < 8 ? 10 - i : 0) + 16 - i } }));
const video = (id, kind, at) => ({ id, snippet: { title: id, liveBroadcastContent: kind }, liveStreamingDetails: { scheduledStartTime: at } });

const kickRow = (slug, is_live, name) => ({ slug, stream_title: `${slug} stream`, category: { name }, stream: { is_live, viewer_count: 5000, start_time: '2027-04-03T10:00:00Z' } });

const item = (t, l, c) => `<item><title>${t}</title><link>${l}</link><pubDate>Sat, 03 Apr 2027 10:00:00 +0000</pubDate><category><![CDATA[${c}]]></category></item>`;
const feed = `<rss>${item('SouL &amp; GodLike &#8217;27 &lt;script&gt;', 'https://www.talkesport.com/a/', 'BGMI')}${item('Fortnite news', 'https://www.talkesport.com/b/', 'Fortnite')}${item('BGMI elsewhere', 'https://evil.example/c', 'BGMI')}</rss>`;

function fake(over = {}) {
  const calls = [];
  const f = async (u, o) => {
    calls.push([u, o]);
    if (u.includes('talkesport')) return over.feed === 500 ? { ok: false, status: 500 } : { ok: true, text: async () => feed };
    if (u.includes('youtube/v3/channels')) return { ok: true, json: async () => ({ items: [{ id: 'UCrK1EhsLO4LtXoTaYGgiWVA', snippet: { thumbnails: { medium: { url: 'https://yt3.ggpht.com/soul' } } } }, { id: 'UCF1KpKu_VDjDgIThFQJqYkw', snippet: { thumbnails: { medium: { url: 'https://evil.example/x' } } } }] }) };
    const p = new URL(u).pathname.split('/').at(-1);
    if (over[p] === 500) return { ok: false, status: 500 };
    const r = { tournament: { result: [tournament] }, match: { result: [match] }, standingsentry: { result: over.entries || entries },
      playlistItems: { items: [{ contentDetails: { videoId: 'a' } }] }, videos: { items: [video('a', 'live', '2027-04-03T10:00:00Z'), video('b', 'none')] },
      token: { access_token: 't' }, channels: { data: [kickRow('skyesports', true, 'Battlegrounds Mobile India'), kickRow('nodwingaming', true, 'Counter-Strike 2')] } }[p];
    return { ok: true, json: async () => r };
  };
  return Object.assign(f, { calls });
}
const env = { LIQUIPEDIA_API_KEY: 'k', YOUTUBE_API_KEY: 'y', KICK_CLIENT_ID: 'i', KICK_CLIENT_SECRET: 'shh' };
const run = (f, e = env, p = prev) => update({ config, prev: p, env: e, fetchImpl: f, now, pause: 0 });

test('fills events, points table and live streams with nobody involved', async () => {
  const { data } = await run(fake());
  const e = data.events.filter(x => /India Series 2027/.test(x.name));
  assert.equal(e.length, 1, 'the starting entry is merged, not duplicated');
  assert.equal(e[0].prize, 20000000); assert.equal(e[0].place, 'Surat, India'); assert.equal(e[0].game, 'BGMI');
  const t = data.tables[0];
  assert.equal(t.rows.length, 16); assert.equal(t.final, false); assert.equal(t.stage, 'Grand Finals');
  assert.deepEqual(t.rows[0], { team: 'Team 1', rank: 1, total: 26, m: 1, w: 1, pos: 10, fin: 16 });
  assert.equal(data.streams[0].live, true); assert.deepEqual(data.sources.map(s => s.status), ['ok', 'ok', 'ok', 'ok']);
  assert.deepEqual(data.streams.map(s => s.platform), ['Kick', 'YouTube', 'YouTube'], 'both platforms, and a non-BGMI Kick stream is left out');
});
test('works with no keys and keeps what it had', async () => {
  const f = fake(), { data } = await run(f, {});
  assert.equal(f.calls.length, 1, 'only the public news feed'); assert.deepEqual(data.tables, prev.tables); assert.deepEqual(data.sources.map(s => s.status), ['waiting', 'waiting', 'waiting', 'ok']);
});
test('one source failing leaves old data and the other source alone', async () => {
  const { data, log } = await run(fake({ tournament: 500 }));
  assert.deepEqual(data.events, prev.events); assert.deepEqual(data.tables, prev.tables);
  assert.deepEqual(data.sources.map(s => s.status), ['error', 'ok', 'ok', 'ok']); assert.ok(!log.join().includes('api.'));
});
test('a broken points table is refused', async () => {
  const good = (await run(fake())).data, { data } = await run(fake({ entries: entries.slice(0, 5) }), env, good);
  assert.equal(data.tables[0].rows.length, 16);
  assert.equal(trust({ stage: 'x', rows: entries.map(() => ({ total: -5 })) }), false);
});
test('stays inside the request budget and keeps keys out of addresses', async () => {
  const f = fake(); await run(f);
  assert.ok(f.calls.filter(c => c[0].includes('liquipedia')).length <= config.liquipedia.maxRequestsPerRun);
  assert.ok(f.calls.every(c => !/[?&]key=|shh/.test(c[0])));
});
test('a run with no news is not a change', async () => {
  const a = (await run(fake())).data, b = (await update({ config, prev: a, env, fetchImpl: fake(), now: now + 6e5, pause: 0 })).data;
  assert.equal(changed(a, b), false);
});
test('stale upcoming streams are dropped', () => {
  assert.equal(toStreams([video('x', 'upcoming', '2027-04-01T10:00:00Z')], { name: 'n', game: 'BGMI' }, now).length, 0);
});
test('Kick failing keeps YouTube, and an offline Kick channel is not live', async () => {
  const { data } = await run(fake({ token: 500 }));
  assert.deepEqual(data.sources.map(s => s.status), ['ok', 'ok', 'error', 'ok']); assert.ok(data.streams.length && data.streams.every(s => s.platform === 'YouTube'));
  assert.equal(toKickStreams([kickRow('skyesports', false, 'BGMI')], config.kick.channels, config.kick.games).length, 0);
});
test('headlines are filtered, decoded, and only link to the publisher', async () => {
  const src = config.news[0], got = toNews(feed, src);
  assert.deepEqual(got.map(n => n.url), ['https://www.talkesport.com/a/']); assert.equal(got[0].title, 'SouL & GodLike \u201927 <script>');
  const { data } = await run(fake({ feed: 500 })); assert.deepEqual(data.news, prev.news); assert.equal(data.sources.at(-1).status, 'error');
});
test('logos come only from YouTube pictures, and videos skip live streams', async () => {
  const { data } = await run(fake());
  assert.equal(data.teams.find(t => t.name === 'Team SouL').logo, 'https://yt3.ggpht.com/soul'); assert.equal(data.teams.find(t => t.name === 'GodLike Esports').logo, undefined);
  assert.deepEqual(toVideos([video('a', 'live'), { ...video('b', 'none'), snippet: { title: 'b', liveBroadcastContent: 'none', publishedAt: '2027-04-01T00:00:00Z' } }], { name: 'K' }).map(v => v.id), ['b']);
});

test('what Kick and YouTube send is published but never kept in the repository', () => {
  const live = { fetched: { calendar: 'c', logos: 'l', youtube: 'y' }, streams: [{ platform: 'Kick', title: 'secret stream' }], videos: [{ id: 'v' }], tables: [1], teams: [{ name: 'A', channel: 'UC1', logo: 'https://yt3.ggpht.com/a' }, { name: 'B', logo: 'https://lobby16gg.github.io/logos/b.webp' }] };
  const k = keep(live); assert.ok(!/secret|yt3|"v"/.test(JSON.stringify(k))); assert.equal(k.teams[1].logo, live.teams[1].logo); assert.deepEqual(k.fetched, { calendar: 'c' });
  assert.deepEqual(join(k, live), live); assert.deepEqual(join(k, null), k);
  assert.equal(changed(k, { ...live, streams: [] }), false); assert.equal(changed(k, { ...live, tables: [2] }), true);
});
test('YouTube data that could not be refreshed for 25 days is let go, and videos made for kids are left out', async () => {
  const p = structuredClone(prev); p.fetched.youtube = new Date(now - 26 * 864e5).toISOString(); p.videos = [{ id: 'old' }]; p.teams = [{ name: 'A', channel: 'UC1', logo: 'https://yt3.ggpht.com/a' }];
  const { data } = await run(fake({ playlistItems: 500 }), env, p); assert.deepEqual(data.videos, []); assert.equal(data.teams[0].logo, undefined);
  assert.equal(toVideos([{ ...video('kid', 'none'), status: { madeForKids: true } }, video('ok', 'none')], { name: 'c' }).length, 1);
});
