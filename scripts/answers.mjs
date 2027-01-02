// Short answers to what fans really ask Google, worked out from the data on every publish, so they never go stale.
// Plain text only: pages.mjs draws it, and the same words go into the card for search engines. Say only what the data shows.
export const indiaDay = at => new Date(Date.parse(at) + 198e5).toISOString().slice(0, 10);
const nameOf = e => (/\d{4}/.test(e.short || '') ? e.short : e.name), flat = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const real = e => (e.stages || []).filter(s => !/regist|sign-?up/i.test(s.name) && s.start.length === 10 && s.end.length === 10);

// "2 to 3 January 2027" when both days are in one month.
const range = (a, b, { date, span }) => (a !== b && a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} to ${date(b)}` : span(a, b));

export function answers(D, { date, span: spell, money, key, th, list, n0, teamTo, tourTo, series }) {
  const span = (a, b) => range(a, b, { date, span: spell }), day = indiaDay(D.checkedAt), groups = [], put = (id, title, items) => { const L = items.filter(Boolean); if (L.length) groups.push({ id, title, items: L }); };
  const the = s => (/^(the|round|day) /i.test(s) || /^BG|^BM/.test(s) ? s : `the ${/ [A-Z]/.test(s) ? s : s.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}`), cap = s => s[0].toUpperCase() + s.slice(1);
  const bgmi = D.events.filter(e => e.game === 'BGMI' && e.start.length === 10 && e.end.length === 10).sort((a, b) => a.start.localeCompare(b.start));
  const on = bgmi.filter(e => e.start <= day && e.end >= day), next = bgmi.filter(e => e.start > day), stages = on.flatMap(e => real(e).filter(s => s.start <= day && s.end >= day).map(s => ({ e, s })));
  const roundOf = (e, s) => (D.rounds || []).find(r => r.eventId === e.id && flat(r.name) === flat(s.name)), lastStage = e => real(e).at(-1);
  const score = r => `${r.rows[0].team} ${r.done < r.of ? 'leads' : 'finished first'} with ${n0(r.rows[0].total)} points after ${r.done} of ${r.of} matches`;
  const coming = [...on.flatMap(e => real(e).filter(s => s.start > day).map(s => ({ s, t: `${cap(the(s.name))} of ${nameOf(e)}` }))), ...next.map(e => ({ s: e, t: nameOf(e) }))].sort((a, b) => a.s.start.localeCompare(b.s.start))[0];
  const nextLine = coming ? `Next up: ${coming.t}, from ${date(coming.s.start)}.` : '';

  put('today', 'Right now', [
    { q: 'Which BGMI tournament is going on now?', a: on.length ? list(on.map(nameOf)) : 'None right now', more: on.length ? on.map(e => `${on.length > 1 ? nameOf(e) : 'It'} runs from ${span(e.start, e.end)}${/online/i.test(e.place || '') ? ', online' : ''}.`).join(' ') : nextLine, cup: on[0] && nameOf(on[0]), to: on[0] && tourTo(nameOf(on[0])) ? [tourTo(nameOf(on[0])), 'Points and schedule'] : ['/schedule/', 'Full schedule'] },
    { q: 'Is there a BGMI tournament match today?', a: stages.length ? `Yes, ${list(stages.map(x => the(x.s.name)))}` : 'No match today', more: stages.length ? stages.map(({ e, s }) => { const r = roundOf(e, s); return `${stages.length > 1 ? `${cap(the(s.name))} of ${nameOf(e)}` : `This stage of ${nameOf(e)}`} is played ${s.start === s.end ? `on ${date(s.start)}` : `from ${span(s.start, s.end)}`}.${r ? ` ${score(r)}.` : ''}`; }).join(' ') : `Nothing is planned for ${date(day)}. ${nextLine}`.trim(), to: ['/live/', stages.length ? 'Live scores' : 'Live centre'] },
    ...on.filter(lastStage).map(e => { const s = lastStage(e); return { q: `When is the ${nameOf(e)} final?`, a: span(s.start, s.end), more: `${cap(the(s.name))} is played ${s.start === s.end ? 'on' : 'from'} ${span(s.start, s.end)}${/online/i.test(e.place || '') ? ', online' : e.city || e.place ? ` in ${e.city || e.place}` : ''}.${e.prize ? ` The prize pool is ${money(e)}.` : ''}`, to: tourTo(nameOf(e)) ? [tourTo(nameOf(e)), nameOf(e)] : null }; }),
    (() => { const y = (next[0] || on.at(-1))?.end.slice(0, 4); if (!y) return null; const L = bgmi.filter(e => e.end.startsWith(y) && e.end >= day), set = new Set(L.map(e => nameOf(e).split(' ')[0])), rest = Object.keys(series).filter(s => !set.has(s));
      return { q: `Which BGMI tournaments are in ${y}?`, a: list(L.map(nameOf)), more: `${L.map(e => `${nameOf(e)}: ${span(e.start, e.end)}.`).join(' ')}${rest.length ? ` Dates for ${list(rest)} are not on our schedule yet. They appear here once they are announced.` : ''}`, to: ['/schedule/', 'Full schedule'] }; })(),
  ]);

  const final = D.tables.filter(t => t.final && t.rows.length > 2), placeOf = t => D.honours.find(h => h.event === t.event)?.place, medal = t => `${t.rows[0].team} won ${t.event}${placeOf(t) && placeOf(t) !== 'Online' ? ` in ${placeOf(t)}` : ''} with ${n0(t.rows[0].total)} points. ${t.rows[1].team} came second with ${n0(t.rows[1].total)}, ${t.rows[2].team} third with ${n0(t.rows[2].total)}.`;
  const won = t => ({ q: `Who won ${t.event}?`, a: t.rows[0].team, team: t.rows[0].team, more: medal(t), to: tourTo(t.event) ? [tourTo(t.event), 'Full points table'] : null });
  const mvp = t => { const A = D.awards?.find(a => a.event === t.event)?.list || [], m = A.find(a => /tournament mvp|most valuable/i.test(a[0])), f = A.find(a => /finals mvp/i.test(a[0])); return m ? { q: `Who was the MVP of ${t.event}?`, a: m[1], team: m[2], more: `${m[1]} of ${m[2]} was the ${/most/i.test(m[0]) ? 'most valuable player' : 'tournament MVP'} of ${t.event}.${f ? ` ${f[1]} of ${f[2]} was the finals MVP.` : ''}`, to: tourTo(t.event) ? [tourTo(t.event), 'All awards'] : null } : null; };
  const bgis = final.find(t => t.event.startsWith('BGIS')), soon = bgmi.find(e => nameOf(e).startsWith('BGIS') && e.end >= day), champs = D.honours.filter(h => h.event.startsWith('BGIS'));
  put('bgis', 'BGIS', [
    bgis && won(bgis), bgis && mvp(bgis),
    soon && (() => { const first = real(soon)[0], f = lastStage(soon), n = nameOf(soon); return { q: `When ${soon.start <= day ? 'did' : 'does'} ${n} start?`, a: date(soon.start), more: `${first ? `${cap(the(first.name))} ${/s$/.test(first.name) ? 'run' : 'runs'} from ${span(first.start, first.end)}. ` : ''}${f ? `${cap(the(f.name))} ${/s$/.test(f.name) ? 'run' : 'runs'} from ${span(f.start, f.end)}${soon.city ? ` in ${soon.city}` : ''}.` : ''}`, cup: n, to: tourTo(n) ? [tourTo(n), 'All stages and dates'] : null }; })(),
    soon?.entry && soon.entry.closes >= day && { q: `How can my squad join ${nameOf(soon)}?`, a: `Sign up by ${date(soon.entry.closes)}`, more: `Joining is free, on KRAFTON India Esports' own site. The rules: ${soon.entry.rules.join('; ')}.`, to: tourTo(nameOf(soon)) ? [tourTo(nameOf(soon)), 'Rules and sign-up'] : null },
    soon?.prize && { q: `What is the ${nameOf(soon)} prize pool?`, a: money(soon), more: soon.prizeNote === 'or more' ? 'That is where it starts. It can grow with viewer participation.' : '', to: null },
    champs.length > 1 && { q: 'Who has won BGIS so far?', a: `${new Set(champs.map(h => key(h.champion))).size} different teams`, more: `${list([...champs].reverse().map(h => `${h.champion} (${h.event})`))}.`, to: tourTo('BGIS') ? [tourTo('BGIS'), 'All BGIS winners'] : null },
  ]);

  const count = new Map(); for (const h of D.honours) count.set(key(h.champion), [...(count.get(key(h.champion)) || []), h]);
  const order = [...count.values()].sort((a, b) => b.length - a.length), most = order[0] || [], also = k => [...(D.also || []).filter(x => key(x.team) === k), ...final.filter(t => t.kind === 'open' && key(t.rows[0].team) === k)].sort((a, b) => b.end.localeCompare(a.end));
  const trophies = L => { const n = L[0].champion, more = also(key(n)); return { q: `How many trophies does ${n} have?`, a: `${L.length} major BGMI ${L.length === 1 ? 'title' : 'titles'}`, team: n, more: `${n} has won ${list(L.map(h => h.event))}.${more.length ? ` Outside those majors, it also won ${list(more.map(x => x.event + (x.note ? ` (${x.note})` : '')))}.` : ''}`, to: [teamTo(n), `${n} trophies and results`] }; };
  const squad = n => { const L = Object.entries(D.squads?.teams || {}).find(x => key(x[0]) === key(n))?.[1]; if (!L || !teamTo(n)) return null; const boss = L.find(p => D.squads.igl?.includes(p)); return { q: `Who plays for ${n} now?`, a: L.join(', '), team: n, more: `${boss ? `${boss} is the in-game leader. ` : ''}This is the squad after the transfer window closed on ${date(D.squads.window)}.`, to: [teamTo(n), `${n} page`] }; };
  const whereIs = p => { const now = Object.entries(D.squads?.teams || {}).find(x => x[1].includes(p))?.[0], then = Object.entries(D.rosters?.teams || {}).find(x => x[1].includes(p))?.[0]; return now ? { q: `Which team is ${p} in now?`, a: now, team: now, more: `${p} plays for ${now}.${then && key(then) !== key(now) ? ` At ${D.rosters.event}, ${p} played for ${then}.` : ''}`, to: [teamTo(now), `${now} page`] } : null; };
  const R = D.rankings, kie = 'KRAFTON India Esports (KIE) points', stars = D.players?.rows || [];
  put('players', 'Teams and players', [
    most.length && trophies(most),
    most.length && order[1]?.length < most.length && { q: 'Which BGMI team has won the most major trophies?', a: most[0].champion, team: most[0].champion, more: `${most[0].champion} has ${most.length}. ${list(order.filter(L => L.length === order[1].length).map(L => L[0].champion))} ${order.filter(L => L.length === order[1].length).length > 1 ? `have ${order[1].length} each` : `has ${order[1].length}`}. We count BGIS, BMPS, BGMS, BMSD and BMIC.`, to: ['/team/', 'All teams'] },
    R?.rows?.length > 2 && { q: 'Which is the number 1 BGMI team in India?', a: R.rows[0].team, team: R.rows[0].team, more: `${R.rows[0].team} leads the ranking of ${date(R.asOf)} with ${n0(R.rows[0].points)} ${kie}. ${R.rows[1].team} is second with ${n0(R.rows[1].points)}, ${R.rows[2].team} third with ${n0(R.rows[2].points)}.`, to: ['/rankings/', 'Top 20 teams'] },
    R?.players?.length > 2 && { q: 'Who is the number 1 BGMI player in India?', a: R.players[0].name, team: Object.entries(D.squads?.teams || {}).find(x => x[1].includes(R.players[0].name))?.[0], more: `${R.players[0].name} leads the player ranking of ${date(R.asOf)} with ${R.players[0].points} KIE points, ahead of ${R.players[1].name} and ${R.players[2].name}.`, to: ['/rankings/', 'Top 20 players'] },
    stars.length > 2 && { q: `Who made the most finishes at the ${D.players.event}?`, a: `${stars[0].name}, ${n0(stars[0].fin)} finishes`, team: stars[0].team, more: `${stars[0].name} of ${stars[0].team} made ${n0(stars[0].fin)} finishes in ${D.players.matches} matches. ${stars[1].name} made ${n0(stars[1].fin)}, ${stars[2].name} ${n0(stars[2].fin)}.`, to: ['/team/', 'Top players'] },
    whereIs('Jonathan'), ...['Team SouL', 'Team Apex Gaming', 'GodLike Esports'].map(squad),
  ]);

  const firstOf = new Set(); // the newest final of each series
  put('winners', 'Latest winners', final.filter(t => { const s = t.event.split(' ')[0]; return s !== 'BGIS' && !firstOf.has(s) && firstOf.add(s); }).slice(0, 7).map(t => { const x = won(t), best = t.kind === 'world' && t.rows.map((r, i) => [r.team, r.rank || i + 1, r.country]).find(r => r[2] === 'IN'); return best ? { ...x, more: `${x.more} The best Indian team was ${best[0]}, in ${th(best[1])} place.` } : x; }));

  put('rules', 'How it works', [
    { q: 'How do points work in BGMI esports?', a: '10 for first place, 1 per finish', more: 'First place gives 10 points, then 6, 5, 4, 3, 2, 1 and 1 for places two to eight. Every finish adds 1 point. All matches are added up.', to: ['/guide/', 'The guide, in English and Hindi'] },
    { q: 'What is the Smash Rule in BGMI?', a: 'Reach a target, then win a match', more: 'On the last day of some finals, a target score is set, usually the leader’s points after 12 matches plus 10. The first team to reach it and then win a match is champion, even if another team has more points.', to: ['/guide/', 'The Smash Rule explained'] },
    { q: 'What does WWCD mean?', a: 'Winner Winner Chicken Dinner', more: 'It means winning a match, which fans also call a Chicken Dinner.', to: null },
    { q: 'Where can I watch BGMI tournaments live?', a: 'On YouTube and Kick', more: 'KRAFTON India Esports shows its tournaments on YouTube. Some organisers, such as Skyesports, stream on Kick. The Live page opens the right stream when a match is on.', to: ['/live/', 'Live centre'] },
  ]);
  return groups;
}

