// 3つのゲーム共通：はじめの画面の、夜の遊園地の花火大会。観覧車・お城・コースターが動き、3人が走りぬける（aoringo-hitofude の物を直して、ほかの2つへ写す）
// 景色は place で選ぶ：run＝お城が主役（ナイトラン） / hitofude＝大観覧車と、一筆で夜空に絵を描く光 / tewake＝メリーゴーランドと、3色が合わさる花火
// AOSHOW.start({ place, hero, bang }) で始まり、stop() で終わる。hero(c, だれ, 足の動き) は主人公を足もと原点・高さ約22で描く関数、bang(大きさ) は花火の音
window.AOSHOW = (() => {
'use strict';
const TAU = Math.PI * 2, COL = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff', '#d6a8ff'], calm = !!window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 選んでいるステージで、空の色が変わる（上・中・下）
const SKY = { park: ['#080c28', '#1f1a5c', '#6a3690'], ark: ['#060c2c', '#14356f', '#3a86a8'], sea: ['#04142c', '#0d4a72', '#2aa3a8'], white: ['#181a44', '#4d4e94', '#aea6da'], tower: ['#140d38', '#55296f', '#e08a7f'], king: ['#05040f', '#2a1150', '#8a2b6a'], hitofude: ['#050b2a', '#14287a', '#5a49b8'], tewake: ['#12082c', '#4d1a62', '#c65a86'] };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
let cv = null, c = null, W = 0, H = 0, D = 1, u = 1, gy = 0, tall = false, open = 0, t = 0, on = false, opt = {};
let place = 'run', home = 'run', trace = null;
const mini = () => place === 'tewake' || place === 'party';   // 観覧車とお城を両わきに小さく置く景色
let shells = [], sparks = [], glows = [], stars = [], balls = [], comets = [], still = null, sky = SKY.park.map(rgb), skyTo = 'park', plan = [], prog = -1, act = null, actN = 0, lead = 0, nextComet = 2;

const circ = (x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
const poly = (g, ...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };

// ---------- 場所 ----------
const wheel = () => place === 'hitofude' ? (tall ? { x: W * 0.5, y: gy - Math.min(106 * u, (gy - 30 * u) / 2.3) * 1.2 - 4 * u, r: Math.min(106 * u, (gy - 30 * u) / 2.3) } : { x: W * 0.5, y: gy - 142 * u, r: 116 * u }) : mini() ? (tall ? { x: W * 0.13, y: gy - 66 * u, r: 46 * u } : { x: W * 0.115, y: gy - 118 * u, r: 84 * u }) : tall ? { x: W * 0.2, y: gy - 74 * u, r: 56 * u } : { x: W * 0.115, y: gy - 128 * u, r: 92 * u };
const castle = () => place === 'hitofude' ? (tall ? { x: W * 0.14, s: 0.62 * u } : { x: W * 0.12, s: 1.05 * u }) : mini() ? (tall ? { x: W * 0.87, s: 0.62 * u } : { x: W * 0.89, s: 1.05 * u }) : tall ? { x: W * 0.55, s: 1.02 * u } : { x: W * 0.5, s: 1.75 * u };
const rail = v => {   // コースターの線路（v＝0〜1）
  const a = tall ? W * 0.74 : W * 0.8, w = tall ? W * 0.34 : W * 0.24, h = (tall ? (place === 'run' ? 92 : 70) : 170) * u;
  return [a + v * w, gy - h * (0.52 + 0.42 * Math.sin(v * 9.2 + 0.4) * (1 - v * 0.35))];
};
function resize(w, h, dpr, ground, port) {
  W = w; H = h; D = Math.min(dpr || 1, 2); tall = port; u = port ? Math.min(W / 393, 1.6) : H / 375; gy = ground;
  if (!cv) return; cv.width = Math.round(W * D); cv.height = Math.round(H * D);
  stars = Array.from({ length: Math.round(clamp(W * H / 3600, 70, 260)) }, () => [rnd(0, W), rnd(0, gy * 0.92), rnd(0.6, 1.9), rnd(0, 6), rnd(1, 3.4)]);
  balls = Array.from({ length: 7 }, (_, i) => ({ x: rnd(0, W), y: rnd(0, gy), v: rnd(9, 17), r: rnd(6, 10) * u, col: COL[i % 5], p: rnd(0, 6) }));
  still = document.createElement('canvas'); still.width = cv.width; still.height = cv.height; const g = still.getContext('2d'); g.scale(D, D);
  // 遠くの丘・お城・観覧車の足・線路は動かないので、1枚に描いておく
  g.fillStyle = 'rgba(22,16,66,.75)'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, gy - (26 + 14 * Math.sin(x / (70 * u)) + 8 * Math.sin(x / (31 * u) + 2)) * u); g.lineTo(W, H); g.fill();
  const k = castle(), X = v => k.x + v * k.s, Y = v => gy - v * k.s; g.fillStyle = '#17123f';
  g.fillRect(X(-62), Y(62), 124 * k.s, 64 * k.s); for (let i = -6; i < 6; i++) g.fillRect(X(i * 10.4 + 1), Y(68), 6 * k.s, 8 * k.s);
  for (const [x, w, h] of [[-62, 20, 92], [62, 20, 92], [-32, 22, 122], [32, 22, 122], [0, 28, 152]]) { g.fillStyle = '#1c164b'; g.fillRect(X(x - w / 2), Y(h), w * k.s, h * k.s); g.fillStyle = '#3a2a7c'; poly(g, X(x - w * 0.68), Y(h), X(x), Y(h + w * 1.65), X(x + w * 0.68), Y(h)); g.fillStyle = '#b8f27a'; g.fillRect(X(x) - 0.5 * u, Y(h + w * 1.65 + 9), u, 10 * k.s); poly(g, X(x), Y(h + w * 1.65 + 9), X(x + 9), Y(h + w * 1.65 + 6), X(x), Y(h + w * 1.65 + 3)); }
  g.fillStyle = '#0d0a2b'; g.beginPath(); g.arc(X(0), Y(20), 11 * k.s, Math.PI, 0); g.lineTo(X(11), Y(-2)); g.lineTo(X(-11), Y(-2)); g.fill();
  const q = wheel(); g.strokeStyle = '#4a3f9c'; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(q.x - q.r * 0.5, gy + 4); g.lineTo(q.x, q.y); g.lineTo(q.x + q.r * 0.5, gy + 4); g.stroke();
  if (!mini()) { g.lineWidth = 1.4 * u; g.strokeStyle = 'rgba(120,100,210,.55)'; for (let i = 0; i <= 13; i++) { const [x, y] = rail(i / 13); g.beginPath(); g.moveTo(x, y); g.lineTo(x, gy + 4); g.stroke(); if (i) { const [x0, y0] = rail((i - 1) / 13); g.beginPath(); g.moveTo(x0, (y0 + gy) / 2); g.lineTo(x, y); g.stroke(); } }
  for (const [w0, s] of [[5, '#2c2470'], [2.2, '#ffb3d1']]) { g.lineWidth = w0 * u; g.strokeStyle = s; g.beginPath(); for (let i = 0; i <= 80; i++) { const [x, y] = rail(i / 80); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); } }
  const e = g.createLinearGradient(0, gy, 0, H); e.addColorStop(0, '#2f7a4c'); e.addColorStop(Math.min(1, 7 * u / Math.max(1, H - gy)), '#1d3f4a'); e.addColorStop(1, '#0d1030'); g.fillStyle = e; g.fillRect(0, gy, W, H - gy + 1);
}

// ---------- 花火 ----------
// 形ごとの点（まん中が0・外が1くらい）
const HEART = Array.from({ length: 44 }, (_, i) => { const a = i / 44 * TAU; return [Math.pow(Math.sin(a), 3) * 0.95, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17]; });
const STAR = Array.from({ length: 50 }, (_, i) => { const s = i / 5, k = Math.floor(s), f = s - k, P = j => { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }, [x, y] = P(k), [x2, y2] = P(k + 1); return [x + (x2 - x) * f, y + (y2 - y) * f]; });
const APPLE = Array.from({ length: 46 }, (_, i) => { const a = i / 46 * TAU, r = 0.86 - 0.24 * Math.pow(Math.max(0, -Math.sin(a)), 6) + 0.05 * Math.cos(2 * a); return [Math.cos(a) * r * 1.05, Math.sin(a) * r]; });
const KIDS = ['#9be15d', '#ff7a6b', '#ffb3d1'];   // 3人の色
const KINDS = ['ball', 'ball', 'twin', 'change', 'willow', 'heart', 'star', 'apple', 'spark'];
function dot(x, y, vx, vy, col, life, o) { if (sparks.length < 760) sparks.push({ x, y, px: x, py: y, vx, vy, col, life, t: 0, k: 1.9, g: 17 * u, w: 2.3 * u, tail: 5, ...o }); }
// 光の粒（ぼんやり光る丸）を色ごとに1枚ずつ作っておく
const glint = {}; function glow(col) { if (glint[col]) return glint[col]; const e = document.createElement('canvas'); e.width = e.height = 32; const g = e.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#ffffffcc'); r.addColorStop(0.14, col + 'e6'); r.addColorStop(0.3, col + '4d'); r.addColorStop(0.6, col + '14'); r.addColorStop(1, col + '00'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return (glint[col] = e); }
function burst(x, y, size, kind, col) {
  const v = size * u * (tall ? 2.05 : 2.5), tilt = rnd(-0.2, 0.2), ball = (n, s, cl, o) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), z = rnd(-1, 1), r = Math.sqrt(1 - z * z) * s * rnd(0.92, 1.04); dot(x, y, Math.cos(a) * r * v, Math.sin(a) * r * v, cl, rnd(1.4, 2), o); } };
  const shape = (P, cl, o) => P.forEach(([a, b]) => dot(x, y, (a * Math.cos(tilt) - b * Math.sin(tilt)) * v, (a * Math.sin(tilt) + b * Math.cos(tilt)) * v, cl, 2.2, { g: 8 * u, tail: 14, w: 2.8 * u, ...o }));
  const c2 = pick(COL.filter(q => q !== col));
  if (kind === 'ball') { ball(84, 1, col); ball(20, 0.42, '#ffffff'); }
  else if (kind === 'twin') { ball(52, 1, col); ball(34, 0.55, c2); }
  else if (kind === 'change') ball(80, 1, col, { col2: c2 });
  else if (kind === 'willow') ball(66, 0.95, '#ffd98a', { k: 1.45, g: 44 * u, tail: 2.1, slow: 1.6 });
  else if (kind === 'spark') { ball(40, 0.95, col); ball(44, 0.8, '#fff6c9', { blink: true, slow: 1.5 }); }
  else if (kind === 'tri') { ball(58, 1, KIDS[0]); ball(44, 0.7, KIDS[1]); ball(30, 0.4, KIDS[2]); }
  else if (kind === 'heart') { shape(HEART, '#ff8fb1'); shape(HEART.filter((_, i) => i % 2).map(([a, b]) => [a * 0.62, b * 0.62]), '#ffd6e4'); }
  else if (kind === 'star') { shape(STAR, '#ffe27a'); ball(16, 0.3, '#ffffff'); }
  else { shape(APPLE, pick(['#9be15d', '#ff7a6b', '#ffb3d1'])); shape([[0.03, -0.72], [0.06, -0.86], [0.1, -1], [0.14, -1.12]], '#d9a066'); shape([[0.22, -1.02], [0.34, -1.12], [0.47, -1.15], [0.58, -1.08], [0.47, -0.97], [0.34, -0.93]], '#6fd13a'); }
  glows.push({ x, y, r: size * u * 2.6, col, t: 0 }); if (glows.length > 14) glows.shift();
  if (opt.bang) opt.bang(size);
}
function shoot(x, y, o = {}) { if (shells.length > 24) return; shells.push({ x, y, x0: o.x0 == null ? x + rnd(-30, 30) * u : o.x0, t: -(o.wait || 0), up: o.up || rnd(0.75, 1), size: o.size || rnd(44, 70), kind: o.kind || pick(KINDS), col: o.col || pick(COL) }); }
// 打ち上げの出し物。メニューが出ている間は、文字にかぶらない両わきを多めにする
const side = () => tall || t < open || Math.random() < 0.25 ? rnd(0.1, 0.9) * W : (Math.random() < 0.5 ? rnd(0.03, 0.17) : rnd(0.83, 0.97)) * W;
const high = () => gy * (tall ? rnd(0.14, 0.52) : rnd(0.12, 0.46));
const PROG = [
  () => { for (let i = 0; i < 5; i++) shoot(side(), high(), { wait: i * 0.75 }); return 4.1; },
  () => { for (let i = 0; i < 7; i++) { const v = i / 6; shoot(W * (0.08 + 0.84 * v), gy * (0.36 - 0.2 * Math.sin(v * Math.PI)), { wait: 0.1 * Math.abs(i - 3), x0: W * 0.5, size: 42, kind: 'ball', col: COL[i % 5], up: 0.9 }); } return 1.7; },   // 扇
  () => { ['heart', 'apple', 'star'].forEach((k, i) => shoot(tall ? W * (0.22 + 0.28 * i) : W * [0.1, 0.31, 0.9][i], gy * [0.34, 0.26, 0.3][i], { wait: i * 0.55, kind: k, size: 58 })); return 2.6; },
  () => { for (let i = 0; i < 4; i++) shoot(side(), high(), { wait: i * 1.05, kind: i % 2 ? 'twin' : 'change', size: rnd(56, 76) }); return 4.2; },
  () => { for (let i = 0; i < 15; i++) shoot(rnd(0.06, 0.94) * W, gy * rnd(0.2, 0.6), { wait: i * 0.13, size: rnd(26, 42), kind: pick(['ball', 'spark', 'change']), up: 0.7 }); for (let i = 0; i < 3; i++) shoot(W * (0.2 + 0.3 * i), gy * 0.24, { wait: 2.3 + i * 0.12, size: 92, kind: 'willow', up: 0.95 }); return 4.6; },   // スターマイン
];
// 一筆の光：夜空に絵を描いて、描き終わると花火になってはじける
const PEN = {
  star: Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + i * 2 * TAU / 5; return [Math.cos(a), Math.sin(a)]; }),
  house: [[-0.7, 0.9], [-0.7, -0.1], [0, -0.9], [0.7, -0.1], [-0.7, -0.1], [0.7, 0.9], [0.7, -0.1], [-0.7, 0.9], [0.7, 0.9]],
  heart: HEART.concat([HEART[0]]), apple: APPLE.slice(35).concat(APPLE.slice(0, 35), [APPLE[35], [0.12, -0.85], [0.3, -1.12], [0.62, -1.05], [0.35, -0.85]]),
};
let penN = 0;
function draws() {
  const k = ['star', 'heart', 'house', 'apple'][penN++ % 4], P = PEN[k], len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const n = 46, L = len[len.length - 1], pts = []; let j = 1; for (let i = 0; i <= n; i++) { const d = L * i / n; while (j < P.length - 1 && len[j] < d) j++; const f = (d - len[j - 1]) / (len[j] - len[j - 1] || 1); pts.push([P[j - 1][0] + (P[j][0] - P[j - 1][0]) * f, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * f]); }
  const s = (tall ? 60 : t < open ? 62 : 48) * u; trace = { pts, t: 0, s, x: tall ? W * pick([0.24, 0.5, 0.76]) : (penN % 2 ? 0.085 : 0.915) * W, y: Math.max(s * 1.25, gy * (tall ? 0.24 : 0.24)), col: COL[penN % 5] }; if (tall && t < open) trace.x = W * 0.5; return 3;
}
function three() {   // 3色の光が1か所に集まって、大きな花火になる
  const x = tall ? W * rnd(0.35, 0.65) : side(), y = gy * (tall ? 0.24 : 0.28); KIDS.forEach((col, i) => shoot(x, y, { x0: tall || t < open ? W * (0.12 + 0.38 * i) : x + (i - 1) * 110 * u, up: 1.25, col, size: tall ? 96 : 78, kind: i ? 'none' : 'tri' })); return 2.9;
}
const LIST = { run: [0, 1, 2, 3, 4], hitofude: [draws, 1, draws, 2, draws, 4, draws, 3], tewake: [three, 1, three, 2, three, 4, three, 3] };
function fire(dt) {
  if (plan.length) { plan[0] -= dt; if (plan[0] <= 0) plan.shift(); return; }
  if (calm) { shoot(side(), high(), { kind: 'ball', size: 40 }); plan = [4]; return; }
  const l = LIST[place]; prog = (prog + 1) % l.length; plan = [typeof l[prog] === 'number' ? PROG[l[prog]]() : l[prog]()];
}

