// Draws a picture of a team or a trophy on the visitor's own device, ready for Instagram, WhatsApp or saving.
const W = 1080, SIZES = { story: ['Story', 1920, 220], post: ['Post', 1350, 70] }, NAVY = '#0f2433';
const CUPS = { BGIS: 'bgis', BMPS: 'bmps', BGMS: 'bgms', BMSD: 'bmsd', BMIC: 'bmic', CEGC: 'cegc', PMGC: 'world', PMWC: 'world' }, file = event => `cups/${CUPS[event.split(' ')[0]] || 'cup'}.webp`;
const th = i => i + (i % 10 === 1 && i !== 11 ? 'st' : i % 10 === 2 && i !== 12 ? 'nd' : i % 10 === 3 && i !== 13 ? 'rd' : 'th');
const big = px => `800 ${px}px "Baloo 2",sans-serif`, text = (px, w = 600) => `${w} ${px}px Figtree,system-ui,sans-serif`;
const picture = (src, cross) => new Promise(ok => { if (!src) return ok(null); const i = new Image(), stop = setTimeout(() => ok(null), 6000); if (cross) { i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer'; } i.onload = () => { clearTimeout(stop); ok(i); }; i.onerror = () => { clearTimeout(stop); ok(null); }; i.src = src; });

const disc = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); };
function say(c, s, y, font, color = '#fff') { c.font = font; c.fillStyle = color; c.textAlign = 'center'; c.fillText(s, W / 2, y); }
// The largest size that fits, on one line or two.
function fit(c, s, max, most, least) {
  const wide = (t, px) => { c.font = big(px); return c.measureText(t).width; };
  if (wide(s, most) <= max) return { px: most, lines: [s] };
  const w = s.split(' '); let best = [s];
  if (w.length > 1) best = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]).sort((a, b) => Math.max(...a.map(t => wide(t, 100))) - Math.max(...b.map(t => wide(t, 100))))[0];
  let px = most; while (px > least && best.some(t => wide(t, px) > max)) px -= 4;
  return { px, lines: best };
}
function cup(c, art, event, x, y, h) {
  const i = art[file(event)], w = h * 280 / 380; if (!i) return; c.save(); c.shadowColor = 'rgb(0 0 0/.5)'; c.shadowBlur = h * .06; c.shadowOffsetY = h * .035; c.drawImage(i, x - w / 2, y, w, h); c.restore();
}
function badge(c, t, img, x, y, r) {
  disc(c, x, y, r + r * .09, '#fff'); disc(c, x, y, r, t.color);
  if (img) { c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); c.drawImage(img, x - r, y - r, r * 2, r * 2); c.restore(); } else { c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = big(r * (t.tag.length > 3 ? .62 : .8)); c.fillText(t.tag, x, y + r * .26); }
}
// The island inside its white zone, as on the home page.
function island(c, map, y, r, glow) {
  disc(c, W / 2, y, r * 1.13, glow); if (map) { c.save(); c.beginPath(); c.arc(W / 2, y, r, 0, 7); c.clip(); c.drawImage(map, W / 2 - r * 1.1, y - r * 1.1, r * 2.2, r * 2.2); c.fillStyle = 'rgb(10 26 37/.28)'; c.fillRect(0, y - r, W, r * 2); c.restore(); }
  c.beginPath(); c.arc(W / 2, y, r, 0, 7); c.lineWidth = 9; c.strokeStyle = '#fff'; c.stroke();
}

