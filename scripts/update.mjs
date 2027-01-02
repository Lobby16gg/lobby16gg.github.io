// Refreshes site/data.json from Liquipedia, Wikipedia, YouTube, Kick, Zone Standings and news feeds. No dependencies. Node 20+.
// What Kick and YouTube send may not be kept for long, so it goes only into the published copy, never into the repository (store/data.json).
// A source that fails or has no key never wipes data: the last good copy stays.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { toFinal, toWinners } from './wiki.mjs';
import { scores } from './scores.mjs';

const DAY = 864e5;
const iso = d => new Date(d).toISOString().slice(0, 10);
const num = v => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const realDate = v => (typeof v === 'string' && /^\d{4}-\d\d-\d\d/.test(v) && !v.startsWith('0000') ? v.slice(0, 10) : null);
const values = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const pageKey = s => String(s || '').replace(/ /g, '_');
// Names used in the starting data mapped to the ids Liquipedia names will produce.
const sameEvent = (a, b) => slug(a.name).replace(/^the-/, '') === slug(b.name).replace(/^the-/, '');

export function toEvent(t) {
  const start = realDate(t.startdate), end = realDate(t.enddate) || realDate(t.sortdate) || start;
  if (!t.name || !start || !end) return null;
  const text = `${t.name} ${t.game || ''} ${t.organizers ? JSON.stringify(t.organizers) : ''}`;
  const loc = t.locations && typeof t.locations === 'object' ? t.locations : {};
  const place = [loc.city1, loc.country1 || loc.region1].filter(Boolean).join(', ');
  const usd = num(t.prizepool);
  return {
    id: slug(t.pagename || t.name), page: pageKey(t.pagename), name: t.name,
    ...(t.shortname && t.shortname !== t.name ? { short: t.shortname } : {}),
    game: /bgmi|battlegrounds mobile india/i.test(text) ? 'BGMI' : 'PUBG Mobile',
    official: /krafton|tencent|level infinite|pubg mobile (global|world|pro|super|campus)/i.test(text),
    tier: num(t.liquipediatier) || 4, start, end,
    place: place || (/online/i.test(t.type || '') ? 'Online' : 'To be announced'),
    prize: usd > 0 ? Math.round(usd) : null, currency: 'USD',
    teams: num(t.participantsnumber) > 0 ? num(t.participantsnumber) : null, stages: [],
  };
}

