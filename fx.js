// ひとふでナイト・てわけナイト共通の演出：火花・波紋・飛び出す文字・打ち上げ花火・紙ふぶき・流れ星・背景の街あかり
// 同じ中身を2つのゲームのフォルダに置く（tools/all-check.sh で確かめられる）。遊びの決まりには関わらない。
window.AOFX = (() => {
'use strict';
const TAU = Math.PI * 2, calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
const COLORS = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff', '#d9a8ff', '#ffb36b'];
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const MAX = 520;                         // 粒の数の上限（古いスマホでも重くならないように）
let bits = [], rings = [], words = [], shells = [], beams = [], flashV = 0, flashC = '#fff', quake = 0, time = 0, star = null, nextStar = 4;
const add = p => { if (bits.length < MAX) bits.push(p); };

function clear() { bits = []; rings = []; words = []; shells = []; beams = []; flashV = 0; quake = 0; }
function spark(x, y, col, n = 8, v = 90, size = 2.6) {
  for (let i = 0, m = calm ? Math.ceil(n / 3) : n; i < m; i++) { const a = rnd(0, TAU), s = rnd(0.35, 1) * v; add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 60, life: rnd(0.35, 0.75), t: 0, col: i % 3 ? col : '#fff', r: rnd(0.6, 1) * size, kind: i % 4 ? 0 : 1 }); }
}
function ring(x, y, r, col, w = 4, life = 0.45) { rings.push({ x, y, r, col, w, life, t: 0 }); }
function word(s, x, y, size, col = '#ffe27a', life = 0.9) { words.push({ s, x, y, size, col, life, t: 0 }); }
function flash(v, col = '#fff') { if (!calm) { flashV = Math.max(flashV, v); flashC = col; } }
function shake(v) { if (!calm) quake = Math.max(quake, v); }
// 花火の形：0 丸 1 二重の丸 2 ハート 3 星 4 りんご 5 しだれ
function burst(x, y, size, kind, col) {
  const n = calm ? 14 : kind === 5 ? 34 : 40, c2 = pick(COLORS);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU; let ux = Math.cos(a), uy = Math.sin(a), k = 1;
    if (kind === 1) k = i % 2 ? 1 : 0.55;
    else if (kind === 2) { ux = 0.95 * Math.pow(Math.sin(a), 3); uy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16; }
    else if (kind === 3) k = 0.45 + 0.55 * Math.abs(((i / n * 5) % 1) * 2 - 1);
    else if (kind === 4) { const h = Math.abs(a - Math.PI * 1.5); k = 1 - 0.32 * Math.exp(-h * h * 7); if (i % 9 === 0) { ux = 0.12 + i / n * 0.3; uy = -1.05 - i / n * 0.25; k = 1; } }
    else k = rnd(0.88, 1);
    const v = size * k * 1.9;
    add({ x, y, vx: ux * v, vy: uy * v, g: kind === 5 ? 80 : 26, drag: 2.1, life: kind === 5 ? 1.9 : 1.35, t: 0, col: kind === 4 ? (i % 9 === 0 ? '#4fbf4f' : col) : kind === 1 && i % 2 === 0 ? c2 : col, r: kind === 5 ? 2.2 : 2.8, kind: 2 });
  }
  if (!calm) for (let i = 0; i < 8; i++) { const a = rnd(0, TAU), v = rnd(0.1, 0.8) * size * 1.6; add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 20, drag: 2, life: rnd(0.8, 1.6), t: -rnd(0.1, 0.4), col: '#fff', r: 1.8, kind: 1 }); }
  ring(x, y, size * 0.9, col, 3, 0.4);
}
// 地面から打ち上がって開く花火。bang は開いた時に呼ぶ（音）
function shell(x, y, delay, o = {}) { shells.push({ x, y, from: o.from == null ? y + 260 : o.from, t: -delay, up: o.up || 0.55, size: o.size || rnd(60, 105), kind: o.kind == null ? pick([0, 1, 1, 2, 3, 4, 5]) : o.kind, col: o.col || pick(COLORS), bang: o.bang }); }
function confetti(W, n = 70) { for (let i = 0; i < (calm ? 12 : n); i++) add({ x: rnd(0, W), y: rnd(-120, -10), vx: rnd(-25, 25), vy: rnd(60, 150), g: 30, life: rnd(2, 3.4), t: 0, col: pick(COLORS), r: rnd(3, 5.5), kind: 3, spin: rnd(3, 9) }); }
function beam(x, y, col) { if (!calm) beams.push({ x, y, col, t: 0, a: rnd(-0.5, 0.5) }); }

