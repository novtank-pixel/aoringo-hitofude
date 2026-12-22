// あおりんご ひとふでナイト — 夜の遊園地に明かりをともす一筆書き
(() => {
'use strict';

const VER = 3;          // 版の番号（index.html の ?v= と ver.txt も同じ数にそろえる）
const GAS_URL = 'https://script.google.com/macros/s/AKfycbxTo0rZftq5pZ1wmigeo8sysRFtbgJTx1ECQsut5cb95JSgLY1Z5qEBc-1xawQzlh6alw/exec';   // 家族の順位表の保存係（Google側）
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const $ = id => document.getElementById(id);
const cv = $('cv'), gctx = cv.getContext('2d');
let ctx = gctx;
const TAU = Math.PI * 2;

const CHARS = [
  { id: 'oomori', name: 'もとーきぃ', apple: '#9be15d', hi: '#e2fbbd', scarf: '#ff6b8b' },
  { id: 'ryo', name: 'りょーちゃん', apple: '#ff7a6b', hi: '#ffd0c8', scarf: '#8fd3ff' },
  { id: 'miniko', name: 'みにぃ', apple: '#ffb3d1', hi: '#ffe9f2', scarf: '#ffe27a', bow: true },
];
const AREAS = [
  { name: '入場ゲート', tip: 'りんごの子から指でなぞって、全部のマスを1回ずつ通ると点灯します。' },
  { name: '植え込み迷路', tip: 'オレンジ色の柵は通りぬけられません。' },
  { name: '動く歩道', tip: '矢印のマスからは、矢印の向きにしか出られません。' },
  { name: 'コーヒーカップ', tip: 'カップに乗ると、同じ文字のカップへ飛びます。' },
  { name: '観覧車', tip: '番号のマスは ①→②→③ の順に通ります。' },
  { name: '夜のお城', tip: '柵・矢印・カップ・番号が全部出ます。' },
];
const OPEN_AT = 6;      // 前のエリアをこの数だけ解くと次が開く
const COLORS = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff'];

// ---------- 控え（スマホの中） ----------
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できなくても遊べる */ } };
const SAVE = 'hitofude_save_v1', UNSENT = 'hitofude_unsent_v1', RANK = 'hitofude_rank_v1';
// {cur:名前, mute, players:{ "n:名前": {char, st:{"1-1":{s:星,t:ミリ秒}}, ses:{"1-1":{ms,hint}}, last:[エリア,面]} }}
let save = load(SAVE, null);
if (!save || typeof save !== 'object' || !save.players) save = { cur: '', mute: false, players: {} };
const persist = () => store(SAVE, save);
const P = name => save.players['n:' + name];
function ensurePlayer(name, char) {
  const k = 'n:' + name;
  if (!save.players[k]) save.players[k] = { char, st: {}, ses: {}, last: [0, 0] };
  save.players[k].char = char; save.cur = name; persist();
}
let me = null;          // 今遊んでいる人
let name = save.cur, charId = P(name) ? P(name).char : 'oomori';
if (!name) {            // 姉妹作（ナイトラン）で使っている名前があれば、入れておく
  try {
    name = (localStorage.getItem('aoringo_name_v1') || '').trim().slice(0, 8);
    const c = localStorage.getItem('aoringo_char_v1'); if (CHARS.some(x => x.id === c)) charId = c;
  } catch (e) { /* なければ空のまま */ }
}
const charOf = id => CHARS.find(c => c.id === id) || CHARS[0];
const key = (a, i) => (a + 1) + '-' + (i + 1);
const cleared = a => STAGES[a].filter((_, i) => me.st[key(a, i)]).length;
const starsIn = a => STAGES[a].reduce((s, _, i) => s + ((me.st[key(a, i)] || {}).s || 0), 0);
const isOpen = a => a === 0 || cleared(a) > 0 || cleared(a - 1) >= OPEN_AT;
const totalStages = STAGES.reduce((s, l) => s + l.length, 0);
function totals() {
  let stars = 0, clears = 0, time = 0;
  for (const r of Object.values(me.st)) { stars += r.s; clears++; time += r.t; }
  return { stars, clears, time: Math.round(time / 100) };   // time は 0.1 秒きざみの数
}
const mmss = ms => { const t = Math.floor(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const longTime = d => { const t = Math.floor(d / 10), h = Math.floor(t / 3600); return (h ? h + ':' + String(Math.floor(t / 60) % 60).padStart(2, '0') : Math.floor(t / 60)) + ':' + String(t % 60).padStart(2, '0'); };

// ---------- 音（効果音だけ） ----------
let ac = null;
function initAudio() {
  try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) { ac = null; }
}
let hitBuf = null;   // 当たる瞬間の「カッ」のもと（ざらっとした音）
function hit(r, v = 1, delay = 0) {   // 木を置いたような乾いた音「コトッ」。r=高さの倍率 v=強さ
  if (!ac || save.mute) return;
  try {
    const t = ac.currentTime + delay;
    if (!hitBuf) { hitBuf = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.05), ac.sampleRate); const d = hitBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const out = (src, vol, dur) => { const g = ac.createGain(); g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); src.connect(g); g.connect(ac.destination); };
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(); n.buffer = hitBuf; f.type = 'bandpass'; f.frequency.value = 1300 * r; f.Q.value = 1; n.connect(f); out(f, 0.19, 0.012); n.start(t); n.stop(t + 0.03);
    for (const [f0, f1, dur, vol] of [[720, 610, 0.06, 0.13], [1730, 1600, 0.025, 0.03]]) { const o = ac.createOscillator(); o.frequency.setValueAtTime(f0 * r, t); o.frequency.exponentialRampToValueAtTime(f1 * r, t + dur); out(o, vol, dur); o.start(t); o.stop(t + dur + 0.02); }
  } catch (e) { /* 音が出せなくても遊べる */ }
}
const sfx = {
  step: n => hit([1, 1.04, 0.97, 1.06, 0.95][n % 5]),
  back: () => hit(0.78, 0.6),
  bump: () => { hit(0.5, 0.9); hit(0.47, 0.6, 0.06); },
  warp: () => [1, 1.2, 1.45, 1.7].forEach((r, i) => hit(r, 0.8, i * 0.045)),
  num: () => { hit(1.25); hit(1.6, 1.1, 0.09); },
  hint: () => { hit(1.5, 0.8); hit(1.5, 0.8, 0.12); },
  win: () => [[1, 0], [1, 0.12], [1.25, 0.24], [1.5, 0.36], [1.5, 0.42], [2, 0.54]].forEach(([r, d]) => hit(r, 1.1, d)),
};
function muteLabels() { document.querySelectorAll('.mute').forEach(b => { b.textContent = '♪'; b.classList.toggle('off', !!save.mute); b.setAttribute('aria-label', save.mute ? '音を出す' : '音を消す'); }); }
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.mute'); if (!b) return;
  save.mute = !save.mute; persist(); initAudio(); muteLabels();
});

