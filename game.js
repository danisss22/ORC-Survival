const cv = document.getElementById('c'), x = cv.getContext('2d');
const img = {}, keys = {};
const LEVELS = [
  { floor: 'grass', goal: 10, every: 1.7, speed: 32, orcHp: 1, hp: 3, reach: 30, fires: [] },
  { floor: 'floor2', goal: 18, every: 1.25, speed: 40, orcHp: 1, hp: 4, reach: 34, fires: [] },
  { floor: 'floor3', goal: 22, every: 1.3, speed: 42, orcHp: 2, hp: 5, reach: 38, fires: [[100, 120], [220, 120], [160, 190]] },
];
const BUILD = [['farm', 42, 66], ['stock', 278, 66], ['quarry', 42, 200], ['water', 278, 200]];
const DIR = [[0, 1], [-1, 0], [1, 0], [0, -1]];   // urutan baris sprite: bawah, kiri, kanan, atas
let state = 'menu', lv = 0, p, orcs, puffs, kills, spawn, stars = 0, hot = [], clock = 0, last = 0, mute = false, audio;
let save = { open: 1, stars: [0, 0, 0] };
try {
  const d = JSON.parse(localStorage.getItem('os3'));
  if (d && Array.isArray(d.stars)) save = d;
} catch {}

function beep(f, d = 0.08) {
  if (mute) return;
  try {
    audio = audio || new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'square'; o.frequency.value = f; g.gain.value = 0.04;
    o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + d);
  } catch {}
}
function start(n) {
  lv = n; state = 'play';
  p = { x: 160, y: 130, hp: LEVELS[n].hp, dir: 0, atk: 0, hurt: 0, move: false, hit: false };
  orcs = []; puffs = []; kills = 0; spawn = 1;
}
function attack() {
  if (state === 'play' && p.atk <= 0) { p.atk = 0.4; p.hit = false; beep(220); }
}
function confirm_() {
  if (state === 'menu') state = 'levels';
  else if (state === 'levels') start(save.open - 1);
  else if (state === 'win') lv < 2 ? start(lv + 1) : state = 'levels';
  else if (state === 'lose') start(lv);
}
function pause() {
  if (state === 'play') state = 'pause';
  else if (state === 'pause') state = 'play';
}
function setKey(k, v) {
  keys[k] = v;
  if (!v) return;
  if (k === ' ') attack();
  if (k === 'enter') confirm_();
  if (k === 'p' || k === 'escape') pause();
  if (k === 'm') mute = !mute;
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
  if (!e.repeat) setKey(k, true);
});
addEventListener('keyup', e => setKey(e.key.toLowerCase(), false));
addEventListener('blur', () => {
  Object.keys(keys).forEach(k => keys[k] = false);
  if (state === 'play') state = 'pause';
});
document.querySelectorAll('button').forEach(b => {
  b.onpointerdown = () => setKey(b.dataset.k, true);
  b.onpointerup = b.onpointerleave = b.onpointercancel = () => setKey(b.dataset.k, false);
});
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const mx = (e.clientX - r.left) * 320 / r.width, my = (e.clientY - r.top) * 240 / r.height;
  const h = hot.find(h => mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h);
  if (h) h.fn();
});