function step(dt) {
  time += dt; flashV = Math.max(0, flashV - dt * 3.2); quake = Math.max(0, quake - dt * 3);
  for (const s of shells) { s.t += dt; if (s.t >= s.up && !s.done) { s.done = true; burst(s.x, s.y, s.size, s.kind, s.col); if (s.bang) s.bang(s.size); } }
  shells = shells.filter(s => !s.done);
  for (const p of bits) { p.t += dt; if (p.t < 0) continue; const k = p.drag ? Math.exp(-p.drag * dt) : 1; p.vx *= k; p.vy = p.vy * k + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  bits = bits.filter(p => p.t < p.life);
  for (const a of [rings, words, beams]) for (const p of a) p.t += dt;
  rings = rings.filter(p => p.t < p.life); words = words.filter(p => p.t < p.life); beams = beams.filter(p => p.t < 1.6);
  if (!calm && (nextStar -= dt) < 0) { star = { x: rnd(0.1, 0.9), y: rnd(0.03, 0.3), t: 0, d: Math.random() < 0.5 ? 1 : -1 }; nextStar = rnd(4, 10); }
  if (star && (star.t += dt) > 0.9) star = null;
}
const quakeXY = () => quake > 0 ? [Math.sin(time * 71) * 7 * quake, Math.cos(time * 57) * 5 * quake] : [0, 0];

function drawBack(ctx, W, H) {           // 盤の後ろ：流れ星と、光の柱
  if (star) { const k = star.t / 0.9, x = (star.x + star.d * k * 0.35) * W, y = (star.y + k * 0.16) * H; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; for (let i = 0; i < 6; i++) { ctx.globalAlpha = (1 - k) * (1 - i / 6) * 0.9; ctx.lineWidth = 2.4 - i * 0.3; ctx.beginPath(); ctx.moveTo(x - star.d * i * 11, y - i * 5); ctx.lineTo(x - star.d * (i + 1) * 11, y - (i + 1) * 5); ctx.stroke(); } ctx.globalAlpha = 1; }
  for (const b of beams) { const k = b.t / 1.6, L = Math.max(W, H) * 1.3; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a + Math.sin(b.t * 2.4) * 0.25); ctx.globalAlpha = 0.24 * Math.sin(k * Math.PI); const g = ctx.createLinearGradient(0, 0, 0, -L); g.addColorStop(0, b.col); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-L * 0.13, -L); ctx.lineTo(L * 0.13, -L); ctx.lineTo(5, 0); ctx.fill(); ctx.restore(); }
}
function star4(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill(); }
function draw(ctx, W, H) {
  ctx.save(); ctx.lineCap = 'round';
  for (const r of rings) { if (r.t < 0) continue; const k = r.t / r.life, e = 1 - (1 - k) * (1 - k); ctx.globalAlpha = 1 - k; ctx.strokeStyle = r.col; ctx.lineWidth = r.w * (1 - k * 0.7); ctx.beginPath(); ctx.arc(r.x, r.y, r.r * e, 0, TAU); ctx.stroke(); }
  for (const s of shells) { if (s.t < 0) continue; const k = s.t / s.up, e = 1 - (1 - k) * (1 - k); for (let i = 0; i < 5; i++) { const q = Math.max(0, e - i * 0.035); ctx.globalAlpha = 0.9 - i * 0.17; ctx.fillStyle = i ? s.col : '#fff'; ctx.beginPath(); ctx.arc(s.x + Math.sin(q * 16) * 2, s.from + (s.y - s.from) * q, 2.8 - i * 0.4, 0, TAU); ctx.fill(); } }
  ctx.globalCompositeOperation = 'lighter';
  for (const p of bits) {
    if (p.t < 0 || p.kind === 3) continue; const k = p.t / p.life, a = k < 0.6 ? 1 : (1 - k) / 0.4;
    ctx.fillStyle = p.col; ctx.globalAlpha = a * (p.kind === 1 ? 0.6 + 0.4 * Math.sin(time * 30 + p.x) : 1);
    if (p.kind === 2) { ctx.strokeStyle = p.col; ctx.lineWidth = p.r; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.07, p.y - p.vy * 0.07); ctx.stroke(); }
    if (p.kind === 1) star4(ctx, p.x, p.y, p.r * 2.4); else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.kind === 2 ? 0.8 : 1 - k * 0.5), 0, TAU); ctx.fill(); }
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const p of bits) { if (p.kind !== 3 || p.t < 0) continue; ctx.save(); ctx.globalAlpha = Math.min(1, (p.life - p.t) * 2); ctx.translate(p.x + Math.sin(time * 3 + p.spin) * 8, p.y); ctx.rotate(p.t * p.spin); ctx.scale(1, Math.cos(p.t * p.spin * 1.3)); ctx.fillStyle = p.col; ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.restore(); }
  if (flashV > 0) { ctx.globalAlpha = Math.min(0.5, flashV); ctx.fillStyle = flashC; ctx.fillRect(0, 0, W, H); }
  for (const w of words) {
    const k = w.t / w.life, z = calm ? 1 : k < 0.16 ? 0.3 + k / 0.16 * 0.95 : k < 0.26 ? 1.25 - (k - 0.16) / 0.1 * 0.25 : 1;
    ctx.save(); ctx.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1; ctx.font = `900 ${w.size}px "Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP",system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const half = ctx.measureText(w.s).width / 2 * 1.05; ctx.translate(Math.min(Math.max(w.x, half + 8), W - half - 8), w.y - (calm ? 0 : k * w.size * 0.5)); ctx.scale(z, z);
    ctx.lineJoin = 'round'; ctx.lineWidth = w.size * 0.24; ctx.strokeStyle = '#12183f'; ctx.strokeText(w.s, 0, 0); ctx.fillStyle = w.col; ctx.fillText(w.s, 0, 0); ctx.restore();
  }
  ctx.restore();
}

// ---------- 新しいエリアの絵（横120×縦80の枠・電球12個ぶん） ----------
const SPOTS = {
  ark: t => Array.from({ length: 12 }, (_, i) => { const u = i / 11, y = i < 6 ? 60 - i * 9.6 : 12 + (i - 6) * 9.6; return [i < 6 ? 16 + i * 8.4 : 62 + (i - 6) * 8.8, y + Math.sin(u * Math.PI * 2) * 2 + Math.sin(t * 1.2) * 1.5]; }),
  sea: t => [[14, 40], [26, 20], [38, 34], [46, 12], [56, 26], [60, 8], [68, 30], [76, 14], [84, 36], [94, 20], [104, 32], [110, 46]].map(([x, y], i) => [x + Math.sin(t * 0.9 + i) * 1.5, y + Math.sin(t * 1.3 + i * 1.7) * 2.2]),
  king: () => [[18, 34], [18, 46], [30, 44], [42, 30], [42, 42], [60, 18], [60, 32], [78, 30], [78, 42], [90, 44], [102, 34], [102, 46]],
};
function scene(kind, ctx, lit, t, ground) {
  const full = lit >= 12, dot = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }, poly = (...p) => { ctx.beginPath(); p.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill(); };
  if (kind === 'ark') {                  // 夜の海をわたる箱舟
    if (ground) { ctx.fillStyle = full ? '#1d5a86' : '#143456'; ctx.fillRect(0, 70, 120, 10); }
    ctx.save(); ctx.translate(0, Math.sin(t * 1.2) * 1.5);
    ctx.fillStyle = '#7a5a3c'; ctx.fillRect(59, 10, 2.5, 46);
    ctx.fillStyle = full ? '#fff3d6' : '#5d6aa0'; ctx.beginPath(); ctx.moveTo(57, 15); ctx.quadraticCurveTo(34, 30, 28, 49); ctx.lineTo(57, 49); ctx.fill();
    ctx.fillStyle = full ? '#ffd9a0' : '#4a5690'; ctx.beginPath(); ctx.moveTo(63, 18); ctx.quadraticCurveTo(84, 32, 90, 49); ctx.lineTo(63, 49); ctx.fill();
    ctx.fillStyle = full ? '#9be15d' : '#4d6b52'; dot(46, 38, 4.6); dot(49, 38, 4.6);
    ctx.fillStyle = full ? '#c07a45' : '#5a4660'; ctx.beginPath(); ctx.moveTo(12, 53); ctx.lineTo(108, 53); ctx.quadraticCurveTo(100, 73, 84, 74); ctx.lineTo(34, 74); ctx.quadraticCurveTo(18, 72, 12, 53); ctx.fill();
    ctx.fillStyle = full ? '#e8a560' : '#6d5672'; ctx.fillRect(12, 53, 96, 3.5); ctx.fillStyle = full ? '#ffe27a' : '#33305c'; for (const x of [34, 50, 66, 82]) dot(x, 64, 2.8);
    ctx.restore();
    ctx.fillStyle = full ? 'rgba(80,170,220,.85)' : 'rgba(40,84,128,.9)'; ctx.beginPath(); ctx.moveTo(0, 80); for (let x = 0; x <= 120; x += 5) ctx.lineTo(x, 71 + Math.sin(x * 0.16 + t * 1.6) * 2); ctx.lineTo(120, 80); ctx.fill();
  } else if (kind === 'sea') {           // 海の底の都
    if (ground) { ctx.fillStyle = full ? '#1a7a80' : '#0f4452'; ctx.fillRect(0, 72, 120, 8); }
    ctx.fillStyle = full ? '#2f8fa0' : '#1c5566';
    for (const [x, w, h] of [[12, 16, 26], [36, 20, 34], [64, 20, 34], [92, 16, 26]]) { ctx.fillRect(x, 72 - h, w, h); ctx.beginPath(); ctx.arc(x + w / 2, 72 - h, w / 2, Math.PI, 0); ctx.fill(); }
    ctx.fillStyle = full ? '#62d0d0' : '#2a7080'; for (let i = 0; i < 6; i++) ctx.fillRect(47 + i * 4.7, 50, 2.4, 22); poly([43, 50], [60, 38], [77, 50]);
    ctx.fillStyle = full ? '#fff6c9' : '#12384a'; for (const [x, y] of [[20, 56], [46, 46], [74, 46], [100, 56]]) { ctx.beginPath(); ctx.arc(x, y, 3, Math.PI, 0); ctx.lineTo(x + 3, y + 5); ctx.lineTo(x - 3, y + 5); ctx.fill(); }
    ctx.strokeStyle = full ? '#7be08a' : '#2c6a58'; ctx.lineWidth = 2; ctx.lineCap = 'round'; for (const x of [6, 33, 88, 114]) { ctx.beginPath(); for (let k = 0; k <= 6; k++) ctx.lineTo(x + Math.sin(t * 1.4 + k * 0.8 + x) * 2, 73 - k * 3.4); ctx.stroke(); }
    const fx = (t * 9) % 150 - 15; ctx.fillStyle = full ? '#ffb36b' : '#a0647a'; ctx.beginPath(); ctx.ellipse(fx, 24, 6, 3.4, 0, 0, TAU); ctx.fill(); poly([fx - 5, 24], [fx - 10, 20.5], [fx - 10, 27.5]); ctx.fillStyle = '#12183f'; dot(fx + 3, 23.4, 0.8);
  } else {                               // 影の大王の城
    if (ground) { ctx.fillStyle = full ? '#4a2370' : '#1d1038'; ctx.fillRect(0, 72, 120, 8); }
    ctx.fillStyle = full ? '#fff6c9' : '#c9b8e0'; ctx.globalAlpha = 0.9; dot(60, 20, 17); ctx.globalAlpha = 1;
    ctx.fillStyle = full ? '#6a3aa0' : '#2c1a55';
    for (const [x, w, y] of [[10, 16, 30], [34, 16, 26], [70, 16, 26], [94, 16, 30], [50, 20, 14]]) { ctx.fillRect(x, y, w, 72 - y); poly([x - 3, y], [x + w / 2, y - 14], [x + w + 3, y]); }
    ctx.fillRect(10, 52, 100, 20); ctx.fillStyle = full ? '#8a55c8' : '#3a2468'; for (let x = 11; x < 108; x += 8) ctx.fillRect(x, 48, 5, 5);
    ctx.fillStyle = '#12082a'; ctx.beginPath(); ctx.arc(60, 62, 8, Math.PI, 0); ctx.lineTo(68, 72); ctx.lineTo(52, 72); ctx.fill();
    ctx.fillStyle = '#ffd23c'; poly([54, 5], [54, -3], [57.5, 1], [60, -5], [62.5, 1], [66, -3], [66, 5]);
    ctx.fillStyle = full ? '#fff' : '#ff6b8b'; const by = Math.sin(t * 0.7) > 0.96 ? 0.3 : 1.7; for (const x of [56.5, 63.5]) { ctx.beginPath(); ctx.ellipse(x, 60, 1.8, by, 0, 0, TAU); ctx.fill(); }
  }
}
// 光の橋（まん中を原点に。s=マスの大きさ）。part 0=下をくぐる たての橋  1=上をわたる 横の橋
function bridge(ctx, s, part, col, clock) {
  const w = s * 0.5; ctx.save(); if (part === 0) ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(8,10,36,.55)'; if (part) ctx.fillRect(-s * 0.47, -w * 0.62, s * 0.94, w * 1.24);
  ctx.fillStyle = part ? '#6f6ad8' : '#4a47a8'; ctx.fillRect(-s * 0.48, -w / 2, s * 0.96, w);
  if (col) { ctx.globalAlpha = 0.85; ctx.fillStyle = col; ctx.fillRect(-s * 0.48, -w / 2, s * 0.96, w); ctx.globalAlpha = 1; }
  ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = s * 0.02; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * s * 0.13, -w / 2); ctx.lineTo(i * s * 0.13, w / 2); ctx.stroke(); }
  ctx.fillStyle = '#ffe9a8'; ctx.globalAlpha = 0.75 + (calm ? 0 : 0.25 * Math.sin(clock * 4 + part * 2)); ctx.fillRect(-s * 0.48, -w / 2 - s * 0.03, s * 0.96, s * 0.055); ctx.fillRect(-s * 0.48, w / 2 - s * 0.025, s * 0.96, s * 0.055);
  ctx.restore(); ctx.globalAlpha = 1;
}
// 背景の空の色：エリアごとに変える
const SKY = { night: ['#0b1026', '#1f1b57', '#4a2a72'], green: ['#07161f', '#12384a', '#1f5f50'], blue: ['#080f2c', '#163274', '#2b6a9c'], rose: ['#160b2c', '#4a1f5e', '#a14a6c'], violet: ['#0a0c2a', '#2b2478', '#7a47a8'], gold: ['#0c0c24', '#33205c', '#9a5a55'], ark: ['#05101f', '#0c325c', '#1f6e8e'], sea: ['#031a28', '#06445a', '#0c7a80'], king: ['#07050e', '#24103c', '#661c48'] };
function sky(ctx, W, H, kind) { const c = SKY[kind] || SKY.night, g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c[0]); g.addColorStop(0.65, c[1]); g.addColorStop(1, c[2]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
// 点灯した時の見せ場。大当たり（エリア全部）なら長く派手に。終わるまでの秒を返す
function finale(o) {                     // {W,H,pts:[[x,y]…線の順],cols,cx,cy,grand,title,sub,bang}
  const m = Math.min(o.W, o.H), step = Math.min(0.03, 0.6 / o.pts.length);
  o.pts.forEach(([x, y], i) => { rings.push({ x, y, r: m * 0.07, col: o.cols[i % o.cols.length], w: 4, life: 0.4, t: -i * step }); if (!calm && i % 2 === 0) for (let k = 0; k < 3; k++) { const a = rnd(0, TAU), v = rnd(60, 150); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 120, life: rnd(0.4, 0.8), t: -i * step, col: o.cols[i % o.cols.length], r: 2.6, kind: k ? 0 : 1 }); } });
  words = [];                            // なぞり中の文字を片づけてから
  flash(0.45, '#fff6c9'); shake(o.grand ? 1 : 0.6);
  words.push({ s: o.title, x: o.cx, y: o.cy, size: Math.min(o.W * 0.17, 96), col: '#ffe27a', life: o.grand ? 2.6 : 1.35, t: 0 });
  if (o.sub) words.push({ s: o.sub, x: o.cx, y: o.cy + Math.min(o.W * 0.15, 84), size: Math.min(o.W * 0.066, 36), col: '#fff', life: 2.4, t: 0 });
  for (let i = 0; i < (o.grand ? 5 : 3); i++) beam(o.W * (0.12 + 0.76 * (i / (o.grand ? 4 : 2))), o.H, COLORS[i % COLORS.length]);
  const n = calm ? 3 : o.grand ? 17 : 6;
  for (let i = 0; i < n; i++) shell(o.W * rnd(0.12, 0.88), o.H * rnd(0.1, 0.42), i * (o.grand ? 0.17 : 0.13), { from: o.H, size: m * rnd(0.16, 0.27), kind: i === 0 ? 4 : undefined, up: 0.45, bang: o.bang });
  if (o.grand) { confetti(o.W, 90); shell(o.cx, o.H * 0.3, 2.5, { from: o.H, size: m * 0.42, kind: 4, col: '#9be15d', bang: o.bang }); }
  return calm ? 0.9 : o.grand ? 3.6 : 1.45;
}
return { scene, spots: (k, t) => SPOTS[k](t), bridge, sky, finale, clear, spark, ring, word, flash, shake, burst, shell, confetti, beam, step, quakeXY, drawBack, draw, calm, COLORS, get busy() { return bits.length + shells.length + rings.length + words.length; } };
})();
