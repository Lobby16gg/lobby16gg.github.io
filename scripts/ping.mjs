// Tells Bing and the other search engines of IndexNow (https://www.indexnow.org) which pages changed, so they need not guess. Bing's results also feed Copilot.
// Runs after a publish and sends nothing but our own public addresses. The key is no secret: it only shows that the sender owns the site, and is published as a file.
import { readFile } from 'node:fs/promises';
const host = 'lobby16.com', key = 'a208a93acf52bb7ea8c42383bd373a60';
const urls = JSON.parse(await readFile(new URL('../tell.json', import.meta.url), 'utf8').catch(() => '[]')).map(p => `https://${host}${p}`);
if (!urls.length) console.log('Nothing new to tell');
else {
  const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host, key, keyLocation: `https://${host}/${key}.txt`, urlList: urls }), signal: AbortSignal.timeout(20000) });
  console.log(`Told IndexNow about ${urls.length} pages: answer ${r.status}`);
}
