import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { execFile } from 'node:child_process';

const root = new URL('../site/', import.meta.url), read = f => readFile(new URL(f, root), 'utf8');

test('every script on the site can be read by a browser, so a typing mistake never goes live', async () => {
  for (const f of (await readdir(root)).filter(f => f.endsWith('.js'))) await new Promise((ok, no) => { const p = execFile(process.execPath, ['--input-type=module', '--check', '-'], err => (err ? no(new Error(`${f}: ${err.message.slice(0, 300)}`)) : ok())); read(f).then(s => p.stdin.end(s)); });
});

test('every file the site asks for exists', async () => {
  const [css, app, scene, sw, html] = await Promise.all(['style.css', 'app.js', 'scene.js', 'sw.js', 'index.html'].map(read)), want = new Set();
  for (const m of css.matchAll(/url\(([\w./-]+\.\w+)\)/g)) want.add(m[1]);
  for (const m of (app + scene).matchAll(/'((?:maps\/)?[\w-]+\.(?:webp|png|json|svg))'/g)) if (m[1] !== 'data.json') want.add(m[1]);
  for (const m of sw.match(/addAll\(\[(.*?)\]/)[1].matchAll(/'([^']+)'/g)) if (m[1] !== './') want.add(m[1]);
  for (const m of html.matchAll(/(?:href|src)="([\w-]+\.\w+)"/g)) want.add(m[1]);
  assert.ok(want.size > 15); for (const f of want) await access(new URL(f, root)).catch(() => assert.fail(`${f} is missing`));
});