async function draw(d, size) {
  const [, H, edge] = SIZES[size], post = size === 'post', cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const art = {}, events = d.kind === 'team' ? d.wins.slice(-5).map(w => w.event) : d.kind === 'team' || d.kind === 'player' ? [] : [d.event];
  const [map, logo] = await Promise.all([picture('island.webp'), picture(d.team.logo?.replace(/=s\d+-/, '=s600-'), true), document.fonts.load(big(80)), document.fonts.load(text(40)), document.fonts.load(text(40, 800)), ...events.map(async e => { art[file(e)] = await picture(file(e)); })]);
  c.fillStyle = NAVY; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, d.team.color); g.addColorStop(.62, NAVY); c.globalAlpha = .72; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1;

  // Each part knows its height, so the whole stack can sit in the middle whatever a team has to show.
  const parts = [], name = fit(c, d.kind === 'team' ? d.team.name : d.kind === 'player' ? d.name : d.event, 940, post ? 128 : 150, 60);
  if (name.lines.length > 1) name.px = Math.min(name.px, post ? 100 : 116);
  parts.push([name.lines.length * name.px * .86 + 26, y => name.lines.forEach((l, i) => say(c, l, y + 14 + name.px * .74 + i * name.px * .86, big(name.px)))]);
  if (d.kind === 'team') {
    const n = d.wins.length, line = [d.rank ? `#${d.rank} in India` : '', n ? `${n} major ${n > 1 ? 'titles' : 'title'}` : ''].filter(Boolean).join('   ·   ');
    if (line) parts.push([post ? 76 : 92, y => say(c, line, y + 46, text(post ? 42 : 46, 700), '#ffd23f')]);
    if (n) { const s = d.wins.slice(-5), h = post ? 150 : 196, step = Math.min(215, 960 / s.length); parts.push([h + 84, y => s.forEach((w, i) => { const x = W / 2 + (i - (s.length - 1) / 2) * step; cup(c, art, w.event, x, y + 4, h); c.font = text(28, 700); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(w.event, x, y + h + 40); })]); }
    if (d.form.some(f => f.place)) { const s = d.form.slice(-5), w = 170, gap = 18; parts.push([post ? 176 : 206, y => { say(c, `${d.season} season finishes`, y + 34, text(30, 600), '#c9dbe5'); s.forEach((f, i) => { const x = W / 2 + (i - (s.length - 1) / 2) * (w + gap) - w / 2, top = y + 56, won = f.place === 1; c.beginPath(); c.roundRect(x, top, w, 72, 18); c.fillStyle = won ? '#ffc21f' : f.place && f.place < 4 ? 'rgb(255 194 31/.38)' : 'rgb(255 255 255/.14)'; c.fill(); c.textAlign = 'center'; c.font = big(44); c.fillStyle = won ? NAVY : '#fff'; c.fillText(f.place ? th(f.place) : '–', x + w / 2, top + 52); c.font = text(25, 600); c.fillStyle = '#c9dbe5'; c.fillText(f.event.split(' ')[0], x + w / 2, top + 106); }); }]); }
  } else if (d.kind === 'player') {
    parts.push([post ? 130 : 156, y => { say(c, d.now ? `${d.team.name}, now ${d.now}` : d.team.name, y + 44, text(d.now ? 38 : post ? 44 : 50, 700)); say(c, `#${d.at} for finishes at ${d.event}`, y + (post ? 102 : 116), text(post ? 40 : 44, 700), '#ffd23f'); }]);
    parts.push([post ? 206 : 236, y => d.stats.forEach(([n, l], i) => { const w = 286, x = W / 2 + (i - 1) * (w + 22) - w / 2, h = post ? 176 : 200; c.beginPath(); c.roundRect(x, y + 8, w, h, 34); c.fillStyle = 'rgb(255 255 255/.13)'; c.fill(); c.textAlign = 'center'; c.font = big(post ? 88 : 100); c.fillStyle = '#fff'; c.fillText(n, x + w / 2, y + (post ? 104 : 118)); c.font = text(31, 600); c.fillStyle = '#c9dbe5'; c.fillText(l, x + w / 2, y + (post ? 154 : 172)); })]);
    if (d.awards.length) parts.push([Math.min(3, d.awards.length) * 50 + 20, y => d.awards.slice(0, 3).forEach((a, i) => say(c, a, y + 40 + i * 50, text(35, 700), '#ffe2a0'))]);
  } else {
    parts.push([post ? 74 : 90, y => say(c, d.kind !== 'call' ? 'CHAMPIONS' : d.right ? 'I CALLED IT' : 'MY PICK TO WIN', y + 48, text(post ? 44 : 50, 800), '#ffd23f')]);
    const t = fit(c, d.team.name, 640, 84, 44), b = post ? 78 : 96; t.px = Math.min(t.px, t.lines.length > 1 ? 70 : 84);
    parts.push([b * 2 + 66, y => { c.font = big(t.px); const w = Math.max(...t.lines.map(l => c.measureText(l).width)), x = W / 2 - (b * 2 + 44 + w) / 2, m = y + b + 20; badge(c, d.team, logo, x + b, m, b); c.font = big(t.px); c.fillStyle = '#fff'; c.textAlign = 'left'; t.lines.forEach((l, i) => c.fillText(l, x + b * 2 + 44, m + t.px * .3 + (i - (t.lines.length - 1) / 2) * t.px * .92)); }]);
    if (d.kind === 'call') parts.push([110, y => { say(c, `Picked on ${d.on}`, y + 36, text(38, 600)); say(c, d.right ? (d.end ? `Crowned on ${d.end}` : 'Right all along') : 'Who is yours?', y + 92, text(40, 700), '#ffd23f'); }]);
    else parts.push([110, y => { say(c, `Beat ${d.runnerUp}${d.points ? ` with ${d.points} points` : ''}`, y + 36, text(38, 600)); say(c, [d.place, d.year].filter(Boolean).join(', '), y + 88, text(34, 500), '#c9dbe5'); }]);
  }
  // The island takes the room that is left.
  const top = edge + 100, foot = H - edge - 74, room = foot - top, rest = parts.reduce((s, p) => s + p[0], 0) + parts.length * 14, r = Math.max(130, Math.min(post ? 230 : 310, (room - rest) / 2.26));
  parts.unshift([r * 2.26, y => { island(c, map, y + r * 1.13, r, 'rgb(255 255 255/.14)'); if (d.kind === 'team' || d.kind === 'player') { const b = r * .56, by = y + r * 1.05; c.fillStyle = d.team.color; c.fillRect(W / 2 - 9, by + b, 18, r * .34); badge(c, d.team, logo, W / 2, by, b); } else cup(c, art, d.event, W / 2, y + r * .2, r * 1.85); }]);
  const used = parts.reduce((s, p) => s + p[0], 0), gap = Math.max(0, Math.min(post ? 20 : 46, (room - used) / (parts.length + 1)));
  let y = top + Math.max(0, (room - used - gap * (parts.length - 1)) / 2);
  // Lobby16 mark above, address below.
  c.font = big(58); c.textAlign = 'left'; const mark = c.measureText('Lobby16').width, mx = W / 2 - (mark + 78) / 2, my = edge + 34;
  disc(c, mx + 30, my, 30, '#17b6c4'); c.save(); c.translate(mx, my - 30); c.scale(1.5, 1.5); c.fillStyle = '#ffd23f'; c.fill(new Path2D('M8 23c3-9 9-12 15-11 7 1 11 6 9 12s-8 9-14 8-12-3-10-9z')); c.beginPath(); c.arc(22, 21, 7.5, 0, 7); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); disc(c, 22, 21, 2.6, '#ff5a3c'); c.restore();
  c.font = big(58); c.fillStyle = '#fff'; c.fillText('Lobby16', mx + 78, my + 20);
  for (const [h, paint] of parts) { paint(y); y += h + gap; }
  say(c, 'lobby16gg.github.io', H - edge - 14, text(34, 700));
  return { cv, used, room, logo: !!logo };
}

