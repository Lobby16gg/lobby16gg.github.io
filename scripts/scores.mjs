// Reads points tables from Zone Standings (zonestandings.com), whose terms allow reusing its tables with credit and a link,
// but not copying the site in bulk. So: only tournaments being played, one small page at a time, and always credited on the site.
// Nobody checks this by hand, so a table that does not add up is refused and the last good one stays.
const text = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const int = s => { const t = text(s); return /^-?\d+$/.test(t) ? +t : null; };
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), date = s => { const m = String(s).match(/(\d{1,2}) (\w{3})\w* (\d{4})/); return m && MON.includes(m[2]) ? `${m[3]}-${String(MON.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
export const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function toRound(html) {
  const h = String(html).replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--.*?-->/g, ''), title = text(h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]);
  const when = h.slice(h.indexOf('<h1')).match(/(\d{1,2} \w{3} \d{4})(?:\s*–\s*(\d{1,2} \w{3} \d{4}))?/), start = date(when?.[1]), end = date(when?.[2]) || start; if (!title || !start) return null;
  const count = text(h.match(/>Matches<\/span><b[^>]*>([\s\S]*?)<\/b>/)?.[1]).match(/^(\d+)(?:\s*\/\s*(\d+))?/), table = h.match(/<table class="table st-table"[\s\S]*?<\/table>/)?.[0] || '';
  const heads = [...table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => text(m[1]).toLowerCase()), col = re => heads.findIndex(x => re.test(x)), iw = col(/^wwcd|^wins?$/), ip = col(/^place/), ie = col(/^elim|^kill/), it = col(/^pts|^points|^total/), ib = col(/bonus|smash/);
  const rows = [...table.matchAll(/<tr data-team-id[\s\S]*?<\/tr>/g)].map(([r]) => {
    const td = [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]), mv = r.match(/class="move (up|down|flat)"[^>]*>([\s\S]*?)<\/span>/), n = +(text(mv?.[2]).match(/\d+/)?.[0] || 0);
    return { team: text(r.match(/class="name">([\s\S]*?)<\/span>/)?.[1]), rank: int(td[0]), total: int(td[it]), pos: int(td[ip]), fin: int(td[ie]), w: int(td[iw]), ...(ib > 0 && int(td[ib]) ? { bonus: int(td[ib]) } : {}), ...(n && mv[1] !== 'flat' ? { mv: mv[1] === 'up' ? n : -n } : {}) };
  });
  const by = new Map([...h.slice(h.indexOf('Points each team scored per match')).matchAll(/<div class="heat"[\s\S]*?<\/div>/g)].map(([r]) => [text(r.match(/<\/span><span style="font-size:14px[^>]*>([\s\S]*?)<\/span>/)?.[1]), [...r.matchAll(/class="cell"[^>]*>([\s\S]*?)<\/span>/g)].map(m => int(m[1]))]).filter(x => x[0] && x[1].length));
  const matches = [...h.matchAll(/<div class="tm-row">[\s\S]*?class="tm-k"[\s\S]*?<\/div>/g)].map(([r]) => {
    const g = c => text(r.match(new RegExp(`class="${c}[^"]*"[^>]*>([\\s\\S]*?)</span>(?=<span class="tm|</div>)`))?.[1]), [map, d] = g('tm-map').split('·').map(x => x.trim()), mvp = g('tm-mvp').match(/^MVP (.+?) · (\d+)/);
    return { n: +(g('tm-no').match(/\d+/)?.[0] || 0), map, day: +(d?.match(/\d+/)?.[0] || 0), team: g('tm-win'), fin: +(g('tm-k').match(/\d+/)?.[0] || 0), ...(mvp ? { mvp: mvp[1], mf: +mvp[2] } : {}) };
  }).filter(m => m.n && m.team).sort((a, b) => a.n - b.n);
  const cut = d => { const z = h.match(new RegExp(`class="sg-z ${d}"[\\s\\S]*?</span>`))?.[0], n = +(text(z).match(/\d+/)?.[0] || 0), to = text(z?.match(/<a[^>]*>([\s\S]*?)<\/a>/)?.[1]); return n && to ? { n, to } : null; };
  const done = +(count?.[1] || 0), good = rows.every(r => { const L = by.get(r.team); return L && L.length === done && L.every(x => x !== null) && L.reduce((a, b) => a + b, 0) === r.total; });
  return { title, name: title.split(' - ').slice(1).join(' - ') || title, start, end, done: count?.[2] ? done : matches.length, of: +(count?.[2] || count?.[1] || 0), rows: rows.map(r => (good ? { ...r, by: by.get(r.team) } : r)), matches, ...(cut('up') ? { up: cut('up') } : {}), ...(cut('down') ? { down: cut('down') } : {}) };
}

// Everything that can be checked is checked: the sums, the order, the winners and that no match has disappeared.
export function sound(r, old) {
  if (!r || r.rows.length < 8 || r.rows.length > 64 || !r.done || r.done > r.of) return false;
  if (new Set(r.rows.map(x => x.team)).size !== r.rows.length) return false;
  if (r.rows.some((x, i) => !x.team || [x.rank, x.total, x.pos, x.fin, x.w].some(n => n === null || n < 0) || x.total !== x.pos + x.fin + (x.bonus || 0) || (i && (x.rank < r.rows[i - 1].rank)))) return false;
  if (r.rows.reduce((a, x) => a + x.w, 0) > r.done || r.matches.some(m => !r.rows.some(x => x.team === m.team))) return false;
  return !(old && r.done < old.done - 1);
}

// The pages that belong to a tournament: one for each stage, or a single one.
export function pagesFor(e, all) {
  const y = e.start.slice(0, 4), names = [e.name, e.short].filter(Boolean).map(n => slug(n).replace(/^the-/, '')).flatMap(n => (/\d{4}/.test(n) ? [n] : [`${n}-${y}`]));
  const hit = all.filter(s => names.some(n => s === n || s.startsWith(n + '-'))), kids = hit.filter(s => !names.includes(s)); return kids.length ? kids : hit;
}
export const isFinal = name => /grand final|^finals?$/i.test(name);

const DAY = 864e5, plus = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
export async function scores({ data, site, get, now, today, budget = 6 }) {
  const seen = data.fetched.scores ||= {}, map = data.stagePages ||= {}, log = [], late = (k, h) => now - Date.parse(seen[k] || 0) > h * 36e5, stamp = k => { seen[k] = new Date(now).toISOString(); };
  const on = data.events.filter(e => e.start.length === 10 && e.end.length === 10 && e.start <= plus(today, 1) && e.end >= plus(today, -2)); if (!on.length) return log;
  if (late('list', 12)) { // which tournaments the site covers
    const all = [...(await get(`${site}/sitemap.xml`)).matchAll(/<loc>[^<]*\/tournaments\/([a-z0-9-]+)<\/loc>/g)].map(m => m[1]);
    for (const e of on) for (const s of pagesFor(e, all)) map[s] ||= { event: e.id };
    stamp('list');
  }
  const hour = new Date(now + 5.5 * 36e5).getUTCHours(), busy = hour >= 13 || hour < 2, rounds = data.rounds ||= [];
  const live = on.some(e => data.streams.some(s => s.live && s.id === e.watch?.id));
  const due = Object.entries(map).filter(([s, p]) => on.some(e => e.id === p.event) && (!p.start ? late(s, 6) : p.start > today ? late(s, 24) : plus(p.end, 1) >= today || (plus(p.end, 2) >= today && p.done < p.of) ? busy || live || late(s, 1) : false))
    .sort((a, b) => Number(b[1].start <= today) - Number(a[1].start <= today) || String(a[1].start || '').localeCompare(b[1].start || '')).slice(0, budget);
  for (const [s, p] of due) {
    try {
      const r = toRound(await get(`${site}/tournaments/${s}`)); stamp(s); if (!r) { log.push(`Zone Standings: ${s} could not be read`); continue; }
      const e = on.find(x => x.id === p.event); Object.assign(p, { name: r.name, start: r.start, end: r.end, done: r.done, of: r.of }); if (!r.rows.length || !r.done) continue;
      const old = rounds.find(x => x.slug === s); if (!sound(r, old)) { log.push(`Zone Standings: refused a table for ${s} that does not add up`); continue; }
      const { title, ...rest } = r, next = { eventId: e.id, slug: s, url: `${site}/tournaments/${s}`, ...rest }, same = old && JSON.stringify({ ...old, at: 0 }) === JSON.stringify({ ...next, at: 0 });
      if (!same) { rounds.splice(old ? rounds.indexOf(old) : rounds.length, old ? 1 : 0, { ...next, at: new Date(now).toISOString() }); }
    } catch (err) { log.push(`Zone Standings: ${s}: ${err.message}`); if (/HTTP (403|429|5)/.test(err.message)) throw err; }
  }
  rounds.sort((a, b) => b.start.localeCompare(a.start)); data.rounds = rounds.slice(0, 14);
  // A finished grand final becomes a normal points table by itself.
  for (const e of on) {
    const mine = data.rounds.filter(r => r.eventId === e.id), pages = Object.values(map).filter(p => p.event === e.id), f = mine.find(r => isFinal(r.name)) || (pages.length === 1 ? mine[0] : null), name = /\d{4}/.test(e.short || '') ? e.short : e.name;
    if (!f || f.done < f.of || f.end > today || data.tables.some(t => t.eventId === e.id || t.event === name)) continue;
    data.tables.unshift({ eventId: e.id, event: name, stage: f.name, end: f.end, final: true, kind: e.kind || 'open', source: 'Zone Standings', url: f.url, rows: f.rows.map(({ by, mv, ...r }) => ({ ...r, m: f.done })) });
    data.tables.sort((a, b) => b.end.localeCompare(a.end));
  }
  return log;
}
