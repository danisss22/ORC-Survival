const cv = document.getElementById('c'), x = cv.getContext('2d');
const img = {}, keys = {};
const CHARS = [
  { id: 'sword', name: 'Swordsman', hp: 4, spd: 80, reach: 36, dmg: 1, atk: 0.4, desc: ['Seimbang', 'Serang 4 arah'] },
  { id: 'woodcutter', name: 'Woodcutter', hp: 5, spd: 68, reach: 30, dmg: 2, atk: 0.5, desc: ['Lambat', 'Tebasan 2x'] },
  { id: 'graverobber', name: 'GraveRobber', hp: 3, spd: 95, reach: 28, dmg: 1, atk: 0.28, desc: ['Cepat', 'Nyawa sedikit'] },
  { id: 'steamman', name: 'SteamMan', hp: 6, spd: 62, reach: 32, dmg: 1, atk: 0.4, desc: ['Tangguh', 'Skill luas'] },
];
const WORLDS = ['Padang Rumput', 'Hutan Cahaya', 'Reruntuhan Batu', 'Dungeon Kelam', 'Gunung Api'];
const PRE = ['Gorak', 'Vexa', 'Mortu', 'Skarn', 'Zulgu', 'Brakk', 'Nyx', 'Durn', 'Ghal', 'Thorg'];
const SUF = ['Penjaga Padang', 'Raja Hutan', 'Penguasa Reruntuhan', 'Tuan Kegelapan', 'Naga Gunung Api'];
const TALK = [
  ['Siapa berani menginjak padangku?', 'Kau akan jadi pupuk!'],
  ['Hutan ini milikku. Pergi atau binasa!', 'Pohon-pohon jadi kuburanmu!'],
  ['Reruntuhan ini menyimpan rahasiaku...', 'Kau akan jadi salah satunya!'],
  ['Kegelapan menyambutmu, pengembara.', 'Tak ada yang keluar hidup-hidup!'],
  ['Api ini akan melahapmu jadi abu!', 'Rasakan amarah gunungku!'],
];
const BUILD = [['farm', 42, 66], ['stock', 278, 66], ['quarry', 42, 200], ['water', 278, 200]];
const DIR = [[0, 1], [-1, 0], [1, 0], [0, -1]];   // bawah, kiri, kanan, atas