// ---------- 3人のかけっこ ----------
const ACTS = { run: ['apples', 'chase', 'back', 'apples', 'parade'], hitofude: ['lamps', 'chase', 'back', 'apples', 'parade'], tewake: ['meet', 'chase', 'back', 'apples', 'parade'] };
function newAct() {
  const kind = ACTS[place][actN++ % 5], dir = kind === 'back' ? -1 : 1, n = kind === 'parade' ? 0 : 5;
  act = { kind, dir, x: dir > 0 ? -30 * u : W + (kind === 'back' ? 230 : 30) * u, v: (kind === 'parade' ? 62 : 128) * u, t: 0, ap: Array.from({ length: n }, (_, i) => ({ x: W * (0.12 + 0.19 * i), y: gy - (i % 2 ? 62 : 26) * u, got: false })) };
  if (kind !== 'apples') act.ap = [];
}
const hop = (x, a) => { if (a.kind === 'apples') { for (const p of a.ap) if (p.y < gy - 40 * u) { const d = Math.abs(x - p.x) / (46 * u); if (d < 1) return (1 - d * d) * 34 * u; } return 0; } return a.kind === 'parade' ? Math.abs(Math.sin(a.t * 5 + x * 0.02)) * 9 * u : Math.max(0, Math.sin(x / (38 * u))) * 10 * u; };
function shade(x, y, s, dir) {   // 影の大王の子ぶん：りんごの形の影
  c.save(); c.translate(x, y); c.scale(s * dir, s); c.fillStyle = 'rgba(140,60,220,.28)'; circ(0, -13, 17 + Math.sin(t * 7)); c.fillStyle = '#120a2c'; c.beginPath(); c.ellipse(-3.5, -12, 8.5, 10.5, 0, 0, TAU); c.ellipse(3.5, -12, 8.5, 10.5, 0, 0, TAU); c.fill();
  c.fillStyle = '#ffd23c'; poly(c, -7, -21, -8, -30, -3.5, -25.5, 0, -32, 3.5, -25.5, 8, -30, 7, -21); c.fillStyle = '#ff6b8b'; poly(c, 0, -16, 5, -14, 1, -11.5); poly(c, 6, -14, 11, -16, 10, -11.5); c.fillStyle = '#fff'; poly(c, 1, -7.5, 9.5, -7.5, 8, -4.8, 6.4, -7, 5, -4.8, 3.4, -7, 2.2, -4.8); c.restore();
}
// 左右と空の3方から集まって、いっしょにジャンプする（てわけナイト）
function meetAt(i, a) {
  const cx = tall ? W * 0.5 : W * 0.16, e = clamp(a.t / 2.1, 0, 1), f = 1 - Math.pow(1 - e, 2), to = cx + (i - 1) * 36 * u;
  if (a.t > 4.6) return [to + (a.t - 4.6) * 150 * u, gy, 1, true];
  if (i === 1) return [to + Math.sin(a.t * 2) * 16 * u * (1 - f), gy - (1 - f) * gy * 0.8 - (a.t > 2.3 ? Math.abs(Math.sin((a.t - 2.3) * 5.4)) * 20 * u : 0), 1, false];
  const x0 = i ? W + 40 * u : -40 * u; return [x0 + (to - x0) * f, gy - (a.t > 2.3 ? Math.abs(Math.sin((a.t - 2.3) * 5.4)) * 20 * u : 0), i && a.t < 2.3 ? -1 : 1, a.t < 2.1];
}
function drawMeet(a, s) {
  [0, 2, 1].forEach(i => { const who = (lead + i) % 3, [x, y, d, run] = meetAt(i, a); c.fillStyle = 'rgba(8,8,30,.4)'; c.beginPath(); c.ellipse(x, gy + 2 * u, 12 * u, 2.6 * u, 0, 0, TAU); c.fill();
    if (i === 1 && a.t < 2.3) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = u; c.beginPath(); c.moveTo(x, y - 20 * s); c.lineTo(x, y - 34 * s); c.stroke(); balloon(x, y - 42 * s, 9 * s, KIDS[who]); }
    c.save(); c.translate(x, y); c.scale(s * d, s); opt.hero(c, who, run ? Math.sin(a.t * 17 + i) * 2.2 : 0); c.restore(); });
}
function drawAct() {
  const a = act; if (!a) return; if (a.kind === 'meet') { drawMeet(a, (tall ? 1.75 : 2.05) * u); return; } const s = (tall ? 1.75 : 2.05) * u, run = Math.sin(a.t * 17) * 2.2;
  for (const p of a.ap) if (!p.got) { const y = p.y + Math.sin(t * 3 + p.x) * 2.5 * u; c.fillStyle = 'rgba(255,226,122,.22)'; circ(p.x, y, 12 * u); c.fillStyle = '#ffc93c'; circ(p.x - 2 * u, y, 5.6 * u); circ(p.x + 2 * u, y, 5.6 * u); c.fillStyle = '#fff3b8'; circ(p.x - 3 * u, y - 2.4 * u, 1.7 * u); c.fillStyle = '#6fd13a'; c.beginPath(); c.ellipse(p.x + 3.4 * u, y - 7.4 * u, 3.2 * u, 1.6 * u, -0.5, 0, TAU); c.fill(); }
  const order = [lead, (lead + 1) % 3, (lead + 2) % 3], gap = 40 * u;
  if (a.kind === 'back') { const x = a.x - 118 * u; shade(x, gy + Math.sin(a.t * 13) * 3 * u - 3 * u, s * 0.98, -1); c.fillStyle = '#bfe6ff'; for (let i = 0; i < 2; i++) circ(x + (20 + i * 7) * u, gy - (44 - (a.t * 40 + i * 9) % 20) * u, 2 * u); }
  order.forEach((who, i) => {
    const x = a.x - a.dir * i * gap, y = gy - hop(x, a); if (x < -40 * u || x > W + 40 * u) return;
    c.fillStyle = 'rgba(8,8,30,.4)'; c.beginPath(); c.ellipse(x, gy + 2 * u, 12 * u, 2.6 * u, 0, 0, TAU); c.fill();
    if (a.kind === 'back') { for (let k = 3; k > 0; k--) { c.globalAlpha = 0.12 + 0.1 * (3 - k); c.fillStyle = COL[(k + i + Math.floor(t * 12)) % 5]; circ(x + k * 8 * u, y - 13 * s, 8.5 * s); } c.globalAlpha = 0.45; c.fillStyle = COL[(Math.floor(t * 14) + i) % 5]; circ(x, y - 11 * s, 14 * s); c.globalAlpha = 1; }
    c.save(); c.translate(x, y); c.scale(s * a.dir, s); if (y < gy - 12 * u) c.rotate(-0.12); opt.hero(c, who, y < gy - 3 * u ? 2.2 : run * (i % 2 ? -1 : 1)); c.restore();
    if (a.kind === 'parade') { const bx = x + 13 * u, by = y - 62 * u + Math.sin(t * 2 + i) * 2 * u; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.9 * u; c.beginPath(); c.moveTo(x + 7 * u, y - 14 * u); c.quadraticCurveTo(x + 15 * u, y - 34 * u, bx, by + 10 * u); c.stroke(); balloon(bx, by, 9.5 * u, COL[(i * 2 + 1) % 5]); }
  });
  if (a.kind === 'chase') { shade(a.x - 3 * gap - 44 * u, gy - Math.abs(Math.sin(a.t * 6)) * 12 * u, s * 1.35, 1); }
}
function balloon(x, y, r, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r * 0.86, r, 0, 0, TAU); c.fill(); poly(c, x - r * 0.2, y + r * 1.18, x, y + r * 0.9, x + r * 0.2, y + r * 1.18); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(x - r * 0.32, y - r * 0.36, r * 0.16, r * 0.28, 0.5, 0, TAU); c.fill(); }

