// 3つのゲーム共通：りんごの3人が舞台に出てきて、しゃべる場面。
// 同じ中身を3つのゲームのフォルダに置く（直す時は aoringo-hitofude の物を直して写す。tools/all-check.sh で確かめられる）。
// セリフは serifu.js。遊びの決まりには関わらない。
//   AOTALK.play({ lines:[[だれ, 動き, 顔, 文], …], sky, snd, done, last })   幕が開いて、3人がしゃべる
//   AOTALK.mini([だれ, 動き, 顔, 文])                                       結果の窓に入れる、小さなひとこと（部品を返す）
window.AOTALK = (() => {
'use strict';
const TAU = Math.PI * 2, calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
const CAST = [
  { name: 'もとーきぃ', skin: ['#d8ff9a', '#9be15d', '#5fae35'], scarf: '#ff6b8b', scarf2: '#d8456a', col: '#b8f27a', deep: '#1f5f1c', shoe: '#3a2f6b', voice: 330, wave: 'triangle' },
  { name: 'りょーちゃん', skin: ['#ffc2a8', '#ff7a6b', '#d3483c'], scarf: '#8fd3ff', scarf2: '#4f9fd8', col: '#ffb09c', deep: '#7a1508', shoe: '#3a2f6b', voice: 415, wave: 'sine' },
  { name: 'みにぃ', skin: ['#ffe4f0', '#ffb3d1', '#e87bab'], scarf: '#ffe27a', scarf2: '#e0b53a', col: '#ffc4e2', deep: '#a02a78', shoe: '#f6c531', voice: 587, wave: 'triangle', bow: true },
];
const SKIES = { night: ['#0b1030', '#3a2f86'], green: ['#07261f', '#2d7a52'], blue: ['#08173f', '#2c62b8'], rose: ['#2a0a2c', '#a83a72'], violet: ['#1a0d3f', '#6c43b8'], gold: ['#2d1608', '#b8742a'], ark: ['#071c3f', '#3b8fb8'], sea: ['#04263c', '#179a9a'], king: ['#0c0620', '#5a2f9a'], park: ['#0b1030', '#4a3aa0'], white: ['#33305c', '#a7a3d6'], tower: ['#2a1036', '#d0694a'] };
const CONF = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff', '#d9a8ff', '#ffb36b'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u, rnd = (a, b) => a + Math.random() * (b - a);
const outBack = u => 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2), outCubic = u => 1 - Math.pow(1 - u, 3);
let c = null;                                       // 今描いているキャンバス

// ---------- 部品の絵 ----------
const circ = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (x, y, a, b, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
function rrect(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); }
function heart(x, y, s) { c.beginPath(); c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.7, y - s * 0.2, x - s * 0.8, y - s * 1.4, x, y - s * 0.45); c.bezierCurveTo(x + s * 0.8, y - s * 1.4, x + s * 1.7, y - s * 0.2, x, y + s * 0.9); c.fill(); }
function star(x, y, r, a = 0) { c.beginPath(); for (let i = 0; i < 10; i++) { const u = a - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; c.lineTo(x + Math.cos(u) * q, y + Math.sin(u) * q); } c.fill(); }
function note(x, y, s) { oval(x - s * 0.35, y + s * 0.6, s * 0.42, s * 0.3, -0.4); c.fillRect(x - s * 0.02, y - s * 0.8, s * 0.16, s * 1.4); c.beginPath(); c.moveTo(x, y - s * 0.8); c.quadraticCurveTo(x + s * 0.2, y - s * 0.35, x + s * 0.7, y - s * 0.2); c.quadraticCurveTo(x + s * 0.5, y - s * 0.5, x + s * 0.14, y - s * 0.55); c.fill(); }