function cfg(n) {
  const w = Math.floor(n / 10);
  return {
    w, floor: 't' + (w + 1), goal: 6 + Math.floor(n * 0.4),
    every: Math.max(0.55, 1.8 - n * 0.025), speed: 30 + n * 0.5, orcHp: 1 + Math.floor(n / 20),
    bossHp: 8 + n, bossSpd: 22 + n * 0.3, shotEvery: Math.max(1.4, 3 - n * 0.03), shots: 1 + Math.floor(n / 12),
    fires: w >= 3 ? [[100, 120], [220, 120], [160, 190]] : [],
    name: `${PRE[n % 10]}, ${SUF[w]}`, talk: TALK[w],
  };
}
let state = 'menu', lv = 0, C, p, orcs = [], shots = [], puffs = [], fx = [], boss = null, kills = 0, spawn = 0;
let introDone = false, intro = { t: 0, line: 0, c: 0 }, stars = 0, page = 0, hot = [], clock = 0, last = 0, mute = false, audio;
let save = { open: 1, stars: Array(50).fill(0), ch: 0 };
try {
  const d = JSON.parse(localStorage.getItem('os4'));
  if (d && Array.isArray(d.stars) && d.stars.length === 50) save = d;
} catch {}
const persist = () => { try { localStorage.setItem('os4', JSON.stringify(save)); } catch {} };
const ch = () => CHARS[save.ch];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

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
  lv = n; C = cfg(n); state = 'play'; page = C.w;
  p = { x: 160, y: 150, hp: ch().hp, dir: 0, atk: 0, hurt: 0, move: false, hit: false, sk: 0 };
  orcs = []; shots = []; puffs = []; fx = []; boss = null; kills = 0; spawn = 1; introDone = false;
}
function attack() {
  if (state !== 'play' || p.atk > 0) return;
  p.atk = ch().atk; p.hit = false; beep(220);
  if (ch().id !== 'sword') {   // bantuan arah: menghadap target terdekat
    let best = null, bd = 70;
    for (const o of boss ? [...orcs, boss] : orcs) if (dist(o, p) < bd) { bd = dist(o, p); best = o; }
    if (best) p.dir = best.x < p.x ? 1 : 2;
  }
}
function hurt(o, d) {
  o.hp -= d; o.stun = 0.3; beep(440);
  if (o !== boss && o.hp <= 0) { kills++; puffs.push({ x: o.x, y: o.y, t: 0.3 }); }
}
function check() {
  orcs = orcs.filter(o => o.hp > 0);
  if (boss && boss.hp <= 0) return win();
  if (!boss && !introDone && kills >= C.goal) {
    introDone = true; state = 'intro'; intro = { t: 0, line: 0, c: 0 }; orcs = []; shots = []; beep(110, 0.4);
  }
}
function skill() {
  if (state !== 'play' || p.sk > 0) return;
  p.sk = 6; fx.push({ x: p.x, y: p.y, t: 0.4 }); beep(160, 0.25);
  const R = ch().id === 'steamman' ? 70 : 55;
  for (const o of orcs) if (dist(o, p) < R) hurt(o, 3);
  if (boss && dist(boss, p) < R + 10) hurt(boss, 3);
  shots = shots.filter(s => dist(s, p) >= R);
  check();
}
function advanceIntro() {
  if (intro.t < 2.4) return;
  const txt = C.talk[intro.line];
  if (intro.c < txt.length) { intro.c = txt.length; return; }
  intro.line++; intro.c = 0;
  if (intro.line >= 2) { state = 'play'; boss = { x: 160, y: 70, hp: C.bossHp, max: C.bossHp, stun: 0, shot: 1.5, face: 1 }; }
}
function confirm_() {
  if (state === 'menu') state = 'charsel';
  else if (state === 'charsel') state = 'levels';
  else if (state === 'levels') start(Math.min(save.open, 50) - 1);
  else if (state === 'intro') advanceIntro();
  else if (state === 'win') lv < 49 ? start(lv + 1) : state = 'levels';
  else if (state === 'lose') start(lv);
}
function back() {
  if (state === 'charsel') state = 'menu';
  else if (['levels', 'play', 'pause', 'intro', 'win', 'lose'].includes(state)) state = state === 'levels' ? 'charsel' : 'levels';
}
function pause() { if (state === 'play') state = 'pause'; else if (state === 'pause') state = 'play'; }
function setKey(k, v) {
  keys[k] = v;
  if (!v) return;
  if (k === ' ') state === 'intro' ? advanceIntro() : attack();
  if (k === 'q') skill();
  if (k === 'back' || k === 'backspace') back();
  if (k === 'home') state = 'menu';
  if (k === 'enter') confirm_();
  if (k === 'p' || k === 'escape') {
    if (state === 'levels') state = 'charsel';
    else if (state === 'charsel') state = 'menu';
    else pause();
  }
  if (k === 'm') mute = !mute;
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
  if (!e.repeat) setKey(k, true);
});
addEventListener('keyup', e => setKey(e.key.toLowerCase(), false));
addEventListener('blur', () => { Object.keys(keys).forEach(k => keys[k] = false); if (state === 'play') state = 'pause'; });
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
  if (C.w > 1) return;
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
  const m = ch().hp;
  stars = p.hp === m ? 3 : p.hp >= m / 2 ? 2 : 1;
  save.stars[lv] = Math.max(save.stars[lv], stars);
  save.open = Math.max(save.open, Math.min(50, lv + 2));
  persist(); state = 'win'; beep(660, 0.3);
}
function update(dt) {
  clock += dt;
  if (state === 'intro') { intro.t += dt; if (intro.t > 2.4) intro.c += dt * 35; return; }
  if (state !== 'play') return;
  const c = ch();
  const dx = !!(keys.d || keys.arrowright) - !!(keys.a || keys.arrowleft);
  const dy = !!(keys.s || keys.arrowdown) - !!(keys.w || keys.arrowup);
  p.move = !!(dx || dy);
  if (p.atk <= 0) {
    if (dx) p.dir = dx < 0 ? 1 : 2;
    else if (dy && c.id === 'sword') p.dir = dy < 0 ? 3 : 0;
  }
  const len = Math.hypot(dx, dy) || 1;
  p.x = Math.max(10, Math.min(310, p.x + dx / len * c.spd * dt));
  p.y = Math.max(38, Math.min(232, p.y + dy / len * c.spd * dt));
  collide(p, 0);
  p.hurt -= dt; p.sk -= dt;

  if ((spawn -= dt) <= 0) {
    spawn = C.every * (boss ? 2 : 1);
    const side = Math.floor(Math.random() * 3);
    if (boss || !introDone) orcs.push({
      x: side === 0 ? -20 : side === 1 ? 340 : 80 + Math.random() * 160,
      y: side === 2 ? 265 : 90 + Math.random() * 80, hp: C.orcHp, stun: 0, face: 1,
    });
  }
  if (p.atk > 0) {
    p.atk -= dt;
    if (!p.hit && p.atk < c.atk * 0.55) {
      p.hit = true;
      const [ux, uy] = DIR[p.dir], tol = c.id === 'sword' ? 22 : 26;
      for (const o of boss ? [...orcs, boss] : orcs) {
        const b = o === boss ? 10 : 0, rx = o.x - p.x, ry = o.y - p.y;
        const front = rx * ux + ry * uy, side = Math.abs(rx * uy - ry * ux);
        if (front > -8 && front < c.reach + b && side < tol + b) {
          hurt(o, c.dmg);
          if (o !== boss) { o.x += ux * 14; o.y += uy * 14; }
        }
      }
      check();
      if (state !== 'play') return;
    }
  }
  for (const o of orcs) {
    const ex = p.x - o.x, ey = p.y - o.y, d = Math.hypot(ex, ey) || 1;
    o.face = ex < 0 ? -1 : 1;
    if ((o.stun -= dt) > 0) continue;
    o.x += ex / d * C.speed * dt; o.y += ey / d * C.speed * dt;
    collide(o, C.speed * dt);
    if (d < 12) damage();
  }
  if (boss) {
    const ex = p.x - boss.x, ey = p.y - boss.y, d = Math.hypot(ex, ey) || 1;
    boss.face = ex < 0 ? -1 : 1;
    if ((boss.stun -= dt) <= 0 && d > 45) { boss.x += ex / d * C.bossSpd * dt; boss.y += ey / d * C.bossSpd * dt; }
    if (d < 20) damage();
    if ((boss.shot -= dt) <= 0) {
      boss.shot = C.shotEvery; beep(120, 0.1);
      const a = Math.atan2(ey, ex);
      for (let k = 0; k < C.shots; k++) {
        const aa = a + (k - (C.shots - 1) / 2) * 0.35;
        shots.push({ x: boss.x, y: boss.y, vx: Math.cos(aa) * 70, vy: Math.sin(aa) * 70 });
      }
    }
  }
  for (const s of shots) {
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (Math.hypot(s.x - p.x, s.y - p.y) < 8) { damage(); s.dead = 1; }
  }
  shots = shots.filter(s => !s.dead && s.x > -10 && s.x < 330 && s.y > -10 && s.y < 250);
  for (const [fx_, fy] of C.fires) if (Math.hypot(p.x - fx_, p.y - fy) < 11) damage();
  puffs = puffs.filter(f => (f.t -= dt) > 0);
  fx = fx.filter(f => (f.t -= dt) > 0);
}