// ---------- 部品 ----------
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (tag === 'button') e.type = 'button';
  return e;
}
const btn = (text, cls, fn) => { const b = el('button', text, cls); b.addEventListener('click', () => { initAudio(); fn(); }); return b; };
const row = (...n) => { const r = el('div', null, 'btnrow'); r.append(...n); return r; };
let modalKind = '';
function openModal(kind, ...nodes) { modalKind = kind; $('box').replaceChildren(...nodes); $('box').scrollTop = 0; $('modal').classList.add('on'); }
function closeModal() { modalKind = ''; $('modal').classList.remove('on'); }
let screen = '';
function show(id) { screen = id; for (const s of ['title', 'map', 'play']) $(s).classList.toggle('on', s === id); closeModal(); resize(); muteLabels(); }

// ---------- 絵 ----------
const circ = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
function rrPath(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const rr = (x, y, w, h, r) => { rrPath(x, y, w, h, r); ctx.fill(); };
function text(s, x, y, size, col) {
  ctx.font = `800 ${size}px "Hiragino Sans","Noto Sans JP",system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = col; ctx.fillText(s, x, y); ctx.textBaseline = 'alphabetic';
}
function drawApple(x, y, r, body, hi) {
  ctx.fillStyle = body; circ(x - r * 0.25, y, r * 0.85); circ(x + r * 0.25, y, r * 0.85);
  ctx.fillStyle = hi; circ(x - r * 0.4, y - r * 0.3, r * 0.28);
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = r * 0.18; ctx.beginPath(); ctx.moveTo(x, y - r * 0.7); ctx.lineTo(x + r * 0.1, y - r * 1.25); ctx.stroke();
  ctx.fillStyle = '#4fbf4f'; ctx.beginPath(); ctx.ellipse(x + r * 0.55, y - r * 1.05, r * 0.45, r * 0.22, -0.5, 0, TAU); ctx.fill();
}
// 足もとを原点にして主人公を描く（姉妹作と同じ姿）
function drawChar(ch, s) {
  ctx.fillStyle = ch.bow ? '#f6c531' : '#3a2f6b'; ctx.fillRect(-4 + s, -3, 3, 3); ctx.fillRect(1 - s, -3, 3, 3);
  ctx.fillStyle = '#fff3d6'; rr(-4.5, -9, 9, 7, 2);
  ctx.fillStyle = ch.scarf; ctx.fillRect(-4.5, -9, 9, 1.8); ctx.fillRect(-6.5, -9, 3, 1.6);
  if (ch.bow) {
    ctx.fillStyle = '#e8343f'; ctx.beginPath(); ctx.moveTo(-4.5, -6.2); ctx.lineTo(4.5, -6.2); ctx.lineTo(6, -2.2); ctx.lineTo(-6, -2.2); ctx.fill();
    ctx.fillStyle = '#fff'; circ(-3.2, -3.6, 0.6); circ(0, -4.6, 0.6); circ(3.2, -3.6, 0.6);
  }
  drawApple(0, -13.5, 5.8, ch.apple, ch.hi);
  if (ch.bow) {
    ctx.fillStyle = '#e8343f';
    ctx.beginPath(); ctx.moveTo(0, -19.4); ctx.lineTo(-6, -22.6); ctx.lineTo(-6, -16.6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -19.4); ctx.lineTo(6, -22.6); ctx.lineTo(6, -16.6); ctx.fill();
    circ(0, -19.4, 1.5);
    ctx.fillStyle = '#fff'; circ(-4, -19.6, 0.65); circ(4, -19.6, 0.65); circ(-2.3, -18.6, 0.45); circ(2.3, -20.4, 0.45);
  }
  ctx.fillStyle = '#1d2a1d'; ctx.fillRect(0.6, -15, 1.4, 2.6); ctx.fillRect(3.4, -15, 1.4, 2.6);
}
// 別の小さなキャンバスに描く
function picture(w, h, cls, draw) {
  const c = document.createElement('canvas'), k = 3; c.width = w * k; c.height = h * k; if (cls) c.className = cls;
  const keep = ctx; ctx = c.getContext('2d'); ctx.scale(k, k); draw(); ctx = keep;
  return c;
}
const charPic = ch => picture(60, 60, '', () => { ctx.translate(30, 57); ctx.scale(2.4, 2.4); drawChar(ch, 0); });

// 乗り物の絵。横120×縦80の枠に描く。電球は12個＝面の数。lit は点いている電球の番号の集まり
function bulbSpots(a, t) {
  const o = [];
  if (a === 0) for (let i = 0; i < 12; i++) { const u = Math.PI + Math.PI * i / 11; o.push([60 + Math.cos(u) * 34, 46 + Math.sin(u) * 30]); }
  else if (a === 1) for (const [y, xs] of [[33, [20, 47, 73, 100]], [47, [12, 44, 76, 108]], [61, [20, 47, 73, 100]]]) for (const x of xs) o.push([x, y]);
  else if (a === 2) for (let i = 0; i < 12; i++) o.push([10 + i * 9.1, 45 - i * 2.3 + Math.sin(i * Math.PI / 2.2) * 2]);
  else if (a === 3) for (let i = 0; i < 12; i++) { const u = i / 12 * TAU; o.push([60 + Math.cos(u) * 50, 61 + Math.sin(u) * 12]); }
  else if (a === 4) for (let i = 0; i < 12; i++) { const u = i / 12 * TAU - Math.PI / 2 + t * 0.12; o.push([60 + Math.cos(u) * 28, 38 + Math.sin(u) * 28]); }
  else o.push([24, 38], [24, 50], [96, 38], [96, 50], [44, 34], [76, 34], [60, 22], [60, 34], [44, 54], [76, 54], [36, 64], [84, 64]);
  return o;
}
function drawRide(a, lit, t, ground = true) {
  const full = lit.size >= 12, dark = full ? '#4a46b0' : '#2f3080', mid = full ? '#6a62d8' : '#3d3f98';
  if (ground) { ctx.fillStyle = full ? '#2a2670' : '#1d2058'; ctx.fillRect(0, 72, 120, 8); }
  ctx.fillStyle = dark; ctx.strokeStyle = dark; ctx.lineWidth = 3;
  const roof = (x, y, w, h) => { ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x, y - h); ctx.lineTo(x + w, y); ctx.fill(); };
  if (a === 0) {
    ctx.fillRect(18, 40, 14, 32); ctx.fillRect(88, 40, 14, 32); ctx.fillStyle = mid; roof(25, 40, 10, 14); roof(95, 40, 10, 14);
    ctx.strokeStyle = mid; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(60, 46, 34, 30, 0, Math.PI, TAU); ctx.stroke();
    drawApple(60, 44, 9, full ? '#9be15d' : '#4d6b52', full ? '#e2fbbd' : '#6d8a72');
  } else if (a === 1) {
    ctx.fillStyle = full ? '#3c8a4c' : '#27563f';
    for (const [x, y, w] of [[8, 36, 24], [36, 36, 48], [88, 36, 24], [8, 50, 42], [56, 50, 56], [8, 64, 24], [38, 64, 74]]) rr(x, y, w, 8, 3);
    ctx.fillStyle = mid; ctx.fillRect(54, 18, 12, 18); roof(60, 18, 11, 11);
  } else if (a === 2) {
    ctx.beginPath(); ctx.moveTo(4, 66); ctx.lineTo(116, 38); ctx.lineTo(116, 50); ctx.lineTo(4, 72); ctx.fill();
    ctx.strokeStyle = full ? '#8fe9ff' : '#5a78b8'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const x = 14 + i * 12, y = 66.5 - i * 2.75; ctx.beginPath(); ctx.moveTo(x - 3, y - 2.6); ctx.lineTo(x + 1, y); ctx.lineTo(x - 3, y + 4); ctx.stroke(); }
    ctx.strokeStyle = mid; ctx.lineWidth = 2.5; for (const [x, y0, y1] of [[10, 44, 66], [44, 38, 58], [78, 29, 50], [110, 21, 42]]) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); }
  } else if (a === 3) {
    ctx.beginPath(); ctx.ellipse(60, 61, 54, 15, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = mid; ctx.beginPath(); ctx.ellipse(60, 59, 44, 10, 0, 0, TAU); ctx.fill();
    [[34, 52, '#ff8fb1'], [86, 52, '#8fd3ff'], [60, 60, '#ffe27a']].forEach(([x, y, c]) => { ctx.globalAlpha = full ? 1 : 0.5; ctx.save(); ctx.translate(x, y); drawCup(11, c); ctx.restore(); ctx.globalAlpha = 1; });
    ctx.fillStyle = mid; ctx.fillRect(58.5, 14, 3, 32); roof(60, 22, 26, 13);
  } else if (a === 4) {
    ctx.beginPath(); ctx.moveTo(60, 38); ctx.lineTo(42, 72); ctx.lineTo(48, 72); ctx.lineTo(60, 48); ctx.lineTo(72, 72); ctx.lineTo(78, 72); ctx.fill();
    ctx.strokeStyle = mid; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(60, 38, 28, 0, TAU); ctx.stroke();
    ctx.lineWidth = 1; for (const [x, y] of bulbSpots(4, t)) { ctx.beginPath(); ctx.moveTo(60, 38); ctx.lineTo(x, y); ctx.stroke(); }
  } else {
    ctx.fillRect(16, 32, 16, 40); ctx.fillRect(88, 32, 16, 40); ctx.fillRect(30, 46, 60, 26);
    ctx.fillStyle = mid; ctx.fillRect(38, 28, 12, 44); ctx.fillRect(70, 28, 12, 44); ctx.fillRect(52, 16, 16, 56);
    roof(24, 32, 11, 17); roof(96, 32, 11, 17); roof(44, 28, 9, 15); roof(76, 28, 9, 15); roof(60, 16, 11, 14);
    ctx.fillStyle = '#0e1338'; ctx.beginPath(); ctx.arc(60, 62, 6, Math.PI, 0); ctx.lineTo(66, 72); ctx.lineTo(54, 72); ctx.fill();
  }
  bulbSpots(a, t).forEach(([x, y], i) => {
    if (lit.has(i)) {
      const c = COLORS[i % 4];
      ctx.globalAlpha = 0.28 + 0.1 * Math.sin(t * 3 + i); ctx.fillStyle = c; circ(x, y, 5.5); ctx.globalAlpha = 1; circ(x, y, 2.7);
      ctx.fillStyle = '#fff'; circ(x - 0.7, y - 0.7, 1);
    } else { ctx.fillStyle = '#6a6fa8'; circ(x, y, 1.7); }
  });
}
function drawCup(r, col) {   // まん中を原点にしたコーヒーカップ
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, r * 0.72, r * 0.85, r * 0.2, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = r * 0.22; ctx.beginPath(); ctx.arc(r * 0.78, r * 0.08, r * 0.28, 0, TAU); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.4); ctx.bezierCurveTo(-r * 0.75, r * 0.9, r * 0.75, r * 0.9, r * 0.8, -r * 0.4); ctx.fill();
  ctx.fillStyle = '#5b3a24'; ctx.beginPath(); ctx.ellipse(0, -r * 0.4, r * 0.8, r * 0.26, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.ellipse(0, -r * 0.4, r * 0.8, r * 0.26, 0, 0, TAU); ctx.stroke();
}
const litSet = a => new Set(STAGES[a].map((_, i) => i).filter(i => me && me.st[key(a, i)]));

// ---------- 背景 ----------
let W = 0, H = 0, clock = 0, headTop = 0;   // headTop=題名の上の端
const calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
const stars = Array.from({ length: 70 }, (_, i) => ({ x: Math.abs(Math.sin(i * 127.1 + 3) * 43758.5) % 1, y: Math.abs(Math.sin(i * 311.7 + 1) * 24634.6) % 1 * 0.8, r: 0.7 + (i % 3) * 0.5, p: i * 1.7, s: 0.8 + (i % 5) * 0.4 }));
function drawBG() {
  const gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#0b1026'); gr.addColorStop(0.65, '#1f1b57'); gr.addColorStop(1, '#4a2a72');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  for (const s of stars) { ctx.globalAlpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin((calm ? 0 : clock) * s.s + s.p)); circ(s.x * W, s.y * H, s.r); }
  ctx.globalAlpha = 1;
  if (screen !== 'title') return;
  ctx.fillStyle = '#fff6c9'; circ(W * 0.84, H * 0.1, 17);
  const y = Math.max(H * 0.04, 14), s = Math.min(W / 132, (headTop - y - 6) / 72), all = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  if (s < 0.6) return;   // 横向きなどで場所がない時は描かない
  ctx.fillStyle = '#1c1a55'; ctx.beginPath(); ctx.ellipse(W / 2, y + 72 * s + H, W * 1.3, H, 0, 0, TAU); ctx.fill();   // 丘
  ctx.save(); ctx.translate(W / 2 - 60 * s, y); ctx.scale(s, s); drawRide(4, all, calm ? 0 : clock, false); ctx.restore();
}

// ---------- 遊ぶところ ----------
let A = 0, I = 0, st = null, g = null;   // エリア・面・面のデータ・遊んでいる状態
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
function openStage(a, i) {
  A = a; I = i; st = STAGES[a][i];
  const k = key(a, i), ses = me.ses[k] || { ms: 0, hint: false };
  const mate = {}, num = {}, arrow = {}, fence = new Set();
  st.c.forEach(([p, q], j) => { mate[p] = { to: q, j }; mate[q] = { to: p, j }; });
  st.n.forEach((c, j) => { num[c] = j + 1; });
  st.a.forEach(([c, d]) => { arrow[c] = d; });
  st.f.forEach(([p, q]) => { fence.add(p + '-' + q); fence.add(q + '-' + p); });
  g = { path: [st.s], on: new Set([st.s]), mate, num, arrow, fence, total: st.sol.length, ms: ses.ms, hint: ses.hint, hintTo: 0, big: null, done: false, armed: false, pid: null, px: 0, py: 0,
    glow: new Map(), shake: 0, lastTick: performance.now(), parts: [], nextOK: 0 };
  me.last = [a, i]; persist();
  $('pname').textContent = AREAS[a].name + ' ' + (i + 1);
  const info = $('info'), t = el('b', '★★★'); info.replaceChildren(AREAS[a].tip, el('br'), t, ' ヒントなしで ' + mmss(st.t * 1000) + ' 以内');
  show('play'); toast('');
}
function saveSession() {
  if (!g || g.done || !me) return;
  me.ses[key(A, I)] = { ms: Math.round(g.ms), hint: g.hint }; persist();
}
const head = () => g.path[g.path.length - 1];
const isCell = c => c >= 0 && st.cells[c] === '.';
function dirTo(a, b) {
  const w = st.w, dx = b % w - a % w, dy = Math.floor(b / w) - Math.floor(a / w);
  for (let d = 0; d < 4; d++) if (DX[d] === dx && DY[d] === dy) return d;
  return -1;
}
// a から隣の b へ進めるか。進めない時は理由を返す（'' なら進める）
function why(a, b) {
  const d = dirTo(a, b);
  if (d < 0 || !isCell(b)) return 'far';
  if (g.on.has(b)) return 'used';
  if (g.fence.has(a + '-' + b)) return 'fence';
  if (g.arrow[a] !== undefined && g.arrow[a] !== d) return 'arrow';
  if (g.num[b] && g.num[b] !== nextNum()) return 'num';
  return '';
}
const nextNum = () => 1 + g.path.reduce((n, c) => Math.max(n, g.num[c] || 0), 0);
const SAY = { fence: '柵は通れません', arrow: '矢印の向きにしか出られません', num: '' };
function refuse(r) {
  if (!(r in SAY)) return;
  const now = performance.now(); if (now < g.nextOK) return; g.nextOK = now + 700;
  g.shake = 1; sfx.bump(); toast(r === 'num' ? '先に ' + nextNum() + ' 番を通ってください' : SAY[r]);
}
function advance(b) {
  g.big = null;
  g.path.push(b); g.on.add(b); g.glow.set(b, clock);
  let warped = false;
  if (g.mate[b]) { const q = g.mate[b].to; g.path.push(q); g.on.add(q); g.glow.set(q, clock); warped = true; g.armed = false; }
  if (g.path.length >= g.total) { win(); return warped; }
  if (warped) sfx.warp(); else if (g.num[b]) sfx.num(); else sfx.step(g.path.length);
  const h = head();
  if (![0, 1, 2, 3].some(d => { const x = h % st.w + DX[d], y = Math.floor(h / st.w) + DY[d]; return x >= 0 && y >= 0 && x < st.w && y < st.h && !why(h, y * st.w + x); })) toast('行き止まりです。「もどす」か、線の途中をタップ');
  return warped;
}
// カップの2マスは必ず組で残す
function cutTo(n) {
  if (n < g.path.length && n > 0 && g.mate[g.path[n - 1]] && g.path[n] === g.mate[g.path[n - 1]].to) n++;
  g.path.length = Math.max(1, n); g.on = new Set(g.path);
}
const stepBack = () => { const l = g.path.length, h = head(); cutTo(g.mate[h] && l > 2 && g.path[l - 2] === g.mate[h].to ? l - 2 : l - 1); };
const backCell = () => { const l = g.path.length, h = head(); return g.mate[h] && l > 2 ? g.path[l - 3] : g.path[l - 2]; };
function jumpBack(n) {   // 途中まで一気に戻す（「もどす」で取り消せる）
  const old = g.path.slice(); cutTo(n);
  if (g.path.length < old.length) { g.big = { path: old, len: g.path.length }; sfx.back(); toast(''); }
}
function undo() {
  if (!g || g.done) return;
  if (g.big && g.big.len === g.path.length) { g.path = g.big.path; g.on = new Set(g.path); g.big = null; sfx.back(); return; }
  if (g.path.length > 1) { stepBack(); g.big = null; sfx.back(); toast(''); }
}
// 今いる所から c へ進む。まっすぐ先なら、間のマスもまとめて進む
function goTo(c, reach) {
  const h = head(), w = st.w, dx = c % w - h % w, dy = Math.floor(c / w) - Math.floor(h / w);
  if ((dx && dy) || (!dx && !dy)) return;
  const n = Math.abs(dx + dy); if (n > reach) return;
  const u = Math.sign(dx) + Math.sign(dy) * w;
  if (n > 1) for (let k = 1, a = h; k <= n; k++, a += u) if (why(a, a + u) && !(g.num[a + u] && why(a, a + u) === 'num' && k > 1)) return;
  for (let k = 1; k <= n && !g.done; k++) {
    const r = why(head(), h + u * k);
    if (r) { refuse(r); return; }
    if (advance(h + u * k)) return;
  }
}

const board = $('board');
let bx = 0, by = 0, cs = 40;   // 盤面の左上とマスの大きさ
function resize() {
  W = innerWidth; H = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, 3), w = Math.round(W * dpr), h = Math.round(H * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (screen === 'title') { const t = $('title').querySelector('h1 small'); if (t) headTop = t.getBoundingClientRect().top; }
  if (screen === 'play' && st) {
    const r = board.getBoundingClientRect();
    cs = Math.max(20, Math.min((r.width - 20) / st.w, (r.height - 20) / st.h, 78));
    bx = r.left + (r.width - cs * st.w) / 2; by = r.top + (r.height - cs * st.h) / 2;
  }
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 250));

function cellAt(x, y, margin) {
  const fx = (x - bx) / cs, fy = (y - by) / cs, cx = Math.floor(fx), cy = Math.floor(fy);
  if (cx < 0 || cy < 0 || cx >= st.w || cy >= st.h) return -1;
  if (Math.abs(fx - cx - 0.5) > 0.5 - margin || Math.abs(fy - cy - 0.5) > 0.5 - margin) return -1;   // かどをかすめただけでは入らない
  const c = cy * st.w + cx; return isCell(c) ? c : -1;
}
function dragCell(c) {
  if (c < 0 || g.done) return;
  if (!g.armed) { if (c === head()) g.armed = true; return; }
  if (c === head()) return;
  if (g.path.length > 1 && c === backCell()) { stepBack(); g.big = null; sfx.back(); toast(''); return; }
  if (g.on.has(c)) return;
  goTo(c, 2);
}
board.addEventListener('pointerdown', e => {
  if (!g || g.done || g.pid !== null || modalKind) return;
  e.preventDefault(); initAudio();
  g.pid = e.pointerId; g.px = e.clientX; g.py = e.clientY;
  try { board.setPointerCapture(e.pointerId); } catch (err) { /* 取れなくても動く */ }
  const c = cellAt(e.clientX, e.clientY, 0); g.armed = true;
  if (c < 0 || c === head()) return;
  const i = g.path.indexOf(c);
  if (i >= 0) jumpBack(i + 1); else goTo(c, 99);
});
board.addEventListener('pointermove', e => {
  if (!g || g.pid !== e.pointerId || g.done) return;
  const dx = e.clientX - g.px, dy = e.clientY - g.py, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (cs * 0.15)));
  for (let k = 1; k <= n && !g.done; k++) dragCell(cellAt(g.px + dx * k / n, g.py + dy * k / n, 0.12));   // 速くなぞっても飛ばさない
  g.px = e.clientX; g.py = e.clientY;
});
const lift = e => { if (g && g.pid === e.pointerId) { g.pid = null; g.armed = false; } };
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) board.addEventListener(t, lift);
// iPhone で長押しの虫めがねや拡大が出ないようにする
board.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());

let toastT = 0;
function toast(s) { const t = $('toast'); clearTimeout(toastT); if (!s) { t.classList.remove('on'); return; } t.textContent = s; t.classList.add('on'); toastT = setTimeout(() => t.classList.remove('on'), 2200); }

$('undo').addEventListener('click', () => { initAudio(); undo(); });
$('reset').addEventListener('click', () => { initAudio(); if (g && !g.done && g.path.length > 1) { jumpBack(1); toast('最初に戻しました。「もどす」で取り消せます'); } });
$('pback').addEventListener('click', () => { initAudio(); saveSession(); showMap(); });
$('hint').addEventListener('click', () => {
  initAudio(); if (!g || g.done) return;
  if (g.hint) { giveHint(); return; }
  openModal('hint', el('h2', 'ヒントを見ますか？'), el('p', '続きの道が少し光ります。使うと、この面の星は1つになります。'),
    row(btn('やめる', 'sub', closeModal), btn('見る', 'main', () => { closeModal(); g.hint = true; saveSession(); giveHint(); })));
});
function giveHint() {
  let ok = 0; while (ok < g.path.length && g.path[ok] === st.sol[ok]) ok++;
  const wrong = ok < g.path.length;
  if (wrong) jumpBack(ok);
  const n = g.path.length;
  g.hintTo = Math.min(st.sol.length, Math.max(g.hintTo > n + 1 ? g.hintTo : n, n) + Math.max(4, Math.round(st.sol.length / 9)));
  sfx.hint(); toast(wrong ? '間違えた所まで戻して、続きを光らせました' : '光っている点をたどってください');
}

function win() {
  g.done = true; g.pid = null; saveTick(); sfx.win();
  const ms = Math.round(g.ms), k = key(A, I), s = g.hint ? 1 : Math.floor(ms / 1000) <= st.t ? 3 : 2, old = me.st[k], before = cleared(A);
  const better = !old || s > old.s || (s === old.s && ms < old.t);
  if (better) me.st[k] = { s, t: ms };   // 星が多い方、同じなら速い方を残す
  delete me.ses[k]; persist();
  submit();
  for (let i = 0; i < 5; i++) firework(W * (0.15 + 0.7 * Math.random()), H * (0.15 + 0.35 * Math.random()), i * 0.16);
  const mine = g;
  setTimeout(() => { if (g === mine && screen === 'play') showClear(s, ms, old, better, before); }, 1150);
}
function firework(x, y, delay) {
  const col = COLORS[Math.floor(Math.random() * 4)];
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, v = 70 + (i % 2) * 45; g.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: -delay, col }); }
}
function nextStage() {
  for (let i = I + 1; i < STAGES[A].length; i++) if (!me.st[key(A, i)]) return [A, i];
  if (I + 1 < STAGES[A].length) return [A, I + 1];
  return A + 1 < STAGES.length && isOpen(A + 1) ? [A + 1, 0] : null;
}
function showClear(s, ms, old, better, before) {
  const box = [el('h2', '点灯！')], sr = el('div', null, 'stars');
  sr.setAttribute('aria-label', '星' + s + 'つ');
  for (let i = 0; i < 3; i++) sr.append(el(i < s ? 'b' : 'span', '★'));
  box.push(sr, el('p', mmss(ms) + '（★★★の目標 ' + mmss(st.t * 1000) + '）' + (old && better ? '　自己ベスト！' : '')));
  if (s === 1) box.push(el('p', 'もう一度、ヒントなしで解くと星が増えます。'));
  box.push(picture(120, 80, 'pic', () => drawRide(A, litSet(A), 0)));
  const now = cleared(A);
  if (now === 12 && before < 12) box.push(el('p', '全部の明かりがともりました！', 'gold'));
  else if (now === OPEN_AT && before < OPEN_AT && A + 1 < AREAS.length) box.push(el('p', '次のエリア「' + AREAS[A + 1].name + '」が開きました！', 'gold'));
  const nx = nextStage(), b = [btn('地図', 'sub', showMap), btn('もう一度', 'sub', () => openStage(A, I))];
  if (nx) b.push(btn('つぎの面', 'main', () => openStage(...nx)));
  box.push(row(...b));
  openModal('clear', ...box);
}

function saveTick() { const n = performance.now(); if (g) { if (!g.done && !document.hidden) g.ms += Math.min(1000, n - g.lastTick); g.lastTick = n; } }

function drawBoard() {
  const ch = charOf(me.char), s = cs, pad = s * 0.05, X = c => bx + (c % st.w + 0.5) * s, Y = c => by + (Math.floor(c / st.w) + 0.5) * s;
  ctx.save();
  if (g.shake > 0) ctx.translate(Math.sin(g.shake * 25) * 4 * g.shake, 0);
  // マス
  for (let c = 0; c < st.cells.length; c++) {
    if (st.cells[c] !== '.') continue;
    const x = X(c) - s / 2 + pad, y = Y(c) - s / 2 + pad, z = s - pad * 2, on = g.on.has(c);
    ctx.fillStyle = '#2c3380'; rr(x, y, z, z, s * 0.18);
    if (on) {
      const k = Math.min(1, (clock - (g.glow.get(c) || -9)) / 0.22);
      ctx.globalAlpha = 0.25 + 0.6 * k; ctx.fillStyle = ch.apple; const q = z * (0.6 + 0.4 * k); rr(X(c) - q / 2, Y(c) - q / 2, q, q, s * 0.18 * q / z); ctx.globalAlpha = 1;
    } else if (!g.mate[c] && g.arrow[c] === undefined && !g.num[c]) { ctx.fillStyle = '#5560b8'; circ(X(c), Y(c), s * 0.075); }
  }
  // ヒントの点
  if (g.hintTo > g.path.length) for (let i = g.path.length; i < g.hintTo; i++) {
    const c = st.sol[i]; ctx.globalAlpha = 0.65 + 0.35 * Math.sin(clock * 5 - (i - g.path.length) * 0.7);
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = s * 0.07; rrPath(X(c) - s * 0.4, Y(c) - s * 0.4, s * 0.8, s * 0.8, s * 0.15); ctx.stroke();
    if (i === g.path.length || !(g.mate[c] && st.sol[i - 1] === g.mate[c].to)) {
      const p = st.sol[i - 1]; ctx.lineWidth = s * 0.09; ctx.beginPath(); ctx.moveTo(X(p), Y(p)); ctx.lineTo(X(c), Y(c)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // なぞった線（電飾のコード）
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [col, w] of [['rgba(10,14,50,.55)', 0.2], ['#fff6c9', 0.11]]) {
    ctx.strokeStyle = col; ctx.lineWidth = s * w; ctx.beginPath(); ctx.moveTo(X(g.path[0]), Y(g.path[0]));
    for (let i = 1; i < g.path.length; i++) { const c = g.path[i]; if (g.mate[c] && g.path[i - 1] === g.mate[c].to) ctx.moveTo(X(c), Y(c)); else ctx.lineTo(X(c), Y(c)); }
    ctx.stroke();
  }
  g.path.forEach((c, i) => {
    const tw = g.done ? 0.5 + 0.5 * Math.sin(clock * 9 - i * 0.6) : 0.35;
    ctx.fillStyle = COLORS[i % 4]; ctx.globalAlpha = 0.25 + 0.35 * tw; circ(X(c), Y(c), s * (0.17 + 0.1 * tw)); ctx.globalAlpha = 1; circ(X(c), Y(c), s * 0.1);
  });
  // 仕掛け
  for (const [c, d] of st.a) {
    ctx.save(); ctx.translate(X(c), Y(c)); ctx.rotate((d - 1) * Math.PI / 2);
    ctx.fillStyle = '#0d5c86'; rr(-s * 0.32, -s * 0.24, s * 0.64, s * 0.48, s * 0.12);
    ctx.fillStyle = '#8fe9ff'; ctx.beginPath(); ctx.moveTo(-s * 0.24, -s * 0.07); ctx.lineTo(s * 0.02, -s * 0.07); ctx.lineTo(s * 0.02, -s * 0.18); ctx.lineTo(s * 0.26, 0); ctx.lineTo(s * 0.02, s * 0.18); ctx.lineTo(s * 0.02, s * 0.07); ctx.lineTo(-s * 0.24, s * 0.07); ctx.fill();
    ctx.restore();
  }
  st.c.forEach(([p, q], j) => { for (const c of [p, q]) { ctx.save(); ctx.translate(X(c) - s * 0.05, Y(c)); drawCup(s * 0.34, ['#ff8fb1', '#ffc93c', '#8fd3ff'][j % 3]); text('ABC'[j], 0, s * 0.09, s * 0.26, '#12183f'); ctx.restore(); } });
  const nn = nextNum();
  for (const [c0, n] of Object.entries(g.num)) {
    const c = Number(c0), cur = n === nn && !g.on.has(c);
    ctx.fillStyle = g.on.has(c) ? '#12301a' : cur ? '#ffe27a' : '#f3f0ff'; circ(X(c), Y(c), s * 0.3);
    if (cur) { ctx.strokeStyle = '#ffe27a'; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(clock * 4); ctx.lineWidth = s * 0.05; ctx.beginPath(); ctx.arc(X(c), Y(c), s * 0.38, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    text(String(n), X(c), Y(c) + s * 0.02, s * 0.36, g.on.has(c) ? '#b8f27a' : '#1a1f5a');
  }
  // 柵
  for (const [p, q] of st.f) {
    const v = q === p + 1, x = (X(p) + X(q)) / 2, y = (Y(p) + Y(q)) / 2;
    ctx.save(); ctx.translate(x, y); if (!v) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#12183f'; rr(-s * 0.1, -s * 0.5, s * 0.2, s, s * 0.08);
    ctx.fillStyle = '#ff9d3c'; rr(-s * 0.06, -s * 0.47, s * 0.12, s * 0.94, s * 0.05);
    ctx.fillStyle = '#fff0d0'; for (const k of [-0.36, 0, 0.36]) circ(0, s * k, s * 0.045);
    ctx.restore();
  }
  // スタートの印と、先頭にいる主人公
  ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.05; rrPath(X(st.s) - s * 0.42, Y(st.s) - s * 0.42, s * 0.84, s * 0.84, s * 0.15); ctx.stroke();
  const h = head();
  if (!g.done) { ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.35 + 0.3 * Math.sin(clock * 5); ctx.lineWidth = s * 0.06; ctx.beginPath(); ctx.arc(X(h), Y(h), s * 0.47, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.save(); ctx.translate(X(h), Y(h) + s * 0.4 - (g.done && !calm ? Math.abs(Math.sin(clock * 7)) * s * 0.2 : 0)); const k = s * 0.036; ctx.scale(k, k); drawChar(ch, g.pid !== null ? Math.sin(clock * 14) * 1.6 : 0); ctx.restore();
  ctx.restore();
  for (const p of g.parts) { if (p.t < 0 || p.t > 1.1) continue; ctx.globalAlpha = 1 - p.t / 1.1; ctx.fillStyle = p.col; circ(p.x + p.vx * p.t, p.y + p.vy * p.t + 40 * p.t * p.t, 3); }
  ctx.globalAlpha = 1;
}

let lastT = 0, lastDraw = 0, lastSave = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0); lastT = ts; clock += dt;
  if (screen !== 'play' && ts - lastDraw < 48) return;   // 遊んでいない時は軽く
  lastDraw = ts;
  if (screen === 'play' && g) {
    if (!g.done) { if (modalKind) g.lastTick = performance.now(); else saveTick(); if (ts - lastSave > 3000) { lastSave = ts; saveSession(); } }
    const c = mmss(g.ms); if ($('pclock').textContent !== c) $('pclock').textContent = c;
    g.shake = Math.max(0, g.shake - dt * 4); for (const p of g.parts) p.t += dt;
  }
  drawBG(); if (screen === 'play' && g) drawBoard();
}

// ---------- 画面 ----------
function showTitle() {
  const t = $('title'), h = el('h1', 'ひとふでナイト'); h.prepend(el('small', 'あおりんご'));
  const chars = el('div', null, 'chars');
  CHARS.forEach(c => { const b = btn(null, 'ch' + (c.id === charId ? ' on' : ''), () => { charId = c.id; chars.childNodes.forEach((x, i) => x.classList.toggle('on', CHARS[i].id === charId)); }); b.append(charPic(c), el('span', c.name)); chars.append(b); });
  const lab = el('label', 'なまえ', 'namebox'), inp = el('input'); inp.type = 'text'; inp.maxLength = 8; inp.autocomplete = 'off'; inp.placeholder = 'いれてね'; inp.value = name; lab.append(inp);
  const again = el('p'); const note = () => { const n = inp.value.trim().slice(0, 8), p = P(n); again.textContent = p ? n + ' のつづき：' + Object.keys(p.st).length + '面' : '名前ごとに進み具合を分けて残します。'; }; inp.addEventListener('input', () => { inp.classList.remove('need'); note(); }); note();
  const go = () => {
    const n = inp.value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 8);
    if (!n) { inp.classList.remove('need'); void inp.offsetWidth; inp.classList.add('need'); inp.focus(); return; }
    name = n; inp.blur(); ensurePlayer(n, charId); me = P(n); if (Object.keys(me.st).length) submit(); showMap();
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) go(); });
  const sister = el('a', null, 'sister'); sister.href = 'https://novtank-pixel.github.io/aoringo-tewake/';   // 姉妹作への入口
  sister.append(el('b', 'てわけナイト'), ' でも遊ぶ ›');
  t.replaceChildren(h, el('p', '一筆でなぞって、夜の遊園地に明かりをともそう'), chars, lab, again, row(btn('ランキング', 'sub', showRank), btn('あそぶ', 'main', go), el('span', 'ver.' + VER, 'ver')), sister);
  show('title');
}
function showMap() {
  const tt = totals(), bar = $('mapbar');
  bar.replaceChildren(btn('はじめ', 'sub', showTitle), el('div', name, 'grow'), el('span', '★' + tt.stars, 'gold'), btn(null, 'sub mute', () => {}), btn('順位', 'sub', showRank));
  const box = $('areas'); let target = null;
  box.replaceChildren(...AREAS.map((ar, a) => {
    const open = isOpen(a), d = el('div', null, 'area' + (open ? '' : ' lock')), hd = el('div', null, 'head'), tx = el('div');
    tx.append(el('h2', (a + 1) + '　' + ar.name), el('p', open ? ar.tip : '「' + AREAS[a - 1].name + '」を' + OPEN_AT + '面解くと開きます'));
    if (open) tx.append(el('p', '点灯 ' + cleared(a) + '/12　★' + starsIn(a) + '/36', 'gold'));
    hd.append(picture(120, 80, '', () => drawRide(a, litSet(a), 0)), tx); d.append(hd);
    if (open) {
      const chips = el('div', null, 'chips'), nx = STAGES[a].findIndex((_, i) => !me.st[key(a, i)]);
      STAGES[a].forEach((_, i) => {
        const r = me.st[key(a, i)], b = btn(String(i + 1), 'chip' + (r ? ' done' : '') + (i === nx ? ' next' : ''), () => openStage(a, i)), s = el('i');
        if (r) { s.append(el('b', '★'.repeat(r.s)), '★'.repeat(3 - r.s)); }
        b.setAttribute('aria-label', ar.name + ' ' + (i + 1) + '面' + (r ? ' 星' + r.s : '')); b.append(s); chips.append(b);
      });
      d.append(chips);
    }
    if (a === me.last[0]) target = d;
    return d;
  }));
  show('map');
  if (target) box.scrollTop = Math.max(0, target.offsetTop - box.offsetTop - 8);
}

// ---------- 家族の順位表 ----------
// 点は先にスマホの中に控えてから送る。送れなければ、送れるまで自動で送り直す。
const API = /\.github\.io$/.test(location.hostname) ? GAS_URL : LOCAL ? 'api/scores' : '';
const DEV = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'other';
const above = (a, b) => b.stars - a.stars || b.clears - a.clears || a.time - b.time;   // 星 → 解いた数 → 時間の短さ
let net = API ? 'wait' : 'off', family = null, busy = false, again = false;
const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const listOf = (k, d = []) => { const a = load(k, d); return Array.isArray(a) ? a : d; };
function put(k, rec) { const a = listOf(k).filter(r => r.name !== rec.name || above(r, rec) < 0); if (!a.some(r => r.name === rec.name)) a.push(rec); a.sort(above); store(k, a.slice(0, 30)); }
function submit() {
  const t = totals(); if (!t.clears) return;
  const rec = { name, char: me.char, ...t, dev: DEV, v: VER };
  put(RANK, rec); if (API) { put(UNSENT, rec); sync(); }
}
async function ask(opt) {
  const r = await within(fetch(API + '?t=' + Date.now(), opt), 20000), j = await r.json();
  if (j && Array.isArray(j.scores)) return j.scores.filter(x => x && typeof x.name === 'string');
  if (j && j.why === 'score') return null;   // 受け付けられない点は送り直しても同じなので、控えから外す
  throw new Error('bad answer');
}
async function sync() {
  if (!API) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    for (const rec of listOf(UNSENT)) {
      await ask({ method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(rec) });
      store(UNSENT, listOf(UNSENT).filter(r => !(r.name === rec.name && above(rec, r) <= 0)));
    }
    family = (await ask()) || []; net = 'on';
  } catch (e) { if (net !== 'on') net = 'retry'; }
  busy = false; if (modalKind === 'rank') showRank(true);
  if (again) { again = false; sync(); }
}
function showRank(keep) {
  if (!keep) sync();
  const list = (net === 'on' && family ? family : listOf(RANK)).slice().sort(above).slice(0, 10);
  const label = net === 'on' ? (listOf(UNSENT).length ? '家族みんなの順位（まだ送れていない記録は、自動で送り直します）' : '家族みんなの順位')
    : net === 'wait' ? 'このスマホの順位（家族の順位を読み込み中）' : net === 'retry' ? 'このスマホの順位（家族の順位につながりません。自動でつなぎ直します）' : 'このスマホだけの順位';
  const rows = list.map((r, i) => {
    const d = el('div', null, 'rrow' + (r.name === name ? ' me' : '')), dot = el('i'); dot.style.background = charOf(r.char).apple;
    d.append(el('b', String(i + 1)), dot, el('span', String(r.name).slice(0, 8)), el('em', '★' + r.stars, 'gold'), el('small', r.clears + '面 ' + longTime(r.time))); return d;
  });
  openModal('rank', el('h2', 'ランキング'), el('p', label), ...(rows.length ? rows : [el('p', 'まだ記録がありません')]),
    el('p', '星の合計で決まります（満点 ' + totalStages * 3 + '）。同じなら解いた面の数、次に合計時間の短さ。'), row(btn('とじる', 'main', closeModal)));
}
async function checkUpdate() {   // 新しい版が置かれていたら、遊んでいない時に自動で読み込み直す（同じ版には1回だけ）
  try {
    const idle = () => !document.hidden && screen !== 'play' && !modalKind && !(document.activeElement && document.activeElement.tagName === 'INPUT');
    if (!idle()) return;
    const r = await within(fetch('ver.txt?t=' + Date.now()), 10000); if (!r.ok) return;
    const v = parseInt(await r.text(), 10);
    if (!(v > VER) || sessionStorage.getItem('hitofude_upd') === String(v) || !idle()) return;
    sessionStorage.setItem('hitofude_upd', String(v)); location.replace(location.pathname + '?v=' + v);
  } catch (e) { /* 確かめられない時は何もしない */ }
}

document.addEventListener('visibilitychange', () => { saveTick(); if (document.hidden) saveSession(); else { if (g) g.lastTick = performance.now(); sync(); checkUpdate(); } });
addEventListener('pagehide', saveSession);
addEventListener('online', () => sync());
setInterval(() => { if (!document.hidden && (screen !== 'play' || listOf(UNSENT).length)) sync(); }, 20000);
if (!LOCAL) setInterval(checkUpdate, 60000);

showTitle(); sync(); checkUpdate(); requestAnimationFrame(frame);
if (LOCAL) window.__game = { get g() { return g; }, get st() { return st; }, get me() { return me; }, openStage, center: c => [bx + (c % st.w + 0.5) * cs, by + (Math.floor(c / st.w) + 0.5) * cs], sync };
})();