// The questions people ask about one tournament, for the foot of its own page.
export function tourAnswers(D, { name, e, t }, { date, span: spell, money, list, n0 }) {
  const span = (a, b) => range(a, b, { date, span: spell }), day = indiaDay(D.checkedAt), Q = [], final = t?.final && t.rows.length > 2, place = D.honours.find(h => h.event === name)?.place, A = D.awards?.find(a => a.event === name)?.list || [], S = e ? real(e) : [], F = S.at(-1), r = e && (D.rounds || []).find(x => x.eventId === e.id && x.start <= day && x.end >= day);
  if (final) {
    Q.push([`Who won ${name}?`, `${t.rows[0].team} won ${name} with ${n0(t.rows[0].total)} points. ${t.rows[1].team} came second with ${n0(t.rows[1].total)} and ${t.rows[2].team} third with ${n0(t.rows[2].total)}.`]);
    Q.push([`When was the ${name} final?`, `It ended on ${date(t.end)}${place && place !== 'Online' ? ` in ${place}` : ''}.`]);
    const m = A.filter(a => /mvp|most valuable/i.test(a[0])); if (m.length) Q.push([`Who was the MVP of ${name}?`, `${m.map(a => `${a[0]}: ${a[1]} of ${a[2]}`).join('. ')}.`]);
    if (D.players?.event?.startsWith(name)) { const p = D.players.rows; Q.push([`Who made the most finishes at ${name}?`, `${p[0].name} of ${p[0].team}, with ${n0(p[0].fin)} in the final. ${p[1].name} of ${p[1].team} made ${n0(p[1].fin)}.`]); }
  } else if (e && e.end >= day) {
    const today = S.filter(s => s.start <= day && s.end >= day), then = S.find(s => s.start > day);
    if (e.start <= day) Q.push([`Is there a ${name} match today?`, today.length ? `Yes. ${list(today.map(s => s.name))} ${today.length > 1 ? 'are' : 'is'} on${r ? `: ${r.rows[0].team} ${r.done < r.of ? 'leads' : 'finished first'} with ${n0(r.rows[0].total)} points after ${r.done} of ${r.of} matches` : ''}.` : `No.${then ? ` ${then.name} starts on ${date(then.start)}.` : ''}`]);
    if (F) Q.push([`When is the ${name} final?`, `${F.name}: ${span(F.start, F.end)}.`]);
    if (e.prize) Q.push([`What is the ${name} prize pool?`, `${money(e)}.`]);
    if (e.watch) Q.push([`Where can I watch ${name}?`, `${e.watch.label}. Our Live page shows the stream and the points after every match.`]);
  }
  return Q;
}