function starAt(x, y, r, col, a0) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = a0 - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
// ---------- メリーゴーランド（てわけナイト） ----------
function horse(x, y, s, dir, col) {
  c.save(); c.translate(x, y); c.scale(s * dir, s); c.strokeStyle = '#f3e4c4'; c.lineWidth = 3.4; c.lineCap = 'round'; for (const [a, b] of [[-9, -13], [-5, -3], [7, 12], [10, 5]]) { c.beginPath(); c.moveTo(a, 5); c.lineTo(b, 15); c.stroke(); }
  c.fillStyle = '#fff6e2'; c.beginPath(); c.ellipse(0, 0, 14, 8, 0, 0, TAU); c.fill(); poly(c, 6, -3, 14, 3, 21, -13, 14, -17); c.beginPath(); c.ellipse(20, -14, 7, 4.4, 0.45, 0, TAU); c.fill(); poly(c, 14, -17, 16, -23, 18.5, -17);
  c.strokeStyle = col; c.lineWidth = 3.2; c.beginPath(); c.moveTo(12, -17); c.quadraticCurveTo(7, -12, 7, -5); c.stroke(); c.beginPath(); c.moveTo(-13, -2); c.quadraticCurveTo(-21, 0, -19, 9); c.stroke(); c.fillStyle = col; c.beginPath(); c.ellipse(-1, -5, 7.5, 4.4, 0, 0, TAU); c.fill(); c.fillStyle = '#1d2a1d'; circ(21, -15.5, 1.1); c.restore();
}
function carousel() {
  const k = (tall ? Math.min(1.08 * u, gy / 215) : 1.38 * u), x = W * 0.5, R = 92 * k, base = gy - 4 * k, top = gy - 118 * k, n = 6;
  c.fillStyle = '#5a48c0'; c.beginPath(); c.ellipse(x, base, R * 1.16, 13 * k, 0, 0, TAU); c.fill(); c.fillStyle = '#7a68e0'; c.beginPath(); c.ellipse(x, base - 5 * k, R * 1.1, 11 * k, 0, 0, TAU); c.fill();
  const g = c.createLinearGradient(x - 17 * k, 0, x + 17 * k, 0); g.addColorStop(0, '#8a5fc4'); g.addColorStop(0.5, '#ffd6ea'); g.addColorStop(1, '#8a5fc4');
  const all = Array.from({ length: n }, (_, i) => { const a = t * 0.55 + i * TAU / n; return { i, x: x + Math.cos(a) * R * 0.88, z: Math.sin(a), d: Math.sin(a) > 0 ? -1 : 1, y: base - (30 - Math.sin(a) * 7) * k + Math.sin(t * 2.4 + i * 2) * 6 * k }; }).sort((p, q) => p.z - q.z);
  let pole = false; const mid = () => { pole = true; c.fillStyle = g; c.fillRect(x - 17 * k, top, 34 * k, base - top - 4 * k); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = COL[(i + j + Math.floor(t * 3)) % 5]; circ(x + (j - 1) * 10 * k, top + (22 + i * 22) * k, 2.2 * k); } };
  for (const h of all) { if (!pole && h.z >= 0) mid(); const s = k * (0.86 + 0.2 * h.z); c.strokeStyle = '#ffe27a'; c.lineWidth = 2.2 * s; c.beginPath(); c.moveTo(h.x, top); c.lineTo(h.x, base - 5 * k); c.stroke(); horse(h.x, h.y, s, h.d, COL[h.i % 5]); c.save(); c.translate(h.x, h.y - 3 * s); c.scale(1.25 * s * h.d, 1.25 * s); opt.hero(c, h.i % 3, 0); c.restore(); }
  // 屋根：しま模様がまわる
  const ap = top - 56 * k, rim = R * 1.2, m = 12; c.fillStyle = '#6a55d8'; c.beginPath(); c.moveTo(x, ap); c.lineTo(x + rim, top); c.quadraticCurveTo(x, top + 22 * k, x - rim, top); c.closePath(); c.fill();
  for (let i = 0; i < m; i++) { const a = (t * 0.55 + i * TAU / m) % TAU, b = a + TAU / m / 2; if (Math.sin(a) < 0 && Math.sin(b) < 0) continue; const f = q => { const r = Math.sin(q) < 0 ? (Math.cos(q) > 0 ? 0 : Math.PI) : q; return [x + Math.cos(r) * rim, top + Math.sin(r) * 11 * k]; }, [x1, y1] = f(a), [x2, y2] = f(b); c.fillStyle = i % 2 ? '#ffe27a' : '#ffb3d1'; poly(c, x, ap, x1, y1, x2, y2); }
  for (let i = 0; i < 21; i++) { const v = i / 20 * 2 - 1, bx = x + v * rim, by = top + 11 * k * Math.sqrt(1 - v * v) + 4 * k, lit = (i + Math.floor(t * 6)) % 3 === 0, s = (lit ? 9 : 6) * k; c.drawImage(glow(COL[i % 5]), bx - s, by - s, s * 2, s * 2); c.fillStyle = lit ? '#fff' : COL[i % 5]; circ(bx, by, (lit ? 3 : 2.5) * k); }
  starAt(x, ap - 5 * k, 10 * k, '#ffe27a', Math.sin(t) * 0.3);
}

