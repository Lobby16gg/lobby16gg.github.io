// Draws the preview picture of every page (site/og/*.jpg), the one people see when a link is shared on WhatsApp, Discord or X.
// Only our own art goes in: maps, trophies and coloured badges. No logos from YouTube, because those may not be stored.
// Uses the Chrome that GitHub's machines already have. Finished pictures are kept between runs, so normally there is nothing to draw.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, readdir, rm, mkdtemp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPages } from '../scripts/pages.mjs';

const site = fileURLToPath(new URL('../site/', import.meta.url)), out = site + 'og/', esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const { cards } = buildPages(JSON.parse(await readFile(site + 'data.json', 'utf8')), await readFile(site + 'index.html', 'utf8'));
// `--key` only names the set of pictures, so the publishing step knows whether the kept ones still fit.
if (process.argv[2] === '--key') { console.log(`key=${createHash('sha1').update(cards.map(c => c.file).sort().join()).digest('hex').slice(0, 16)}`); process.exit(0); }
await mkdir(out, { recursive: true }); const have = new Set(await readdir(out)), want = new Set(cards.map(c => c.file)); for (const f of have) if (!want.has(f)) await rm(out + f);
const todo = cards.filter(c => !have.has(c.file)); console.log(`${cards.length} pictures, ${todo.length} to draw`); if (!todo.length) process.exit(0);

const mark = (await readFile(site + 'index.html', 'utf8')).match(/<a class="logo"[^>]*>(<svg[\s\S]*?<\/svg>)/)[1].replace('<svg', '<svg width="54" height="54"');
const long = c => (c.name.length > 24 ? 74 : c.name.length > 15 ? 92 : 116);
const draw = c => `<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@800&family=Figtree:wght@700&display=block">
<style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;color:#fff;font:700 36px/1.25 Figtree,sans-serif;background:#0f2433}.bg{position:absolute;inset:0}.in{position:absolute;inset:54px 64px;display:flex;flex-direction:column}.m{display:flex;gap:14px;align-items:center;font:800 40px/1 "Baloo 2",sans-serif}h1{font:800 ${long(c)}px/.9 "Baloo 2",sans-serif;margin:auto 0 0;letter-spacing:-.01em;max-width:${c.kind === 'page' ? 860 : 710}px;text-wrap:balance;text-shadow:0 4px 22px #04142a88}p{margin:18px 0 auto;max-width:740px;text-shadow:0 2px 12px #04142aaa}.k{position:absolute;right:0;top:50%;translate:0 -50%;width:290px;height:290px;border-radius:50%;display:grid;place-items:center;font:800 ${(c.tag || '').length > 3 ? 78 : 104}px/1 "Baloo 2",sans-serif;box-shadow:0 0 0 12px #fff,0 24px 60px #04142a99;text-shadow:0 4px 0 #0005}.t{position:absolute;right:20px;top:50%;translate:0 -50%;height:500px;filter:drop-shadow(0 26px 30px #000a)}.c{position:absolute;left:0;bottom:-6px;display:flex;gap:14px;align-items:end}.c img{height:120px;filter:drop-shadow(0 8px 10px #0008)}</style>
<div class="bg" style="background:${c.kind === 'team' ? `linear-gradient(100deg,color-mix(in srgb,${c.color} 62%,#04142a),color-mix(in srgb,${c.color} 88%,#fff 4%))` : c.kind === 'cup' ? 'radial-gradient(50% 80% at 82% 45%,#ffd98a59,transparent),linear-gradient(120deg,#1b2358,#0a1030)' : `linear-gradient(90deg,#062447e6,#06244766 50%,transparent 80%),url(/maps/b-${c.art}.webp) 60% 50%/cover`}"></div>
<div class="in"><div class="m">${mark}Lobby16</div><h1>${esc(c.name)}</h1><p>${esc(c.line)}</p>${c.cups?.length ? `<div style="height:104px"></div><div class="c">${c.cups.map(f => `<img src="/cups/${f}.webp">`).join('')}</div>` : ''}
${c.kind === 'team' ? `<div class="k" style="background:repeating-linear-gradient(125deg,#ffffff1c 0 12%,transparent 12% 24%),linear-gradient(150deg,color-mix(in srgb,${c.color} 84%,#fff),color-mix(in srgb,${c.color} 55%,#04101c))">${esc(c.tag)}</div>` : c.kind === 'cup' ? `<img class="t" src="/cups/${c.cup}.webp">` : ''}</div>`;

const TYPE = { webp: 'image/webp', svg: 'image/svg+xml' };
const server = createServer(async (q, r) => { const m = q.url.match(/^\/card\/(\d+)$/); if (m) return r.writeHead(200, { 'content-type': 'text/html' }).end(draw(todo[+m[1]])); const f = q.url.match(/^\/((?:maps|cups)\/[\w-]+\.(\w+))$/); if (!f) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': TYPE[f[2]] || 'application/octet-stream' }).end(await readFile(site + f[1])); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${server.address().port}`, port = 9300 + Math.floor(Math.random() * 500);
const chrome = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium-browser', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p)); if (!chrome) throw new Error('No Chrome found');
const p = spawn(chrome, ['--headless=new', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${await mkdtemp(join(tmpdir(), 'cards-'))}`, 'about:blank'], { stdio: 'ignore' });
const stop = code => { p.kill(); server.close(); process.exit(code); }; setTimeout(() => { console.log('Out of time, the rest is drawn next time'); stop(0); }, 90000);
try {
  let page; for (let i = 0; i < 60 && !page; i++) { await new Promise(r => setTimeout(r, 250)); page = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(l => l.find(x => x.type === 'page')).catch(() => null); }
  const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(); let id = 0; await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; }); ws.onmessage = e => { const d = JSON.parse(e.data); wait.get(d.id)?.(d.result || d.error); wait.delete(d.id); };
  const send = (method, params = {}) => new Promise(ok => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  for (const [i, c] of todo.entries()) {
    await send('Page.navigate', { url: `${base}/card/${i}` });
    // drawn only when the letters and pictures have really arrived, so a slow network never leaves a broken picture behind
    const ready = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: "(async()=>{for(let i=0;i<80;i++){if(document.readyState==='complete'&&document.querySelector('h1')&&document.fonts.check('800 60px \"Baloo 2\"')&&[...document.fonts].some(f=>f.status==='loaded')&&[...document.images].every(x=>x.complete&&x.naturalWidth))return true;await new Promise(r=>setTimeout(r,60))}return false})()" });
    if (!ready.result?.value) { console.log(`Not ready, skipped: ${c.name}`); continue; }
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); await writeFile(out + c.file, Buffer.from(shot.data, 'base64'));
  }
  console.log(`${(await readdir(out)).length} pictures ready`); stop(0);
} catch (err) { console.log(`Pictures failed: ${err.message}`); stop(1); }