// ---------- 主人公（足もとが原点・背の高さは約110） ----------
// p = { t, open:口の開き0-1, eye:顔, L:[x,y], R:[x,y], leg, prop, leaf, look }
function drawBig(k, p) {
  const m = k.skin ? k : CAST[k], t = p.t, blink = (t + (m.seed || k * 1.3 || 0)) % 3.4 < 0.13, L = p.L, R = p.R, sl = m.sleeve || ['#ecd7a6', '#fffaf0'];   // k には、ムービーの脇役（movie.js）の見た目を直接渡してもよい
  if (p.prop === 'balloon') { const bx = 30 + Math.sin(t * 1.7) * 4; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; [[-13, -152, '#ff8fb1'], [4, -166, '#ffe27a'], [20, -150, '#8fd3ff']].forEach(([x, y, col]) => { c.beginPath(); c.moveTo(R[0], R[1]); c.quadraticCurveTo(bx, -120, bx + x, y + 14); c.stroke(); c.fillStyle = col; oval(bx + x, y, 12, 15); c.fillStyle = 'rgba(255,255,255,.6)'; oval(bx + x - 4, y - 5, 2.6, 4.5, 0.4); }); }
  // 足
  c.fillStyle = m.shoe; for (const s of [-1, 1]) { const y = s > 0 ? Math.max(0, p.leg) : Math.max(0, -p.leg); c.fillStyle = k === 2 ? '#fff3d6' : '#4c4090'; c.fillRect(s * 8.5 - 3, -13 - y, 6, 10); c.fillStyle = m.shoe; oval(s * 9.5, -3.5 - y, 7.5, 4.4); c.fillStyle = 'rgba(255,255,255,.35)'; oval(s * 8.5, -5.4 - y, 2.6, 1.1); }
  arm(-1, L); if (R[1] < -104) arm(1, R);
  // 体
  let g = c.createLinearGradient(-16, -44, 16, -8); g.addColorStop(0, m.body ? m.body[0] : '#fffdf3'); g.addColorStop(1, m.body ? m.body[1] : '#ecd7a6'); c.fillStyle = g; rrect(-16, -44, 32, 34, 11);
  if (m.bow) {                                      // 水玉のスカート
    const w = Math.sin(t * 6) * 1.6; g = c.createLinearGradient(0, -30, 0, -8); g.addColorStop(0, '#ff4d5a'); g.addColorStop(1, '#c21f33'); c.fillStyle = g; c.beginPath(); c.moveTo(-15, -30); c.lineTo(15, -30); c.quadraticCurveTo(24, -18, 27 + w, -9); c.quadraticCurveTo(13, -4, 0, -8); c.quadraticCurveTo(-13, -4, -27 + w, -9); c.quadraticCurveTo(-24, -18, -15, -30); c.fill();
    c.fillStyle = '#fff'; for (const [x, y] of [[-15, -14], [-7, -22], [0, -13], [8, -22], [16, -14]]) circ(x, y, 2.3);
  } else if (m.deco) m.deco(c, t); else { c.fillStyle = k === 0 ? '#ffd45a' : '#fff'; star(8, -24, 4.2, 0.2); if (k === 1) { c.fillStyle = '#3a2f6b'; for (let i = 0; i < 3; i++) c.fillRect(-9 + i * 4, -27, 1.6, 7); } }
  if (p.prop === 'keys') {                          // 肩からさげた鍵盤
    c.save(); c.translate(0, -25); c.rotate(-0.12); c.fillStyle = '#2a2358'; rrect(-34, -8, 68, 17, 5); c.fillStyle = '#ffe27a'; rrect(-34, -8, 68, 4, 2); for (let i = 0; i < 12; i++) { const on = (Math.floor(t * 8) * 5) % 12 === i; c.fillStyle = on ? CONF[i % 6] : '#fff'; c.fillRect(-31 + i * 5.2, -3 + (on ? 1 : 0), 4.6, 10); } c.fillStyle = '#1b1640'; for (let i = 0; i < 11; i++) if (i % 7 !== 2 && i % 7 !== 6) c.fillRect(-27.6 + i * 5.2, -3, 3, 6); c.restore();
  }
  // えりまき
  const f = Math.sin(t * 5 + (m.seed || k)) * 3; if (m.scarf) { c.fillStyle = m.scarf2; c.beginPath(); c.moveTo(-12, -42); c.quadraticCurveTo(-24, -40 + f, -33, -34 + f * 1.6); c.lineTo(-31, -26 + f * 1.6); c.quadraticCurveTo(-22, -32 + f, -10, -34); c.fill();
  c.fillStyle = m.scarf; rrect(-17, -46, 34, 9.5, 4.7); }
  // 頭（りんご）
  c.save(); c.translate(0, -70); c.rotate(p.tilt || 0);
  g = c.createRadialGradient(-10, -12, 3, 0, 0, 34); g.addColorStop(0, m.skin[0]); g.addColorStop(0.5, m.skin[1]); g.addColorStop(1, m.skin[2]); c.fillStyle = g;
  c.beginPath(); c.moveTo(0, -23); c.bezierCurveTo(12, -34, 35, -26, 33, -2); c.bezierCurveTo(31, 19, 16, 30, 0, 26); c.bezierCurveTo(-16, 30, -31, 19, -33, -2); c.bezierCurveTo(-35, -26, -12, -34, 0, -23); c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)'; oval(-17, -14, 5.5, 8.5, 0.6); c.fillStyle = 'rgba(255,255,255,.35)'; oval(-22, -2, 2, 3.6, 0.2);
  c.strokeStyle = '#6b4a2b'; c.lineWidth = 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -22); c.quadraticCurveTo(0, -31, 4, -37); c.stroke();
  if (!m.bow) { c.save(); c.translate(3, -31); c.rotate(-0.45 + (p.leaf || 0)); g = c.createLinearGradient(0, 0, 24, 0); g.addColorStop(0, '#2f9a45'); g.addColorStop(1, '#8be37a'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(10, -13, 25, -4); c.quadraticCurveTo(14, 9, 0, 0); c.fill(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(3, 0); c.lineTo(19, -3); c.stroke(); c.restore(); }
  else {                                            // 水玉の大きなリボン
    c.save(); c.translate(0, -30); c.rotate((p.leaf || 0) * 0.35); g = c.createLinearGradient(0, -16, 0, 16); g.addColorStop(0, '#ff5a66'); g.addColorStop(1, '#c21f33'); c.fillStyle = g; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * 10, -20, s * 32, -22, s * 31, -2); c.bezierCurveTo(s * 32, 15, s * 12, 13, 0, 0); c.fill(); }
    c.fillStyle = '#fff'; for (const [x, y] of [[-23, -8], [-14, -3], [-22, 4], [23, -8], [14, -3], [22, 4]]) circ(x, y, 2.4); c.fillStyle = '#e8343f'; rrect(-6, -7, 12, 13, 5); c.restore();
  }
  face(m, p, blink); if (m.hat) m.hat(c, t); c.restore();
  if (R[1] >= -104) arm(1, R);
  if (p.prop === 'mic') { c.save(); c.translate(R[0], R[1]); c.rotate(-0.55); c.fillStyle = '#2a2358'; rrect(-2.4, -3, 4.8, 17, 2.4); g = c.createRadialGradient(-2, -9, 1, 0, -7, 7); g.addColorStop(0, '#fff'); g.addColorStop(1, '#8d8fb8'); c.fillStyle = g; circ(0, -7, 6); c.fillStyle = '#ffe27a'; c.fillRect(-3, -2.4, 6, 2); c.restore(); }
  function arm(s, h) {
    const x0 = s * 14, y0 = -36, over = h[1] < -104, mx = over ? s * 62 : (x0 + h[0]) / 2 + s * 5, my = over ? -74 : (y0 + h[1]) / 2 + 3;   // 頭の上で手を合わせる時は、腕が顔に重ならないように外を回す
     c.lineCap = 'round'; c.strokeStyle = sl[0]; c.lineWidth = 7.5; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, h[0], h[1]); c.stroke(); c.strokeStyle = sl[1]; c.lineWidth = 5; c.stroke();
    c.fillStyle = m.skin[1]; circ(h[0], h[1], 5.4); c.fillStyle = m.skin[0]; circ(h[0] - 1.5, h[1] - 1.6, 1.9);
  }
}
function face(m, p, blink) {
  const e = p.eye, lx = (p.look || 0) * 2.2, dark = m.ink || '#26203f';
  c.fillStyle = m.cheek || 'rgba(255,110,140,.42)'; oval(-19 + lx, 7, 5.6, 3.6); oval(19 + lx, 7, 5.6, 3.6);
  c.strokeStyle = dark; c.lineWidth = 2.8; c.lineCap = 'round';
  for (const s of [-1, 1]) {
    const x = s * 11 + lx, y = -2;
    if (e === 'joy' || (e === 'wink' && s > 0) || (blink && e !== 'wow' && e !== 'cry')) { c.beginPath(); if (blink && e !== 'joy' && !(e === 'wink' && s > 0)) { c.moveTo(x - 4.5, y + 1); c.lineTo(x + 4.5, y + 1); } else c.arc(x, y + 3, 5.2, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); continue; }
    if (e === 'cry') { c.beginPath(); c.arc(x, y - 1, 5.2, 0.15, Math.PI - 0.15); c.stroke(); c.fillStyle = 'rgba(150,215,255,.9)'; const u = (p.t * 1.6 + (s + 1) * 0.25) % 1; oval(x + s * 5, y + 5 + u * 16, 2.6 * (1 - u * 0.4), 3.8 * (1 - u * 0.4)); continue; }
    if (e === 'sleep') { c.beginPath(); c.arc(x, y - 1, 5.2, 0.25, Math.PI - 0.25); c.stroke(); continue; }
    if (e === 'dizzy') { c.beginPath(); for (let a = 0; a < 11; a += 0.5) c.lineTo(x + Math.cos(a + p.t * 6 * s) * a * 0.6, y + Math.sin(a + p.t * 6 * s) * a * 0.6); c.lineWidth = 1.8; c.stroke(); c.lineWidth = 2.8; continue; }
    if (e === 'worry' || e === 'angry') { const w = e === 'worry' ? -1 : 1; c.beginPath(); c.moveTo(x - 5.5 * s, y - 11 + w * 3); c.lineTo(x + 5 * s, y - 11 - w * 2.4); c.stroke(); }
    if (e === 'star') { c.fillStyle = '#ffd23c'; star(x, y, 8.2, Math.sin(p.t * 4) * 0.2); c.fillStyle = '#fff'; circ(x - 2, y - 2, 1.4); continue; }
    const big = e === 'wow' ? 1.28 : 1, shy = e === 'shy' ? 3 : 0; c.fillStyle = dark; oval(x, y + shy * 0.4, 4.4 * big, 6.8 * big); c.fillStyle = '#fff'; circ(x - 1.4 + lx * 0.3, y - 2.6 * big + shy, 1.9 * big); circ(x + 1.5, y + 2.4 + shy * 0.3, 0.9);
    if (m.bow) { c.beginPath(); c.moveTo(x + s * 3.6, y - 4); c.lineTo(x + s * 7.4, y - 7); c.stroke(); }
  }
  const o = p.open; if (o > 0.08) {                 // しゃべっている口
    const w = 5 + o * 2.4, h = 2 + o * 7.5; c.fillStyle = '#7d1f33'; c.beginPath(); c.moveTo(-w + lx, 8.5); c.quadraticCurveTo(lx, 6.8, w + lx, 8.5); c.quadraticCurveTo(w * 0.9 + lx, 8 + h * 1.35, lx, 8 + h * 1.35); c.quadraticCurveTo(-w * 0.9 + lx, 8 + h * 1.35, -w + lx, 8.5); c.fill(); c.fillStyle = '#ff8c9c'; oval(lx, 7.6 + h * 1.02, w * 0.52, h * 0.3);
  } else if (e === 'wow') { c.fillStyle = '#7d1f33'; oval(lx, 11.5, 3.4, 4.4); }
  else if (e === 'worry' || e === 'angry' || e === 'cry') { c.beginPath(); c.arc(lx, 14, 5, Math.PI + 0.45, -0.45); c.stroke(); }
  else if (e === 'sleep') { c.fillStyle = '#7d1f33'; oval(lx, 11, 2.6 + Math.sin(p.t * 2) * 0.9, 2.8 + Math.sin(p.t * 2)); }
  else { c.beginPath(); c.arc(lx, 5.5, 6, 0.35, Math.PI - 0.35); c.stroke(); }
}