// ---------- お祝いの舞台（3つのゲーム共通） ----------
// AOSHOW.party({ hero, bang, ride, cue, end, level, title, sub, stars, sky, mark })：mark(c, x, y, 大きさ, 取ったか) を渡すと、星の代わりにその絵を並べる。level 0＝1面 / 1＝12面そろった・エリアが開いた / 2＝全部の面。終わると end() を呼び、花火と踊りはうしろで続く
const BEAT = 0.36, TUNE = [[0, 67, 0.5], [0.5, 72, 0.5], [1, 76, 0.5], [1.5, 79, 1.5], [3, 77, 0.5], [3.5, 76, 0.5], [4, 74, 1], [5, 77, 0.5], [5.5, 81, 1.5], [7, 79, 1]], TUNE2 = [[0, 76, 1], [1, 72, 0.5], [1.5, 76, 0.5], [2, 81, 1.5], [3.5, 79, 0.5], [4, 77, 0.5], [4.5, 79, 0.5], [5, 81, 0.5], [5.5, 83, 1.5], [7, 79, 1]], BASS = [48, 48, 52, 52, 53, 53, 55, 55];
let pa = null, paper = [];
const LEN = [5.2, 8.2, 11.2];
function partyStart(o) {
  opt = o; on = true; t = 0; shells = []; sparks = []; glows = []; comets = []; trace = null; act = null; paper = []; sky = o.sky.map(rgb); const tune = [], n = calm ? 0 : o.level + 1;
  for (let i = 0; i < n; i++) { for (const [b, m, d] of i % 2 ? TUNE2 : TUNE) tune.push([0.5 + (i * 8 + b) * BEAT, m, d * BEAT, 1]); BASS.forEach((m, b) => tune.push([0.5 + (i * 8 + b) * BEAT, m, BEAT * 0.8, 0])); }
  if (n) for (const m of [60, 67, 72, 76, 84]) tune.push([0.5 + n * 8 * BEAT, m, 1.3, 1]);
  pa = { t: 0, len: calm ? 2.6 : LEN[o.level], ended: false, tune: tune.sort((a, b) => a[0] - b[0]), next: 0.05, star: 0, ch: 0, gun: 0, last: false, chars: [...o.title], n };
}
const floor = () => tall ? gy + (H - gy) * 0.4 : gy + (H - gy) * 0.42;   // 3人が立つ舞台の高さ
function cannon() { for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const a = -Math.PI / 2 - s * rnd(0.08, 0.62), v = rnd(0.55, 1.15) * Math.min(H * 1.25, 900 * u); paper.push({ x: s < 0 ? -6 : W + 6, y: H * 0.86, vx: Math.cos(a) * v * (tall ? 0.62 : 1), vy: Math.sin(a) * v, col: COL[i % 5], r: rnd(3.4, 6.4) * u, p: rnd(0, 6), q: rnd(4, 10), tape: i % 9 === 0, t: 0 }); } if (paper.length > 260) paper.splice(0, paper.length - 260); }
function partyStep(dt) {
  const p = pa; t += dt; p.t += dt;
  while (p.tune.length && p.tune[0][0] <= p.t) { const n = p.tune.shift(); if (!p.ended && opt.cue) opt.cue('note', n[1], n[2], n[3]); }
  const from = calm ? 0 : 0.3; while (p.ch < p.chars.length && p.t > from + p.ch * 0.13) { p.ch++; if (!p.ended && !calm && opt.cue) opt.cue('char', p.ch); }
  while (p.star < opt.stars && p.t > (calm ? 0.4 : 1.25) + p.star * 0.36) { const [x, y] = starPos(p.star); p.star++; if (!p.ended && opt.cue) opt.cue('star', p.star); glows.push({ x, y, r: 90 * u, col: '#ffe27a', t: 0 }); if (!calm) for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, v = rnd(90, 170) * u; dot(x, y, Math.cos(a) * v, Math.sin(a) * v, i % 2 ? '#ffe27a' : '#ffffff', rnd(0.4, 0.8), { g: 60 * u }); } }
  if (!calm && !p.ended && p.gun < p.n + 1 && p.t > 0.45 + p.gun * 2.7) { p.gun++; cannon(); if (opt.cue) opt.cue('pop'); }
  if ((p.next -= dt) < 0) {   // 花火は、とぎれずに上がり続ける
    if (calm) { shoot(rnd(0.15, 0.85) * W, gy * 0.3, { kind: 'ball', size: 44 }); p.next = 1.6; }
    else if (p.ended) { shoot(rnd(0.05, 0.95) * W, gy * rnd(0.12, 0.45), {}); p.next = 0.85; }
    else if (!p.fan) { p.fan = true; for (let i = 0; i < 7; i++) shoot(W * (0.06 + 0.88 * i / 6), gy * (0.4 - 0.22 * Math.sin(i / 6 * Math.PI)), { wait: 0.07 * Math.abs(i - 3), x0: W * 0.5, size: tall ? 50 : 46, kind: i === 3 ? 'apple' : 'ball', col: COL[i % 5], up: 0.7 }); p.next = 1; }
    else if (!p.last && p.t > p.len - 2.1) { p.last = true; for (let i = 0; i < 5; i++) shoot(W * (0.1 + 0.2 * i), gy * [0.4, 0.26, 0.2, 0.26, 0.4][i], { wait: 0.1 * Math.abs(i - 2), size: 86, kind: i === 2 ? (opt.level ? 'tri' : 'heart') : 'willow', up: 0.8 }); p.next = 0.9; }
    else { shoot(rnd(0.05, 0.95) * W, gy * rnd(0.1, 0.5), { size: rnd(40, 74), up: rnd(0.55, 0.8) }); if (opt.level && Math.random() < 0.5) shoot(rnd(0.05, 0.95) * W, gy * rnd(0.1, 0.4), { size: rnd(50, 86), up: 0.7 }); p.next = rnd(0.2, 0.4) / (1 + opt.level * 0.2); }
  }
  for (const q of paper) { q.t += dt; const f = Math.exp(-1.7 * dt); q.vx *= f; q.vy = q.vy * f + 170 * u * dt; q.x += (q.vx + Math.sin(q.t * q.q * 0.5 + q.p) * 26 * u) * dt; q.y += q.vy * dt; } paper = paper.filter(q => q.y < H + 20);
  if (!p.ended && p.t >= p.len) partyEnd();
}
function partyEnd() { if (!pa || pa.ended) return; pa.ended = true; pa.t = Math.max(pa.t, 9); pa.ch = pa.chars.length; pa.star = opt.stars; if (opt.end) opt.end(); }
const headY = () => tall ? H * 0.135 : H * 0.15, headS = () => Math.min(tall ? W * 0.2 : H * 0.23, W * 0.92 / (pa.chars.length + 0.1));
const starPos = i => { const s = headS(), g = tall ? 62 * u : 60 * u; return tall ? [W * 0.5 + (i - 1) * g, headY() + s * 0.62 + 34 * u] : [W * 0.5 + (i - 1) * g, headY() + s * 0.6 + 24 * u]; };
// 3人の踊り：いっしょに跳ぶ → 順番に跳ぶ → 順番に宙返り
function dance(i, s) {
  const p = pa, land = 0.35 + [0, 0.16, 0.3][i], gap = (tall ? 112 : 118) * u, x = W * 0.5 + [0, -1, 1][i] * gap, y = floor() + (i ? 0 : 7 * u);
  if (calm) return [x, y, 0, 1, 1]; if (p.t < land) { const e = p.t / land; return [x, y - (1 - e * e) * (y + 60 * u), (1 - e) * 5 * (i % 2 ? 1 : -1), 0.92, 1.1]; }
  const b = Math.max(0, p.t - 0.5) / BEAT / 2, bar = Math.floor(b / 2) % 3, ph = bar === 0 ? b % 1 : (b + [0, 0.66, 0.33][i]) % 1, h = Math.sin(ph * Math.PI), sq = ph < 0.12 || ph > 0.88 ? 0.86 : 1;
  return [x, y - h * (bar === 2 ? 74 : bar === 1 ? 46 : 58) * u, bar === 2 ? ph * TAU * (i % 2 ? 1 : -1) : Math.sin(b * Math.PI * 2) * 0.12, 2 - sq, sq];
}
function partyDraw() {   // 空と花火と町は draw() が描いたあと。ここでは舞台・乗り物・3人・文字・紙ふぶき
  const p = pa, cx = W * 0.5, k = tall ? Math.min(W * 0.94 / 120, gy * 0.5 / 80) : gy * 0.6 / 80;
  const cy = gy - 42 * k; c.globalCompositeOperation = 'lighter';   // 乗り物のうしろから、光の帯がまわる
  const R = Math.max(W, H) * 0.75; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + (calm ? 0 : p.t * 0.22), g = c.createRadialGradient(cx, cy, 20 * u, cx, cy, R); g.addColorStop(0, i % 2 ? 'rgba(255,226,122,.3)' : 'rgba(255,160,200,.24)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; poly(c, cx, cy, cx + Math.cos(a - 0.12) * R, cy + Math.sin(a - 0.12) * R, cx + Math.cos(a + 0.12) * R, cy + Math.sin(a + 0.12) * R); }
  c.globalCompositeOperation = 'source-over'; { const s = 64 * k; c.globalAlpha = 0.5; c.drawImage(glow('#ffe27a'), cx - s, cy - s, s * 2, s * 2); c.globalAlpha = 1; }
  const e = calm ? 1 : clamp(p.t / 0.5, 0, 1), up = e < 1 ? 1 - Math.pow(1 - e, 3) : 1 + 0.018 * Math.sin(p.t * Math.PI / BEAT);
  c.save(); c.translate(cx, gy + 2 * u); c.scale(k * up, k * up); c.translate(-60, -72); opt.ride(c, calm || p.ended ? 12 : Math.floor(clamp((p.t - 0.3) * 9, 0, 12)), t); c.restore();
  // 舞台
  const fy = floor(), rx = Math.min(W * 0.49, 215 * u), ry = 30 * u; c.fillStyle = '#2b2170'; c.beginPath(); c.ellipse(cx, fy + 20 * u, rx, ry, 0, 0, TAU); c.fill(); c.fillRect(cx - rx, fy + 6 * u, rx * 2, 14 * u); const g = c.createLinearGradient(cx - rx, 0, cx + rx, 0); g.addColorStop(0, '#6a4fd0'); g.addColorStop(0.5, '#b894ff'); g.addColorStop(1, '#6a4fd0'); c.fillStyle = g; c.beginPath(); c.ellipse(cx, fy + 6 * u, rx, ry, 0, 0, TAU); c.fill();
  for (let i = 0; i < 17; i++) { const a = Math.PI * i / 16, x = cx + Math.cos(a) * rx * 0.99, y = fy + 14 * u + Math.sin(a) * ry, l = (i + Math.floor(p.t / BEAT * 2)) % 2, s = (l ? 13 : 8) * u; c.drawImage(glow(COL[i % 5]), x - s, y - s, s * 2, s * 2); c.fillStyle = l ? '#fff' : COL[i % 5]; circ(x, y, 3.2 * u); }
  const s = (tall ? 3.7 : 3.15) * u; for (const i of [1, 2, 0]) { const who = (lead + i) % 3, [x, y, r, sx, sy] = dance(i, s), h = clamp((floor() - y) / (120 * u), 0, 1); c.fillStyle = `rgba(30,12,70,${0.42 - h * 0.25})`; c.beginPath(); c.ellipse(x, floor() + (i ? 3 : 10) * u, 25 * u * (1 - h * 0.35), 6 * u, 0, 0, TAU); c.fill(); c.save(); c.translate(x, y - 11 * s); c.rotate(r); c.scale(s * sx, s * sy); c.translate(0, 11); opt.hero(c, who, p.t > 0.7 ? 1.4 : 0); c.restore(); }
  for (const q of paper) { c.globalAlpha = clamp((H - q.y) / 60 + 0.2, 0, 1); if (q.tape) { c.strokeStyle = q.col; c.lineWidth = 3.2 * u; c.beginPath(); for (let i = 0; i < 9; i++) { const x = q.x + Math.sin(i * 0.9 + q.t * 7 + q.p) * 7 * u, y = q.y - i * 6.5 * u; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); } else { c.save(); c.translate(q.x, q.y); c.rotate(q.p + q.t * q.q * 0.6); c.scale(1, Math.cos(q.t * q.q)); c.fillStyle = q.col; c.fillRect(-q.r, -q.r * 0.62, q.r * 2, q.r * 1.24); c.restore(); } } c.globalAlpha = 1;
  if (p.ended) return;   // 結果の窓が出たら、文字はしまう
  // 文字
  const F = z => `800 ${z}px "Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif`, z = headS(), x0 = cx - (p.chars.length - 1) * z / 2; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  p.chars.forEach((ch, i) => { if (i >= p.ch) return; const a = calm ? 1 : clamp((p.t - 0.3 - i * 0.13) / 0.3, 0, 1), q = a < 1 ? 2.6 - 1.6 * (1 - Math.pow(1 - a, 3)) : 1 + 0.05 * Math.max(0, Math.sin((p.t / BEAT - i * 0.35) * Math.PI)); c.save(); c.translate(x0 + i * z, headY() - (a < 1 || calm ? 0 : Math.max(0, Math.sin((p.t / BEAT - i * 0.35) * Math.PI)) * 7 * u)); c.scale(q, q); c.globalAlpha = Math.min(1, a * 2); c.font = F(z);
    c.strokeStyle = '#3a1478'; c.lineWidth = z * 0.26; c.strokeText(ch, 0, z * 0.05); c.strokeStyle = '#fff'; c.lineWidth = z * 0.12; c.strokeText(ch, 0, 0); const h = c.createLinearGradient(0, -z * 0.5, 0, z * 0.5); h.addColorStop(0, '#ffd23c'); h.addColorStop(0.55, '#ff9a3c'); h.addColorStop(1, '#ff5f8f'); c.fillStyle = h; c.fillText(ch, 0, 0); c.restore(); });
  for (let i = 0; i < 3; i++) { const [x, y] = starPos(i), t0 = (calm ? 0.4 : 1.25) + i * 0.36, r = 25 * u; if (p.t < (calm ? 0 : 1.05)) break; if (opt.mark) opt.mark(c, x, y, r, false); else { starAt(x, y, r * 1.22, '#3a1478', 0); starAt(x, y, r, 'rgba(255,255,255,.2)', 0); } if (i < p.star) { const a = calm ? 1 : clamp((p.t - t0) / 0.26, 0, 1), q = 1 + (1 - a) * 2.2; c.globalAlpha = a; if (opt.mark) opt.mark(c, x, y, r * q * (1 + 0.06 * Math.sin(p.t * 6 + i)), true); else { starAt(x, y, r * q * (1 + 0.06 * Math.sin(p.t * 6 + i)), '#ffd23c', (1 - a) * 2.5); starAt(x, y - r * 0.05, r * q * 0.55, '#fff3b0', (1 - a) * 2.5); } c.globalAlpha = 1; } }
  if (opt.sub && p.t > (calm ? 0.2 : 2.3)) { const f = Math.min(W * 0.9 / [...opt.sub].length, 25 * u); c.globalAlpha = calm ? 1 : clamp((p.t - 2.3) * 4, 0, 1); c.font = F(f); const y = tall ? starPos(0)[1] + 34 * u + f * 0.6 : H - 17 * u;   // 横長の画面では、出し物にかぶらないように舞台の手前へ
    c.strokeStyle = '#3a1478'; c.lineWidth = f * 0.34; c.strokeText(opt.sub, cx, y); c.fillStyle = '#fff'; c.fillText(opt.sub, cx, y); }
  if (p.t > 0.7) { const f = 14 * u; c.globalAlpha = 0.85; c.font = F(f); const x = tall ? cx : W - 112 * u, y = H - (tall ? 40 : 34) * u; c.strokeStyle = '#160d3c'; c.lineWidth = f * 0.35; c.strokeText('タップでスキップ', x, y); c.fillStyle = '#e6e4ff'; c.fillText('タップでスキップ', x, y); }
  c.globalAlpha = 1; if (!calm && p.t < 0.45) { c.globalAlpha = 0.9 * (1 - p.t / 0.45); c.fillStyle = '#fffbe6'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}

// ---------- 進める ----------
function step(dt) {
  if (pa) partyStep(dt); else { t += dt; fire(dt); }
  const to = (pa ? opt.sky : SKY[skyTo] || SKY.park).map(rgb), m = Math.min(1, dt * 3); sky = sky.map((p, i) => p.map((v, k) => v + (to[i][k] - v) * m));
  for (const s of shells) { s.t += dt; if (s.t >= s.up && s.kind !== 'none') burst(s.x, s.y, s.size, s.kind, s.col); } shells = shells.filter(s => s.t < s.up);
  for (const p of sparks) { p.t += dt; const f = Math.exp(-p.k * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy = p.vy * f + p.g * dt; const q = Math.min(1, dt * p.tail); p.px += (p.x - p.px) * q; p.py += (p.y - p.py) * q; } sparks = sparks.filter(p => p.t < p.life * (p.slow || 1));
  if (trace) { trace.t += dt; if (trace.t > 2.5) { const q = trace; trace = null; q.pts.forEach(([x, y], i) => { const v = rnd(0.9, 1.5) * 70 * u, l = Math.hypot(x, y) || 1; dot(q.x + x * q.s, q.y + y * q.s, x / l * v, y / l * v, COL[i % 5], rnd(1, 1.6)); if (i % 2) dot(q.x + x * q.s, q.y + y * q.s, rnd(-40, 40) * u, rnd(-40, 40) * u, '#fff6c9', 1.4, { blink: true }); }); glows.push({ x: q.x, y: q.y, r: q.s * 3.4, col: q.col, t: 0 }); if (opt.bang) opt.bang(70); } }
  for (const g of glows) g.t += dt; glows = glows.filter(g => g.t < 0.9);
  for (const b of balls) { b.y -= b.v * u * dt; if (b.y < -30 * u) { b.y = gy; b.x = rnd(0, W); } }
  if (!calm && (nextComet -= dt) < 0) { nextComet = rnd(4, 7); comets.push({ x: rnd(0.2, 1) * W, y: rnd(0, 0.25) * gy, t: 0 }); } for (const m2 of comets) m2.t += dt; comets = comets.filter(q => q.t < 0.9);
  if (pa) return; if (!act) newAct(); const a = act; if (calm) { a.kind = 'parade'; a.ap = []; } a.t += dt; a.x += a.v * a.dir * dt;
  if (a.kind === 'meet') { if (!a.hit && a.t > 2.4) { a.hit = true; const [x, y] = meetAt(1, a); for (let i = 0; i < 42; i++) { const q = rnd(0, TAU), v = rnd(60, 190) * u; dot(x, y - 30 * u, Math.cos(q) * v, Math.sin(q) * v - 60 * u, KIDS[i % 3], rnd(0.7, 1.2), { g: 120 * u }); } } if (a.t > 4.6 && meetAt(0, a)[0] > W + 40 * u) act = null; return; }
  for (const p of a.ap) if (!p.got && a.x > p.x - 6 * u) { p.got = true; for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; dot(p.x, p.y, Math.cos(q) * 60 * u, Math.sin(q) * 60 * u, i % 2 ? '#ffe27a' : '#ffffff', 0.5); } }
  if (a.dir > 0 ? a.x > W + (a.kind === 'chase' ? 250 : 130) * u : a.x < -130 * u) act = null;
}
// ---------- 描く ----------
function draw() {
  c.setTransform(D, 0, 0, D, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  const g = c.createLinearGradient(0, 0, 0, gy); sky.forEach((p, i) => g.addColorStop([0, 0.55, 1][i], `rgb(${p.map(Math.round)})`)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff'; for (const [x, y, r, p, v] of stars) { c.globalAlpha = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * v + p)); c.fillRect(x, y, r, r); } c.globalAlpha = 1;
  const mx = W * (tall ? (pa ? 0.07 : 0.8) : pa ? 0.05 : place === 'run' ? 0.2 : 0.14), my = gy * (tall ? (pa ? 0.36 : 0.17) : pa ? 0.42 : 0.12), mr = (tall ? 17 : 19) * u; c.fillStyle = 'rgba(255,246,201,.13)'; circ(mx, my, mr * (1.7 + 0.08 * Math.sin(t))); c.fillStyle = '#fff6c9'; circ(mx, my, mr); c.fillStyle = 'rgba(60,50,110,.14)'; circ(mx - mr * 0.3, my - mr * 0.25, mr * 0.28); circ(mx + mr * 0.35, my + mr * 0.3, mr * 0.2);
  c.globalCompositeOperation = 'lighter';
  for (const m of comets) { const k = m.t / 0.9, x = m.x - k * 190 * u, y = m.y + k * 84 * u, l = 46 * u * Math.sin(k * Math.PI), q = c.createLinearGradient(x, y, x + l, y - l * 0.44); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = q; c.lineWidth = 1.8 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l * 0.44); c.stroke(); }
  const k = castle();   // お城のうしろから、光の帯
  for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.42 + Math.sin(t * (calm ? 0.1 : 0.42) + i * 1.9) * 0.26, L = gy * 1.15, x = k.x + (i - 1.5) * 34 * k.s, y = gy - 40 * k.s, q = c.createRadialGradient(x, y, 0, x, y, L); q.addColorStop(0, ['rgba(255,226,122,.3)', 'rgba(143,211,255,.3)', 'rgba(255,143,177,.3)', 'rgba(155,225,93,.26)'][i]); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; poly(c, x, y, x + Math.cos(a - 0.07) * L, y + Math.sin(a - 0.07) * L, x + Math.cos(a + 0.07) * L, y + Math.sin(a + 0.07) * L); }
  for (const q of glows) { const a = 1 - q.t / 0.9, r = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r); r.addColorStop(0, q.col); r.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.34 * a * a; c.fillStyle = r; c.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); } c.globalAlpha = 1;
  // 花火
  for (const s of shells) if (s.t > 0) { const e = s.t / s.up, f = 1 - Math.pow(1 - e, 2), at = v => [s.x0 + (s.x - s.x0) * v, gy + (s.y - gy) * v], [x, y] = at(f); for (let i = 1; i < 7; i++) { const [a, b] = at(Math.max(0, f - i * 0.02)); c.globalAlpha = 0.6 * (1 - i / 7); c.fillStyle = '#ffd98a'; circ(a + Math.sin(t * 40 + i) * 0.8 * u, b, (2 - i * 0.2) * u); } c.globalAlpha = 1; c.fillStyle = '#fff'; circ(x, y, 1.9 * u); }
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (trace) {
    const q = trace, k2 = clamp(q.t / 1.9, 0, 1) * (q.pts.length - 1), n2 = Math.floor(k2), at = i => [q.x + q.pts[i][0] * q.s, q.y + q.pts[i][1] * q.s]; let [px, py] = at(n2); if (n2 < q.pts.length - 1) { const [nx, ny] = at(n2 + 1); px += (nx - px) * (k2 - n2); py += (ny - py) * (k2 - n2); }
    for (const [w1, al] of [[11, 0.16], [5.5, 0.3], [2.2, 1]]) { c.globalAlpha = al; c.strokeStyle = w1 < 3 ? '#fff6c9' : q.col; c.lineWidth = w1 * u; c.beginPath(); for (let i = 0; i <= n2; i++) { const [x, y] = at(i); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.lineTo(px, py); c.stroke(); }
    c.globalAlpha = 1; for (let i = 0; i <= n2; i += 3) { const [x, y] = at(i), s = (7 + 2 * Math.sin(t * 9 + i)) * u; c.drawImage(glow(COL[(i / 3) % 5]), x - s, y - s, s * 2, s * 2); }
    if (q.t < 1.9) { const s = 20 * u; c.drawImage(glow('#ffe27a'), px - s, py - s, s * 2, s * 2); if (Math.random() < 0.6) dot(px, py, rnd(-30, 30) * u, rnd(-10, 40) * u, '#ffe27a', 0.6); }
  }
  for (const p of sparks) { const e = p.t / (p.life * (p.slow || 1)); if (p.blink && e > 0.35 && Math.random() < 0.5) continue; c.globalAlpha = e < 0.55 ? 1 : (1 - e) / 0.45; c.strokeStyle = p.col2 && e > 0.38 ? p.col2 : e < 0.05 ? '#ffffff' : p.col; c.lineWidth = p.w * (1 - e * 0.45); const al = c.globalAlpha, s = p.w * (3.7 - 1.6 * e); c.globalAlpha = al * 0.3; c.beginPath(); c.moveTo(p.px, p.py); c.lineTo(p.x, p.y); c.stroke(); c.globalAlpha = al * 0.55; c.beginPath(); c.moveTo((p.px + p.x) / 2, (p.py + p.y) / 2); c.lineTo(p.x, p.y); c.stroke(); c.globalAlpha = al; c.drawImage(glow(c.strokeStyle), p.x - s, p.y - s, s * 2, s * 2); }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  for (const b of balls) balloon(b.x + Math.sin(t * 0.8 + b.p) * 9 * u, b.y, b.r, b.col);
  c.drawImage(still, 0, 0, W, H);
  // お城の明かり
  const X = v => k.x + v * k.s, Y = v => gy - v * k.s; [[-62, 72], [62, 72], [-32, 100], [-32, 74], [32, 100], [32, 74], [0, 128], [0, 100], [0, 72], [-46, 40], [-20, 40], [20, 40], [46, 40]].forEach(([x, y], i) => { c.globalAlpha = 0.72 + 0.28 * Math.sin(t * 2.2 + i * 1.7); c.fillStyle = COL[Math.floor(t * 0.7 + i) % 5]; c.beginPath(); c.arc(X(x), Y(y), 3.1 * k.s, Math.PI, 0); c.fill(); c.fillRect(X(x - 3.1), Y(y) - 0.4, 6.2 * k.s, 7.4 * k.s); }); c.globalAlpha = 1;
  // 観覧車
  const q = wheel(); c.strokeStyle = '#7a68e0'; c.lineWidth = 3.4 * u; c.beginPath(); c.arc(q.x, q.y, q.r, 0, TAU); c.stroke(); c.lineWidth = 1.2 * u; c.beginPath(); c.arc(q.x, q.y, q.r * 0.62, 0, TAU); c.stroke();
  for (let i = 0; i < 12; i++) { const a = t * 0.32 + i * TAU / 12, x = q.x + Math.cos(a) * q.r, y = q.y + Math.sin(a) * q.r; c.lineWidth = 1.5 * u; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(x, y); c.stroke(); for (let j = 1; j < 5; j++) { c.fillStyle = COL[(Math.floor(t * 5) - j + i + 50) % 5]; circ(q.x + Math.cos(a) * q.r * j / 5, q.y + Math.sin(a) * q.r * j / 5, 1.5 * u); } }
  for (let i = 0; i < 12; i++) { const a = t * 0.32 + i * TAU / 12, x = q.x + Math.cos(a) * q.r, y = q.y + Math.sin(a) * q.r, r = q.r * 0.115; c.globalAlpha = 0.28; c.fillStyle = COL[i % 5]; circ(x, y + r, r * 1.9); c.globalAlpha = 1; circ(x, y + r, r); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x - r * 0.6, y + r * 0.5, r * 1.2, r * 0.55); }
  c.fillStyle = '#ffe27a'; circ(q.x, q.y, 5 * u);
  if (place === 'hitofude') { for (let i = 0; i < 3; i++) { const a = t * 0.32 + (i * 4 + 1) * TAU / 12, r = q.r * 0.115, s = r / 9.5; c.save(); c.translate(q.x + Math.cos(a) * q.r, q.y + Math.sin(a) * q.r + r * 2.1); c.scale(s, s); opt.hero(c, i, 0); c.restore(); } starAt(q.x, q.y, 13 * u, '#ffe27a', t * 0.6); }
  if (place === 'tewake') carousel();
  // コースター（行ったり来たり）
  const v0 = (Math.sin(t * 0.55) + 1) / 2; if (!mini()) for (let i = 0; i < 4; i++) { const v = clamp(v0 * 1.1 - 0.05 + (i - 1.5) * (tall ? 0.105 : 0.062), 0, 1), [x, y] = rail(v), [x2, y2] = rail(v + 0.01); c.save(); c.translate(x, y); c.rotate(Math.atan2(y2 - y, x2 - x)); const s = (tall ? 0.8 : 1.15) * u; c.fillStyle = COL[i]; c.beginPath(); c.moveTo(-7 * s, -9 * s); c.lineTo(7 * s, -9 * s); c.lineTo(6 * s, -2 * s); c.lineTo(-6 * s, -2 * s); c.fill(); c.fillStyle = ['#9be15d', '#ff7a6b', '#ffb3d1', '#ffe27a'][i]; circ(0, -12 * s, 4 * s); c.restore(); }
  // 豆電球の飾り
  const n = Math.max(3, Math.round(W / (118 * u))), w = W / n; for (let i = 0; i < n; i++) { c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 0.9 * u; const y0 = gy - 25 * u; c.beginPath(); c.moveTo(i * w, y0); c.quadraticCurveTo((i + 0.5) * w, y0 + 25 * u, (i + 1) * w, y0); c.stroke(); for (let j = 0; j < 9; j++) { const e = j / 9, run = act && act.kind === 'lamps', lit = run ? (i + e) * w < act.x : (j + i * 9 - Math.floor(t * 5)) % 3 === 0; c.fillStyle = COL[(j + i) % 5]; c.globalAlpha = lit ? 1 : run ? 0.22 : 0.5; if (run && lit) { const s = 11 * u; c.drawImage(glow(c.fillStyle), (i + e) * w - s, y0 + 50 * u * e * (1 - e) - s, s * 2, s * 2); c.fillStyle = COL[(j + i) % 5]; } circ((i + e) * w, y0 + 50 * u * e * (1 - e), (lit ? 2.7 : 1.8) * u); } c.globalAlpha = 1; }
  if (pa) { partyDraw(); return; } drawAct();
  if (tall) {   // 縦長の画面では、手前の湖に花火と遊園地が映る
    const top = gy + 7 * u, n = 30, h = (H - top) / n, sh = gy * 0.97 / n; for (let i = 0; i < n; i++) { c.globalAlpha = 0.46 * (1 - i / n * 0.6); c.save(); c.translate(Math.sin(t * 1.7 + i * 0.55) * (0.6 + i * 0.11) * u - 6 * u, top + (i + 1) * h); c.scale(1, -1); c.drawImage(cv, 0, (gy - (i + 1) * sh) * D, W * D, sh * D, 0, 0, W + 12 * u, h); c.restore(); }
    c.globalAlpha = 0.16; c.fillStyle = '#bfe6ff'; for (let i = 0; i < 26; i++) { const y = top + ((i * 61.7) % 100) / 100 * (H - top), w2 = (14 + (i * 37) % 30) * u; c.fillRect(((i * 97.3 + Math.sin(t * 0.7 + i) * 14) % (W + 40)) - 20, y, w2 * (0.6 + 0.4 * Math.sin(t * 1.6 + i * 2)), 1.2 * u); } c.globalAlpha = 1;
  }
}
return {
  start(o) { opt = o; if (on) return; trace = null; penN = 0; on = true; t = 0; shells = []; sparks = []; glows = []; comets = []; plan = calm ? [0.5] : []; prog = place === 'run' ? 0 : -1; act = null; actN = 0; },   // 1つめの出し物は扇
  party(o) { place = 'party'; partyStart(o); }, skip() { partyEnd(); }, get partying() { return !!pa && !pa.ended; },   // お祝いの舞台。始めた直後に resize() で大きさを合わせる
  stop() { on = false; pa = null; paper = []; place = home; trace = null; shells = []; sparks = []; glows = []; act = null; },
  attach(el, where) { cv = el; if (where) { place = home = where; skyTo = where; sky = SKY[where].map(rgb); } c = el.getContext('2d'); }, resize, theme(k) { skyTo = k; }, lead(i) { lead = i; }, opening(sec) { open = sec; },
  step(dt) { if (on && W) { step(dt); draw(); } },
  tap(x, y) { if (on && y < gy) shoot(x, y, { up: 0.42, size: rnd(46, 66) }); },   // 夜空をさわると、そこに花火
  get on() { return on; }, get busy() { return [shells.length, sparks.length]; },
};
})();
