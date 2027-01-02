// Lobby16: draws every page from data.json, which the updater refreshes every 10 minutes.
// Every page has an address of its own, such as /team/team-soul/ or /live/. scripts/pages.mjs makes a ready page for each one,
// so search engines and link previews can read it, and this file then takes over.
const $ = i => document.getElementById(i), num = v => +v || 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), url = u => (/^https:\/\//.test(u || '') ? esc(u) : '#');
const mem = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let D, isle, mine = mem.get('zw-team') || '', ti = 0, sort = 'total', game = 'All', kind = 'All', tsort = 'titles', pickRace = '', rsel = '', topic = 'All', stage = -1, stageTimer, playing, vsA, vsB, showAll = false;

/* ---------- dates and money ---------- */
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const M = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), day = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +(s.slice(8, 10) || 1)) / 864e5, last = s => (s.length < 10 ? s + '-31' : s);
const FULL = 'January February March April May June July August September October November December'.split(' ');
// Every date carries its year, said once when both ends share it.
const short = s => (s.length < 10 ? '' : +s.slice(8, 10) + ' ') + M[+s.slice(5, 7) - 1], one = s => short(s) + ' ' + s.slice(0, 4), span = (a, b) => (a === b ? one(a) : a.length === 10 && a.slice(0, 7) === b.slice(0, 7) ? +a.slice(8, 10) + '–' + one(b) : (a.slice(0, 4) === b.slice(0, 4) ? short(a) : one(a)) + ' – ' + one(b));
const away = n => (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days'), ago = iso => { const n = day(today()) - day(iso.slice(0, 10)); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 30 ? n + ' days ago' : one(iso.slice(0, 10)); };
const money = e => { if (!e.prize) return 'Prize to be announced'; const s = e.currency === 'INR' ? (e.prize >= 1e7 ? '₹' + +(e.prize / 1e7).toFixed(2) + ' crore' : '₹' + +(e.prize / 1e5).toFixed(1) + ' lakh') : '$' + e.prize.toLocaleString('en-US'); return s + (e.prizeNote === 'or more' ? ' or more' : e.prizeNote ? ' (' + e.prizeNote + ')' : ''); };
const state = e => { const t = today(); return last(e.end) < t ? 'over' : (e.start.length < 10 ? e.start <= t.slice(0, 7) : e.start <= t) ? 'on' : 'next'; }, title = e => e.short || e.name, th = i => i + (i % 10 === 1 && i !== 11 ? 'st' : i % 10 === 2 && i !== 12 ? 'nd' : i % 10 === 3 && i !== 13 ? 'rd' : 'th');

/* ---------- teams ---------- */
// One team can be written several ways, so teams are matched by the core of the name.
const key = n => String(n).toLowerCase().replace(/\b(team|esports?|gaming|iqoo|hero|xtreme|blitz|infinix|official|kiwoom)\b/g, '').replace(/[^a-z0-9]/g, '') || String(n).toLowerCase().replace(/[^a-z0-9]/g, '');
const SPARE = ['#1487a0', '#c2477f', '#5b6bd6', '#b0752a', '#3b8f5a', '#a14fc0'];
const info = n => { const k = key(n), t = D.teams.find(t => key(t.name) === k); if (t) return t; let h = 7; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0; return { name: n, tag: n.replace(/^team /i, '').split(/\s+/).map(w => w[0]).join('').slice(0, 4).toUpperCase(), color: SPARE[h % SPARE.length] }; };
const col = n => /^#[0-9a-f]{6}$/i.test(info(n).color) ? info(n).color : '#1487a0';
const logo = n => { const t = info(n); return `<span class="lg" style="--c:${col(n)}" aria-hidden="true">${esc(t.tag)}${t.logo ? `<img src="${url(t.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span>`; };
// Teams we only met once, often from abroad, have no page of their own, so they are shown without a link.
const tm = (n, small = '', extra = '') => { const inner = `${logo(n)}<b>${extra ? extra + ' ' : ''}${esc(n)}${small ? `<small>${esc(small)}</small>` : ''}</b>`; return everyone().has(key(n)) ? `<a class="tm" href="${teamUrl(key(n))}">${inner}</a>` : `<span class="tm">${inner}</span>`; };
document.addEventListener('error', e => { if (e.target.matches?.('.lg img,.vd img')) e.target.remove(); }, true);
const season = () => { const f = D.tables.filter(t => t.final && (t.kind === 'major' || t.kind === 'international')), y = f.map(t => t.end.slice(0, 4)).sort().at(-1); return f.filter(t => t.end.startsWith(y)).sort((a, b) => a.end.localeCompare(b.end)); };
const place = (t, k) => { const i = t.rows.findIndex(r => key(r.team) === k); return i < 0 ? 0 : t.rows[i].rank || i + 1; };
const alsoWon = k => [...(D.also || []).filter(x => key(x.team) === k), ...D.tables.filter(t => t.final && t.kind === 'open' && key(t.rows[0].team) === k)].sort((a, b) => b.end.localeCompare(a.end));
const wins = k => D.honours.filter(h => key(h.champion) === k), seconds = k => D.honours.filter(h => key(h.runnerUp) === k), rankOf = k => D.rankings.rows.findIndex(r => key(r.team) === k) + 1;
let known; const everyone = () => { if (known?.D === D) return known.m; const m = new Map(), seen = {}, home = D.tables.filter(t => t.kind !== 'world'); for (const t of home) for (const r of t.rows) seen[key(r.team)] = (seen[key(r.team)] || 0) + 1; const facts = {}, fact = n => { facts[key(n)] = (facts[key(n)] || 0) + 1; }; D.rankings.rows.forEach(r => fact(r.team)); D.honours.forEach(h => { fact(h.champion); fact(h.runnerUp); }); D.tables.forEach(t => t.rows.forEach(r => fact(r.team))); for (const n of [...D.rankings.rows.map(r => r.team), ...season().flatMap(t => t.rows.map(r => r.team)), ...D.honours.map(h => h.champion), ...home.flatMap(t => t.rows.map(r => r.team)).filter(n => seen[key(n)] > 1 || facts[key(n)] > 1)]) if (!m.has(key(n))) m.set(key(n), info(n).name); known = { D, m }; return m; };
const best = k => { const p = season().map(t => place(t, k)).filter(Boolean); return p.length ? Math.min(...p) : 99; }, avg = k => { const p = season().map(t => place(t, k)).filter(Boolean); return p.length ? p.reduce((a, b) => a + b) / p.length : 99; };

/* Pictures of the trophies: our own 3D models, shaped after the real ones (see tools/trophies.html) */
const CUPS = { BGIS: 'bgis', BMPS: 'bmps', BGMS: 'bgms', BMSD: 'bmsd', BMIC: 'bmic', CEGC: 'cegc', PMGC: 'world', PMWC: 'world', PMGO: 'world' };
const cup = h => `<img class="cup" src="cups/${CUPS[h.event.split(' ')[0]] || 'cup'}.webp" alt="${esc(h.event)} trophy" title="${esc(h.event + (h.place ? ', ' + h.place : ''))}" width="280" height="380" loading="lazy">`;
// The same trophy as a button that opens it in 3D.
const cupb = h => `<button class="cupb" data-cup="${esc(h.event)}" aria-label="Turn the ${esc(h.event)} trophy in 3D">${cup(h)}</button>`;
async function turn(ev) {
  const s = ev.split(' ')[0], file = CUPS[s] || 'cup', H = D.honours.filter(h => h.event.split(' ')[0] === s), W = H.length ? H.map(h => [h.event, h.champion]) : D.tables.filter(t => t.final && (CUPS[s] ? t.event.split(' ')[0] === s : t.event === ev)).map(t => [t.event, t.rows[0].team]).reverse(), last = W.at(-1);
  const { openCup } = await import('./cups3d.js');
  openCup({ name: file.toUpperCase(), title: esc(CUPS[s] ? s : ev), picture: `cups/${file}.webp`, sub: last ? `${esc(last[1])} ${last[0] === ev || H.length ? 'holds it now' : 'won it last'}.` : 'Nobody has won it yet.', list: [...W].reverse().map(([e, n]) => tm(n, e)).join('') });
}

/* ---------- home ---------- */
const lives = () => D.streams.filter(s => s.live).sort((a, b) => num(b.viewers) - num(a.viewers));
// A date alone cannot tell us a match has begun, so "live" is only said when the stream really is.
const onAir = e => !!e.watch?.id && lives().some(s => s.id === e.watch.id);
const stageOn = e => { const t = today(), S = (e.stages || []).filter(s => s.start <= t && s.end >= t); return S.find(s => !s.side) || S[0]; };
const stageNext = e => (e.stages || []).filter(s => s.start > today()).sort((a, b) => a.start.localeCompare(b.start))[0];
const mood = e => {
  const t = today(), n = title(e), s = stageOn(e), then = stageNext(e);
  if (state(e) === 'next') return `${n} starts ${away(day(e.start) - day(t))}`;
  if (onAir(e)) return `${n} is live now`;
  if (e.start === t) return `${n} starts today`;
  if (e.end === t) return `${n} ends today`;
  if (s) return `${n}: ${s.name}, ${s.end === t ? 'last day today' : 'until ' + one(s.end)}`;
  return then ? `${n} is back ${away(day(then.start) - day(t))} with ${then.name}` : `${n} runs until ${one(e.end)}`;
};
// The tournament being played now leads the page. The next big one gets a stage of its own below it.
const active = () => D.events.filter(e => e.game === 'BGMI' && state(e) === 'on').sort((a, b) => onAir(b) - onAir(a) || (a.tier || 4) - (b.tier || 4))[0];
const nextBig = a => { const L = D.events.filter(e => e !== a && e.game === 'BGMI' && state(e) !== 'over'); return L.sort((x, y) => (x.tier || 4) - (y.tier || 4) || x.start.localeCompare(y.start))[0]; };
const ZONES = [[.5, .5, .43], [.5, .5, .34], [.5, .5, .25], [.5, .5, .165], [.5, .5, .085]];
// The three maps in the order they are usually played on a finals day, with the middle of the last zone on each.
const MAPS = { rondo: ['Rondo', 'Match 1', .645, .6], erangel: ['Erangel', 'Matches 2–4', .5, .47], miramar: ['Miramar', 'Matches 5–6', .535, .455] };
let map = 'erangel', mapTimer, lastZone = null;
const ring = z => { lastZone = z; let [u, v, r] = z; { const k = ZONES.indexOf(z) / 4; u = .5 + (MAPS[map][2] - .5) * k; v = .5 + (MAPS[map][3] - .5) * k; } Object.assign($('ring').style, { left: u * 100 + '%', top: v * 100 + '%', width: r * 200 + '%' }); isle?.setZone([u, v, r]); };
const facts = e => [span(e.start, e.end), /announced/i.test(e.place) ? '' : e.place, e.prize ? money(e) : ''].filter(Boolean);
let stages = [], lead;
function hero() {
  const t = today(), a = active(), e = lead = a || nextBig(); if (!e) return;
  const s = stageOn(e), then = stageNext(e), S = e.stages || [], live = onAir(e), i = s ? S.indexOf(s) : then ? S.indexOf(then) - 1 : S.length - 1;
  $('tag').className = 'tag' + (live ? ' live' : a ? ' on' : ''); $('tag').textContent = live ? 'Live now' : !a ? 'Next up' : e.start === t ? 'Starts today' : s ? 'Playing now' : then ? `Back ${away(day(then.start) - day(t))}` : 'Playing now';
  $('hn').textContent = title(e).match(/\d{4}/) ? title(e) : e.name; $('lead').textContent = facts(e).join('  ·  ');
  document.querySelector('.nowp').classList.toggle('live', live); $('cta').innerHTML = `<a class="btn hot" href="/live/">${lives().length ? 'Watch live now' : 'Where to watch'}</a><a class="btn" href="/schedule/">Full schedule</a>`;
  $('steps').innerHTML = a && S.length ? `<div class="bars">${S.map((x, j) => `<i class="${j < i || x.end < t ? 'done' : j === i && s ? 'now' : ''}" title="${esc(x.name)}"></i>`).join('')}</div>${s ? `<p><b>${live ? 'Live' : s.start === t ? 'Today' : 'Now'}</b> ${esc(s.name)}, ${span(s.start, s.end)}</p>` : ''}${then ? `<p><b>Next</b> ${esc(then.name)}, ${span(then.start, then.end)}</p>` : ''}` : '';
  if (a) ring(ZONES[Math.max(0, Math.min(ZONES.length - 1, Math.round(Math.max(0, i) / Math.max(1, S.length - 1) * (ZONES.length - 1))))]);
}
function nextUp() {
  const t = today(), L = lives()[0], a = active(), e = nextBig(a), box = $('big');
  $('nlive').classList.toggle('lit', !!L); $('live').innerHTML = strip() ||  (L ? `<div class="wrap"><a class="onair" href="/live/"><b>Live on ${esc(L.platform || 'YouTube')}</b><span>${esc(L.title)}${L.viewers ? `. ${num(L.viewers).toLocaleString('en-IN')} watching` : ''}</span><i class="btn">Watch</i></a></div>` : '');
  box.hidden = !e; if (!e) return;
  const k = []; for (const s of (e.stages || []).filter(s => s.teams && !s.side)) if (!k.length || s.teams < k.at(-1).teams) k.push(s);
  stages = k.slice(-5); const reg = (e.stages || []).find(s => /registration/i.test(s.name) && s.start <= t && s.end >= t), n = day(e.start) - day(t), on = state(e) === 'on';
  $('bigin').innerHTML = `<div class="bgc">${cupb({ event: title(e), place: e.place })}</div><div class="bgt"><p class="tag">${on ? 'Also playing' : 'The next big one'}</p><h2>${esc(title(e))}</h2><p class="bgf">${facts(e).map(esc).join('  ·  ')}</p>${reg ? `<p class="reg"><b>Registration is open</b> until ${one(reg.end)}</p>` : ''}<div class="row"><a class="btn" href="${e.stages?.some(x => x.seats) ? `/tournament/${slug(title(e))}/` : '/schedule/'}">See all stages</a></div></div>${on ? '' : `<div class="cnt"><b data-n="${n}">${n}</b><span>${n === 1 ? 'day' : 'days'} to go</span></div>`}`;
  document.querySelector('.zone').hidden = stages.length < 2;
  $('zbar').innerHTML = stages.map((s, i) => `<button data-stage="${i}" aria-label="${esc(s.name)}, ${s.teams} teams"><i></i></button>`).join('');
  if (stage < 0) { const now = stages.findIndex(s => s.start <= t && s.end >= t); setStage(now >= 0 ? now : 0); if (!calm && now < 0) { clearInterval(stageTimer); stageTimer = setInterval(() => { if (document.hidden) return; if (stage >= stages.length - 1) return clearInterval(stageTimer); setStage(stage + 1); }, 2600); } } else setStage(Math.min(stage, stages.length - 1));
}
function setStage(i) {
  const s = stages[i]; if (!s) return; stage = i; const t = today();
  $('zn').textContent = s.teams.toLocaleString('en-IN'); $('zs').textContent = s.name; $('zi').textContent = `${span(s.start, s.end)}${s.start > t ? ', ' + away(day(s.start) - day(t)) : s.end < t ? ', finished' : ', on now'}. ${s.note || ''}`;
  $('zbar').querySelectorAll('button').forEach((b, j) => { b.setAttribute('aria-pressed', i === j); b.classList.toggle('done', j < i); });
  if (state(lead) !== 'on') ring(ZONES.slice(-stages.length)[i]);
}
// The newest champions, whoever they are.
function crowned() { $('crowned').innerHTML = D.tables.filter(t => t.final).slice(0, 4).map((t, i) => { const w = t.rows[0]; return `<button class="cr" data-t="${i}" data-to="points" style="--c:${col(w.team)}">${cup(t)}<span class="crw">${logo(w.team)}<b>${esc(w.team)}<small>${esc(t.event)}</small></b></span><small>${one(t.end)}</small></button>`; }).join(''); }
function picks() {
  const l = D.rankings.rows.map(r => r.team), k = key(mine);
  $('picks').innerHTML = l.map(n => `<button data-pick="${esc(n)}" style="--c:${col(n)}" aria-pressed="${!!mine && key(n) === k}">${logo(n)}${esc(info(n).name.replace(/ (Esports|Gaming)$/, ''))}</button>`).join('');
  if (!mine) return $('mine').innerHTML = '';
  const w = wins(k), r = rankOf(k), s = season(), l5 = s.map(t => [t, place(t, k)]).filter(x => x[1]).at(-1);
  $('mine').innerHTML = `<div class="mine" style="--c:${col(mine)}">${logo(mine)}<div><h3>${esc(mine)}</h3><p>${[r ? `Ranked ${th(r)} in India` : '', l5 ? `${th(l5[1])} at ${l5[0].event}` : '', w.length ? `${w.length} major ${w.length > 1 ? 'titles' : 'title'}` : 'Still chasing a first major title'].filter(Boolean).map(esc).join('. ')}.</p><div class="cups">${w.map(cup).join('')}</div></div><div class="row"><a class="btn" href="${teamUrl(k)}">Team page</a><button class="btn" data-share="team:${k}">Share picture</button><button class="btn" data-pick="${esc(mine)}">Unfollow</button></div></div>`;
}
function race() {
  const T = season(), box = $('race'), W = box.clientWidth; if (!W || !T.length) return;
  const phone = W < 520; box.classList.toggle('ph', phone);
  const rows = Math.max(...T.map(t => Math.min(16, t.rows.length))), H = W < 520 ? 33 : 40, top = W < 520 ? 34 : 56, L = 34, step = T.length > 1 ? (W - L - 44) / (T.length - 1) : 0, x = i => L + 22 + i * step, y = p => top + (p - .5) * H;
  $('rh').textContent = `The ${T[0].end.slice(0, 4)} season race`; box.style.height = top + rows * H + 'px';
  const seen = new Map(); T.forEach((t, i) => t.rows.slice(0, 16).forEach((r, j) => { const k = key(r.team); if (!seen.has(k)) seen.set(k, { n: r.team, p: [] }); seen.get(k).p.push([i, r.rank || j + 1]); }));
  if (!seen.has(pickRace)) pickRace = mine && seen.has(key(mine)) ? key(mine) : [...seen].filter(a => a[1].p.length >= T.length - 1).sort((a, b) => avg(a[0]) - avg(b[0]))[0]?.[0] || [...seen.keys()][0];
  if (phone) {
    const s = seen.get(pickRace), at = new Map(s.p); box.style.height = 'auto';
    box.innerHTML = `<div class="rpk">${[...seen].filter(a => everyone().has(a[0])).sort((a, b) => b[1].p.length - a[1].p.length || avg(a[0]) - avg(b[0])).map(([k, x]) => `<button data-race="${esc(k)}" aria-pressed="${k === pickRace}" aria-label="${esc(x.n)}">${logo(x.n)}</button>`).join('')}</div>${T.map((t, i) => { const p = at.get(i); return `<div class="rpr${p === 1 ? ' w' : ''}"><span><b>${esc(t.event.split(' ')[0])}</b><small>${M[+t.end.slice(5, 7) - 1]} ${t.end.slice(0, 4)}</small></span><div>${p ? `<i style="left:${(p - 1) / 15 * 100}%">${logo(s.n)}</i>` : ''}</div><b>${p ? th(p) : 'Out'}</b></div>`; }).join('')}`;
    const on = box.querySelector('[aria-pressed=true]'), rl = box.querySelector('.rpk'); rl.scrollLeft = on.offsetLeft - rl.clientWidth / 2 + 24;
  }
  const line = p => p.map(([i, r], n) => { if (!n) return `M${x(i)} ${y(r)}`; const [a, b] = p[n - 1], m = (x(i) - x(a)) / 2; return `C${x(a) + m} ${y(b)} ${x(i) - m} ${y(r)} ${x(i)} ${y(r)}`; }).join('');
  if (!phone) box.innerHTML = `<div class="sel"><svg aria-hidden="true">${[...seen].sort((a, b) => (a[0] === pickRace) - (b[0] === pickRace)).map(([k, s]) => `<path class="${k === pickRace ? 'hi' : ''}" d="${line(s.p)}" stroke="${k === pickRace ? '#fff' : col(s.n)}"/>`).join('')}</svg>${T.map((t, i) => `<div class="rh" style="left:${x(i)}px">${esc(W < 520 ? t.event.split(' ')[0] : t.event.replace(/ 20\d\d$/, ''))}<small>${M[+t.end.slice(5, 7) - 1]}</small></div>`).join('')}${Array.from({ length: rows }, (_, i) => `<span class="rk" style="top:${y(i + 1)}px">${i + 1}</span>`).join('')}${[...seen].map(([k, s]) => s.p.map(([i, r]) => `<button class="rn${k === pickRace ? ' hi' : ''}" data-race="${esc(k)}" style="left:${x(i)}px;top:${y(r)}px" aria-label="${esc(s.n)}, ${th(r)} at ${esc(T[i].event)}">${logo(s.n)}</button>`).join('')).join('')}</div>`;
  const s = seen.get(pickRace), p = s.p.map(a => a[1]);
  $('rcard').innerHTML = `${tm(s.n)}${T.map((t, i) => { const r = s.p.find(a => a[0] === i); return `<div class="kv"><span>${esc(t.event)}</span><b>${r ? th(r[1]) : 'Not in final'}</b></div>`; }).join('')}<div class="kv"><span>Average finish</span><b>${(p.reduce((a, b) => a + b) / p.length).toFixed(1)}</b></div><a class="btn" href="${teamUrl(pickRace)}">Team page</a>`;
}
function cabinet() {
  const m = new Map(); D.honours.forEach(h => { const k = key(h.champion); m.set(k, [...(m.get(k) || []), h]); });
  const l = [...m].sort((a, b) => b[1].length - a[1].length || b[1].at(-1).year - a[1].at(-1).year);
  $('cn').textContent = `${D.honours.length} major titles, ${m.size} winners.`;
  $('shelves').innerHTML = l.slice(0, 8).map(([k, h]) => { const n = info(h[0].champion).name; return `<div class="shelf"><div class="st n${Math.min(4, h.length)}">${h.map(cupb).join('')}</div>${tm(n, `${h.length} ${h.length > 1 ? 'titles' : 'title'}`)}</div>`; }).join('');
  const Y = [...new Set(D.honours.map(h => h.year))].sort((a, b) => b - a);
  $('fame').innerHTML = Y.map(y => `<div class="yr">${y}</div>` + D.honours.filter(h => h.year === y).reverse().map(h => `<div class="fr">${cupb(h)}<span><b>${esc(h.event)}</b><br><small>${esc(h.place)}</small></span>${tm(h.champion, 'Champion')}${tm(h.runnerUp, 'Runner-up')}</div>`).join('')).join('');
}
// YouTube asks that its content is clearly marked as coming from YouTube.
const YT = '<svg class="yt" viewBox="0 0 24 24" role="img" aria-label="YouTube"><path fill="#f00" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"/><path fill="#fff" d="M9.545 15.568V8.432L15.818 12z"/></svg>';
const vid = v => `<button class="vd" data-video="${esc(v.id)}" data-title="${esc(v.title)}" data-by="${esc(v.channel)}"><div class="th"><img src="https://i.ytimg.com/vi/${esc(encodeURIComponent(v.id))}/mqdefault.jpg" alt="" loading="lazy"></div><b>${esc(v.title)}</b><small>${YT} YouTube · ${esc(v.channel)}, ${ago(v.at)}</small></button>`;
function fresh() {
  $('vids').innerHTML = D.videos.slice(0, 4).map(vid).join(''); $('vids2').innerHTML = D.videos.slice(0, 8).map(vid).join('');
  $('news').innerHTML = D.news.slice(0, 4).map(n => `<a href="${url(n.url)}" target="_blank" rel="noopener"><span>${esc(n.title)}</span><small>${esc(n.source)}, ${ago(n.at)}</small></a>`).join('');
}

/* ---------- who plays where now ---------- */
// Old results keep the team a player had then. `squads` holds the line-ups two sources agree on, so every old name can say where it is today.
let roll; const people = () => {
  if (roll?.D === D) return roll; const q = D.squads || {}, now = new Map(), then = new Map(), routes = new Map();
  for (const [t, L] of [...Object.entries(q.teams || {}), ...Object.entries(q.part || {})]) for (const p of L) now.set(p, t);
  for (const [t, L] of Object.entries(D.rosters.teams)) for (const p of L) then.set(p, t);
  // Players without a confirmed squad can still have a team in their career, and that also tells who moved this year.
  const paths = D.careers?.players || {}, year = +String(q.asOf || '').slice(0, 4); for (const [p, L] of Object.entries(paths)) if (!now.has(p) && L.length && !L.at(-1)[2]) now.set(p, L.at(-1)[0]);
  const prev = p => { const L = paths[p] || [], a = L.at(-1), b = L.at(-2); return q.from?.[p] || then.get(p) || (a && b && !a[2] && a[1] === year && b[2] === year ? b[0] : undefined); };
  for (const [p, t] of now) { const f = prev(p); if (f && key(f) !== key(t)) { const r = f + '>' + t; routes.set(r, [...(routes.get(r) || []), p]); } }
  return roll = { D, now, then, prev, routes: [...routes].map(([r, L]) => [...r.split('>'), L]).sort((a, b) => b[2].length - a[2].length) };
};
const pickOf = (o, k) => Object.entries(o || {}).find(x => key(x[0]) === k)?.[1];
// Where a player from an old list is today: here, at another team, gone, or simply not confirmed.
const whereNow = (p, n) => { const t = people().now.get(p); return t ? (key(t) === key(n) ? { at: 'here' } : { at: 'moved', t }) : pickOf(D.squads?.teams, key(n)) || D.squads?.left?.includes(p) ? { at: 'left' } : { at: 'open' }; };
const nowTag = (p, n) => { const w = whereNow(p, n); return w.at === 'moved' ? `<a class="nowt" href="${teamUrl(key(w.t))}">${logo(w.t)}<span>Now at<b>${esc(w.t)}</b></span></a>` : w.at === 'left' ? `<span class="nowt off">Has left ${esc(n)} since</span>` : ''; };
// The years a player spent at each team, newest first. The team of today stands out when it is not the one on the card.
const has = n => everyone().has(key(n)), to = (n, inner, c = '') => has(n) ? `<a${c} href="${teamUrl(key(n))}">${inner}</a>` : `<span${c}>${inner}</span>`;
const years = ([, a, b]) => b === 0 ? `${a}–now` : a === b ? `${a}` : `${a}–${String(b).slice(2)}`;
const been = (p, k) => (D.careers?.players[p] || []).filter(x => key(x[0]) === k);
function path(p, n) {
  const L = [...(D.careers?.players[p] || [])].reverse(); if (!L.length) return nowTag(p, n);
  const row = x => `<li class="${x[2] ? '' : key(x[0]) === key(n) ? 'on' : 'on new'}"><i>${years(x)}</i>${x[2] === 0 && key(x[0]) !== key(n) ? to(x[0], `${logo(x[0])}<b>${esc(x[0])}</b>`) : to(x[0], `<b>${esc(x[0])}</b>`)}</li>`, few = L.length > 5 ? 4 : 5, rest = L.slice(few);
  return `<div class="path">${L[0][2] && whereNow(p, n).at === 'left' ? nowTag(p, n) : ''}<ol aria-label="Teams of ${esc(p)}">${L.slice(0, few).map(row).join('')}</ol>${rest.length ? `<details><summary>${rest.length} earlier teams</summary><ol>${rest.map(row).join('')}</ol></details>` : ''}</div>`;
}
const shut = () => one(D.squads?.window || D.squads?.asOf || '2026-12-26');
function squad(n, k) {
  const q = D.squads || {}, full = pickOf(q.teams, k), some = full ? null : pickOf(q.part, k), L = full || some, bgis = pickOf(D.rosters.teams, k), was = !L && !bgis && pickOf(D.lineups, k), at = was ? was[0] : D.rosters.event, list = L || bgis || was?.[1] || [], { now, prev } = people();
  const card = p => { const i = D.players.rows.findIndex(x => x.name === p), f = D.players.rows[i], A = honoursOf(p);
    return `<article data-p="${esc(p)}">${logo(n)}<h3>${esc(p)}</h3>${q.igl?.includes(p) && L ? '<p>In-game leader</p>' : ''}${path(p, n)}${f ? `<p><b>${num(f.fin)}</b> finishes at ${esc(D.players.event.replace(/ grand finals$/i, ''))}${key(f.team) === k ? '' : ` for ${esc(f.team)}`}</p>` : ''}${A.map(x => `<small>${esc(x)}</small>`).join('')}${f ? `<button class="btn" data-share="player:${i}" aria-label="Share a card of ${esc(p)}">Share card</button>` : ''}</article>`; };
  const old = [...new Set([...(L ? bgis || [] : []), ...Object.keys(q.from || {}).filter(p => key(q.from[p]) === k), ...Object.keys(D.careers?.players || {}).filter(p => been(p, k).length)])].filter(p => !list.includes(p)), end = p => Math.max(0, ...been(p, k).map(x => x[2])); old.sort((a, b) => end(b) - end(a) || a.localeCompare(b)); if (!list.length && !old.length) return '';
  const gone = list.every(p => now.get(p) && key(now.get(p)) !== k), head = full ? ['The squad now', `After the transfer window closed on ${shut()}.`] : some ? ['The squad now', 'These players are confirmed. We add the rest once it is certain.'] : list.length ? [`The squad at ${at}`, gone ? 'Everyone here has moved on. Each card shows where they play now.' : list.length < 4 ? 'The players we could confirm so far.' : 'The last line-up we could confirm. It may have changed since.'] : ['Who played here', ''];
  return `<div class="wrap sec sqs"><div class="head"><h2>${esc(head[0])}</h2><p>${esc(head[1])}</p></div>${list.length ? `<div class="sq${list.some(p => D.careers?.players[p]) ? '' : ' few'}" style="--c:${col(n)}">${list.map(card).join('')}</div>` : ''}${old.length ? `${list.length ? '<h3 class="sub">Played here before</h3>' : ''}<div class="gone">${old.map(p => { const t = now.get(p), y = been(p, k).map(years).join(', '); return `<div data-p="${esc(p)}"><b>${esc(p)}${y ? `<small>${y}</small>` : ''}</b>${t && key(t) !== k ? to(t, `${logo(t)}<span class="nm"><small>Now at</small>${esc(t)}</span>`, ' class="gt"') : '<span class="gt">New team not confirmed</span>'}</div>`; }).join('')}</div>` : ''}</div>`;
}
let allMoves = false;
function moves() {
  const every = people().routes, R = allMoves || every.length < 12 ? every : every.slice(0, innerWidth < 700 ? 6 : 9); $('moves').hidden = !R.length; $('mvall').hidden = R.length === every.length; $('mvall').textContent = `Show all ${every.length} moves`; $('mvn').textContent = `From the last big finals to today. The transfer window closed on ${shut()}.`;
  $('mvs').innerHTML = R.map(([a, b, L]) => `<article class="mv" style="--a:${col(a)};--c:${col(b)}"><div class="mvt">${to(a, `${logo(a)}<span>${esc(a)}</span>`, ' class="mt"')}<svg viewBox="0 0 24 24" aria-label="to"><path d="M4 12h15M13 6l6 6-6 6"/></svg>${to(b, `${logo(b)}<span>${esc(b)}</span>`, ' class="mt"')}</div><p>${L.map(p => `<b>${esc(p)}</b>`).join('')}</p></article>`).join('');
}

/* ---------- teams ---------- */
const form = k => `<div class="form" role="img" aria-label="Finishes this season: ${season().map(t => place(t, k) ? th(place(t, k)) : 'not in final').join(', ')}">${season().map(t => { const p = place(t, k); return `<i class="${p === 1 ? 'w' : p && p < 4 ? 'p' : p ? '' : 'x'}" title="${esc(t.event)}">${p || '–'}</i>`; }).join('')}</div>`;
function teams() {
  const S = { titles: ['Most trophies', (a, b) => wins(b).length - wins(a).length || seconds(b).length - seconds(a).length || (rankOf(a) || 99) - (rankOf(b) || 99)], rank: ['India ranking', (a, b) => (rankOf(a) || 99) - (rankOf(b) || 99)], form: ['Best this season', (a, b) => avg(a) - avg(b)] };
  $('tsort').innerHTML = Object.entries(S).map(([k, v]) => `<button data-tsort="${k}" aria-pressed="${k === tsort}">${v[0]}</button>`).join('');
  const all = everyone(), L = [...all.keys()].sort(S[tsort][1]); $('more').hidden = showAll || L.length <= 12; $('more').textContent = `Show all ${L.length} teams`; $('grid').innerHTML = L.slice(0, showAll ? 99 : 12).map(k => { const n = all.get(k), w = wins(k), s = seconds(k).length, r = rankOf(k); return `<a class="tc" href="${teamUrl(k)}" style="--c:${col(n)}"><div class="t">${logo(n)}<span>${r ? '#' + r + ' India' : ''}</span></div><h3>${esc(n)}</h3><div class="cups">${w.length ? w.map(cup).join('') : `<span style="color:var(--soft)">${s ? `Runner-up ${s === 1 ? 'once' : s === 2 ? 'twice' : s + ' times'}` : 'No major title yet'}</span>`}</div>${best(k) < 99 ? form(k) : '<span style="color:var(--soft);font-size:15px">Not in a final this season</span>'}</a>`; }).join('');
  const P = D.players; $('pln').textContent = `Finishes in the ${P.event}, over ${P.matches} matches, with the team each player had then.`;
  $('pls').innerHTML = `<div class="pct">${P.rows.slice(0, 3).map((p, i) => pcard(p, i, true)).join('')}</div><div class="pcg">${P.rows.slice(3, 15).map((p, i) => pcard(p, i + 3)).join('')}</div>`;
}
const code = ev => (/^Google Play Arena/.test(ev) ? 'GPA' : ev.split(' ')[0]);
// Numbers that roll into place like a scoreboard. Screen readers get the plain value.
const reel = v => `<b class="od"><span class="sr">${esc(v)}</span><span aria-hidden="true">${[...String(v)].map(c => (/\d/.test(c) ? `<i style="--d:${c}"><em>${'01234567890123456789'.split('').join('<br>')}</em></i>` : `<u>${esc(c)}</u>`)).join('')}</span></b>`;
const nums = l => `<div class="nums">${l.map(([n, t, art = '']) => `<div>${reel(n)}<span>${t}</span>${art ? `<div class="na2" aria-hidden="true">${art}</div>` : ''}</div>`).join('')}</div>`;
// How a team earns its points: by fighting (finishes) or by surviving (placement), next to what was usual in the same finals.
// Only finals with a full split count, and one final is not enough to say anything.
function fights(k) {
  let f = 0, p = 0, usual = 0, n = 0, from = '9999';
  for (const t of D.tables) { const R = t.rows.filter(r => r.fin != null && r.pos != null && r.fin + r.pos), r = R.find(r => key(r.team) === k); if (!t.final || R.length < 8 || !r) continue; f += r.fin; p += r.pos; n++; usual += R.reduce((a, x) => a + x.fin / (x.fin + x.pos), 0) / R.length * (r.fin + r.pos); if (t.end < from) from = t.end; }
  if (n < 2) return null; const share = f / (f + p) * 100, norm = usual / (f + p) * 100, d = share - norm, maps = {};
  for (const r of D.rounds || []) { const x = r.rows.find(x => key(x.team) === k && x.by); if (x) for (const m of r.matches) { if (!m.map) continue; const y = maps[m.map] ||= { n: 0, sum: 0, all: 0 }; y.n++; y.sum += x.by[m.n - 1] || 0; y.all += r.rows.reduce((a, q) => a + (q.by?.[m.n - 1] || 0), 0) / r.rows.length; } }
  const best = Object.entries(maps).filter(m => m[1].n >= 6).map(([name, y]) => ({ name, n: y.n, avg: y.sum / y.n, up: (y.sum - y.all) / y.n })).sort((a, b) => b.up - a.up)[0];
  return { share: Math.round(share), norm: Math.round(norm), d, n, from, at: Math.max(6, Math.min(94, 50 + d * 5.5)), word: d >= 3 ? 'Fighters' : d <= -3 ? 'Survivors' : 'Balanced', best: best?.up >= 2 ? best : null };
}
function manner(k, n, T) {
  const s = fights(k); if (!s) return ''; const P = [...T].sort((a, b) => a[0].end.localeCompare(b[0].end)).slice(-8).map(x => Math.min(16, x[1])), mean = P.reduce((a, b) => a + b, 0) / P.length, sd = Math.sqrt(P.reduce((a, b) => a + (b - mean) ** 2, 0) / P.length), lo = Math.min(...P), hi = Math.max(...P);
  const say = s.word === 'Fighters' ? 'They earn more of their points by fighting than most teams do.' : s.word === 'Survivors' ? 'They earn more of their points by staying alive than most teams do.' : 'They mix fighting and staying alive about as much as most teams do.';
  return `<div class="wrap sec ply"><div class="head"><h2>How they play</h2><p>Worked out from ${s.n} finals since ${FULL[+s.from.slice(5, 7) - 1]} ${s.from.slice(0, 4)}.${s.n === 2 ? ' Two finals are only an early picture.' : ''}</p></div><div class="plg" style="--c:${col(n)}"><div class="plm"><h3>${s.word}</h3><p>${say}</p>
  <div class="pls" role="img" aria-label="${s.share}% of points from finishes, usual ${s.norm}%"><div class="plt"><s style="left:50%"></s><span style="--at:${s.at}%">${logo(n)}</span></div><div class="ple"><span>Survive</span><span>Usual</span><span>Fight</span></div></div>
  <p class="pln2"><b>${s.share}%</b> of their points come from finishes. In the same finals, <b>${s.norm}%</b> was usual.</p></div>
  ${P.length > 2 ? `<div class="plc"><h3>${sd < 3 ? 'Steady' : sd <= 5 ? 'Some ups and downs' : 'Up and down'}</h3><p>${lo === hi ? `${th(lo)} every time` : `Between ${th(lo)} and ${th(hi)}`} in the last ${P.length} finals.</p><div class="pld" aria-hidden="true">${P.map((p, i) => `<i style="--h:${(17 - p) / 16 * 100}%" class="${p === 1 ? 'w' : p <= 4 ? 'g' : ''}"><b>${p}</b></i>`).join('')}</div></div>` : ''}
  ${s.best ? `<div class="plc plb" style="background-image:linear-gradient(#071c3373,#071c33d9),url(${MAPART[s.best.name] || 'maps/erangel.webp'})"><h3>Best on ${esc(s.best.name)}</h3><p>${s.best.avg.toFixed(1)} points a match there, ${s.best.up.toFixed(1)} more than the average team, over ${s.best.n} matches.</p></div>` : ''}</div><p class="nd">This describes the team's results over time. A new squad may play differently.</p></div>`;
}
// Every final a team has played, from first place at the top to sixteenth at the bottom.
function road(T, c) {
  const L = [...T].sort((a, b) => a[0].end.localeCompare(b[0].end)).slice(-10), x = i => (i + .5) / L.length * 100, y = p => (Math.min(16, p) - 1) / 15 * 100;
  return `<div class="road" style="--c:${c}"><div class="rdp">${[1, 4, 8, 12, 16].map(p => `<i style="top:${y(p)}%"><span>${p}</span></i>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="${x(0)},100 ${L.map(([, p], i) => `${x(i)},${y(p)}`).join(' ')} ${x(L.length - 1)},100"/><polyline points="${L.map(([, p], i) => `${x(i)},${y(p)}`).join(' ')}"/></svg>${L.map(([t, p], i) => `<button class="${p === 1 ? 'w' : p < 4 ? 'p' : ''}" data-t="${D.tables.indexOf(t)}" data-to="points" style="left:${x(i)}%;top:${y(p)}%" aria-label="${th(p)} at ${esc(t.event)}, see the table">${p}</button>`).join('')}</div><div class="rdx">${L.map(([t]) => `<span title="${esc(t.event)}"><b>${esc(code(t.event))}</b>${M[+t.end.slice(5, 7) - 1]}<br>${t.end.slice(0, 4)}</span>`).join('')}</div></div>`;
}
const honoursOf = name => D.awards.flatMap(a => a.list.filter(x => x[1] === name).map(x => `${x[0]}, ${a.event}`));
const pcard = (p, i, top) => { const A = honoursOf(p.name); return `<article class="pc${top ? ' star' : ''}" style="--c:${col(p.team)}">${logo(p.team)}<div class="pcn"><span>#${i + 1}</span><h3>${esc(p.name)}</h3><a href="${teamUrl(key(p.team))}">${esc(p.team)}</a></div><div class="pcs"><div><b data-n="${num(p.fin)}">${num(p.fin)}</b><span>finishes</span></div><div><b>${num(p.share)}%</b><span>of the team</span></div><div><b>${num(p.best)}</b><span>best match</span></div></div>${path(p.name, p.team)}${top && A.length ? `<p>${A.map(esc).join('<br>')}</p>` : ''}<button class="btn" data-share="player:${i}" aria-label="Share a card of ${esc(p.name)}">Share card</button></article>`; };
function team(k) {
  const n = everyone().get(k); if (!n) return false;
  const w = wins(k), s = seconds(k), r = rankOf(k), T = D.tables.map(t => [t, place(t, k)]).filter(x => x[1]), me = mine && key(mine) === k, ch = info(n).channel, top = [...T].sort((a, b) => a[1] - b[1] || b[0].end.localeCompare(a[0].end)), a = avg(k);
  const pts = ([t, p]) => num(t.rows.find(x => key(x.team) === k).total);
  $('v-team').innerHTML = `<div class="th1" style="--c:${col(n)}">${logo(n).replace('class="lg"', 'class="lg ghost"')}<div class="wrap">${logo(n)}<div><h1>${esc(n)}</h1><p>${r ? `Ranked ${th(r)} in India with ${D.rankings.rows[r - 1].points.toLocaleString('en-IN')} points` : w.length ? `${w.length} major ${w.length === 1 ? 'title' : 'titles'}` : 'BGMI esports team'}.</p><div class="row"><button class="btn" data-pick="${esc(n)}">${me ? 'Unfollow' : 'Follow this team'}</button><button class="btn" data-share="team:${k}">Share picture</button>${ch ? `<a class="btn" href="https://www.youtube.com/channel/${esc(ch)}" target="_blank" rel="noopener">YouTube</a>` : ''}</div></div></div></div>
  <div class="wrap" style="--tc:${col(n)}">${nums([...(r ? [['#' + r, 'in India', `<div class="trk1"><i style="width:${Math.max(5, (D.rankings.rows.length + 1 - r) / D.rankings.rows.length * 100)}%"></i></div>`]] : []), ...(w.length ? [[w.length, w.length === 1 ? 'major title' : 'major titles', w.slice(-5).map(cup).join('')]] : []), [T.length, T.length === 1 ? 'final in our records' : 'finals in our records', [...T].sort((a, b) => a[0].end.localeCompare(b[0].end)).slice(-10).map(x => `<i class="fd${x[1] === 1 ? ' w' : x[1] <= 4 ? ' g' : ''}"></i>`).join('')], ...(top.length ? [[th(top[0][1]), 'best finish', `<div class="pod3">${[2, 1, 3].map(p => `<i class="p${p}${top[0][1] === p ? ' on' : ''}"></i>`).join('')}</div>`]] : []), ...(a < 99 ? [[a.toFixed(1), 'average this season', `<div class="trk1 dot"><i style="left:${(Math.min(16, a) - 1) / 15 * 100}%"></i></div>`]] : [])])}</div>
  ${w.length ? `<div class="cab tcab"><div class="wrap sec"><div class="head"><h2>Trophies</h2><p>Tap one to turn it in 3D.</p></div><div class="tsh">${[...w].reverse().map(h => `<div class="shelf"><div class="st n1">${cupb(h)}</div><b>${esc(h.event)}</b><span>${esc(h.place)}. Beat ${esc(h.runnerUp)}${h.points ? ` with ${h.points} points` : ''}</span><button class="btn" data-share="cup:${D.honours.indexOf(h)}" aria-label="Share the ${esc(h.event)} trophy">Share</button></div>`).join('')}</div></div></div>` : ''}
  ${alsoWon(k).length ? `<div class="wrap also"><h3 class="sub">${w.length ? 'Also won' : 'Other titles'}</h3>${alsoWon(k).map(x => `<div class="kv"><span>${esc(x.event)}${x.note ? `, ${esc(x.note)}` : ''}</span><b>${FULL[+x.end.slice(5, 7) - 1]} ${x.end.slice(0, 4)}</b></div>`).join('')}</div>` : ''}
  ${manner(k, n, T)}
  ${T.length ? `<div class="wrap sec"><div class="head"><h2>The road so far</h2><p>Where ${esc(n)} finished in each final. Tap a point for the table.</p></div>${road(T, col(n))}${w.length ? '' : `<h3 class="sub">Closest to a trophy</h3><div class="near">${top.slice(0, 3).map(x => `<button data-t="${D.tables.indexOf(x[0])}" data-to="points">${cup(x[0])}<span><b>${th(x[1])}</b>${esc(x[0].event)}<small>${pts(x)} points</small></span></button>`).join('')}</div>`}${s.length ? `<h3 class="sub">Runner-up</h3>${[...s].reverse().map(h => `<div class="kv"><span>${esc(h.event)}</span><b>Lost to ${esc(h.champion)}</b></div>`).join('')}` : ''}</div>` : ''}
  ${squad(n, k)}<div class="wrap" style="padding-bottom:60px"><a class="btn" href="/team/">All teams</a></div>`;
  moving($('v-team')); return true;
}

/* ---------- share pictures ---------- */
async function share(what) {
  if (what.startsWith('call:')) { const { p, v } = board[+what.slice(5)], t = info(p.team), { openShare } = await import('./share.js'); return openShare({ kind: 'call', team: { name: t.name, tag: t.tag, color: col(t.name), logo: t.logo }, link: location.origin + '/#predict', event: p.event, on: one(p.on), right: !!v?.right, end: v?.end && one(v.end) }); }
  const [kind, id] = what.split(':'), p = kind === 'player' && D.players.rows[id], h = kind === 'cup' && D.honours[id], k = h ? key(h.champion) : p ? key(p.team) : id, n = h ? h.champion : p ? p.team : everyone().get(k), t = info(n), s = season();
  const team = { name: t.name, tag: t.tag, color: col(n), logo: t.logo }, link = location.origin + teamUrl(p && people().now.get(p.name) && has(people().now.get(p.name)) ? key(people().now.get(p.name)) : k), at = p && whereNow(p.name, p.team);
  const { openShare } = await import('./share.js');
  openShare(p ? { kind, team, link, now: at.at === 'moved' ? at.t : '', name: p.name, at: +id + 1, event: D.players.event.replace(/ grand finals$/i, ''), stats: [[p.fin, 'finishes'], [p.share + '%', 'of the team'], [p.best, 'best match']], awards: honoursOf(p.name) } : h ? { kind, team, link, event: h.event, place: h.place, year: h.year, runnerUp: h.runnerUp, points: h.points } : { kind, team, link, rank: rankOf(k), wins: wins(k), season: s[0]?.end.slice(0, 4), form: s.map(x => ({ event: x.event, place: place(x, k) })) });
}

/* ---------- points ---------- */
const COLS = [['total', 'Total'], ['fin', 'Finishes'], ['pos', 'Placement'], ['w', 'Wins']], KIND = { world: 'World event', international: 'International', major: 'India major', open: 'India open' };
const nation = c => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch { return c; } };
const flag = c => /^[A-Z]{2}$/.test(c || '') ? `<img class="fl" src="https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/flags/4x3/${c.toLowerCase()}.svg" alt="${esc(nation(c))}" title="${esc(nation(c))}" loading="lazy">` : '';
const abroad = t => t.kind === 'world' || t.kind === 'international';
function points() {
  const all = D.tables, KS = ['All', 'India', 'International'], fits = t => kind === 'All' || abroad(t) === (kind === 'International'); if (!all[ti] || !fits(all[ti])) ti = Math.max(0, all.findIndex(fits));
  const T = all[ti], some = T.rows.some(r => r.fin != null), mx = Math.max(1, ...T.rows.map(r => r.total)), bonus = T.rows.some(r => r.bonus), full = T.rows.every(r => r.fin != null); if (!some) sort = 'total';
  $('knd').innerHTML = KS.map(k => `<button data-kind="${k}" aria-pressed="${k === kind}">${k}</button>`).join('');
  $('evt').innerHTML = all.map((t, i) => fits(t) ? `<button class="${abroad(t) ? 'intl' : ''}" data-t="${i}" aria-pressed="${i === ti}">${cup(t)}<span><b>${esc(t.event)}</b><small>${M[+t.end.slice(5, 7) - 1]} ${t.end.slice(0, 4)}</small><small>${t.final ? `${esc(t.rows[0].team)} won` : 'Live'}</small></span></button>` : '').join('');
  const best = new Map(); if (abroad(T)) T.rows.forEach((r, i) => { if (r.country && !best.has(r.country)) best.set(r.country, [r, r.rank || i + 1]); }); const home = T.rows.map((r, i) => [r, r.rank || i + 1]).filter(x => x[0].country === 'IN');
  $('phd').className = 'phd ' + (T.kind || ''); $('phd').innerHTML = `<div class="phc">${cupb(T)}</div><div><p class="tag">${KIND[T.kind] || 'Tournament'}</p><h2>${esc(T.event)}</h2><p>${esc(T.stage)}, ${T.final ? 'finished ' + one(T.end) : 'live standings'}${T.rows[0].m ? `, ${T.rows[0].m} matches` : ''}</p>${best.size > 1 ? `<div class="nat">${[...best].map(([c, [r, p]]) => `<span class="${c === 'IN' ? 'in' : ''}">${flag(c)}<b>${th(p)}</b></span>`).join('')}</div><p class="ind">${home.length ? `India: ${home.map(([r, p]) => `${esc(r.team)} ${th(p)}`).join(', ')}` : 'No Indian team reached this final'}</p>` : ''}</div>`;
  $('pod').innerHTML = [1, 0, 2].map(i => { const r = T.rows[i]; return r ? `<button data-go="${key(r.team)}" class="p${i + 1}" style="--c:${col(r.team)}">${i ? '' : cup(T)}${logo(r.team)}<b>${flag(r.country)} ${esc(r.team)}</b><span class="bx" style="height:${[168, 124, 98][i]}px"><span class="big">${num(r.total)}</span>${th(i + 1)}</span></button>` : ''; }).join('');
  $('srt').innerHTML = full ? COLS.filter(s => T.rows.some(r => r[s[0]] != null)).map(s => `<button data-s="${s[0]}" aria-pressed="${s[0] === sort}">${s[1]}</button>`).join('') : '';
  $('tab').innerHTML = `<div class="tb hd"><span></span><span>Team</span><span class="key">${some ? `<span><i style="background:#1487a0"></i>Finishes</span><span><i style="background:#ff7a5c"></i>Placement</span>${bonus ? '<span><i style="background:var(--gold)"></i>Bonus</span>' : ''}` : ''}</span><span class="r">Points</span><span class="r">${T.rows.some(r => r.w != null) ? 'Wins' : ''}</span></div>` + T.rows.map((r, i) => ({ r, i: r.rank || i + 1 })).sort((a, b) => num(b.r[sort]) - num(a.r[sort]) || a.i - b.i).map(({ r, i }) => `<div class="tb${mine && key(mine) === key(r.team) ? ' me' : ''}${abroad(T) && r.country === 'IN' ? ' ind' : ''}" style="--c:${col(r.team)}"><b>${i}</b>${tm(r.team, '', flag(r.country))}<span class="st2">${r.fin != null ? `<i class="f" style="width:${r.fin / mx * 100}%">${num(r.fin)}</i><i class="p" style="width:${r.pos / mx * 100}%">${num(r.pos)}</i>${r.bonus ? `<i class="b" style="width:${r.bonus / mx * 100}%">${r.bonus / mx > .08 ? num(r.bonus) : ''}</i>` : ''}` : `<i class="t" style="width:${r.total / mx * 100}%"></i>`}</span><span class="big">${num(r.total)}</span><span class="r">${r.w ?? ''}</span></div>`).join('');
  { const r = roundNow(rounds()); $('pnow').innerHTML = r && !over(r) ? `<a class="onair" href="/live/"><b>${esc(evName(r))}</b><span>${esc(r.name)} is being played. ${after(r)}, ${esc(ours(r.rows[0].team))} leads.</span><i class="btn">Live scores</i></a>` : ''; }
  $('old').innerHTML = T.final && D.squads && T.end < D.squads.asOf ? 'Teams are shown as they were at this final. Some players have moved since. <a href="/team/#moves">See who moved where</a>' : '';
  versus();
}
function versus() {
  const all = [...everyone()].filter(([k]) => best(k) < 99), ok = k => all.some(a => a[0] === k); if (!ok(vsA)) vsA = mine && ok(key(mine)) ? key(mine) : key(D.rankings.rows[0].team); if (!ok(vsB) || vsB === vsA) vsB = D.rankings.rows.map(r => key(r.team)).find(k => k !== vsA && ok(k));
  const name = k => all.find(a => a[0] === k)[1], pick = (id, v) => `<div>${logo(name(v))}<select id="${id}" aria-label="Choose a team">${all.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
  const S = season(), met = S.filter(t => place(t, vsA) && place(t, vsB)), ahead = (a, b) => met.filter(t => place(t, a) < place(t, b)).length, pts = k => D.rankings.rows[rankOf(k) - 1]?.points || 0;
  const row = (l, a, b, low) => { const m = Math.max(a, b, 1), w = v => low ? (v ? Math.min(...[a, b].filter(Boolean)) / v * 100 : 0) : v / m * 100; return `<div class="du"><div><b>${a || (low ? '–' : 0)}</b><i style="width:${w(a) * .72}%;background:${col(name(vsA))}"></i></div><span>${l}</span><div><b>${b || (low ? '–' : 0)}</b><i style="width:${w(b) * .72}%;background:${col(name(vsB))}"></i></div></div>`; };
  const a1 = +avg(vsA).toFixed(1), b1 = +avg(vsB).toFixed(1);
  $('vs').innerHTML = `<div class="two">${pick('va', vsA)}${pick('vb', vsB)}</div>${row('Major titles', wins(vsA).length, wins(vsB).length)}${row('Ranking points', pts(vsA), pts(vsB))}${row('Finished ahead', ahead(vsA, vsB), ahead(vsB, vsA))}${row('Average finish', a1, b1, true)}`;
}

/* ---------- schedule ---------- */
const gcal = e => { const f = s => s.replace(/-/g, ''), z = new Date((day(e.end) + 1) * 864e5).toISOString().slice(0, 10); return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: title(e), dates: f(e.start) + '/' + f(z), details: 'https://lobby16.com/schedule/', location: e.place || '' }); };
function schedule() {
  const t = today(), L = D.events.filter(e => state(e) !== 'over' && (game === 'All' || e.game === game)).sort((a, b) => a.start.localeCompare(b.start)), dated = e => e.start.length === 10;
  $('gm').innerHTML = ['All', 'BGMI', 'PUBG Mobile'].map(g => `<button data-gm="${g}" aria-pressed="${g === game}">${g}</button>`).join('');
  const cal = e => `<a class="btn" href="${esc(gcal(e))}" target="_blank" rel="noopener">Add to calendar</a>`, meta = e => [e.game, /announced/i.test(e.place) ? '' : e.place, e.teams ? e.teams + ' teams' : '', e.prize ? money(e) : ''].filter(Boolean).map(esc).join('  ·  ');
  const bet = e => (e.game === 'BGMI' && t < lockOn(e) ? '<a class="btn" href="/#predict">Pick a winner</a>' : '');
  const track = e => `<ol class="trk">${e.stages.map(s => `<li class="${s.end < t ? 'done' : s.start <= t ? 'now' : ''}"><span>${span(s.start, s.end)}</span><div><b>${esc(s.name)}</b>${s.teams ? `<i>${s.teams.toLocaleString('en-IN')} teams</i>` : ''}${s.note ? `<small>${esc(s.note)}</small>` : ''}</div></li>`).join('')}</ol>`;
  const now = L.filter(e => state(e) === 'on'), soon = L.filter(e => state(e) === 'next' && dated(e)), tba = L.filter(e => state(e) === 'next' && !dated(e));
  const months = new Map(); soon.forEach(e => { const k = e.start.slice(0, 7); months.set(k, [...(months.get(k) || []), e]); });
  $('evs').innerHTML = (now.length ? `<h3 class="mh now">Happening now</h3>${now.map(e => { const a = day(t) - day(e.start) + 1, n = day(e.end) - day(e.start) + 1; return `<article class="sn">${cupb({ event: title(e), place: e.place })}<div class="snh"><p class="tag ${onAir(e) ? 'live' : 'on'}">${onAir(e) ? 'Live now' : `Day ${a} of ${n}`}</p><h3>${esc(e.name)}</h3><p>${span(e.start, e.end)}</p><p>${meta(e)}</p><div class="prg"><i style="width:${Math.max(3, a / n * 100)}%"></i></div><div class="row">${e.watch ? '<a class="btn hot" href="/live/">Where to watch</a>' : ''}${bet(e)}${cal(e)}</div></div>${e.stages?.length ? track(e) : ''}</article>`; }).join('')}` : '')
    + [...months].map(([m, es]) => `<h3 class="mh">${FULL[+m.slice(5) - 1]} ${m.slice(0, 4)}</h3>${es.map(e => `<article class="sv${(e.tier || 4) === 1 ? ' top1' : ''}${e.game === 'BGMI' ? '' : ' m'}"><div class="dt"><b>${+e.start.slice(8)}</b><span>${M[+e.start.slice(5, 7) - 1]}</span><small>${e.start.slice(0, 4)}</small></div><div class="svb"><p class="tag">${(e.tier || 4) === 1 ? 'Major, s' : 'S'}tarts ${away(day(e.start) - day(t))}</p><h3>${esc(e.name)}</h3><p>${span(e.start, e.end)}</p><p>${meta(e)}</p>${e.stages?.length ? `<details${(e.tier || 4) === 1 ? ' open' : ''}><summary>All ${e.stages.length} stages</summary>${track(e)}</details>` : ''}<div class="row">${bet(e)}${cal(e)}</div></div>${(e.tier || 4) === 1 ? cupb({ event: title(e), place: e.place }) : ''}</article>`).join('')}`).join('')
    + (tba.length ? `<h3 class="mh">Later, exact dates to come</h3><div class="tba">${tba.map(e => `<div class="${e.game === 'BGMI' ? '' : 'm'}"><span>${one(e.start)}</span><b>${esc(e.name.replace(/ 20\d\d/, ''))}</b><small>${esc(/announced/i.test(e.place) ? 'Place to come' : e.place)}</small></div>`).join('')}</div>` : '') || '<p>Nothing announced for this game yet.</p>';
}

/* ---------- live centre: the points after each match, read by scripts/scores.mjs ---------- */
// The rounds of the tournament being played, newest first. A finished one stays for a few days.
const rounds = () => { const a = active(), t = today(), R = D.rounds || [], mine = a && R.filter(r => r.eventId === a.id); return mine?.length ? mine : a && D.stagePages && Object.values(D.stagePages).some(p => p.event === a.id) ? [] : R.filter(r => r.start <= t && day(t) - day(r.end) <= 4); };
const roundNow = R => { const t = today(); return R.find(r => r.start <= t && r.end >= t) || R[0]; }, ours = n => (everyone().has(key(n)) ? info(n).name : n), over = r => r.done >= r.of;
const evName = r => { const e = D.events.find(e => e.id === r.eventId); return e ? full(e) : ''; }, after = r => (over(r) ? `All ${r.of} matches played` : `After match ${r.done} of ${r.of}`);
const MAPART = { Erangel: 'maps/erangel.webp', Miramar: 'maps/miramar.webp', Rondo: 'maps/rondo.webp' };
function strip() {
  const r = roundNow(rounds()); if (!r) return ''; const m = r.matches.at(-1), L = lives()[0], me = mine && r.rows.find(x => key(x.team) === key(mine)), top = r.rows.slice(0, 5);
  return `<div class="wrap"><section class="lvp" aria-label="Live scores"><div class="lvh"><p class="tag ${L ? 'live' : 'on'}">${L ? 'Live now' : after(r)}</p><h2>${esc(r.name)}</h2><p>${esc(evName(r))}${L ? `. ${after(r)}` : ''}</p>${m ? `<p class="lvw">${logo(ours(m.team))}<span><b>${esc(ours(m.team))}</b> won match ${m.n}${m.map ? ` on ${esc(m.map)}` : ''} with ${m.fin} finishes</span></p>` : ''}<div class="row"><a class="btn hot" href="/live/">${L ? 'Watch and follow' : 'All the scores'}</a></div></div><ol class="lvt">${[...top.map((x, i) => [x, i]), ...(me && !top.includes(me) ? [[me, r.rows.indexOf(me)]] : [])].map(([x, i]) => `<li class="${me === x ? 'me' : ''}" style="--c:${col(x.team)}"><i>${x.rank || i + 1}</i>${logo(x.team)}<b>${esc(ours(x.team))}</b><span>${x.total}</span></li>`).join('')}</ol><p class="lvc">Points from <a href="${url(r.url)}" target="_blank" rel="noopener">Zone Standings</a></p></section></div>`;
}
function centre() {
  const box = $('lc'), R = rounds(), r = R.find(x => x.slug === rsel) || roundNow(R), a = active(), tv = document.querySelector('.tv');
  if (!$('scr').querySelector('iframe')) { if (r && !lives().length) box.after(tv); else box.before(tv); } // the player leads only when there is something to watch
  if (!r) { box.innerHTML = a && D.stagePages && Object.values(D.stagePages).some(p => p.event === a.id) ? `<div class="lcw"><b>${esc(full(a))}</b><p>The points table appears here by itself after the first match.</p></div>` : ''; return; }
  const t = today(), playing = r.start <= t && r.end >= t && !over(r), cuts = [r.up && `Top ${r.up.n} go to ${r.up.to}`, r.down && `Bottom ${r.down.n} drop to ${r.down.to}`].filter(Boolean), line = r.up?.n || (r.down ? r.rows.length - r.down.n : 0), wide = r.rows.every(x => x.by), hot = Math.max(1, ...r.rows.flatMap(x => x.by || [0]));
  const left = box.querySelector('.hm')?.scrollLeft || 0;
  box.innerHTML = `<div class="lch"><div><p class="tag ${lives().length && playing ? 'live' : 'on'}">${playing ? (lives().length ? 'Live now' : `Day ${day(t) - day(r.start) + 1} of ${day(r.end) - day(r.start) + 1}`) : over(r) ? 'Finished' : 'Latest scores'}</p><h2>${esc(r.name)}</h2><p>${esc(evName(r))}, ${span(r.start, r.end)}</p></div>${R.length > 1 ? `<div class="chips" role="group" aria-label="Choose a stage">${[...R].reverse().map(x => `<button data-round="${esc(x.slug)}" aria-pressed="${x === r}">${esc(x.name)}</button>`).join('')}</div>` : ''}</div>
<div class="tks2" role="img" aria-label="${after(r)}">${Array.from({ length: Math.min(60, r.of) }, (_, i) => `<i class="${i < r.done ? 'done' : ''}"></i>`).join('')}</div><p class="lca"><b>${after(r)}</b>${playing ? '. We look for new points every 10 minutes.' : ''}</p>
<div class="lcg"><div class="lcs"><div class="ls hd"><span></span><span>Team</span><span>Wins</span><span>Place</span><span>Finishes</span><span>Points</span></div>${r.rows.map((x, i) => `<div class="ls${mine && key(mine) === key(x.team) ? ' me' : ''}" style="--c:${col(x.team)}"><span class="rkk">${x.rank || i + 1}${x.mv ? `<small class="${x.mv > 0 ? 'u' : 'd'}" aria-label="${x.mv > 0 ? 'up' : 'down'} ${Math.abs(x.mv)}">${x.mv > 0 ? '▲' : '▼'}${Math.abs(x.mv)}</small>` : ''}</span>${tm(ours(x.team))}<span>${x.w || '–'}</span><span>${x.pos}</span><span>${x.fin}</span><b>${x.total}</b></div>${i + 1 === line && cuts.length ? `<p class="cut">${cuts.map(esc).join('. ')}</p>` : ''}`).join('')}</div>
<div class="lcm"><h3>Match by match</h3><div class="lcl">${[...r.matches].reverse().map((m, i) => `<article class="mtc"><span class="mta" style="background-image:url(${MAPART[m.map] || 'maps/erangel.webp'})"><b>${m.n}</b></span><div><p>${esc(m.map || 'Map to come')}${m.day ? `, day ${m.day}` : ''}</p><h4>${logo(ours(m.team))}${esc(ours(m.team))}</h4><small>${m.fin} finishes${m.mvp ? `. Best player: ${esc(m.mvp)}, ${m.mf}` : ''}</small></div></article>`).join('')}</div></div></div>
${wide ? `<h3 class="sub">Points in every match</h3><div class="hm" tabindex="0" role="region" aria-label="Points in every match"><table><thead><tr><th>Team</th>${r.rows[0].by.map((_, i) => `<th>${i + 1}</th>`).join('')}<th>Total</th></tr></thead><tbody>${r.rows.map(x => `<tr${mine && key(mine) === key(x.team) ? ' class="me"' : ''}><th scope="row">${logo(x.team)}<span>${esc(ours(x.team).replace(/ (Esports|Gaming)( Titans)?$/, '$2'))}</span></th>${x.by.map((n, i) => `<td${r.matches.find(m => m.n === i + 1)?.team === x.team ? ' class="ww" title="Won the match"' : ''} style="--h:${(n / hot).toFixed(2)}">${n}</td>`).join('')}<td class="tt">${x.total}</td></tr>`).join('')}</tbody></table></div><p class="hmk"><i></i>Winner of the match</p>` : ''}
<p class="nd">Points from <a href="${url(r.url)}" target="_blank" rel="noopener">Zone Standings</a>, entered from the broadcast after each match. The organiser's own result always counts.</p>`;
  const hm = box.querySelector('.hm'); if (hm) hm.scrollLeft = left;
}

/* ---------- news: headlines that lead to the sites that wrote them ---------- */
const TOPICS = { Transfers: /\b(transfers?|signs?|signed|joins?|joined|leaves?|roster|line-?ups?|benched|part(s|ed)? ways|retire\w*|steps? down|new (coach|player)|free agent)\b/i, 'Hot topics': /\b(ban\w*|withdr\w*|pull\w* out|disqualif\w*|ringing|hack\w*|cheat\w*|controvers\w*|penal\w*|fine[ds]?|suspend\w*|cancel\w*|delay\w*|no action|respond\w*|slams?|calls? out|dispute\w*|decision)\b/i, Results: /\b(points table|standings|winners?|wins?|won|champions?|crowned|results?|on top|leads?|recap|review|ruled|finals: )\b/i, Tournaments: /\b(bgis|bmps|bmsd|bgms|bmic|pmgc|pmwc|pmgo|cegc|championship|tournament|schedule|format|prize pool|register|registration|calendar|preview|qualif\w*)\b/i };
const topicOf = n => Object.entries(TOPICS).find(([, re]) => re.test(n.title))?.[0] || 'Game';
const TINT = { Transfers: '#7a4fe0', 'Hot topics': '#e2401f', Results: '#0f8f62', Tournaments: '#1571d6', Game: '#0c8fa3' };
// Pictures of the stories belong to their sites, so a card shows the teams or the trophy named in the headline instead.
const artFor = n => { const T = [...new Map([...D.rankings.rows, ...(D.rounds || []).flatMap(r => r.rows)].map(r => [key(r.team), info(r.team)])).values()].filter(t => { const c = t.name.replace(/\b(Team|Esports|Gaming|Official)\b/g, '').trim(); return c.length > 1 && new RegExp(`\\b${c.replace(/[^\w ]/g, '.')}\\b`).test(n.title); }).slice(0, 3); if (T.length) return `<span class="nl">${T.map(t => logo(t.name)).join('')}</span>`; const s = Object.keys(CUPS).find(s => n.title.includes(s)); return s ? cup({ event: s + ' ' }) : `<i class="ni">${{ Transfers: '⇄', 'Hot topics': '!', Results: '#1', Tournaments: '16', Game: '▶' }[topicOf(n)]}</i>`; };
function newsPage() {
  const has = ['All', ...Object.keys(TOPICS), 'Game'].filter(k => k === 'All' || D.news.some(n => topicOf(n) === k)); if (!has.includes(topic)) topic = 'All';
  $('ntop').innerHTML = has.map(k => `<button data-topic="${k}" aria-pressed="${k === topic}">${k}</button>`).join('');
  $('nws').innerHTML = D.news.filter(n => topic === 'All' || topicOf(n) === topic).map((n, i) => { const k = topicOf(n); return `<a class="nc${i ? '' : ' ld'}" style="--c:${TINT[k]}" href="${url(n.url)}" target="_blank" rel="noopener"><div class="na">${artFor(n)}<b>${k}</b></div><div class="nb"><h3>${esc(n.title)}</h3>${n.about ? `<p>${esc(n.about)}</p>` : ''}<small>Read on <b>${esc(n.source)}</b>, ${ago(n.at)}</small></div></a>`; }).join('') || '<p>No headlines yet.</p>';
}

/* ---------- watch ---------- */
const emb = c => c.video ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(c.video)}?autoplay=1` : c.platform === 'Kick' ? `https://player.kick.com/${encodeURIComponent(c.id)}?autoplay=true` : `https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(c.id)}`;
const play = () => { $('scr').innerHTML = `<iframe src="${esc(emb(playing))}" allow="autoplay;fullscreen;picture-in-picture" allowfullscreen title="${esc(playing.name)}"></iframe>`; };
function watch() {
  const L = lives(), e = active()?.watch?.id ? active() : D.events.find(e => state(e) !== 'over' && e.watch?.id), v = D.videos[0], open = $('scr').querySelector('iframe');
  if (!playing || (playing.auto && !open)) playing = L[0] ? { ...L[0], name: L[0].channel, auto: true } : { idle: true, auto: true, name: e ? e.name : 'Nothing live right now', title: e ? mood(e) : '', platform: e?.watch.platform, url: e?.watch.url };
  // With nothing on air there is no play button to press in vain: the newest video is offered instead.
  if (!open) $('scr').innerHTML = playing.idle ? `<div class="idle"><b>Nothing live right now</b><p>This turns into the live player by itself when a match starts.</p>${v ? `<button class="btn" data-video="${esc(v.id)}" data-title="${esc(v.title)}" data-by="${esc(v.channel)}">Play the newest video</button>` : ''}</div>` : `<button class="btn hot" id="play">Watch ${esc(playing.name)} live</button>`;
  $('winfo').innerHTML = `<h3>${esc(playing.name)}</h3><p>${esc(playing.title || playing.note || '')}</p>${playing.viewers ? `<b>${num(playing.viewers).toLocaleString('en-IN')} watching</b>` : ''}${playing.url ? `<a class="btn" href="${url(playing.url)}" target="_blank" rel="noopener">Open in ${esc(playing.platform || 'YouTube')}</a>` : ''}${playing.platform === 'Kick' && open ? '<button class="btn" id="again">Reload player</button>' : ''}`;
  $('chs').innerHTML = D.channels.map((c, i) => { const l = L.find(s => s.id === c.id), u = D.streams.find(s => !s.live && s.channel === c.name); return `<div class="ch${l ? ' lv' : ''}"><div><b>${esc(c.name)}</b><span>${c.platform === 'YouTube' ? YT + ' ' : ''}${esc(c.platform)}. ${esc(c.note || c.game)}</span>${l ? `<br><span class="on">Live: ${esc(l.title)}</span>` : u ? `<br>Next: ${esc(u.title)}, ${new Date(u.at).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}` : ''}</div>${l ? `<button class="btn hot" data-ch="${i}">Watch here</button>` : '<span class="off">Not live</span>'}<a class="btn" href="${url(c.url)}" target="_blank" rel="noopener">${esc(c.platform)}</a></div>`; }).join('');
}
function foot() {
  const down = D.sources.filter(s => s.status === 'error').map(s => s.name), lp = D.events.some(e => e.page) || D.sources.some(s => s.name === 'Liquipedia' && s.status !== 'waiting') || D.rankings.source === 'Liquipedia';
  $('src').innerHTML = `<p>Updated ${esc(new Date(D.checkedAt).toLocaleString('en-IN', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }))}.${down.length ? ` ${esc(down.join(' and '))} ${down.length > 1 ? 'are' : 'is'} not responding, showing earlier data.` : ''}</p>${D.tables.some(t => t.source === 'Wikipedia') ? '<p style="margin-top:8px">World championship results from <a href="https://en.wikipedia.org/wiki/PUBG_Mobile_Global_Championship_2026">Wikipedia</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>' : ''}${lp ? '<p style="margin-top:8px">' + (D.events.some(e => e.page) ? 'Tournament data' : 'India ranking') + ' from <a href="https://liquipedia.net/pubgmobile/BGMI_Esports/KIE_Global_Leaderboard">Liquipedia</a>, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</p>' : ''}`;
}

/* ---------- 3D island ---------- */
const isNight = () => (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light')) === 'dark';
function flags() { mapBar(); const l = D.rankings.rows.slice(0, 16); $('pins').innerHTML = l.map((r, i) => `<button class="pin" data-pin="${i}" style="--c:${col(r.team)}" aria-pressed="false" aria-label="${esc(r.team)}">${logo(r.team)}</button>`).join(''); isle?.setPalette(l.map(r => col(r.team))); place3d(); }
// Without 3D (some older phones) the same flags sit on the flat picture of the map.
const SPOTS = [[0.475,0.54],[0.27,0.255],[0.67,0.34],[0.53,0.835],[0.565,0.42],[0.73,0.6],[0.45,0.145],[0.26,0.655],[0.63,0.655],[0.19,0.47],[0.83,0.4],[0.49,0.36],[0.6358,0.5323],[0.6226,0.7872],[0.8422,0.2874],[0.2042,0.1669]];
const flatAt = (u, v) => { const f = $('flat'), s = f.offsetWidth; return { x: f.offsetLeft + u * s, y: f.offsetTop + v * s, z: 1 - v / 1e2 }; };
function place3d() { $('pins').querySelectorAll('.pin').forEach((b, i) => { const s = (isle?.spots || flatSpots)[i]; if (!s) return b.remove(); const p = isle ? isle.project(s[0], s[1]) : flatAt(s[0], s[1]); b.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`; b.style.zIndex = Math.round((1 - p.z) * 1e5) % 800; }); }
let flatSpots = SPOTS;
function mapBar() { $('maps').innerHTML = Object.entries(MAPS).map(([k, [n, when]]) => `<button data-map="${k}" aria-pressed="${k === map}"><b>${n}</b><span>${when}</span></button>`).join(''); }
async function goMap(k, byHand) {
  if (byHand) { clearInterval(mapTimer); mapTimer = 0; } if (k === map) return; const was = map; map = k; mapBar(); pin(null); if (byHand) $('maps').querySelector(`[data-map=${k}]`).focus({ preventScroll: true });
  try {
    if (isle) await isle.show(k);
    else { let s = SPOTS; if (k !== 'erangel') { const j = await fetch(`maps/${k}.json`).then(r => r.json()); s = [...j.towns]; for (const [u, v] of j.trees) { if (s.length >= 16) break; if (s.every(a => Math.hypot(a[0] - u, a[1] - v) > .1)) s.push([u, v]); } } if (map !== k) return; flatSpots = s; $('flat').style.backgroundImage = k === 'erangel' ? '' : `url(maps/${k}.webp)`; place3d(); }
    if (map !== k) return; $('isle').closest('.hero').dataset.map = k; if (lastZone) ring(lastZone);
  } catch (e) { console.warn('This map could not be loaded', e); if (map === k) { map = was; mapBar(); } }
}
// Shows the next map by itself until the visitor picks one. Never for people who prefer less motion or save data.
function tour() { if (calm || navigator.connection?.saveData || mapTimer != null) return; mapTimer = setInterval(() => { const b = $('isle').getBoundingClientRect(); if (document.hidden || !$('tip').hidden || !b.height || b.bottom < 80 || b.top > innerHeight - 80 || $('maps').matches(':focus-within')) return; goMap({ erangel: 'miramar', miramar: 'rondo', rondo: 'erangel' }[map]); }, 15000); }
function pin(i) { const b = [...$('pins').children], on = b[i]?.getAttribute('aria-pressed') === 'true'; b.forEach((x, j) => x.setAttribute('aria-pressed', j === i && !on)); if (i == null || on || !b[i]) { isle?.focus(null); $('tip').hidden = true; return; } const n = D.rankings.rows[i].team, w = wins(key(n)).length; isle?.focus(isle.spots[i]); isle?.airdrop(isle.spots[i], col(n)); $('tip').hidden = false; $('tip').innerHTML = `${tm(n, `#${i + 1} in India, ${w} ${w === 1 ? 'title' : 'titles'}`)}<a class="btn" href="${teamUrl(key(n))}">Open</a>`; }
let island; // built the first time the home page is shown, never for other pages
async function start3d() { if (island) return; island = true; try { const { createIsland } = await import('./scene.js'); isle = await createIsland($('gl'), { still: calm, night: isNight(), onFrame: place3d }); $('isle').classList.add('on'); flags(); if (map !== 'erangel') isle.show(map); if (lastZone) ring(lastZone); tour(); if (stage >= 0) setStage(stage); $('gl').addEventListener('click', () => { if (!isle.wasDragged()) pin(null); }); } catch (e) { console.warn('3D is not available here, showing the picture instead', e); } }
function theme() { const n = isNight(); document.documentElement.toggleAttribute('data-night', n); isle?.setNight(n); document.querySelector('meta[name=theme-color]').content = n ? '#0f2433' : '#ffffff'; }

/* ---------- predictions ---------- */
// A pick lives only on the visitor's own device. It locks on the day the last stage begins, and is checked against the final table.
const finale = e => (e.stages || []).filter(s => !s.side && s.start.length === 10).sort((a, b) => a.start.localeCompare(b.start)).slice(1).at(-1), lockOn = e => finale(e)?.start || e.start;
const verdict = (p, D) => {
  const t = D.tables.find(t => t.final && ((p.id && t.eventId === p.id) || t.event === p.event)), won = t?.rows[0].team || D.honours.find(h => h.event === p.event)?.champion; if (!won) return null;
  const i = t ? t.rows.findIndex(r => key(r.team) === key(p.team)) : -1; return { won, right: key(won) === key(p.team), place: i < 0 ? 0 : t.rows[i].rank || i + 1, end: t?.end };
};
let kept = '[]', ballot, board = [];
const called = () => { try { const v = JSON.parse(mem.get('l16-calls') ?? kept); return Array.isArray(v) ? v.filter(p => p?.event && p.team && p.on) : []; } catch { return []; } };
const keepCalls = L => { kept = JSON.stringify(L); mem.set('l16-calls', kept); };
const full = e => (/\d{4}/.test(title(e)) ? title(e) : e.name), isFor = (p, e) => p.id === e.id || p.event === full(e);
function calls() {
  const t = today(), P = called(), used = new Set();
  const now = D.events.filter(e => e.game === 'BGMI' && e.start.length === 10 && e.end.length === 10 && state(e) !== 'over').sort((a, b) => lockOn(a).localeCompare(lockOn(b))).map(e => { const p = P.find(p => isFor(p, e)); used.add(p); return { e, p, v: p && verdict(p, D), shut: t >= lockOn(e) }; }).filter(x => x.p || !x.shut).slice(0, 4);
  const done = P.filter(p => !used.has(p)).reverse().map(p => ({ p, v: verdict(p, D), shut: true })), settled = P.map(p => verdict(p, D)).filter(Boolean), right = settled.filter(v => v.right).length;
  board = [...now, ...done.slice(0, 4)]; $('predict').hidden = !board.length;
  $('pn').textContent = settled.length ? `You called ${right} of ${settled.length} right so far.` : 'Call it before the final, then share it. Just for fun, and only on this device.';
  $('calls').innerHTML = board.map(({ e, p, v, shut }, i) => {
    const ev = e ? full(e) : p.event, art = `<div class="tks">${cup({ event: ev })}</div>`, f = e && finale(e), until = e && `${one(lockOn(e))}, when ${f ? 'the ' + esc(f.name.replace(/^the /i, '')) : 'it'} ${/s$/i.test(f?.name || '') ? 'begin' : 'begins'}`;
    if (!p) return `<article class="tk">${art}<div class="tkb"><h3>${esc(ev)}</h3><p>Picks close on ${until}.</p><div class="tkf" aria-hidden="true">${choices(e).slice(0, 5).map(logo).join('')}</div><button class="btn hot" data-call="${i}" aria-label="Pick a winner for ${esc(ev)}">Pick a winner</button></div></article>`;
    const n = info(p.team).name, note = v ? (v.right ? `You picked them on ${one(p.on)}.` : `${esc(v.won)} won it.${v.place ? ` Your pick finished ${th(v.place)}.` : ''}`) : shut ? 'Your pick is locked in. The result shows here after the final.' : `You can change it until ${until}.`;
    return `<article class="tk has${v ? (v.right ? ' yes' : ' no') : ''}" style="--c:${col(n)}">${art}<div class="tkb"><h3>${esc(ev)}</h3><div class="tkt">${logo(n)}<b>${esc(n)}</b></div><p>${note}</p>${v && !v.right ? '' : `<div class="row"><button class="btn" data-share="call:${i}">Share ${v ? 'it' : 'my pick'}</button>${shut ? '' : `<button class="btn" data-call="${i}" aria-label="Change your pick for ${esc(ev)}">Change</button>`}</div>`}<span class="stamp">${v ? (v.right ? 'Called it!' : 'Not this time') : 'My pick'}</span></div></article>`;
  }).join('');
}
// The followed team comes first, then the ranking, then everybody else. Once a table is running, only the teams in it are offered.
function choices(e) {
  const live = D.tables.find(t => !t.final && (t.eventId === e.id || t.event === full(e))), m = new Map(), put = n => { if (!m.has(key(n))) m.set(key(n), info(n).name); }; if (live) live.rows.forEach(r => put(r.team));
  else { if (mine) put(mine); D.rankings.rows.forEach(r => put(r.team)); const abroadOnly = new Set(D.tables.flatMap(t => t.rows.filter(r => r.country && r.country !== 'IN').map(r => key(r.team)))); [...everyone()].filter(([k]) => !abroadOnly.has(k)).map(a => a[1]).sort((a, b) => a.localeCompare(b)).forEach(put); } return [...m.values()];
}
function vote(i, more) {
  const x = board[i]; if (!x?.e) return; const { e, p } = x, L = choices(e), few = more || L.length <= 20 ? L : L.slice(0, 16);
  if (!ballot) { ballot = document.createElement('dialog'); ballot.className = 'fnd bal'; ballot.setAttribute('aria-labelledby', 'balh'); document.body.append(ballot);
    ballot.addEventListener('click', ev => { const b = ev.target.closest('button'), d = b?.dataset; if (ev.target === ballot || d?.shut != null) return ballot.close(); if (!b) return; if (d.more != null) { vote(ballot.at, true); ballot.querySelectorAll('[data-who]')[16]?.focus(); } else if (d.who != null) choose(ballot.e, d.who); }); }
  ballot.e = e; ballot.at = i;
  ballot.innerHTML = `<div class="balt"><h2 id="balh">Who wins ${esc(full(e))}?</h2><button type="button" class="btn" data-shut>Close</button></div><div class="balb"><p>Not every team here may be playing. Pick with your heart.</p><div class="who">${few.map(n => `<button type="button" data-who="${esc(n)}" style="--c:${col(n)}" aria-pressed="${!!p && key(p.team) === key(n)}">${logo(n)}<b>${esc(n)}</b></button>`).join('')}</div><div class="row">${few.length < L.length ? `<button type="button" class="btn" data-more>Show all ${L.length} teams</button>` : ''}${p ? '<button type="button" class="btn" data-who="">Remove my pick</button>' : ''}</div></div>`;
  if (!ballot.open) ballot.showModal();
}
function choose(e, team) {
  ballot.close(); if (today() >= lockOn(e)) return calls();
  const L = called(), old = L.find(p => isFor(p, e)), rest = L.filter(p => p !== old);
  keepCalls(team ? [...rest, old && key(old.team) === key(team) ? old : { id: e.id, event: full(e), team, on: today() }] : rest); calls();
  const i = board.findIndex(x => x.e === e), a = $('calls').children[i]; if (!a) return; if (team) a.classList.add('new'); a.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); a.querySelector('.btn')?.focus({ preventScroll: true });
}

/* ---------- search ---------- */
// Everything is matched on the visitor's own device; what people type is never sent anywhere.
const LONG = { BGIS: 'Battlegrounds Mobile India Series', BMPS: 'Battlegrounds Mobile India Pro Series', BGMS: 'BGMI Masters Series', BMSD: 'Battlegrounds Mobile India Showdown', BMIC: 'Battlegrounds Mobile India International Cup', PMGC: 'PUBG Mobile Global Championship world championship', PMWC: 'PUBG Mobile World Cup', CEGC: 'Chennai Esports Global Championship Skyesports', GPA: 'Google Play Arena' };
const low = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), tight = s => low(s).replace(/[^a-z0-9]/g, '');
function things() {
  const L = [], add = (type, name, sub, more, pic, go, w) => L.push({ type, name, sub, pic, go, w, a: tight(name), words: low(`${name} ${more}`).split(/[^a-z0-9]+/).filter(Boolean), all: tight(`${name} ${more}`) });
  for (const [k, n] of everyone()) { const r = rankOf(k), t = wins(k).length; add('Teams', n, [r ? `#${r} in India` : '', t ? `${t} major ${t > 1 ? 'titles' : 'title'}` : ''].filter(Boolean).join(', ') || 'Team page', info(n).tag, logo(n), { to: teamUrl(k) }, r ? 40 - r : t * 4); }
  const seen = new Set(), at = D.rosters.event, { now, prev, then } = people();
  for (const [p, n] of now) { const went = (D.careers?.players[p] || []).map(x => x[0]), home = [n, prev(p), ...went.slice().reverse()].find(x => x && has(x)); if (!home) continue; const f = then.get(p), b = prev(p), i = D.players.rows.findIndex(x => x.name === p); seen.add(p); add('Players', p, `${n} now${f && key(f) !== key(n) ? `, ${f} at ${at}` : b && key(b) !== key(n) ? `, before that ${b}` : ''}`, n, logo(n), { to: teamUrl(key(home)), player: p }, i < 0 ? 1 : 25 - i); L.at(-1).past = tight(went.join(' ')); }
  for (const [n, squad] of Object.entries(D.rosters.teams)) for (const p of squad) { if (seen.has(p)) continue; const i = D.players.rows.findIndex(x => x.name === p && key(x.team) === key(n)); seen.add(p); add('Players', p, `${n} at ${at}, new team not confirmed`, n, logo(n), { to: teamUrl(key(n)), player: p }, i < 0 ? 0 : 25 - i); }
  for (const a of D.awards) for (const [what, p, n] of a.list) if (!seen.has(p) && everyone().has(key(n))) { seen.add(p); add('Players', p, `${what}, ${a.event}`, n, logo(n), { to: teamUrl(key(n)) }, 3); }
  D.tables.forEach((t, i) => add('Tournaments', t.event, `${t.final ? `${t.rows[0].team} won` : 'Live table'}, ${one(t.end)}`, `${LONG[code(t.event)] || ''} points table winner results`, cup(t), { to: '/points/', table: i }, 20 - i));
  for (const e of D.events) if (state(e) !== 'over') add('Tournaments', /\d{4}/.test(e.short || '') ? e.short : e.name, `${state(e) === 'on' ? (onAir(e) ? 'Live now' : 'Playing now') : 'Starts'} ${state(e) === 'on' ? '' : one(e.start)}`.trim(), `${e.name} ${LONG[code(e.short || e.name)] || ''} schedule dates registration upcoming`, cup({ event: title(e) }), { to: '/schedule/' }, state(e) === 'on' ? 40 : (e.tier || 4) === 1 ? 24 : 6);
  for (const s of new Set(D.honours.map(h => code(h.event)))) add('Tournaments', `${s} winners`, 'Every champion, and the trophy in 3D', `${LONG[s] || ''} winners list champions trophy history`, cup({ event: s + ' ' }), { cup: s + ' ' }, 2);
  if (people().routes.length) add('Guide', 'Who moved where', 'Transfers since the last big finals', 'transfers transfer window roster changes new squad lineup shuffle', '<span class="lg" style="--c:#ff5a3c" aria-hidden="true">⇄</span>', { to: '/team/#moves' }, 0);
  add('Guide', 'Live scores', 'The points after each match', `live score points table today standings match result watch stream ${rounds().map(r => `${evName(r)} ${r.name}`).join(' ')}`, '<span class="lg" style="--c:#ff5a3c" aria-hidden="true">●</span>', { to: '/live/' }, 1);
  add('Guide', 'BGMI news', 'Headlines from other sites', 'news headlines stories updates hot topics', '<span class="lg" style="--c:#1571d6" aria-hidden="true">N</span>', { to: '/news/' }, 0);
  add('Guide', 'India rankings', 'Top teams and players by KIE points', 'kie ranking rankings rating ratings top 10 best player team krafton points', '<span class="lg" style="--c:#1487a0" aria-hidden="true">#1</span>', { page: '/rankings/' }, 0);
  add('Guide', 'Quick answers', 'Winners, dates, trophies and rules', 'questions answers faq who won when which how many', '<span class="lg" style="--c:#1487a0" aria-hidden="true">?!</span>', { page: '/answers/' }, 0);
  add('Guide', 'How points work', 'In English and Hindi', 'points system scoring rules placement finish smash rule tie guide help hindi', '<span class="lg" style="--c:#1487a0" aria-hidden="true">?</span>', { page: '/guide/' }, 0);
  return L;
}
// How far apart two words are, stopping early: one slip is fine in a short word, two in a long one.
function slips(a, b, max) { if (Math.abs(a.length - b.length) > max) return 9; let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1); } if (Math.min(...c) > max) return 9; pp = p; p = c; } return p[b.length]; }
function seek(q, L) {
  const t = tight(q), Q = low(q).split(/[^a-z0-9]+/).filter(Boolean); if (!t) return [];
  const score = x => {
    if (x.a === t) return 1000; if (x.a.startsWith(t)) return 800; if (x.words.some(w => w === t)) return 700;
    if (Q.every(w => x.words.some(y => y.startsWith(w)))) return 600 + (tight(x.name).includes(Q[0]) ? 40 : 0); if (t.length > 2 && x.a.includes(t)) return 450; if (t.length > 3 && x.all.includes(t)) return 300;
    if (t.length > 2 && x.past?.includes(t)) return 250; if (t.length < 4) return 0; const m = w => (w.length > 6 ? 2 : w.length > 3 ? 1 : 0), near = (w, y) => (y.startsWith(w) ? 0 : slips(w, y, m(w)));
    const whole = slips(t, x.a, m(t)); if (whole < 9 && whole <= m(t)) return 240 - whole * 30; const d = Q.map(w => Math.min(...x.words.map(y => near(w, y)))); return d.every((n, i) => n <= m(Q[i])) ? 200 - d.reduce((a, b) => a + b, 0) * 30 : 0;
  };
  const all = L.map(x => [x, score(x)]).filter(r => r[1]).sort((a, b) => b[1] + b[0].w - a[1] - a[0].w), top = all[0]?.[1] || 0;
  return all.filter(r => top < 300 || r[1] >= 300).map(r => r[0]);
}
let finder, found = [], spot = -1;
function find() {
  if (!D) return;
  if (!finder) {
    finder = document.createElement('dialog'); finder.className = 'fnd'; finder.setAttribute('aria-label', 'Search');
    finder.innerHTML = `<form><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21"/></svg><input type="search" placeholder="Team, player, tournament" aria-label="Search for a team, player or tournament" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" role="combobox" aria-expanded="true" aria-controls="fl"><button type="button" class="btn" data-shut>Close</button></form><div id="fl" role="listbox" aria-label="Results"></div>`;
    document.body.append(finder); const inp = finder.querySelector('input');
    inp.addEventListener('input', () => show(inp.value)); finder.addEventListener('click', e => { const b = e.target.closest('[data-i]'), s = e.target.closest('[data-q]'); if (b) pickOne(+b.dataset.i); else if (s) { inp.value = s.dataset.q; show(inp.value); inp.focus(); } else if (e.target === finder || e.target.closest('[data-shut]')) finder.close(); });
    finder.querySelector('form').addEventListener('submit', e => { e.preventDefault(); if (found.length) pickOne(Math.max(0, spot)); });
    inp.addEventListener('keydown', e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); if (!found.length) return; spot = (spot + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; mark(); });
  }
  if (location.hash === '#search') history.replaceState(null, '', location.pathname);
  finder.list = things(); const inp = finder.querySelector('input'); inp.value = ''; show(''); if (!finder.open) finder.showModal(); inp.focus();
}
function mark() { const inp = finder.querySelector('input'); finder.querySelectorAll('[data-i]').forEach(b => { const on = +b.dataset.i === spot; b.setAttribute('aria-selected', on); if (on) { b.scrollIntoView({ block: 'nearest' }); inp.setAttribute('aria-activedescendant', b.id); } }); }
function show(q) {
  const box = $('fl') || finder.querySelector('#fl'), hits = seek(q, finder.list); spot = -1; finder.querySelector('input').removeAttribute('aria-activedescendant');
  if (!tight(q)) { found = []; const e = active() || nextBig(); box.innerHTML = `<h3>Try one of these</h3><div class="chips">${[...D.rankings.rows.slice(0, 4).map(r => r.team), ...new Set(['Jonathan', ...D.players.rows.slice(0, 2).map(p => p.name)].filter(n => finder.list.some(x => x.type === 'Players' && x.name === n)).slice(0, 2)), e ? title(e) : '', 'World Cup'].filter(Boolean).map(t => `<button type="button" data-q="${esc(t)}">${esc(t)}</button>`).join('')}</div>`; return; }
  const groups = new Map(); for (const h of hits) { const g = groups.get(h.type) || []; if (g.length < 5) g.push(h); groups.set(h.type, g); } found = [...groups.values()].flat();
  box.innerHTML = found.length ? [...groups].map(([t, g]) => `<h3>${t}</h3>${g.map(h => { const i = found.indexOf(h); return `<button type="button" role="option" id="fo${i}" data-i="${i}" aria-selected="false"><span class="fp">${h.pic}</span><span><b>${esc(h.name)}</b><small>${esc(h.sub)}</small></span></button>`; }).join('')}`).join('') : `<p class="none"><b>Nothing found for “${esc(q.trim())}”</b>Check the spelling, or try a team, a player’s in-game name or a tournament.</p>`;
}
function pickOne(i) {
  const it = found[i].go; finder.close(); if (it.page) return location.assign(it.page); if (it.cup) return turn(it.cup).catch(console.warn); if (it.table != null) { ti = it.table; kind = 'All'; sort = 'total'; points(); }
  go(it.to);
  if (it.player) setTimeout(() => { const a = [...document.querySelectorAll('#v-team [data-p]')].find(x => x.dataset.p === it.player); if (!a) return; a.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); a.classList.add('hey'); setTimeout(() => a.classList.remove('hey'), 2600); }, 120);
}