// ---------- 動き ----------
// u=その動きが始まってからの秒。返す物：位置・傾き・のびちぢみ・手の位置・持ち物
function pose(mv, u, t, k) {
  const q = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, L: [-25, -15], R: [25, -15], leg: 0, tilt: 0, leaf: Math.sin(t * 2 + k) * 0.08, prop: null };
  const b = Math.sin(t * 3 + k * 1.4); q.sy = 1 + b * 0.018; q.sx = 1 - b * 0.014; q.L[1] += b * 1.5; q.R[1] += b * 1.5;
  const hop = (h, f, n) => { const w = u * f, i = Math.floor(w / Math.PI); if (i < n) { const s = Math.abs(Math.sin(w)); q.y = -s * h; q.leaf = 0.45 * Math.cos(w * 2); const sq = Math.max(0, 0.24 - s) * 0.8; q.sy -= sq; q.sx += sq; q.leg = Math.sin(w * 2) * 4; return true; } return false; };
  if (mv === 'jump') { const up = hop(34, 6.6, 3); if (up) { q.L = [-37, -78]; q.R = [37, -78]; } }
  else if (mv === 'cheer') { hop(18, 8, 99); const w = Math.sin(t * 16) * 4; q.L = [-38 - w, -92]; q.R = [38 + w, -92]; }
  else if (mv === 'wave') { const w = Math.sin(t * 9); q.R = [34 + w * 8, -76 + Math.abs(w) * 3]; q.tilt = 0.07; hop(8, 7, 2); }
  else if (mv === 'sing') { q.prop = 'mic'; q.R = [13, -50]; q.L = [-33 - Math.sin(t * 3) * 5, -56 + Math.cos(t * 3) * 9]; q.rot = Math.sin(t * 3) * 0.075; q.y = -Math.abs(Math.sin(t * 3)) * 6; q.tilt = Math.sin(t * 3) * 0.08; }
  else if (mv === 'keys') { q.prop = 'keys'; q.L = [-15 + Math.sin(t * 11) * 6, -24]; q.R = [15 + Math.sin(t * 13 + 1) * 6, -26]; q.y = -Math.abs(Math.sin(t * 6)) * 7; q.rot = Math.sin(t * 6) * 0.05; q.tilt = Math.sin(t * 6) * 0.1; q.leg = Math.sin(t * 6) * 4; }
  else if (mv === 'spin') { if (u < 0.95) { q.sx *= Math.cos(outCubic(u / 0.95) * TAU * 2); q.y = -Math.sin(u / 0.95 * Math.PI) * 30; q.L = [-31, -44]; q.R = [31, -44]; } else { q.L = [-32, -52]; q.R = [30, -78]; q.rot = 0.05; } }
  else if (mv === 'heart') { hop(10, 7, 2); const w = Math.sin(t * 5) * 1.5; q.L = [-9, -112 - w]; q.R = [9, -112 - w]; if (k === 2) { q.L[1] -= 12; q.R[1] -= 12; } q.heart = clamp(u * 3, 0, 1); }
  else if (mv === 'kiss') { const w = clamp((u % 1.6) * 2.4, 0, 1); q.R = [mix(9, 44, outCubic(w)), mix(-56, -62, w)]; q.tilt = -0.1 + w * 0.16; }
  else if (mv === 'think') { q.R = [12, -47]; q.L = [-10, -24]; q.tilt = 0.14 + Math.sin(t * 1.6) * 0.04; }
  else if (mv === 'point') { const w = outBack(clamp(u * 4, 0, 1)); q.R = [mix(20, 47, w), mix(-15, -72, w)]; q.L = [-20, -21]; q.rot = -0.06 * w; q.sx = q.sy = 1 + 0.06 * Math.sin(clamp(u * 4, 0, 1) * Math.PI); }
  else if (mv === 'bow') { const w = Math.sin(clamp(u / 1.3, 0, 1) * Math.PI); q.rot = w * 0.34; q.sy -= w * 0.07; q.L = [-8, -22]; q.R = [mix(25, 34, w), mix(-15, -26, w)]; }
  else if (mv === 'cry') { q.L = [-15, -58 + Math.sin(t * 18)]; q.R = [15, -58 - Math.sin(t * 18)]; q.x = Math.sin(t * 26) * 0.9; }
  else if (mv === 'dance') { const w = t * 6.2; q.x = Math.sin(w / 2) * 11; q.y = -Math.abs(Math.sin(w)) * 11; q.rot = Math.sin(w / 2) * 0.13; const s = Math.sin(w / 2) > 0; q.L = s ? [-19, -20] : [-31, -80]; q.R = s ? [31, -80] : [19, -20]; q.leg = Math.sin(w) * 6; q.leaf = Math.sin(w) * 0.35; }
  else if (mv === 'float') { q.prop = 'balloon'; q.R = [27, -72]; q.y = -20 - Math.sin(t * 1.8) * 6; q.leg = 3; q.rot = Math.sin(t * 1.8) * 0.06; }
  else if (mv === 'peek') { const w = outBack(clamp(u * 2.5, 0, 1)); q.rot = 0.16 * w; q.tilt = 0.12 * w; q.L = [-20, -58]; q.R = [24, -20]; }
  if (calm) { q.x = 0; q.y *= 0.25; q.rot *= 0.3; q.sx = Math.abs(q.sx) < 0.9 ? 1 : q.sx; q.leg = 0; }
  return q;
}
const EMIT = { sing: 'note', keys: 'note', heart: 'heart', kiss: 'heart', spin: 'star', jump: 'star', cheer: 'conf', dance: 'note', point: 'star' };
const JINGLE = { sing: [0, 4, 7, 12, 7, 9], keys: [0, 7, 4, 11, 12, 16], heart: [7, 12, 16], cheer: [0, 4, 7, 12, 16, 19], spin: [0, 5, 9, 14, 17], jump: [0, 7, 12], dance: [0, 0, 7, 5, 4, 7], kiss: [12, 16], point: [7, 14], wave: [4, 9], float: [0, 4, 9, 14], bow: [7, 4, 0] };   // 動きに付ける短い音（半音の数）
function drawActor(k, x, y, s, p, q) {
  c.save(); c.translate(x + q.x * s, y + q.y * s); c.rotate(q.rot); c.scale(s * q.sx, s * q.sy); drawBig(k, { t: p.t, open: p.open, eye: p.eye, look: p.look, L: q.L, R: q.R, leg: q.leg, tilt: q.tilt, leaf: q.leaf, prop: q.prop });
  if (q.heart) { const z = 9 * outBack(q.heart) * (1 + Math.sin(p.t * 7) * 0.08); c.fillStyle = '#ff5f8d'; heart(0, k === 2 ? -134 : -122, z); c.fillStyle = 'rgba(255,255,255,.7)'; oval(-z * 0.4, (k === 2 ? -134 : -122) - z * 0.45, z * 0.18, z * 0.12, -0.6); }
  c.restore();
}

