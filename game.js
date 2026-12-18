const cv = document.getElementById('c'), x = cv.getContext('2d');
const img = {};
const BUILD = [['farm', 42, 66], ['stock', 278, 66], ['quarry', 42, 200], ['water', 278, 200]];
let paused = false;
// dorong entitas keluar dari bangunan, lalu geser menyamping agar tidak macet
function collide(e, slide) {
  for (const [, bx, by] of BUILD) {
    const dx = e.x - bx, dy = e.y - (by - 6), d = Math.hypot(dx, dy) || 1;
    if (d >= 24) continue;
    e.x = bx + dx / d * 24 - dy / d * slide;
    e.y = by - 6 + dy / d * 24 + dx / d * slide;
  }
}
const keys = {};
let p, orcs, score, spawn, last = 0, best = 0;
try { best = +localStorage.getItem('best') || 0; } catch {}

function reset() {
  p = { x: 160, y: 120, hp: 3, face: 1, atk: 0, hurt: 0, move: false };
  orcs = []; score = 0; spawn = 1; paused = false;
}
function setKey(k, v) {
  keys[k] = v;
  if (v && k === 'p' && p.hp > 0) paused = !paused;
  if (v && k === ' ' && !paused && p.atk <= 0) { p.atk = 0.4; p.hit = false; }
  if (v && k === 'r') reset();
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
  if (!e.repeat) setKey(k, true);
});
addEventListener('keyup', e => setKey(e.key.toLowerCase(), false));
addEventListener('blur', () => Object.keys(keys).forEach(k => keys[k] = false));
document.querySelectorAll('button').forEach(b => {
  b.onpointerdown = () => setKey(b.dataset.k, true);
  b.onpointerup = b.onpointerleave = b.onpointercancel = () => setKey(b.dataset.k, false);
});

function update(dt) {
  if (p.hp <= 0 || paused) return;
  let dx = !!(keys.d || keys.arrowright) - !!(keys.a || keys.arrowleft);
  let dy = !!(keys.s || keys.arrowdown) - !!(keys.w || keys.arrowup);
  p.move = dx || dy;
  if (dx) p.face = dx;
  const len = Math.hypot(dx, dy) || 1;
  p.x = Math.max(10, Math.min(310, p.x + dx / len * 80 * dt));
  p.y = Math.max(20, Math.min(230, p.y + dy / len * 80 * dt));
  collide(p, 0);
  p.hurt -= dt;

  if ((spawn -= dt) <= 0) {
    spawn = Math.max(0.5, 2 - score * 0.05);
    orcs.push({ x: Math.random() < 0.5 ? -20 : 340, y: 20 + Math.random() * 210 });
  }
  if (p.atk > 0) {
    p.atk -= dt;
    if (!p.hit && p.atk < 0.25) {          // satu kali cek pada bingkai tebasan
      p.hit = true;
      orcs = orcs.filter(o => {
        const front = (o.x - p.x) * p.face;
        const kena = front > -8 && front < 36 && Math.abs(o.y - p.y) < 22;
        if (kena) score++;
        return !kena;
      });
      if (score > best) {
        best = score;
        try { localStorage.setItem('best', best); } catch {}
      }
    }
  }
  for (const o of orcs) {
    const ex = p.x - o.x, ey = p.y - o.y, d = Math.hypot(ex, ey) || 1;
    o.face = ex < 0 ? -1 : 1;
    o.x += ex / d * 35 * dt; o.y += ey / d * 35 * dt;
    collide(o, 40 * dt);
    if (d < 12 && p.hurt <= 0) { p.hp--; p.hurt = 1; }
  }
}

function sprite(s, frame, px, py, face) {
  x.save();
  x.translate(Math.round(px), Math.round(py));
  x.scale(face || 1, 1);
  x.drawImage(s, frame * 64, 0, 64, 64, -32, -40, 64, 64);
  x.restore();
}
function ui(n, px, py, w) {
  x.imageSmoothingEnabled = true;
  x.drawImage(img[n], px, py, w, w * img[n].height / img[n].width);
  x.imageSmoothingEnabled = false;
}
function draw(t) {
  x.setTransform(2, 0, 0, 2, 0, 0);
  x.imageSmoothingEnabled = false;
  if (paused) t = 0;
  x.fillStyle = x.createPattern(img.grass, 'repeat');
  x.fillRect(0, 0, 320, 240);
  const all = [...orcs, p, ...BUILD.map(([n, bx, by]) => ({ n, x: bx, y: by }))].sort((a, b) => a.y - b.y);
  for (const e of all) {
    if (e.n) ui(e.n, e.x - 28, e.y - 56, 56);
    else if (e !== p) sprite(img.orc, Math.floor(t * 10) % 6, e.x, e.y, e.face);
    else if (p.atk > 0) sprite(img.slice, Math.min(7, Math.floor((0.4 - p.atk) * 20)), p.x, p.y, p.face);
    else if (p.move) sprite(img.walk, Math.floor(t * 10) % 6, p.x, p.y, p.face);
    else sprite(img.idle, Math.floor(t * 6) % 4, p.x, p.y, p.face);
  }
  for (let i = 0; i < p.hp; i++) ui('heart', 6 + i * 16, 4, 14);
  x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3;
  x.font = 'bold 10px monospace'; x.textAlign = 'center';
  const info = `Skor ${score}  Rekor ${best}`;
  x.strokeText(info, 160, 14); x.fillText(info, 160, 14);
  ui('pause', 292, 4, 24);
  if (paused) { x.strokeText('JEDA', 160, 120); x.fillText('JEDA', 160, 120); }
  if (p.hp <= 0) {
    ui('panel', 70, 62, 180);
    ui('header', 80, 34, 160);
    x.fillStyle = '#4a2a12';
    x.fillText(`Skor akhir: ${score}`, 160, 112);
    ui('restart', 136, 122, 48);
  }
}
function loop(ms) {
  const t = ms / 1000, dt = Math.min(0.05, t - last);
  last = t;
  update(dt); draw(t);
  requestAnimationFrame(loop);
}
Promise.all(['walk', 'idle', 'slice', 'orc', 'grass', 'farm', 'stock', 'quarry', 'water', 'heart', 'restart', 'pause', 'header', 'panel'].map(n => new Promise((ok, fail) => {
  img[n] = new Image(); img[n].onload = ok; img[n].onerror = fail; img[n].src = `assets/${n}.png`;
}))).then(() => { reset(); requestAnimationFrame(loop); })
  .catch(() => document.body.append('Gagal memuat aset.'));
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const mx = (e.clientX - r.left) * 320 / r.width, my = (e.clientY - r.top) * 240 / r.height;
  if (p.hp <= 0) { if (mx > 136 && mx < 184 && my > 122 && my < 171) reset(); }
  else if (mx > 288 && my < 32) paused = !paused;
});
