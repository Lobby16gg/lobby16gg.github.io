// Reads final results from English Wikipedia (CC BY-SA 4.0) through its public API, which welcomes tools like this one.
// Nothing is trusted blindly: a table must be complete and its sums must add up, and a past winner is only ever added, never changed.
const CC = { KOR: 'KR', TUR: 'TR', BRA: 'BR', VNM: 'VN', UAE: 'AE', ARE: 'AE', CHN: 'CN', KSA: 'SA', SAU: 'SA', MNG: 'MN', IDN: 'ID', THA: 'TH', IRQ: 'IQ', IND: 'IN', NEP: 'NP', NPL: 'NP', USA: 'US', ZAF: 'ZA', PAK: 'PK', JPN: 'JP', UK: 'GB', GBR: 'GB', UZB: 'UZ', MMR: 'MM', BHR: 'BH', RUS: 'RU', KGZ: 'KG', KAZ: 'KZ', FRA: 'FR', DEU: 'DE', GER: 'DE', ESP: 'ES', MYS: 'MY', SGP: 'SG', PHL: 'PH', TWN: 'TW', HKG: 'HK', EGY: 'EG', DZA: 'DZ', MAR: 'MA', JOR: 'JO', LBN: 'LB', KWT: 'KW', ARG: 'AR', MEX: 'MX', COL: 'CO', PER: 'PE', CHL: 'CL', BGD: 'BD', BAN: 'BD', LKA: 'LK', KHM: 'KH', LAO: 'LA' };
export const clean = s => String(s).replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '').replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
// A wiki table as rows of raw cells, with cell styling dropped.
const rows = t => t.split(/\n\|-[^\n]*/).map(r => r.split(/\n[|!](?![-}])|\|\||!!/).slice(1).map(c => { const m = c.match(/^[^|[\]{}]*(?:style|align|class|scope|rowspan|colspan)[^|[\]{}]*\|(?!\|)([\s\S]*)$/); return (m ? m[1] : c).replace(/\n\|\}[\s\S]*$/, '').trim(); })).filter(r => r.length);
const section = (text, name) => { const m = text.match(new RegExp(`\\n(={2,4})\\s*${name}\\s*\\1\\s*\\n([\\s\\S]*?)(?=\\n={2,4}[^=]|$)`)); return m ? m[2] : ''; };

// The final points table of one championship, or null when the page has none that can be trusted.
export function toFinal(text, { id, event, kind = 'world' }) {
  const end = new Date(clean(text.match(/\|\s*end_date\s*=\s*([^\n]+)/)?.[1] || '') + ' UTC'); if (Number.isNaN(+end)) return null;
  const part = section(text, 'Grand Finals standings') || section(text, 'Grand Finals'), table = part.match(/\{\|[\s\S]*?\n\|\}/)?.[0]; if (!table) return null;
  const all = rows(table), head = all.find(r => r.some(c => /^Team$/i.test(clean(c))))?.map(c => clean(c).toLowerCase()); if (!head) return null;
  const col = re => head.findIndex(h => re.test(h)), T = col(/^team/), W = col(/wwcd|win|chicken/), P = col(/^plac/), E = col(/elim|kill|finish/), S = col(/^total/); if ([T, P, E, S].some(i => i < 0)) return null;
  const list = all.filter(r => r.length === head.length && /^\d+$/.test(clean(r[S]))).map(r => ({ team: clean(r[T]), country: CC[r[T].match(/\{\{\s*flag(?:icon|)\s*\|\s*([A-Za-z]+)/i)?.[1]?.toUpperCase()] || '', ...(W < 0 ? {} : { w: +clean(r[W]) }), pos: +clean(r[P]), fin: +clean(r[E]), total: +clean(r[S]) }));
  const sound = list.length >= 14 && list.length <= 20 && list.every((r, i) => r.team && r.team.length < 40 && r.pos + r.fin === r.total && (!i || r.total <= list[i - 1].total)) && new Set(list.map(r => r.team)).size === list.length;
  return sound ? { eventId: id, event, stage: 'Grand finals', end: end.toISOString().slice(0, 10), final: true, kind, source: 'Wikipedia', rows: list } : null;
}

// Champions and runners-up from the results table of a yearly series.
export function toWinners(text, code) {
  const table = section(text, 'Results').match(/\{\|[\s\S]*?\n\|\}/)?.[0]; if (!table) return [];
  return rows(table).flatMap(r => { const year = clean(r[1] || ''), champion = clean(r[5] || ''), runnerUp = clean(r[6] || ''), venue = clean(r[2] || ''), city = clean(r[3] || '').split(',')[0]; return /^20\d\d$/.test(year) && champion && runnerUp && champion.length < 40 && !/tb[ad]/i.test(champion) ? [{ year: +year, event: `${code} ${year}`, place: /online/i.test(venue) ? 'Online' : city, champion, runnerUp }] : []; });
}