// ---------- 見た目（この部品だけの決まり） ----------
function css() {
  if (document.getElementById('ao-talk-css')) return; const s = document.createElement('style'); s.id = 'ao-talk-css';
  s.textContent = `
#ao-talk{position:fixed;inset:0;z-index:60;overflow:hidden;cursor:pointer;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;background:#0b1026;font-family:"Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif;color:#2a1f4a}
#ao-talk canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#ao-talk .say{position:absolute;left:50%;box-sizing:border-box;width:min(92vw,560px);transform:translate(-50%,0) scale(1);transform-origin:var(--tx,50%) 100%;background:#fffdf5;border:4px solid var(--col,#b8f27a);border-radius:26px;padding:20px 20px 16px;box-shadow:0 8px 0 rgba(8,10,36,.35),0 0 34px rgba(255,255,255,.28);opacity:0}
#ao-talk .say.on{opacity:1;animation:ao-pop .38s cubic-bezier(.2,1.5,.4,1)}
#ao-talk .say::after{content:"";position:absolute;left:var(--tx,50%);bottom:-17px;margin-left:-13px;border:13px solid transparent;border-top:14px solid var(--col,#b8f27a);border-bottom:0}
#ao-talk .who{position:absolute;left:18px;top:-17px;background:var(--col,#b8f27a);color:var(--deep,#1f5f1c);font-weight:800;font-size:16px;line-height:1;padding:8px 15px;border-radius:999px;white-space:nowrap}
#ao-talk p{margin:0;font-weight:800;font-size:clamp(18px,5.3vw,25px);line-height:1.6;min-height:3.2em;display:flex;flex-direction:column;justify-content:center;text-align:center}
#ao-talk p i{font-style:normal;opacity:0}
#ao-talk p i.on{opacity:1}
#ao-talk .next{position:absolute;right:16px;bottom:7px;font-size:15px;color:var(--deep,#1f5f1c);opacity:0}
#ao-talk .next.on{opacity:1;animation:ao-bob .7s infinite alternate}
#ao-talk .skip{position:absolute;right:calc(12px + env(safe-area-inset-right));top:calc(12px + env(safe-area-inset-top));font:inherit;font-weight:700;font-size:15px;color:#fff;background:rgba(10,12,40,.55);border:2px solid rgba(255,255,255,.5);border-radius:999px;padding:9px 16px;margin:0;box-shadow:none;cursor:pointer}
@media (orientation:landscape) and (max-height:520px){#ao-talk p{font-size:clamp(16px,2.7vw,21px);line-height:1.45;min-height:1.45em}#ao-talk .say{padding:17px 26px 11px;width:min(72vw,600px);border-radius:22px}#ao-talk .who{font-size:14px;padding:6px 13px;top:-15px}}
.ao-mini{display:flex;align-items:center;gap:2px;text-align:left;margin:8px 0 2px;font-family:"Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif}
.ao-mini canvas{flex:none;width:98px;height:112px;margin:-16px -6px -4px -8px}
.ao-mini .b{position:relative;flex:1;min-width:0;background:#fffdf5;color:#2a1f4a;border:3px solid var(--col);border-radius:16px;padding:8px 12px 9px;font-weight:800;font-size:15.5px;line-height:1.5;word-break:auto-phrase;text-wrap:balance;animation:ao-pop .4s cubic-bezier(.2,1.5,.4,1) backwards;transform-origin:0 50%}
.ao-mini .b::before{content:"";position:absolute;left:-14px;top:50%;margin-top:-8px;border:8px solid transparent;border-right:11px solid var(--col);border-left:0}
.ao-mini .b b{display:block;font-size:12px;line-height:1.3;color:var(--deep)}
@media (orientation:landscape) and (max-height:520px){.ao-mini{margin:4px 0 0}.ao-mini canvas{width:84px;height:96px;margin:-12px -4px -4px -6px}.ao-mini .b{font-size:14px;line-height:1.4;padding:5px 11px 6px}}
@keyframes ao-pop{from{transform:translate(var(--mx,0),0) scale(.3);opacity:0}}
#ao-talk .say{--mx:-50%}
@keyframes ao-bob{to{transform:translateY(5px)}}
@media (prefers-reduced-motion:reduce){#ao-talk .say.on,#ao-talk .next.on,.ao-mini .b{animation:none}}`;
  document.head.append(s);
}