function collide(e, slide) {
  if (lv === 2) return;
  for (const [, bx, by] of BUILD) {
    const dx = e.x - bx, dy = e.y - (by - 6), d = Math.hypot(dx, dy) || 1;
    if (d >= 24) continue;
    e.x = bx + dx / d * 24 - dy / d * slide;
    e.y = by - 6 + dy / d * 24 + dx / d * slide;
  }
}
function damage() {
  if (p.hurt > 0) return;
  p.hp--; p.hurt = 1.2; beep(90, 0.2);
  if (p.hp <= 0) state = 'lose';
}
function win() {
  const L = LEVELS[lv];
  stars = p.hp === L.hp ? 3 : p.hp >= L.hp / 2 ? 2 : 1;
  save.stars[lv] = Math.max(save.stars[lv], stars);
  save.open = Math.max(save.open, Math.min(3, lv + 2));
  try { localStorage.setItem('os3', JSON.stringify(save)); } catch {}
  state = 'win'; beep(660, 0.3);
}
function update(dt) {
  if (state !== 'play') return;
  const L = LEVELS[lv];
  clock += dt;
  const dx = !!(keys.d || keys.arrowright) - !!(keys.a || keys.arrowleft);
  const dy = !!(keys.s || keys.arrowdown) - !!(keys.w || keys.arrowup);
  p.move = !!(dx || dy);
  if (p.atk <= 0) {
    if (dx) p.dir = dx < 0 ? 1 : 2;
    else if (dy) p.dir = dy < 0 ? 3 : 0;
  }
  const len = Math.hypot(dx, dy) || 1;
  p.x = Math.max(10, Math.min(310, p.x + dx / len * 80 * dt));
  p.y = Math.max(32, Math.min(232, p.y + dy / len * 80 * dt));
  collide(p, 0);
  p.hurt -= dt;

  if ((spawn -= dt) <= 0) {
    spawn = L.every;
    const side = Math.floor(Math.random() * 3);   // kiri, kanan, bawah
    orcs.push({
      x: side === 0 ? -20 : side === 1 ? 340 : 80 + Math.random() * 160,
      y: side === 2 ? 265 : 90 + Math.random() * 80,
      hp: L.orcHp, stun: 0, face: 1,
    });
  }
  if (p.atk > 0) {
    p.atk -= dt;
    if (!p.hit && p.atk < 0.22) {
      p.hit = true;
      const [ux, uy] = DIR[p.dir];
      for (const o of orcs) {
        const rx = o.x - p.x, ry = o.y - p.y;
        const front = rx * ux + ry * uy, side = Math.abs(rx * uy - ry * ux);
        if (front > -8 && front < L.reach && side < 22) {
          o.hp--; o.stun = 0.3; o.x += ux * 14; o.y += uy * 14; beep(440);
          if (o.hp <= 0) { kills++; puffs.push({ x: o.x, y: o.y, t: 0.3 }); }
        }
      }
      orcs = orcs.filter(o => o.hp > 0);
      if (kills >= L.goal) return win();
    }
  }
  for (const o of orcs) {
    const ex = p.x - o.x, ey = p.y - o.y, d = Math.hypot(ex, ey) || 1;
    o.face = ex < 0 ? -1 : 1;
    if ((o.stun -= dt) > 0) continue;
    o.x += ex / d * L.speed * dt; o.y += ey / d * L.speed * dt;
    collide(o, L.speed * dt);
    if (d < 12) damage();
  }
  for (const [fx, fy] of L.fires) if (Math.hypot(p.x - fx, p.y - fy) < 11) damage();
  puffs = puffs.filter(f => (f.t -= dt) > 0);
}