/* ---------- movement: one quiet entrance for each card, and numbers that count up ---------- */
const STEP = '.plm,.plc,.cr,.shelf,.tc,.pc,.sv,.sn,.tba>div,.near button,.sq article,.nums>div,.vd';
const eye = !calm && 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; eye.unobserve(e.target); e.target.classList.add('in'); if (e.target.dataset.n) climb(e.target); }), { rootMargin: '0px 0px -6% 0px' }) : null;
function climb(b) { const n = +b.dataset.n, t0 = performance.now(), go = t => { const k = Math.min(1, (t - t0) / 800); b.textContent = Math.round(n * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(go); }; if (n > 2) requestAnimationFrame(go); }
function moving(root) { if (!eye) return; root.querySelectorAll(STEP).forEach(e => { e.style.setProperty('--i', Math.min(5, [...e.parentNode.children].indexOf(e) % 6)); e.classList.add('rv'); eye.observe(e); }); root.querySelectorAll('[data-n]').forEach(b => eye.observe(b)); }
// Rows that scroll sideways get arrows for people with a mouse.
function rails() { for (const id of ['picks', 'evt']) { const r = $(id); if (r.parentNode.className === 'rail') continue; const w = document.createElement('div'); w.className = 'rail'; r.before(w); w.append(r); for (const s of [-1, 1]) { const b = document.createElement('button'); b.className = 'arr ' + (s < 0 ? 'l' : 'r'); b.setAttribute('aria-label', s < 0 ? 'Scroll back' : 'Scroll on'); b.onclick = e => { e.stopPropagation(); r.scrollBy({ left: s * r.clientWidth * .8, behavior: calm ? 'auto' : 'smooth' }); }; w.append(b); } const see = () => { w.classList.toggle('s', r.scrollLeft < 8); w.classList.toggle('e', r.scrollLeft + r.clientWidth > r.scrollWidth - 8); }; r.addEventListener('scroll', see, { passive: true }); new ResizeObserver(see).observe(r); new MutationObserver(see).observe(r, { childList: true }); see(); } }

/* ---------- pages and clicks ---------- */
const SPOT = { predict: 'home', moves: 'teams', visits: 'about' }; // one section inside a page, such as /team/#moves
const ADDR = { home: '/', teams: '/team/', points: '/points/', schedule: '/schedule/', watch: '/live/', news: '/news/', about: '/about/' };
// The end of a team's address. scripts/pages.mjs uses the same rule, and a test checks that both agree.
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function teamUrl(k) { const n = D && everyone().get(k); return n ? `/team/${slug(n)}/` : '/team/'; }
const NAMES = { home: 'Lobby16: BGMI live scores, teams, points tables and schedule', teams: 'BGMI teams: rankings, trophies and squads', points: 'BGMI points tables', schedule: 'BGMI tournament schedule', watch: 'BGMI live scores and streams', news: 'BGMI news', about: 'Sources and contact' }, titles = new Map([[location.pathname, document.title]]);
// What the address asks for. A team can only be recognised once the data is there.
function where() {
  const p = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/'), h = location.hash.slice(1);
  if (p.startsWith('/team/') && p !== '/team/') { if (!D) return { v: 'team' }; const s = p.slice(6, -1), k = [...everyone()].find(x => slug(x[1]) === s)?.[0]; return k ? { v: 'team', k } : { v: 'teams' }; }
  if (!D && h.startsWith('team-')) return { v: 'team' };
  return { v: Object.keys(ADDR).find(k => ADDR[k] === p) || 'home', spot: SPOT[h] ? h : '' };
}
// Addresses from before 29 December 2026 looked like /#team-soul. They are turned into today's, so old links keep working.
function modern() {
  const h = location.hash.slice(1); if (!h || (h.startsWith('team-') && !D)) return;
  const to = h.startsWith('team-') ? teamUrl(h.slice(5)) : h === 'toggle-goatcounter' ? '/about/#visits' : SPOT[h] ? ADDR[SPOT[h]] + '#' + h : ADDR[h]; if (to && to !== location.pathname + location.hash) history.replaceState(null, '', to);
}
function go(to) { if (to !== location.pathname + location.hash) { history.replaceState({ y: scrollY }, ''); history.pushState(null, '', to); hit?.(); } pin(null); route(true); }
let hit;
const PAGES = ['home', 'teams', 'team', 'points', 'schedule', 'watch', 'news', 'about'];
function route(top) {
  const { v, k, spot } = where(), pre = $('pre'); if (pre && !D) return; // the ready page stays until there is something to draw
  pre?.remove(); if (D) draw(v); if (k) team(k); PAGES.forEach(p => $('v-' + p).hidden = p !== v || (v === 'team' && !D));
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === ADDR[v === 'team' ? 'teams' : v] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (D) document.title = titles.get(location.pathname) || (k ? `${everyone().get(k)} BGMI: trophies, results, squad and ranking | Lobby16` : v === 'home' ? NAMES.home : NAMES[v] + ' | Lobby16');
  if (v === 'home' && D) { race(); place3d(); start3d(); } if (top) { if (spot && D) $(spot).scrollIntoView({ behavior: 'instant' }); else scrollTo({ top: 0, behavior: 'instant' }); }
}
// The open page is drawn first and at once. The others wait until the browser has a quiet moment, so the first look is quick on a slow phone.
const PARTS = { home: [hero, nextUp, calls, crowned, picks, cabinet, fresh], teams: [teams, moves, cabinet], points: [points], schedule: [schedule], watch: [watch, centre, fresh], news: [newsPage] }, stale = new Set(), shown = new Set();
const quiet = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 1500 }) : f => setTimeout(f, 200);
function draw(v) { if (!stale.delete(v)) return; PARTS[v].forEach(f => f()); if (!shown.has(v)) { shown.add(v); rails(); moving($('v-' + v)); } }
const later = () => quiet(() => { const v = [...stale][0]; if (v) { draw(v); later(); } });
const all = () => { Object.keys(PARTS).forEach(v => stale.add(v)); foot(); if (where().v === 'home') draw('home'); flags(); route(); later(); };
function counting(flip) {
  let off = mem.get('skipgc') === 't', stuck = false; if (flip) { try { off ? localStorage.removeItem('skipgc') : localStorage.setItem('skipgc', 't'); off = !off; } catch { stuck = true; } }
  $('cnts').textContent = stuck ? 'This browser does not let us save your choice.' : off ? 'Your visits are not counted in this browser.' : 'Your visits are counted in this browser.'; $('cntb').textContent = off ? 'Count my visits again' : 'Stop counting my visits';
}
addEventListener('hashchange', () => { modern(); pin(null); route(true); if (location.hash === '#search') find(); });
// Links between our own pages change the page without loading it again. Back and Forward return to the same spot.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.origin !== location.origin || !D) return;
  if (!Object.values(ADDR).includes(a.pathname) && !a.pathname.startsWith('/team/')) return; e.preventDefault(); go(a.pathname + a.hash);
});
history.scrollRestoration = 'manual'; addEventListener('popstate', e => { if (!D) return; pin(null); route(!!where().spot); if (!where().spot) scrollTo({ top: e.state?.y || 0, behavior: 'instant' }); hit?.(); });
addEventListener('pagehide', () => history.replaceState({ y: scrollY }, ''));
addEventListener('keydown', e => { if ((e.key === '/' || (e.key === 'k' && (e.ctrlKey || e.metaKey))) && !e.target.closest('input,select,textarea') && !document.querySelector('dialog[open]')) { e.preventDefault(); find(); } });
document.addEventListener('change', e => { if (e.target.id === 'va') vsA = e.target.value; else if (e.target.id === 'vb') vsB = e.target.value; else return; versus(); });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.map) goMap(d.map, true); else if (d.stage) { clearInterval(stageTimer); setStage(+d.stage); } else if (d.pin) { if (!isle?.wasDragged()) pin(+d.pin); }
  else if (d.pick) { mine = mine && key(mine) === key(d.pick) ? '' : info(d.pick).name; mem.set('zw-team', mine); pickRace = ''; vsA = ''; picks(); points(); race(); if (where().k) team(where().k); }
  else if (d.share) share(d.share).catch(console.warn); else if (d.cup) turn(d.cup).catch(console.warn); else if (b.id === 'find') find(); else if (d.call) vote(+d.call);
  else if (d.race) { pickRace = d.race; race(); } else if (d.go) go(teamUrl(d.go)); else if (d.tsort) { tsort = d.tsort; teams(); } else if (b.id === 'more') { showAll = true; teams(); } else if (b.id === 'cntb') counting(true); else if (b.id === 'mvall') { allMoves = true; moves(); } else if (d.t) { ti = +d.t; sort = 'total'; if (d.to) kind = 'All'; points(); if (d.to) go(ADDR[d.to]); if (!d.to) $('phd').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); } else if (d.round) { rsel = d.round; centre(); } else if (d.topic) { topic = d.topic; newsPage(); } else if (d.kind) { kind = d.kind; points(); } else if (d.s) { sort = d.s; points(); } else if (d.gm) { game = d.gm; schedule(); }
  else if (d.ch) { const c = D.channels[+d.ch], l = lives().find(s => s.id === c.id); playing = { ...c, ...l, name: c.name }; play(); watch(); scrollTo({ top: 0 }); }
  else if (d.video) { playing = { platform: 'YouTube', video: d.video, name: d.by, title: d.title, url: 'https://www.youtube.com/watch?v=' + d.video }; play(); if (where().v !== 'watch') go('/live/'); else scrollTo({ top: 0 }); watch(); }
  else if (b.id === 'play' || b.id === 'again') { play(); watch(); } else if (b.id === 'mode') { const v = isNight() ? 'light' : 'dark'; document.documentElement.dataset.theme = v; mem.set('l16-mode', v); theme(); }
});
let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide && D) { wide = innerWidth; race(); schedule(); place3d(); } });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme);
let raw = '';
// The first request for the data is made in index.html, before this file has even arrived.
async function load() { try { const r = await (window.early || fetch('data.json?' + Date.now(), { cache: 'no-store' })); window.early = null; if (!r.ok) throw 0; const x = await r.text(); if (x === raw) return; raw = x; const first = !D; D = JSON.parse(x); $('main').classList.remove('wait'); modern(); if (first) ti = Math.max(0, D.tables.findIndex(t => !t.final)); all(); if (first) { if (location.hash === '#search') find(); if (where().spot) route(true); else if (history.state?.y) scrollTo({ top: history.state.y, behavior: 'instant' }); } } catch (e) { $('main').classList.remove('wait'); if (!D) $('lead').textContent = 'The latest data could not load. Check your connection and refresh.'; else console.warn(e); } }
theme(); modern(); counting(); route(); load(); setInterval(() => document.hidden || load(), 120000);
// Counts visits with GoatCounter: no cookies, and only on the real site. Moving between pages does not load them again, so each one is counted by hand.
if (location.hostname === 'lobby16.com') {
  hit = () => { if (location.hash !== '#visits') window.goatcounter.count?.({ path: location.pathname, title: document.title }); };
  window.goatcounter = { no_onload: true };
  const s = document.createElement('script'); s.async = true; s.src = 'https://gc.zgo.at/count.js'; s.dataset.goatcounter = 'https://lobby16.goatcounter.com/count'; s.onload = hit; document.head.append(s);
}
if ('serviceWorker' in navigator && location.hostname === 'lobby16.com') navigator.serviceWorker.register('sw.js').catch(() => {});