export function toStages(matches) {
  const by = new Map();
  for (const m of matches) {
    const d = realDate(m.date), name = m.section || m.tickername;
    if (!d || !name) continue;
    const s = by.get(name) || { name, start: d, end: d, set: new Set() };
    if (d < s.start) s.start = d;
    if (d > s.end) s.end = d;
    for (const o of values(m.match2opponents)) if (o?.name && !/^tbd$/i.test(o.name)) s.set.add(o.name);
    by.set(name, s);
  }
  return [...by.values()].map(({ set, ...s }) => ({ ...s, ...(set.size ? { teams: set.size } : {}) }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

// Finishes, placement points and wins, only when every game carries the breakdown.
export function breakdown(matches, stage) {
  const out = new Map();
  for (const m of matches) {
    if (stage && m.section !== stage) continue;
    const teams = values(m.match2opponents);
    for (const g of values(m.match2games)) {
      values(g?.opponents).forEach((o, i) => {
        const team = o?.name || teams[i]?.name, b = o?.scoreBreakdown || o?.scorebreakdown;
        if (!team || !b) return;
        const r = out.get(team) || { m: 0, w: 0, pos: 0, fin: 0 };
        r.m++; r.pos += num(b.placePoints) || 0; r.fin += num(b.killPoints ?? b.kills) || 0;
        if (num(o.placement) === 1) r.w++;
        out.set(team, r);
      });
    }
  }
  return out;
}

export function toTable(event, entries, matches, today) {
  if (!entries.length) return null;
  const idx = Math.max(...entries.map(e => num(e.standingsindex) ?? 0));
  let rows = entries.filter(e => (num(e.standingsindex) ?? 0) === idx);
  const round = Math.max(...rows.map(e => num(e.roundindex) ?? 0));
  rows = rows.filter(e => (num(e.roundindex) ?? 0) === round);
  const stage = [...toStages(matches)].filter(s => s.start <= today).at(-1)?.name || 'Standings';
  const extra = breakdown(matches, stage);
  const seen = new Set(), list = [];
  for (const e of rows.sort((a, b) => (num(a.placement) ?? 999) - (num(b.placement) ?? 999))) {
    const total = num(e.scoreboard?.points ?? e.extradata?.points);
    if (!e.opponentname || total === null || seen.has(e.opponentname)) continue;
    seen.add(e.opponentname);
    const x = extra.get(e.opponentname);
    list.push({ team: e.opponentname, rank: num(e.placement) || list.length + 1, total,
      ...(x && x.pos + x.fin === total ? x : {}) }); // use the split only if it adds up
  }
  return list.length ? { eventId: event.id, event: event.short || event.name, stage, end: event.end, final: event.end < today, rows: list } : null;
}

// Nobody checks this by hand, so refuse updates that look broken.
export function trust(next, prev) {
  if (!next || next.rows.length < 4) return false;
  if (next.rows.some(r => r.total < 0 || r.total > 2000)) return false;
  if (prev && prev.stage === next.stage && next.rows.length < prev.rows.length / 2) return false;
  return true;
}

const fromYouTube = u => /^https:\/\/yt3\.(ggpht|googleusercontent)\.com\//.test(u || '');
// The part that is ours to keep, and the way to put the short-lived part back from the copy that is live now.
export function keep(d) {
  const { logos, youtube, scores, zonenews, ...fetched } = d.fetched || {}; // when a page was last read is not worth a commit
  return { ...d, fetched, streams: [], videos: [], teams: (d.teams || []).map(({ logo, ...t }) => (logo && !fromYouTube(logo) ? { ...t, logo } : t)) };
}
export function join(kept, live) {
  if (!live?.teams) return structuredClone(kept);
  const art = new Map(live.teams.filter(t => fromYouTube(t.logo) && t.channel).map(t => [t.channel, t.logo])), { logos, youtube, scores, zonenews } = live.fetched || {};
  return { ...structuredClone(kept), streams: live.streams || [], videos: live.videos || [], fetched: { ...kept.fetched, ...(logos ? { logos } : {}), ...(youtube ? { youtube } : {}), ...(scores ? { scores } : {}), ...(zonenews ? { zonenews } : {}) }, teams: kept.teams.map(t => (!t.logo && art.has(t.channel) ? { ...t, logo: art.get(t.channel) } : { ...t })) };
}

export function toStreams(videos, channel, now) {
  return videos.flatMap(v => {
    const kind = v.snippet?.liveBroadcastContent, at = v.liveStreamingDetails?.scheduledStartTime;
    if ((kind !== 'live' && kind !== 'upcoming') || v.status?.madeForKids) return [];
    if (kind === 'upcoming' && (!at || Date.parse(at) < now - DAY / 4 || Date.parse(at) > now + 7 * DAY)) return [];
    return [{ platform: 'YouTube', id: channel.id, video: v.id, title: v.snippet.title, channel: channel.name, game: channel.game, live: kind === 'live',
      viewers: num(v.liveStreamingDetails?.concurrentViewers),
      at: v.liveStreamingDetails?.actualStartTime || at || null, url: `https://www.youtube.com/watch?v=${v.id}` }];
  });
}

// Newest videos from the BGMI channels. Live and upcoming streams are shown elsewhere.
export function toVideos(videos, channel) {
  return videos.filter(v => v.snippet?.liveBroadcastContent === 'none' && !v.status?.madeForKids && v.id && v.snippet.title && !/\bPGC\b|PUBG: BATTLEGROUNDS/i.test(v.snippet.title))
    .map(v => ({ id: v.id, title: v.snippet.title, at: v.snippet.publishedAt, channel: channel.name }));
}

// Headlines and links only, from a feed the site publishes for this purpose. Each one links back to the story.
const plain = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
// Stories about police, courts, accusations or private lives are left out on purpose: a headline list is no place to repeat them.
const PRIVATE = /\b(police|arrest\w*|court|bail|fir|lawsuit|sued|alleg\w*|accus\w*|harass\w*|assault\w*|molest\w*|rape\w*|abus\w*|casteis[tm]|suicide|dead|dies|died|death|divorce|girlfriend|boyfriend|breakup|affair|leaked (video|photo|chat)s?|mms|betting|gambl\w*|satta)\b/i;
// KRAFTON's guideline does not allow promoting other games next to BGMI.
const OTHER = /\b(free ?fire|fortnite|valorant|counter-?strike|cs ?2|call of duty|codm|apex legends|dota|mobile legends|mlbb|clash royale)\b/i, unfit = s => PRIVATE.test(s) || OTHER.test(s);
const brief = s => { const t = s.replace(/\s*The post .* appeared first on .*$/s, '').replace(/\s*\[(…|\.\.\.)\]\s*$/, '…').replace(/\s+/g, ' ').trim(); return t.length > 260 ? t.slice(0, 257).replace(/\s+\S*$/, '') + '…' : t; };
const MONTH = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
// Headlines from Zone Standings, whose terms welcome links to any page. Its list page has a headline, a line about it and a date.
export function toZoneNews(html, src) {
  const wanted = new RegExp(src.match, 'i');
  return [...String(html).replace(/<!--.*?-->/g, '').matchAll(/<a class="card nw-card[^"]*" href="(\/news\/[a-z0-9-]+)"[\s\S]*?<\/a>/g)].flatMap(([x, path]) => {
    const g = c => plain(x.match(new RegExp(`class="${c}"[^>]*>([\\s\\S]*?)</span>`))?.[1] || ''), title = g('nw-title').slice(0, 180), about = brief(g('nw-sum')), d = x.match(/(\d{1,2}) (\w{3}) (\d{4})/), m = MONTH.indexOf(d?.[2]);
    return title && m >= 0 && wanted.test(title + ' ' + about) && !unfit(title + ' ' + about) ? [{ title, url: src.site + path, at: new Date(Date.UTC(+d[3], m, +d[1])).toISOString(), source: src.name, ...(about ? { about } : {}) }] : [];
  });
}
export function toNews(xml, src) {
  const wanted = new RegExp(src.match, 'i');
  return [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, x]) => {
    const get = t => plain(x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] || ''), url = get('link'), at = new Date(get('pubDate')), title = get('title').slice(0, 180), sum = brief(get('description'));
    const about = title + ' ' + [...x.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map(m => plain(m[1])).join(' ');
    return title && url.startsWith(src.site) && !Number.isNaN(+at) && wanted.test(about) && !unfit(title + ' ' + sum) ? [{ title, url, at: at.toISOString(), source: src.name, ...(sum ? { about: sum } : {}) }] : [];
  });
}
const unique = (list, by, max) => [...new Map(list.map(x => [x[by], x])).values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, max);