function pic(n, px, py, w, fn) {
  const h = w * img[n].height / img[n].width;
  x.drawImage(img[n], px, py, w, h);
  if (fn) hot.push({ x: px, y: py, w, h, fn });
}
function text(s, px, py, size = 10, color = '#fff', al = 'center') {
  x.font = `bold ${size}px monospace`; x.textAlign = al;
  x.lineWidth = 3; x.strokeStyle = '#1b1020'; x.strokeText(s, px, py);
  x.fillStyle = color; x.fillText(s, px, py);
}
function btn(label, px, py, w, h, fn) {
  x.fillStyle = '#3a2a4a'; x.fillRect(px, py, w, h);
  x.strokeStyle = '#ffd23f'; x.lineWidth = 1; x.strokeRect(px + .5, py + .5, w - 1, h - 1);
  text(label, px + w / 2, py + h / 2 + 4, 9);
  hot.push({ x: px, y: py, w, h, fn });
}
function floorFill(n) { x.fillStyle = x.createPattern(img[n], 'repeat'); x.fillRect(0, 0, 320, 240); }
function frame(s, col, row, px, py, flip = 1, sz = 64, oy = 36) {
  x.save();
  x.translate(Math.round(px), Math.round(py));
  x.scale(flip, 1);
  x.drawImage(s, col * sz, row * sz, sz, sz, -sz / 2, -oy, sz, sz);
  x.restore();
}
function drawPlayer(px, py, mode, dir, t, k = 0) {
  const c = ch();
  if (c.id === 'sword') {
    const n = lv >= 0 && C ? [1, 1, 2, 2, 3][C.w] : 1;
    const s = img[(mode === 'atk' ? 'atk' : mode === 'run' ? 'run' : 'idle') + n];
    const cols = mode === 'atk' ? 8 : mode === 'run' ? 8 : (dir === 3 ? 4 : 12);
    frame(s, mode === 'atk' ? Math.min(7, Math.floor(k * 8)) : Math.floor(t * (mode === 'run' ? 12 : 6)) % cols, dir, px, py);
  } else {
    const s = img[c.id + (mode === 'atk' ? '_attack1' : mode === 'run' ? '_walk' : '_idle')];
    const cols = Math.round(s.width / 48);
    frame(s, mode === 'atk' ? Math.min(cols - 1, Math.floor(k * cols)) : Math.floor(t * (mode === 'run' ? 10 : 5)) % cols, 0, px, py, dir === 1 ? -1 : 1, 48, 34);
  }
}
function drawBoss(bx, by, size) {
  const n = lv, bob = Math.sin(clock * 4) * 2;
  x.fillStyle = '#0006'; x.beginPath(); x.ellipse(bx, by, size / 2.4, size / 7, 0, 0, 7); x.fill();
  x.drawImage(img.monsters, (n % 10) * 32, Math.floor(n / 10) * 32, 32, 32, bx - size / 2, by - size + bob, size, size);
}
function scene() {
  floorFill(C.floor);
  const list = [
    ...(C.w < 2 ? BUILD.map(([n, bx, by]) => ({ y: by, d: () => pic(n, bx - 28, by - 56, 56) })) : []),
    ...C.fires.map(([fx_, fy]) => ({ y: fy, d: () => x.drawImage(img.fire, 80, Math.floor(clock * 10) % 6 * 48, 48, 48, fx_ - 24, fy - 30, 48, 48) })),
    ...orcs.map(o => ({ y: o.y, d: () => {
      x.globalAlpha = o.stun > 0 ? 0.5 : 1;
      frame(img.orc, Math.floor(clock * 10) % 6, 0, o.x, o.y - 4, o.face);
      x.globalAlpha = 1;
    } })),
  ];
  if (boss && state !== 'intro') list.push({ y: boss.y, d: () => {
    x.globalAlpha = boss.stun > 0 ? 0.5 : 1; drawBoss(boss.x, boss.y, 48); x.globalAlpha = 1;
    x.fillStyle = '#000a'; x.fillRect(boss.x - 20, boss.y - 56, 40, 4);
    x.fillStyle = '#e03030'; x.fillRect(boss.x - 20, boss.y - 56, 40 * Math.max(0, boss.hp / boss.max), 4);
  } });
  list.push({ y: p.y, d: () => {
    x.globalAlpha = p.hurt > 0 && Math.floor(p.hurt * 12) % 2 ? 0.35 : 1;
    const c = ch();
    if (p.atk > 0) drawPlayer(p.x, p.y, 'atk', p.dir, clock, 1 - p.atk / c.atk);
    else drawPlayer(p.x, p.y, p.move ? 'run' : 'idle', p.dir, clock);
    x.globalAlpha = 1;
  } });
  list.sort((a, b) => a.y - b.y).forEach(e => e.d());
  for (const s of shots) { x.fillStyle = '#ff5030'; x.beginPath(); x.arc(s.x, s.y, 4, 0, 7); x.fill(); x.fillStyle = '#ffe27a'; x.beginPath(); x.arc(s.x, s.y, 2, 0, 7); x.fill(); }
  for (const f of puffs) text('✦', f.x, f.y, 10 + (0.3 - f.t) * 50, '#ffe27a');
  for (const f of fx) { x.strokeStyle = '#7fe0ff'; x.lineWidth = 2; x.beginPath(); x.arc(f.x, f.y - 10, (0.4 - f.t) * 150, 0, 7); x.stroke(); }
  for (let i = 0; i < p.hp; i++) pic('heart', 6 + i * 15, 5, 13);
  if (boss) {
    text(C.name, 160, 34, 8, '#ff8080');
    x.fillStyle = '#0008'; x.fillRect(90, 38, 140, 5);
    x.fillStyle = '#e03030'; x.fillRect(90, 38, 140 * Math.max(0, boss.hp / boss.max), 5);
  } else {
    text(`Level ${lv + 1}  Musuh ${kills}/${C.goal}`, 185, 14);
    x.fillStyle = '#0008'; x.fillRect(130, 19, 110, 4);
    x.fillStyle = '#ffd23f'; x.fillRect(130, 19, 110 * Math.min(1, kills / C.goal), 4);
  }
  pic('pause', 292, 4, 24, pause);
  const ic = CHARS.indexOf(ch());
  x.drawImage(img.skills, ic * 32, 0, 32, 32, 6, 212, 22, 22);
  hot.push({ x: 6, y: 212, w: 22, h: 22, fn: skill });
  if (p.sk > 0) { x.fillStyle = '#000b'; x.fillRect(6, 212, 22, 22 * Math.min(1, p.sk / 6)); }
  text('Q', 34, 228, 9);
}
function drawIntro() {
  scene();
  const t = intro.t;
  x.fillStyle = `rgba(0,0,0,${Math.min(0.6, t)})`; x.fillRect(0, 0, 320, 240);
  x.save();
  if (t < 2.4) x.translate((Math.random() - .5) * 4, (Math.random() - .5) * 4);
  if (t < 1.4 && Math.floor(t * 6) % 2 === 0) text('⚠ PERINGATAN ⚠', 160, 100, 18, '#ff4040');
  if (t < 1.4) text('Sesuatu yang besar mendekat...', 160, 120, 10);
  if (t >= 1) { const d = Math.min(1, t - 1); drawBoss(160, -10 + 130 * d * d, 96); }
  x.restore();
  if (t >= 2.4) {
    x.fillStyle = '#1b1020ee'; x.fillRect(10, 158, 300, 74);
    x.strokeStyle = '#ffd23f'; x.lineWidth = 1; x.strokeRect(10.5, 158.5, 299, 73);
    text(C.name, 18, 174, 9, '#ff8080', 'left');
    text(C.talk[intro.line].slice(0, Math.floor(intro.c)), 18, 194, 9, '#fff', 'left');
    if (intro.c >= C.talk[intro.line].length) text('Enter / ketuk ▶', 302, 224, 8, '#ffd23f', 'right');
  }
  hot.push({ x: 0, y: 0, w: 320, h: 240, fn: advanceIntro });
}
function draw() {
  x.setTransform(2, 0, 0, 2, 0, 0);
  x.imageSmoothingEnabled = false;
  hot = [];
  if (state === 'menu') {
    floorFill('t4');
    text('ORC SURVIVAL', 160, 62, 28, '#ffd23f');
    text('50 level · 50 bos · 4 pahlawan', 160, 84);
    btn('MULAI', 120, 110, 80, 24, confirm_);
    text('Gerak: WASD/panah · Serang: Spasi', 160, 180, 9);
    text('Skill: Q · Jeda: P · Suara: M', 160, 194, 9);
    return;
  }
  if (state === 'charsel') {
    floorFill('t4');
    text('PILIH PAHLAWAN', 160, 30, 16, '#ffd23f');
    CHARS.forEach((c, i) => {
      const px = 8 + i * 78, on = save.ch === i;
      x.fillStyle = on ? '#4a3a6a' : '#2a1d38'; x.fillRect(px, 46, 72, 130);
      x.strokeStyle = on ? '#ffd23f' : '#6a5a7a'; x.lineWidth = 1; x.strokeRect(px + .5, 46.5, 71, 129);
      if (c.id === 'sword') x.drawImage(img.idle1, 0, 0, 64, 64, px + 4, 52, 64, 64);
      else x.drawImage(img[c.id + '_idle'], 0, 0, 48, 48, px + 12, 56, 48, 48);
      text(c.name, px + 36, 124, 8);
      text(`HP ${c.hp}  Jarak ${c.reach}`, px + 36, 138, 7, '#ffd23f');
      text(c.desc[0], px + 36, 150, 7); text(c.desc[1], px + 36, 160, 7);
      x.drawImage(img.skills, i * 32, 0, 32, 32, px + 24, 164, 12, 12);
      hot.push({ x: px, y: 46, w: 72, h: 130, fn: () => { save.ch = i; persist(); } });
    });
    btn('⌂', 4, 4, 24, 22, () => state = 'menu');
    btn('LANJUT', 120, 192, 80, 22, confirm_);
    btn('← Kembali', 4, 4, 56, 18, back);
    return;
  }
  if (state === 'levels') {
    floorFill('t' + (page + 1));
    x.fillStyle = '#000a'; x.fillRect(0, 0, 320, 240);
    text(`DUNIA ${page + 1}: ${WORLDS[page]}`, 160, 28, 12, '#ffd23f');
    for (let k = 0; k < 10; k++) {
      const n = page * 10 + k, px = 32 + (k % 5) * 58, py = 50 + Math.floor(k / 5) * 66, open = n < save.open;
      pic(open ? (save.stars[n] ? 'node2' : 'node1') : 'node5', px, py, 38, open ? () => start(n) : null);
      text(String(n + 1), px + 19, py + 24, 11);
      if (open) for (let s = 0; s < 3; s++) pic(save.stars[n] > s ? 'star1' : 'star2', px + 4 + s * 11, py + 42, 10);
    }
    if (page > 0) btn('<', 4, 100, 22, 28, () => page--);
    if (page < 4) btn('>', 294, 100, 22, 28, () => page++);
    btn('⌂', 4, 4, 24, 22, () => state = 'menu');
    btn('↩', 32, 4, 24, 22, () => state = 'charsel');
    btn('Ganti Karakter', 110, 196, 100, 18, () => state = 'charsel');
    btn('← Menu', 4, 4, 48, 18, () => state = 'menu');
    text(`${ch().name} · tiap level ada bos`, 160, 230, 8);
    return;
  }
  if (state === 'intro') return drawIntro();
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
    text(lv === 49 ? 'TAMAT! Semua 50 bos kalah!' : `Bos ${C.name.split(',')[0]} dikalahkan! Enter: lanjut`, 160, 222, 8);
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
const NAMES = ('t1 t2 t3 t4 t5 orc farm stock quarry water fire heart pause win1 win2 win3 lose resume again quit ' +
  'idle1 idle2 idle3 run1 run2 run3 atk1 atk2 atk3 monsters skills star1 star2 node1 node2 node5 ' +
  'woodcutter_idle woodcutter_walk woodcutter_attack1 graverobber_idle graverobber_walk graverobber_attack1 ' +
  'steamman_idle steamman_walk steamman_attack1').split(' ');
Promise.all(NAMES.map(n => new Promise((ok, fail) => {
  img[n] = new Image(); img[n].onload = ok; img[n].onerror = () => fail(n); img[n].src = `assets/${n}.png`;
}))).then(() => requestAnimationFrame(loop))
  .catch(n => document.body.append('Gagal memuat aset: ' + n));