// ---------- 舞台 ----------
let show = null;                                    // 今の場面。null の時は出ていない
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const sing = (k, mv) => { const s = show && show.o.snd, l = JINGLE[mv]; if (s && l) l.forEach((n, i) => s(CAST[k].voice * (k === 0 ? 1.5 : 1) * Math.pow(2, n / 12), 0.2, 0.045, i * (mv === 'dance' ? 0.16 : 0.1), CAST[k].wave)); };

function play(o) {
  if (show) finish(true); css(); const lines = (o.lines || []).filter(l => l && l[3]); if (!lines.length) { if (o.done) o.done(); return; }
  const root = el('div'); root.id = 'ao-talk'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'おしゃべり');
  const cv = el('canvas'), say = el('div', 'say'), who = el('div', 'who'), p = el('p'), next = el('div', 'next', '▼'), skip = el('button', 'skip', 'とばす'); skip.type = 'button'; p.setAttribute('aria-live', 'polite');
  say.append(who, p, next); root.append(cv, say, skip); document.body.append(root);
  const only = lines.every(l => l[0] === lines[0][0]) && lines.length === 1;   // ひとことだけの時は、その子だけが出る
  const order = [lines[0][0], ...[0, 1, 2].filter(k => k !== lines[0][0])], cast = only ? [lines[0][0]] : [0, 1, 2];
  show = { o, lines, root, cv, g: cv.getContext('2d'), say, who, p, next, i: -1, t: 0, lt: 0, typed: 0, chars: [], bits: [], phase: 'open', pt: 0, last: performance.now(), cast, only,
    a: cast.map(k => ({ k, in: 0.35 + (only ? 0 : order.indexOf(k) * 0.28), s: 0.86, x: null, mv: 'idle', mt: 0, landed: false, open: 0 })), sky: SKIES[o.sky] || SKIES.night, quake: 0, flash: 0, ray: 0 };
  root.addEventListener('pointerdown', e => { e.stopPropagation(); }); root.addEventListener('click', e => { e.stopPropagation(); if (e.target === skip) close(); else tap(); });
  size(); requestAnimationFrame(loop);
}
function size() {
  if (!show) return; const W = show.W = show.root.clientWidth, H = show.H = show.root.clientHeight, d = Math.min(devicePixelRatio || 1, 2), k = W * H * d * d > 2.6e6 ? Math.sqrt(2.6e6 / (W * H)) : d;   // 大きい画面で重くならないように、描く細かさをおさえる
  show.cv.width = Math.round(W * k); show.cv.height = Math.round(H * k); show.k = k; show.wide = W > H;
  show.S = show.wide ? Math.min(H * (H <= 520 ? 0.41 : 0.48) / 118, W * 0.22 / 80) : Math.min(W / 252, H * 0.36 / 118); show.gy = H * (show.wide ? 0.93 : 0.78); show.gap = show.wide ? Math.min(W * 0.26, show.S * 118) : Math.min(W * 0.262, show.S * 105);
  place();
}
function place() { const s = show; if (!s) return; const top = s.gy - s.S * 1.22 * 152 - 26; s.say.style.bottom = clamp(s.H - top, 0, s.H - s.say.offsetHeight - (s.wide && s.H <= 520 ? 44 : 62)) + 'px'; }
addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 220));
addEventListener('keydown', e => { if (!show) return; e.stopPropagation(); if (['Enter', ' ', 'ArrowRight'].includes(e.key)) { e.preventDefault(); if (!e.repeat) tap(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } }, true);

const homeX = k => show.W / 2 + (show.only ? 0 : (k - 1) * show.gap);
function line(i) {
  const s = show, l = s.lines[i]; s.i = i; s.lt = 0; s.typed = 0; const m = CAST[l[0]]; s.p.replaceChildren(); s.chars = [];
  l[3].split('\n').forEach(t => { const d = el('span'); for (const ch of t) { const x = el('i', '', ch); d.append(x); s.chars.push(x); } s.p.append(d); });
  s.p.setAttribute('aria-label', m.name + '「' + l[3].replace(/\n/g, '') + '」');
  s.who.textContent = m.name; s.say.style.setProperty('--col', m.col); s.say.style.setProperty('--deep', m.deep); s.next.textContent = i === s.lines.length - 1 ? '●' : '▼'; s.next.classList.remove('on');
  const pad = matchMedia('(min-width:700px) and (min-height:600px) and (any-pointer:coarse)').matches;   // iPadなど大きい画面（index.html の同じ条件とそろえる）
  const r = Math.min(s.W * (s.wide && s.H <= 520 ? 0.72 : 0.92), s.wide && s.H <= 520 ? 600 : pad ? 780 : 560); const len = Math.max(...l[3].split('\n').map(x => x.length)), low = s.wide && s.H <= 520; s.p.style.fontSize = Math.min((r - (low || pad ? 66 : 54)) / len, low ? 21 : pad ? 35 : 25) + 'px';   // いちばん長い行が、折り返さずに入る大きさ
  s.say.style.setProperty('--tx', clamp((homeX(l[0]) - (s.W - r) / 2) / r * 100, 12, 88) + '%');
  s.say.classList.remove('on'); void s.say.offsetWidth; s.say.classList.add('on'); place();
  for (const a of s.a) { const mine = a.k === l[0]; a.mv = mine ? l[1] : (l[4] ? l[1] : 'idle'); a.mt = 0; a.eye = mine ? l[2] : null; }
  sing(l[0], l[1]); if (l[1] === 'point' || l[1] === 'cheer') { s.quake = calm ? 0 : 1; s.flash = 0.25; }
  if (l[1] === 'cheer') boom(s, 50);
}
const full = () => show.typed >= show.chars.length;
function tap() {
  const s = show; if (!s || s.phase !== 'talk' || s.lt < 0.18) return;
  if (!full()) { s.typed = s.chars.length; s.chars.forEach(x => x.classList.add('on')); return; }
  if (s.i + 1 < s.lines.length) line(s.i + 1); else close();
}
function close() { const s = show; if (!s || s.phase === 'end') return; s.phase = 'end'; s.pt = 0; s.say.style.display = 'none'; for (const a of s.a) { a.mv = 'jump'; a.mt = 0; a.eye = 'joy'; } boom(s, 70); }
function finish(quiet) { const s = show; if (!s) return; show = null; s.root.remove(); if (!quiet && s.o.done) s.o.done(); }
function boom(s, n) {                               // 左右から紙ふぶき
  if (calm) n = 8; for (let i = 0; i < n; i++) { const l = i % 2, a = l ? rnd(-2.5, -1.9) : rnd(-1.25, -0.65), v = rnd(0.7, 1.5) * s.H; s.bits.push({ f: 'conf', x: l ? s.W + 5 : -5, y: s.H * 0.72, vx: Math.cos(a) * v * 0.8, vy: Math.sin(a) * v, g: s.H * 1.25, life: 2.2, max: 2.2, col: CONF[i % 6], r: rnd(4, 8), a: rnd(0, 6), va: rnd(-9, 9) }); }
}
function loop() {
  const s = show; if (!s) return; const n = performance.now(), dt = Math.min(0.05, (n - s.last) / 1000); s.last = n; step(dt); if (show !== s) return; c = s.g; c.setTransform(s.k, 0, 0, s.k, 0, 0); paint(s); requestAnimationFrame(loop);
}
function step(dt) {
  const s = show; s.t += dt; s.pt += dt; s.lt += dt; s.ray += dt * (calm ? 0 : 0.13); s.quake = Math.max(0, s.quake - dt * 3); s.flash = Math.max(0, s.flash - dt * 1.4);
  if (s.phase === 'open' && s.pt > (s.only ? 1 : 1.15)) { s.phase = 'talk'; line(0); }
  if (s.phase === 'talk') {
    if (!full()) { const was = Math.floor(s.typed); s.typed = Math.min(s.chars.length, s.typed + dt * 24); for (let i = was; i < Math.floor(s.typed); i++) { s.chars[i].classList.add('on'); const m = CAST[s.lines[s.i][0]]; if (i % 2 === 0 && !/[、。…！？「」～♪]/.test(s.chars[i].textContent) && s.o.snd) s.o.snd(m.voice * [1, 1.12, 1.26, 0.94, 1.19][(i * 7) % 5], 0.055, 0.035, 0, m.wave); } }
    s.next.classList.toggle('on', full());
  }
  if (s.phase === 'end' && s.pt > 0.95) { finish(); return; }
  const cur = s.i >= 0 && s.phase === 'talk' ? s.lines[s.i][0] : -1;
  for (const a of s.a) {
    a.mt += dt; const on = a.k === cur, want = s.only ? 1.2 : on ? 1.22 : cur < 0 ? 1 : 0.88; a.s += (want - a.s) * Math.min(1, dt * 9);
    const talk = on && !full(); a.open += ((talk ? 0.35 + 0.65 * Math.abs(Math.sin(s.t * 15)) : 0) - a.open) * Math.min(1, dt * 26); a.u = clamp((s.t - a.in) / 0.75, 0, 1);
    if (a.u >= 1 && !a.landed) { a.landed = true; a.mv = ['jump', 'keys', 'wave'][a.k]; a.mt = 0; if (s.o.snd) s.o.snd(CAST[a.k].voice, 0.12, 0.07, 0, 'triangle', CAST[a.k].voice * 1.5); for (let i = 0; i < 14; i++) { const u = i / 14 * TAU; s.bits.push({ f: 'puff', x: homeX(a.k), y: s.gy, vx: Math.cos(u) * s.S * 95, vy: Math.sin(u) * s.S * 22 - 10, g: 0, life: 0.5, max: 0.5, col: '#fff', r: s.S * 6, a: 0, va: 0 }); } }
    const f = EMIT[a.mv]; if (f && a.landed && a.mt < 2.6 && !calm && Math.random() < dt * (f === 'conf' ? 0 : 9)) { const ang = rnd(-2.6, -0.5); s.bits.push({ f, x: homeX(a.k) + Math.cos(ang) * s.S * 42, y: s.gy - s.S * 88 + Math.sin(ang) * s.S * 26, vx: Math.cos(ang) * s.S * 40, vy: -s.S * rnd(26, 62), g: s.S * 14, life: 1.5, max: 1.5, col: f === 'heart' ? '#ff6f9c' : CONF[Math.floor(Math.random() * 6)], r: s.S * rnd(6, 10), a: rnd(-0.4, 0.4), va: rnd(-1.5, 1.5) }); }
  }
  for (const b of s.bits) { b.life -= dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; if (b.f === 'conf') { b.vx *= 1 - dt * 1.6; b.vy = Math.min(b.vy, s.H * 0.42); } } s.bits = s.bits.filter(b => b.life > 0).slice(-260);
}
function paint(s) {
  const { W, H, S, gy, t } = s, cur = s.i >= 0 && s.phase === 'talk' ? s.lines[s.i][0] : -1, fx = cur < 0 ? W / 2 : homeX(cur); s.fx = s.fx == null ? W / 2 : s.fx + (fx - s.fx) * 0.09;
  c.save(); if (s.quake > 0) c.translate(Math.sin(t * 80) * s.quake * 5, Math.cos(t * 67) * s.quake * 4);
  let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, s.sky[0]); g.addColorStop(1, s.sky[1]); c.fillStyle = g; c.fillRect(-10, -10, W + 20, H + 20);
  // 後ろの光の筋
  const col = cur < 0 ? '#ffffff' : CAST[cur].col, R = Math.hypot(W, H); c.save(); c.translate(s.fx, gy - S * 70); c.rotate(s.ray); c.globalAlpha = 0.13; c.fillStyle = col; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * R, Math.sin(a) * R); c.lineTo(Math.cos(a + 0.2) * R, Math.sin(a + 0.2) * R); c.fill(); } c.restore();
  g = c.createRadialGradient(s.fx, gy - S * 70, 0, s.fx, gy - S * 70, S * 150); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-10, -10, W + 20, H + 20);
  for (let i = 0; i < 34; i++) { const x = (Math.abs(Math.sin(i * 127.1 + 3) * 43758.5) % 1) * W, y = (Math.abs(Math.sin(i * 311.7 + 1) * 24634.6) % 1) * gy * 0.8; c.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin((calm ? 0 : t * 1.6) + i)); c.fillStyle = i % 4 ? '#fff' : '#ffe27a'; if (i % 6) circ(x, y, 1 + i % 3 * 0.6); else star(x, y, 4.5, t * 0.6 + i); } c.globalAlpha = 1;
  wheel(W * (s.wide ? 0.13 : 0.16), gy - H * 0.02, Math.min(W, H) * 0.24, t);
  // 舞台の床
  g = c.createLinearGradient(0, gy - S * 16, 0, H); g.addColorStop(0, '#8a4a3a'); g.addColorStop(1, '#3a1a2c'); c.fillStyle = g; c.fillRect(-10, gy - S * 14, W + 20, H - gy + S * 14 + 20); c.fillStyle = 'rgba(255,226,150,.8)'; c.fillRect(-10, gy - S * 14, W + 20, 3); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; for (let i = -9; i <= 9; i++) { c.beginPath(); c.moveTo(W / 2 + i * W * 0.075, gy - S * 14); c.lineTo(W / 2 + i * W * 0.15, H + 10); c.stroke(); }
  // 照明
  for (const [x, i] of [[W * 0.12, 0], [W * 0.88, 1], [W * 0.5, 2]]) { const tx = i === 2 ? s.fx : s.fx + Math.sin(t * 0.9 + i * 3) * W * 0.12, w = S * 58; g = c.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, 'rgba(255,250,215,.34)'); g.addColorStop(1, 'rgba(255,250,215,.05)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 5, -10); c.lineTo(x + 5, -10); c.lineTo(tx + w, gy + S * 5); c.lineTo(tx - w, gy + S * 5); c.fill(); }
  c.fillStyle = 'rgba(255,247,205,.3)'; oval(s.fx, gy, S * 64, S * 10);
  // 出てくる順に奥から描き、しゃべっている子をいちばん手前に
  for (const a of s.a.slice().sort((x, y) => (x.k === cur) - (y.k === cur))) actor(s, a, cur);
  for (const b of s.bits) { c.save(); c.globalAlpha = clamp(b.life / b.max * 1.6, 0, 1) * (b.f === 'puff' ? 0.5 : 1); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = b.col; if (b.f === 'conf') { c.scale(1, Math.cos(b.life * 9 + b.r)); c.fillRect(-b.r / 2, -b.r / 3, b.r, b.r * 0.66); } else if (b.f === 'heart') heart(0, 0, b.r * 0.8); else if (b.f === 'star') star(0, 0, b.r * 0.8); else if (b.f === 'note') note(0, 0, b.r); else circ(0, 0, b.r * (1.4 - b.life / b.max * 0.6)); c.restore(); }
  curtain(s); bulbs(W, t);
  if (s.flash > 0) { c.fillStyle = `rgba(255,255,255,${s.flash})`; c.fillRect(-10, -10, W + 20, H + 20); } c.restore();
}
function actor(s, a, cur) {
  if (s.t < a.in) return; const { S, gy, t, H, W } = s, on = a.k === cur, z = S * a.s, x = homeX(a.k), y = gy + (on ? S * 5 : 0), u = a.u, q = pose(u < 1 ? (a.k === 1 ? 'keys' : a.k === 2 ? 'float' : 'cheer') : a.mv, a.mt, t, a.k); let ax = x, ay = y;
  if (u < 1) { if (a.k === 0) { q.y = 0; ay = y - H * (1 - u * u); q.rot = (1 - u) * -5; } else if (a.k === 1) { ax = x - W * 0.8 * (1 - outBack(u)); q.rot -= (1 - u) * 0.4; } else ay = y - H * 0.8 * (1 - outCubic(u)); if (calm) { ax = x; ay = y; q.rot = 0; c.globalAlpha = u; } }
  c.fillStyle = 'rgba(8,6,26,.35)'; const up = clamp((gy - ay - q.y * z) / (S * 160), 0, 0.8); oval(ax, gy + S * 2, z * 25 * (1 - up), z * 5 * (1 - up));
  const eye = a.eye || (cur >= 0 && s.lines[s.i][2] === 'wow' ? 'wow' : (Math.floor(t * 0.7 + a.k) % 3 ? 'n' : 'joy')); if (a.k === 2 && !s.only && q.rot > 0.1) q.rot = -q.rot; if (s.wide && H <= 520 && q.y < 0) q.y *= 0.4;   // 端の子は内側へ傾く。背の低い画面では、頭が吹き出しにかくれないように低く跳ぶ
   drawActor(a.k, ax, ay, z, { t, open: a.open, eye, look: on || cur < 0 ? 0 : Math.sign(cur - a.k) }, q); c.globalAlpha = 1;
}
function wheel(x, y, r, t) {                        // 遠くの観覧車
  c.save(); c.globalAlpha = 0.5; c.translate(x, y - r * 1.15); c.strokeStyle = 'rgba(160,150,235,.55)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.moveTo(0, 0); c.lineTo(-r * 0.5, r * 1.15); c.moveTo(0, 0); c.lineTo(r * 0.5, r * 1.15); c.stroke();
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + (calm ? 0 : t * 0.16); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); c.fillStyle = CONF[i % 6]; circ(Math.cos(a) * r, Math.sin(a) * r, r * 0.075); } c.restore();
}
function curtain(s) {
  const { W, H, t } = s, op = s.phase === 'end' ? 1 - outCubic(clamp((s.pt - 0.45) / 0.45, 0, 1)) : outCubic(clamp((t - 0.05) / 0.75, 0, 1)), rest = Math.min(W * 0.055, 46), w = mix(W / 2 + 12, rest, op);
  for (const d of [-1, 1]) { c.save(); if (d > 0) { c.translate(W, 0); c.scale(-1, 1); } const n = 7; for (let i = 0; i < n; i++) { const x = w * i / n, ww = w / n + 1, g = c.createLinearGradient(x, 0, x + ww, 0); g.addColorStop(0, '#7a0f2c'); g.addColorStop(0.5, '#e0405f'); g.addColorStop(1, '#8c1535'); c.fillStyle = g; c.fillRect(x - 10 * (i === 0), -10, ww + 10 * (i === 0), H + 20); } c.fillStyle = '#ffd45a'; c.fillRect(w - 3, -10, 5, H + 20); c.restore(); }
  const n = Math.max(6, Math.round(W / 74)), h = Math.min(34, H * 0.07); for (let i = 0; i < n; i++) { const x = W / n * i, g = c.createLinearGradient(0, 0, 0, h * 1.5); g.addColorStop(0, '#8c1535'); g.addColorStop(1, '#e0405f'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 1, -10); c.lineTo(x - 1, h * 0.6); c.quadraticCurveTo(x + W / n / 2, h * 1.7, x + W / n + 1, h * 0.6); c.lineTo(x + W / n + 1, -10); c.fill(); c.strokeStyle = '#ffd45a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, h * 0.6); c.quadraticCurveTo(x + W / n / 2, h * 1.7, x + W / n, h * 0.6); c.stroke(); }
}
function bulbs(W, t) { const n = Math.round(W / 30); for (let i = 0; i <= n; i++) { const on = calm || (Math.floor(t * 5) + i) % 3 !== 0; c.fillStyle = on ? '#fff3b0' : '#a8763a'; if (on) { c.globalAlpha = 0.3; circ(W / n * i, 5, 8); c.globalAlpha = 1; } circ(W / n * i, 5, 3.4); } }

// ---------- 結果の窓に入れる、小さなひとこと ----------
function mini(l) {
  css(); const [k, mv, eye, text] = l, m = CAST[k], root = el('div', 'ao-mini'), cv = el('canvas'), b = el('div', 'b'); root.style.setProperty('--col', m.col); root.style.setProperty('--deep', m.deep); cv.width = 252; cv.height = 288; cv.setAttribute('aria-hidden', 'true');
  b.append(el('b', '', m.name)); b.append(text.replace(/\n/g, ''));   // 幅がせまいので、折り返しはまかせる
  root.append(cv, b);
  const g = cv.getContext('2d'), t0 = performance.now(), talk = 0.5 + text.length / 22; let seen = false;
  (function draw() {
    if (!cv.isConnected) { if (seen || performance.now() - t0 > 4000) return; requestAnimationFrame(draw); return; } seen = true;
    const t = (performance.now() - t0) / 1000, u = clamp(t / 0.45, 0, 1), keep = c; c = g; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 252, 288); const q = pose(mv, Math.max(0, t - 0.45), t, k), z = 1.95;
    c.fillStyle = 'rgba(0,0,0,.28)'; oval(122, 270, 48, 9); drawActor(k, 122, 268 + 288 * (1 - outBack(u)), z, { t, open: t > 0.4 && t < talk ? 0.35 + 0.65 * Math.abs(Math.sin(t * 15)) : 0, eye, look: 0.5 }, q); c = keep; requestAnimationFrame(draw);
  })();
  return root;
}
const api = { pose, draw(g, k, p) { const keep = c; c = g; try { drawBig(k, p); } finally { c = keep; } }, play, mini, stop() { finish(true); }, get on() { return !!show; }, CAST };
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) api.test = { get s() { return show; }, step(d) { for (let i = 0; i < d * 60 && show; i++) step(1 / 60); }, tap, close };   // 手元で確かめる時だけ
return api;
})();