// Kick channels stream other games too, so only BGMI and PUBG Mobile are kept.
export function toKickStreams(rows, channels, games) {
  const wanted = new RegExp(games, 'i');
  return rows.flatMap(c => {
    const ch = channels.find(x => x.slug === String(c.slug).toLowerCase());
    if (!ch || !c.stream?.is_live || !wanted.test(`${c.category?.name || ''} ${c.stream_title || ''}`)) return [];
    return [{ platform: 'Kick', id: ch.slug, title: c.stream_title || `${ch.name} is live`, channel: ch.name, live: true,
      game: /pubg mobile/i.test(c.category?.name || '') ? 'PUBG Mobile' : 'BGMI', viewers: num(c.stream.viewer_count),
      at: c.stream.start_time || null, url: `https://kick.com/${ch.slug}` }];
  });
}

export async function update({ config, prev, env, fetchImpl = fetch, now = Date.now(), pause = 2100 }) {
  const data = structuredClone(prev), today = iso(now + 5.5 * 36e5), log = [];
  const source = (name, status) => {
    const s = data.sources.find(x => x.name === name);
    if (s) s.status = status; else data.sources.push({ name, use: 'live streams', status });
  };
  const was = p => (data.streams || []).filter(s => (s.platform || 'YouTube') === p && s.at && Date.parse(s.at) > now - DAY / 4);
  const get = async (url, headers = {}, more = {}) => {
    const r = await fetchImpl(url, { method: more.method, body: more.body, headers: { 'User-Agent': env.CONTACT ? `${config.siteName} (${env.CONTACT})` : config.siteName, ...headers }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`); // never log the address: it can hold a key
    return more.text ? r.text() : r.json();
  };

  if (env.LIQUIPEDIA_API_KEY) {
    try {
      const c = config.liquipedia; let used = 0;
      const lp = async (path, conditions, order) => {
        if (used++) await new Promise(r => setTimeout(r, pause));
        const q = new URLSearchParams({ wiki: c.wiki, conditions, order, limit: '1000' });
        const j = await get(`https://api.liquipedia.net/api/v3/${path}?${q}`, { Authorization: `Apikey ${env.LIQUIPEDIA_API_KEY}` });
        if (j.error?.length) throw new Error(String(j.error));
        return j.result || [];
      };
      if (now - Date.parse(data.fetched.calendar || 0) > c.calendarEveryHours * 36e5) {
        const found = (await lp('tournament', `[[enddate::>${iso(now - c.lookbackDays * DAY)}]]`, 'startdate ASC')).map(toEvent).filter(Boolean);
        if (found.length) {
          const merged = found.map(e => {
            const old = data.events.find(o => o.id === e.id || sameEvent(o, e));
            if (!old) return e;
            // Keep a rupee prize, the watch link and known stages when Liquipedia has nothing better.
            return { ...e, short: e.short || old.short, watch: old.watch, stages: old.stages || [],
              ...(old.currency === 'INR' && old.prize ? { prize: old.prize, currency: 'INR', prizeNote: old.prizeNote } : {}) };
          });
          const kept = data.events.filter(o => !merged.some(e => e.id === o.id || sameEvent(e, o)) && (o.end.length < 10 ? `${o.end}-31` : o.end) >= today);
          data.events = [...merged, ...kept].sort((a, b) => a.start.localeCompare(b.start));
          data.fetched.calendar = new Date(now).toISOString();
        }
      }
      const near = data.events.filter(e => e.page && e.start <= iso(now + 3 * DAY) && e.end >= iso(now - 2 * DAY))
        .sort((a, b) => (a.game === 'BGMI' ? 0 : 1) - (b.game === 'BGMI' ? 0 : 1) || a.tier - b.tier);
      for (const e of near) {
        if (used + 2 > c.maxRequestsPerRun) { log.push('Request budget reached; the rest wait for the next run'); break; }
        const matches = await lp('match', `[[parent::${e.page}]]`, 'date ASC');
        const stages = toStages(matches);
        if (stages.length >= (e.stages?.length || 0)) e.stages = stages;
        const next = toTable(e, await lp('standingsentry', `[[parent::${e.page}]]`, 'standingsindex ASC'), matches, today);
        const old = data.tables.find(t => t.eventId === e.id);
        if (trust(next, old)) data.tables = [next, ...data.tables.filter(t => t !== old)];
        else if (next) log.push(`Rejected a suspicious table for ${e.name}`);
      }
      data.tables = data.tables.sort((a, b) => b.end.localeCompare(a.end)).slice(0, 30);
      source('Liquipedia', 'ok');
    } catch (err) { source('Liquipedia', 'error'); log.push(`Liquipedia: ${err.message}`); }
  } else source('Liquipedia', 'waiting');

  // World championships and BGIS winners come from Wikipedia, a few pages twice a day at most.
  const wiki = config.wikipedia;
  if (wiki && now - Date.parse(data.fetched.wikipedia || 0) > wiki.everyHours * 36e5) {
    try {
      const y = +today.slice(0, 4), want = [y, y - 1].flatMap(n => wiki.finals.map(f => ({ ...f, page: f.page.replace('{year}', n), id: f.id.replace('{year}', n), event: f.event.replace('{year}', n) })));
      const titles = [...want.map(w => w.page), ...wiki.series.map(s => s.page)].join('|');
      const j = await get(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', format: 'json', formatversion: '2', maxlag: '5', titles })}`);
      if (!j.query?.pages) throw new Error('no pages returned');
      const text = p => j.query.pages.find(x => x.title === p)?.revisions?.[0]?.slots?.main?.content || '';
      for (const w of want) {
        const next = toFinal(text(w.page), w); if (!next || next.end >= today) continue; // a table still being played is not final
        const old = data.tables.find(t => t.eventId === w.id); if (!old || old.source === 'Wikipedia') data.tables = [next, ...data.tables.filter(t => t !== old)];
      }
      for (const s of wiki.series) for (const h of toWinners(text(s.page), s.code)) if (h.year >= 2021 && !data.honours.some(o => o.event === h.event)) data.honours.push(h);
      data.honours.sort((a, b) => a.year - b.year); data.tables.sort((a, b) => b.end.localeCompare(a.end));
      data.fetched.wikipedia = new Date(now).toISOString(); source('Wikipedia', 'ok');
    } catch (err) { source('Wikipedia', 'error'); log.push(`Wikipedia: ${err.message}`); }
  }

  let youtube = [], kick = [];
  if (env.YOUTUBE_API_KEY) {
    try {
      const yt = (path, q) => get(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(q)}`, { 'X-Goog-Api-Key': env.YOUTUBE_API_KEY });
      const videos = [];
      for (const ch of config.youtube.channels) {
        const list = await yt('playlistItems', { part: 'contentDetails', playlistId: `UU${ch.id.slice(2)}`, maxResults: 30 });
        const ids = (list.items || []).map(i => i.contentDetails.videoId);
        if (!ids.length) continue;
        const items = (await yt('videos', { part: 'snippet,liveStreamingDetails,status', id: ids.join(',') })).items || [];
        youtube.push(...toStreams(items, ch, now));
        if (ch.game === 'BGMI') videos.push(...toVideos(items, ch));
      }
      if (videos.length) data.videos = unique(videos, 'id', 12);
      // Team logos are the pictures teams put on their own official channels; checked once a day.
      if (now - Date.parse(data.fetched.logos || 0) > (data.teams?.some(t => t.channel && !t.logo) ? DAY / 24 : DAY) && data.teams?.length) { // a new team does not wait a day for its logo
        const ids = [...new Set(data.teams.map(t => t.channel).filter(Boolean))], art = new Map();
        for (let i = 0; i < ids.length; i += 50) for (const c of (await yt('channels', { part: 'snippet', maxResults: 50, id: ids.slice(i, i + 50).join(',') })).items || []) art.set(c.id, c.snippet.thumbnails?.medium?.url || c.snippet.thumbnails?.default?.url);
        for (const t of data.teams) { const u = art.get(t.channel); if (fromYouTube(u)) t.logo = u; }
        if (art.size) data.fetched.logos = new Date(now).toISOString();
      }
      data.fetched.youtube = new Date(now).toISOString(); source('YouTube', 'ok');
    } catch (err) { source('YouTube', 'error'); log.push(`YouTube: ${err.message}`); youtube = was('YouTube'); } // never leaves an old stream up as live
  } else source('YouTube', 'waiting');

  if (env.KICK_CLIENT_ID && env.KICK_CLIENT_SECRET) {
    try {
      const { access_token: token } = await get('https://id.kick.com/oauth/token', { 'Content-Type': 'application/x-www-form-urlencoded' },
        { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.KICK_CLIENT_ID, client_secret: env.KICK_CLIENT_SECRET }) });
      if (!token) throw new Error('no token returned');
      const q = new URLSearchParams(config.kick.channels.map(c => ['slug', c.slug]));
      const j = await get(`https://api.kick.com/public/v1/channels?${q}`, { Authorization: `Bearer ${token}` });
      kick = toKickStreams(j.data || [], config.kick.channels, config.kick.games);
      source('Kick', 'ok');
    } catch (err) { source('Kick', 'error'); log.push(`Kick: ${err.message}`); kick = was('Kick'); }
  } else source('Kick', 'waiting');
  // YouTube allows 30 days at most without a refresh. If it has been silent for longer than 25, let its data go.
  if (now - Date.parse(data.fetched.youtube || now) > 25 * DAY) { data.videos = []; for (const t of data.teams || []) if (fromYouTube(t.logo)) delete t.logo; }
  data.streams = [...youtube, ...kick].sort((a, b) => b.live - a.live || (b.viewers || 0) - (a.viewers || 0) || String(a.at).localeCompare(String(b.at)));

  // Points tables after each match, from the one place that allows it.
  if (config.scores) {
    try { log.push(...await scores({ data, site: config.scores.site, get: u => get(u, {}, { text: true }), now, today })); source('Zone Standings', 'ok'); }
    catch (err) { source('Zone Standings', 'error'); log.push(`Zone Standings: ${err.message}`); }
  }

  for (const src of config.news || []) {
    try {
      if (src.everyHours && now - Date.parse(data.fetched.zonenews || 0) < src.everyHours * 36e5) continue;
      const found = src.feed ? toNews(await get(src.feed, { Accept: 'application/rss+xml' }, { text: true }), src) : toZoneNews(await get(src.list, {}, { text: true }), src); if (src.everyHours) data.fetched.zonenews = new Date(now).toISOString();
      data.news = unique([...(data.news || []), ...found], 'url', 60).filter(n => now - Date.parse(n.at) < 90 * DAY && !unfit(`${n.title} ${n.about || ''}`) && !(config.hideNews || []).includes(n.url)); // the feed is short, so earlier headlines are kept
      source(src.name, 'ok');
    } catch (err) { source(src.name, 'error'); log.push(`${src.name}: ${err.message}`); }
  }

  // What a person should look at: a finished tournament with no result, or an old ranking. The workflow turns this into an alert.
  const ago = d => (Date.parse(today) - Date.parse(d)) / DAY, name = e => (/\d{4}/.test(e.short || '') ? e.short : e.name);
  data.gaps = [
    ...data.events.filter(e => e.game === 'BGMI' && e.end.length === 10 && ago(e.end) >= 2 && !data.tables.some(t => t.eventId === e.id || t.event === name(e))).map(e => `${name(e)} finished on ${e.end} and has no final table yet`),
    ...(ago(data.squads?.asOf || today) > 185 ? [`The current squads are from ${data.squads.asOf}, and a new transfer window may have changed them`] : []),
    ...(data.rankings?.asOf ? data.tables.filter(t => t.final && /^(BGIS|BMPS|BMSD) /.test(t.event) && t.end > data.rankings.asOf && ago(t.end) >= 3).map(t => `${t.event} is over, so the India ranking of ${data.rankings.asOf} needs a new look`) : []),
    ...(ago(data.rankings?.asOf || today) > 45 ? [`The India team ranking is from ${data.rankings.asOf}`] : []),
  ];
  data.heartbeat = today.slice(0, 7); // changes monthly, so GitHub sees activity and keeps the timer on
  data.checkedAt = new Date(now).toISOString();
  return { data, log };
}

// Only a change in the part we keep is worth a new entry in the history.
const steady = d => JSON.stringify({ ...keep(d), checkedAt: 0 });
export const changed = (a, b) => steady(a) !== steady(b);

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const root = new URL('..', import.meta.url), store = new URL('store/data.json', root), SITE = 'https://lobby16gg.github.io/data.json';
  const kept = JSON.parse(await readFile(store)), live = await fetch(`${SITE}?${Date.now()}`, { signal: AbortSignal.timeout(20000) }).then(r => (r.ok ? r.json() : null)).catch(() => null), prev = join(kept, live), config = JSON.parse(await readFile(new URL('config.json', root)));
  const { data, log } = await update({ config, prev, env: process.env });
  await writeFile(new URL('site/data.json', root), JSON.stringify(data) + '\n');
  await writeFile(store, JSON.stringify(keep(data), null, 1) + '\n');
  log.forEach(l => console.log(l));
  console.log(data.sources.map(s => `${s.name}: ${s.status}`).join(', '));
  if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `changed=${changed(kept, data)}\ngaps=${JSON.stringify(data.gaps)}\n`, { flag: 'a' });
}