function pic(n, px, py, w, fn) {
  const h = w * img[n].height / img[n].width;
  x.drawImage(img[n], px, py, w, h);
  if (fn) hot.push({ x: px, y: py, w, h, fn });
}
function text(s, px, py, size = 10, color = '#fff') {
  x.font = `bold ${size}px monospace`; x.textAlign = 'center';
  x.lineWidth = 3; x.strokeStyle = '#1b1020'; x.strokeText(s, px, py);
  x.fillStyle = color; x.fillText(s, px, py);
}
function frame(s, col, row, px, py, flip = 1) {
  x.save();
  x.translate(Math.round(px), Math.round(py));
  x.scale(flip, 1);
  x.drawImage(s, col * 64, row * 64, 64, 64, -32, -36, 64, 64);
  x.restore();
}
function scene() {
  const L = LEVELS[lv];
  x.fillStyle = x.createPattern(img[L.floor], 'repeat');
  x.fillRect(0, 0, 320, 240);
  const list = [
    ...(lv < 2 ? BUILD.map(([n, bx, by]) => ({ y: by, d: () => pic(n, bx - 28, by - 56, 56) })) : []),
    ...L.fires.map(([fx, fy]) => ({ y: fy, d: () => x.drawImage(img.fire, 80, Math.floor(clock * 10) % 6 * 48, 48, 48, fx - 24, fy - 30, 48, 48) })),
    ...orcs.map(o => ({ y: o.y, d: () => {
      x.globalAlpha = o.stun > 0 ? 0.5 : 1;
      frame(img.orc, Math.floor(clock * 10) % 6, 0, o.x, o.y - 4, o.face);
      x.globalAlpha = 1;
    } })),
    { y: p.y, d: () => {
      const n = lv + 1;
      x.globalAlpha = p.hurt > 0 && Math.floor(p.hurt * 12) % 2 ? 0.35 : 1;
      if (p.atk > 0) frame(img['atk' + n], Math.min(7, Math.floor((0.4 - p.atk) * 20)), p.dir, p.x, p.y);
      else if (p.move) frame(img['run' + n], Math.floor(clock * 12) % 8, p.dir, p.x, p.y);
      else frame(img['idle' + n], Math.floor(clock * 6) % (p.dir === 3 ? 4 : 12), p.dir, p.x, p.y);
      x.globalAlpha = 1;
    } },
  ];
  list.sort((a, b) => a.y - b.y).forEach(e => e.d());
  for (const f of puffs) text('✦', f.x, f.y, 10 + (0.3 - f.t) * 50, '#ffe27a');
  for (let i = 0; i < p.hp; i++) pic('heart', 6 + i * 15, 5, 13);
  text(`Level ${lv + 1}   Orc ${kills}/${L.goal}`, 185, 14);
  x.fillStyle = '#0008'; x.fillRect(130, 19, 110, 4);
  x.fillStyle = '#ffd23f'; x.fillRect(130, 19, 110 * Math.min(1, kills / L.goal), 4);
  pic('pause', 292, 4, 24, pause);
}
function draw() {
  x.setTransform(2, 0, 0, 2, 0, 0);
  x.imageSmoothingEnabled = false;
  hot = [];
  if (state === 'menu' || state === 'levels') {
    x.fillStyle = x.createPattern(img.floor3, 'repeat');
    x.fillRect(0, 0, 320, 240);
    if (state === 'menu') {
      text('ORC SURVIVAL', 160, 60, 28, '#ffd23f');
      text('Kalahkan orc, buka 3 level', 160, 82);
      pic('play', 130, 100, 60, confirm_);
      text('Gerak: WASD/panah · Serang: Spasi', 160, 194, 9);
      text('Jeda: P · Suara: M', 160, 208, 9);
    } else {
      text('PILIH LEVEL', 160, 50, 18, '#ffd23f');
      for (let i = 0; i < 3; i++) {
        const px = 45 + i * 85, open = i < save.open;
        pic(open ? 'lv' + (i + 1) : 'lock', px, 80, 60, open ? () => start(i) : null);
        frame(img['idle' + (i + 1)], 0, 0, px + 30, 165);
        text(open ? '★'.repeat(save.stars[i]) + '☆'.repeat(3 - save.stars[i]) : 'terkunci', px + 30, 200, 10, '#ffd23f');
      }
    }
    return;
  }
  scene();
  if (state === 'play') return;
  hot = [];
  x.fillStyle = '#000a'; x.fillRect(0, 0, 320, 240);
  if (state === 'pause') {
    text('JEDA', 160, 60, 20);
    pic('resume', 112, 80, 96, pause);
    pic('again', 112, 112, 96, () => start(lv));
    pic('quit', 112, 144, 96, () => state = 'levels');
  } else if (state === 'win') {
    pic('win' + stars, 70, 45, 180);
    hot.push({ x: 82, y: 135, w: 66, h: 32, fn: () => start(lv) }, { x: 172, y: 135, w: 66, h: 32, fn: confirm_ });
    text(lv === 2 ? 'Semua level selesai! NEXT: menu level' : 'Enter: lanjut', 160, 222, 9);
  } else {
    pic('lose', 70, 45, 180);
    hot.push({ x: 112, y: 138, w: 96, h: 36, fn: () => start(lv) });
    pic('quit', 122, 205, 76, () => state = 'levels');
  }
}
function loop(ms) {
  const t = ms / 1000, dt = Math.min(0.05, t - last);
  last = t;
  update(dt); draw();
  requestAnimationFrame(loop);
}
const NAMES = 'grass floor2 floor3 orc farm stock quarry water fire heart pause play lv1 lv2 lv3 lock win1 win2 win3 lose resume again quit idle1 idle2 idle3 run1 run2 run3 atk1 atk2 atk3'.split(' ');
Promise.all(NAMES.map(n => new Promise((ok, fail) => {
  img[n] = new Image(); img[n].onload = ok; img[n].onerror = () => fail(n); img[n].src = `assets/${n}.png`;
}))).then(() => requestAnimationFrame(loop))
  .catch(n => document.body.append('Gagal memuat aset: ' + n));
