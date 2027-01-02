// Looks at the published site like a visitor would, four times a day, and lists what is wrong. Changes nothing. No dependencies.
// Run it by hand with `node scripts/check.mjs [address]`.
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { key } from './pages.mjs';

const DAY = 864e5;

// Mistakes in the data that can be seen without asking anybody: numbers out of order, totals that do not add up, two answers to one question.
export function problems(D, now = Date.now()) {
  const bad = [], twice = L => [...new Set(L.filter((x, i) => L.indexOf(x) !== i))], sorted = L => L.every((x, i) => !i || L[i - 1].points >= x.points);
  const late = Math.round((now - Date.parse(D.checkedAt)) / 6e4);
  if (!(late < 180)) bad.push(`The data was last refreshed ${Number.isFinite(late) ? `${late} minutes ago` : 'at an unknown time'}`);
  for (const s of D.sources || []) if (s.status === 'error') bad.push(`${s.name} is not answering, so the site shows earlier data`);
  for (const [what, L, id] of [['team', D.rankings?.rows, 'team'], ['player', D.rankings?.players, 'name']]) {
    if (!(L?.length >= 10)) { bad.push(`The ${what} ranking is missing or too short`); continue; }
    if (!sorted(L) || L.some(r => !(r.points > 0))) bad.push(`The ${what} ranking is not in order of points`);
    twice(L.map(r => key(r[id]))).forEach(x => bad.push(`The ${what} ranking lists ${x} twice`));
  }
  for (const t of [...(D.tables || []), ...(D.rounds || []).map(r => ({ ...r, event: r.name }))]) {
    const name = t.event, R = t.rows || [];
    if (R.length < 8) bad.push(`${name}: only ${R.length} teams in the table`);
    if (R.some((r, i) => i && R[i - 1].total < r.total)) bad.push(`${name}: the table is not in order of points`);
    if (R.some(r => !(r.total >= 0) || (r.pos != null && r.fin != null && r.pos + r.fin > r.total))) bad.push(`${name}: points that do not add up`);
    twice(R.map(r => key(r.team))).forEach(x => bad.push(`${name}: ${x} is in the table twice`));
    const h = t.final && (D.honours || []).find(h => h.event === name); if (h && R[0] && key(h.champion) !== key(R[0].team)) bad.push(`${name}: the trophy room says ${h.champion} won, the table says ${R[0].team}`);
  }
  for (const e of D.events || []) if (e.end < e.start || (e.stages || []).some(s => s.end < s.start)) bad.push(`${e.name}: it ends before it starts`);
  twice(Object.values({ ...D.squads?.teams, ...D.squads?.part }).flat()).forEach(p => bad.push(`${p} is in two current squads`));
  for (const n of D.news || []) if (!/^https:\/\//.test(n.url) || Date.parse(n.at) > now + DAY) bad.push(`A headline has a wrong link or date: ${n.title}`);
  return bad;
}

// Mistakes that can be seen on a page itself.
export function pageProblems(path, html) {
  const bad = [], text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
  if (!/<title>[^<]{8,}<\/title>/.test(html) || !/<\/html>/i.test(html)) bad.push(`${path} is not complete`);
  const odd = text.match(/\b(undefined|NaN|null)\b|\[object Object\]|Invalid Date/); if (odd) bad.push(`${path} shows "${odd[0]}"`);
  return bad;
}

export async function look(site, fetcher = fetch) {
  const bad = [], wait = ms => new Promise(r => setTimeout(r, ms));
  // One slow answer is not a fault, so everything gets three tries.
  const get = async p => { for (let i = 0; ; i++) { try { const r = await fetcher(site + p, { signal: AbortSignal.timeout(20000) }); if (r.ok) return r; throw new Error(`answer ${r.status}`); } catch (err) { if (i === 2) { bad.push(`${p} does not open (${err.message})`); return null; } await wait(1500 * (i + 1)); } } };
  const data = await get('/data.json'); if (data) { try { bad.push(...problems(await data.json())); } catch (err) { bad.push(`The data cannot be read (${err.message})`); } }
  const map = await get('/sitemap.xml'), paths = map ? [...(await map.text()).matchAll(/<loc>https:\/\/[^/]+([^<]*)<\/loc>/g)].map(m => m[1]) : ['/'];
  if (paths.length < 40) bad.push(`The sitemap lists only ${paths.length} pages`);
  const files = new Set();
  for (let i = 0; i < paths.length; i += 6) await Promise.all(paths.slice(i, i + 6).map(async p => {
    const r = await get(p); if (!r) return; const html = await r.text(); bad.push(...pageProblems(p, html));
    for (const [, f] of html.matchAll(/(?:src|href)="(\/?(?:style\.css|app\.js|cups\/|maps\/|logos\/)[^"]*)"/g)) files.add(f[0] === '/' ? f : '/' + f);
  }));
  for (const f of files) await get(f);
  return { bad: [...new Set(bad)], pages: paths.length, files: files.size };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { bad, pages, files } = await look((process.argv[2] || 'https://lobby16gg.github.io').replace(/\/$/, ''));
  console.log(`${pages} pages and ${files} files checked, ${bad.length} problems`); bad.forEach(b => console.log(`- ${b}`));
  if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `problems=${JSON.stringify(bad.slice(0, 30))}\n`, { flag: 'a' });
}