let box;
export async function openShare(d) {
  if (!box) {
    box = document.createElement('dialog'); box.className = 'share'; box.setAttribute('aria-label', 'Share picture');
    box.innerHTML = `<div class="shp"><img alt=""><p role="status">Making your picture…</p></div><div class="chips" role="group" aria-label="Picture shape">${Object.entries(SIZES).map(([k, v]) => `<button data-size="${k}">${v[0]}</button>`).join('')}</div><div class="row"><button class="btn hot" data-do="send">Share</button><a class="btn" data-do="save">Save picture</a><button class="btn" data-do="close">Close</button></div>`;
    document.body.append(box);
    box.addEventListener('click', e => { const b = e.target.closest('button,a'); if (e.target === box || b?.dataset.do === 'close') box.close(); else if (b?.dataset.size) box.make(b.dataset.size); else if (b?.dataset.do === 'send') navigator.share({ files: [box.file], text: box.words }).catch(() => {}); });
  }
  const img = box.querySelector('img'), note = box.querySelector('p'), send = box.querySelector('[data-do=send]'), save = box.querySelector('[data-do=save]');
  box.words = d.kind === 'call' ? (d.right ? `I called it: ${d.team.name} won ${d.event}! ${d.link}` : `My pick to win ${d.event} is ${d.team.name}. Who is yours? ${d.link}`) : `${d.kind === 'player' ? (d.now ? `${d.name}, now at ${d.now},` : `${d.name}, ${d.team.name}`) : d.kind === 'team' ? d.team.name : `${d.team.name}, ${d.event} champions`} on Lobby16 ${d.link}`;
  box.make = async size => {
    const mine = box.turn = (box.turn || 0) + 1; box.querySelectorAll('[data-size]').forEach(b => b.setAttribute('aria-pressed', b.dataset.size === size)); img.hidden = true; note.hidden = false; note.textContent = 'Making your picture…'; send.hidden = save.hidden = true;
    try {
      const { cv } = await draw(d, size), blob = await new Promise(ok => cv.toBlob(ok, 'image/png')); if (mine !== box.turn) return;
      box.file = new File([blob], `lobby16-${(d.kind === 'player' ? d.name : d.kind === 'team' ? d.team.name : `${d.event} ${d.team.name}`).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`, { type: 'image/png' });
      URL.revokeObjectURL(img.src); img.src = save.href = URL.createObjectURL(blob); save.download = box.file.name; img.alt = d.kind === 'call' ? `My pick to win ${d.event}: ${d.team.name}` : `Picture of ${d.kind === 'player' ? d.name : d.kind === 'team' ? d.team.name : `${d.team.name} winning ${d.event}`}`;
      img.hidden = save.hidden = false; note.hidden = true; send.hidden = !navigator.canShare?.({ files: [box.file] }); save.classList.toggle('hot', send.hidden);
    } catch (e) { console.warn(e); if (mine === box.turn) note.textContent = 'The picture could not be made. Please try again.'; }
  };
  box.showModal(); await box.make('story');
}
export { draw };
