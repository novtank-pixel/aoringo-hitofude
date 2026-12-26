// あおりんご ひとふでナイト — 夜の遊園地に明かりをともす一筆書き
(() => {
'use strict';

const VER = 25;          // 版の番号（index.html の ?v= と ver.txt も同じ数にそろえる）
const GAS_URL = 'https://script.google.com/macros/s/AKfycbxTo0rZftq5pZ1wmigeo8sysRFtbgJTx1ECQsut5cb95JSgLY1Z5qEBc-1xawQzlh6alw/exec';   // 家族の順位表の保存係（Google側）
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const $ = id => document.getElementById(id);
const cv = $('cv'), gctx = cv.getContext('2d');
let ctx = gctx;
const TAU = Math.PI * 2, FX = window.AOFX, BGM = window.AOBGM;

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
  { name: '星くずの箱舟', tip: '光の橋は2回渡ります。たてに1回、横に1回、まっすぐに。橋の上では曲がれません。' },
  { name: '影の大王の城', tip: '鐘を通るたびに、赤の扉と青の扉の開け閉めが入れ替わります。' },
];
const OPEN_AT = 6;      // 前のエリアをこの数だけ解くと次が開く
const OPEN_ALL = { 6: 24, 7: 36 };   // 新しい2つのエリアは、全部でこの数だけ解いても開く
const SKY = ['night', 'green', 'blue', 'rose', 'violet', 'gold', 'ark', 'king'];   // エリアごとの空の色
const COLORS = ['#ff8fb1', '#ffe27a', '#9be15d', '#8fd3ff'];

// ---------- 控え（スマホの中） ----------
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できなくても遊べる */ } };
const SAVE = 'hitofude_save_v1', UNSENT = 'hitofude_unsent_v1', RANK = 'hitofude_rank_v1';
// {cur:名前, mute, players:{ "n:名前": {char, st:{"1-1":{s:星,t:ミリ秒}}, ses:{"1-1":{ms,hint}}, last:[エリア,面]} }}
// iPhone のブラウザは全画面にできないので、ホーム画面に置いてもらう。置き場所ごとに控えが別になるので、進み具合は番地の後ろ（#t=…）に付けて渡す
const HOME = navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches), IPHONE = /iPhone|iPod/.test(navigator.userAgent), TIP = IPHONE && !HOME;
const clean = s => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 8);
// 1人分：エリアは「_」、面は「.」で区切り、星の数のあとに 0.1 秒きざみの時間（36進）を書く
const pack = p => STAGES.map((ar, a) => ar.map((_, i) => { const r = p.st[(a + 1) + '-' + (i + 1)]; return r ? r.s + Math.round(r.t / 100).toString(36) : ''; }).join('.').replace(/\.+$/, '')).join('_');
function unpack(s) {
  const o = {}; String(s || '').split('_').slice(0, STAGES.length).forEach((ar, a) => ar.split('.').slice(0, STAGES[a].length).forEach((v, i) => { if (/^[1-3][0-9a-z]{1,6}$/.test(v)) o[(a + 1) + '-' + (i + 1)] = { s: +v[0], t: parseInt(v.slice(1), 36) * 100 }; }));
  return o;
}
function carry() {
  const cur = 'n:' + save.cur, ks = Object.keys(save.players).sort((a, b) => (b === cur) - (a === cur)), out = []; if (!ks.length) return;
  const url = () => '#t=' + encodeURIComponent(JSON.stringify(out));
  for (const k of ks) { const p = save.players[k]; out.push([k.slice(2), p.char, pack(p), p.last]); if (out.length > 1 && url().length > 6000) { out.pop(); break; } }   // 番地が長くなりすぎない所まで
  try { history.replaceState(null, '', url()); } catch (e) { /* 引き継げなくても開ける */ }
}
let save = load(SAVE, null);
if (!save && HOME) try {
  const m = location.hash.match(/^#t=(.+)$/), list = m ? JSON.parse(decodeURIComponent(m[1])) : [], ps = {}; let cur = '';
  for (const [n, c, s, l] of list.slice(0, 20)) { const nm = clean(n); if (!nm) continue; cur = cur || nm; const at = [0, 1].map(k => Math.floor(Number((l || [])[k])) || 0); ps['n:' + nm] = { char: CHARS.some(x => x.id === c) ? c : 'oomori', st: unpack(s), ses: {}, last: STAGES[at[0]] && STAGES[at[0]][at[1]] ? at : [0, 0] }; }
  if (cur) { save = { cur, mute: false, players: ps }; store(SAVE, save); }
} catch (e) { save = null; /* 渡せなくても、最初から遊べる */ }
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
const SET = 12, setOf = i => Math.floor(i / SET), sets = a => Math.ceil(STAGES[a].length / SET);   // 12面で1組。1組そろうと乗り物が全点灯する
const clearedIn = (a, b) => STAGES[a].slice(b * SET, b * SET + SET).filter((_, i) => me.st[key(a, b * SET + i)]).length;
const cleared = a => STAGES[a].filter((_, i) => me.st[key(a, i)]).length;
const starsIn = a => STAGES[a].reduce((s, _, i) => s + ((me.st[key(a, i)] || {}).s || 0), 0);
const isOpen = a => a === 0 || cleared(a) > 0 || cleared(a - 1) >= OPEN_AT || (OPEN_ALL[a] && Object.keys(me.st).length >= OPEN_ALL[a]);
function totals() {
  let stars = 0, clears = 0, time = 0;
  for (const r of Object.values(me.st)) { stars += r.s; clears++; time += r.t; }
  return { stars, clears, time: Math.round(time / 100) };   // time は 0.1 秒きざみの数
}
const mmss = ms => { const t = Math.floor(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

// ---------- 音 ----------
// 音の段階：0＝BGMと効果音 / 1＝効果音だけ / 2＝音なし。はじめの画面のBGMボタンと、地図・遊ぶ画面の♪ボタンで変える
let ac = null;
const TUNES = ['walk', 'garden', 'walk', 'think', 'garden', 'think', 'star', 'castle'], SOUND = [['♪', 'BGMと効果音'], ['🔔', '効果音だけ'], ['×', '音なし']];   // TUNES=エリアごとの曲
const soundMode = () => save.mute ? 2 : save.bgm === false ? 1 : 0;
function setSound(m) { save.mute = m === 2; save.bgm = m === 0; persist(); initAudio(); muteLabels(); BGM.on(m === 0); }
function initAudio() {
  if (save.mute) { try { if (ac && ac.state === 'running') ac.suspend(); } catch (e) { /* そのまま */ } return; }   // 音なしの時は音の機能ごと休ませる
  openAudio(); BGM.on(soundMode() === 0 && !AOFILM.playing); BGM.start(ac);
}
for (const t of ['pointerup', 'click', 'keydown']) document.addEventListener(t, () => { if (!ac || ac.state !== 'running') initAudio(); });   // スマホは、一度さわるまで音を出せない決まり
function openAudio() {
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
function tone(f, dur, vol, delay = 0, type = 'sine', to = f) {
  if (!ac || save.mute) return;
  try {
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* 音が出せなくても遊べる */ }
}
const buzz = p => { if (!save.mute && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* ふるえない機種 */ } };
const UP = [1, 1.122, 1.26, 1.498, 1.682, 2];   // 続けてなぞるほど、音が上がっていく
let lastBoom = 0;
const sfx = {
  step: (n, chain = 1) => hit([1, 1.02, 0.99, 1.03, 0.98][n % 5] * UP[Math.min(5, Math.floor(chain / 4))]),
  bell: () => { [[1, 0.16, 1.5], [2.01, 0.07, 1], [2.99, 0.045, 0.7], [4.2, 0.025, 0.4]].forEach(([m, v, d]) => tone(392 * m, d, v)); hit(0.6, 0.8, 0.1); hit(0.55, 0.8, 0.16); },
  boom: () => { const n = performance.now(); if (n - lastBoom < 90) return; lastBoom = n; tone(105, 0.34, 0.2, 0, 'sine', 42); for (let i = 0; i < 4; i++) hit(2 + Math.random() * 1.2, 0.16, 0.1 + i * 0.05 + Math.random() * 0.03); },
  kira: () => [1568, 1976, 2349, 3136].forEach((f, i) => tone(f, 0.35, 0.035, i * 0.06)),
  back: () => hit(0.78, 0.6),
  bump: () => { hit(0.5, 0.9); hit(0.47, 0.6, 0.06); },
  warp: () => [1, 1.2, 1.45, 1.7].forEach((r, i) => hit(r, 0.8, i * 0.045)),
  num: () => { hit(1.25); hit(1.6, 1.1, 0.09); },
  hint: () => { hit(1.5, 0.8); hit(1.5, 0.8, 0.12); },
  win: () => [[1, 0], [1, 0.12], [1.25, 0.24], [1.5, 0.36], [1.5, 0.42], [2, 0.54]].forEach(([r, d]) => hit(r, 1.1, d)),
};
function muteLabels() { document.querySelectorAll('.mute').forEach(b => { const m = soundMode(); b.textContent = SOUND[m][0]; b.setAttribute('aria-label', '音：' + SOUND[m][1] + '（押すと切り替え）'); });
  document.querySelectorAll('.bgm').forEach(b => { const on = soundMode() === 0; b.textContent = '♪ BGM ' + (on ? 'オン' : 'オフ'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.mute'); if (!b) return;
  setSound((soundMode() + 1) % 3); if (screen === 'play') toast(SOUND[soundMode()][1]);
});

// ---------- 全画面（Galaxy など。iPhone のブラウザにはこの機能がないので、ボタンも出さない） ----------
const INAPP = matchMedia('(display-mode:standalone)').matches || matchMedia('(display-mode:fullscreen)').matches;        // アプリとして開いている時は、全画面を頼まない（頼むと Chrome が下に白い案内を出す）
const FULL = (() => {
  const root = document.documentElement, req = root.requestFullscreen || root.webkitRequestFullscreen, exit = document.exitFullscreen || document.webkitExitFullscreen, now = () => document.fullscreenElement || document.webkitFullscreenElement;
  const can = !INAPP && !!req && !IPHONE && document.fullscreenEnabled !== false && matchMedia('(pointer:coarse)').matches, KEY = 'aoringo_full_v1';
  const want = () => can && load(KEY, 1) !== 0;    // 何も選んでいない時は、全画面で遊ぶ
  const enter = () => { if (!want() || now()) return; try { const p = req.call(root, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 断られたら今のまま */ } };
  const label = () => document.querySelectorAll('.full').forEach(b => { b.textContent = '全画面 ' + (want() ? 'オン' : 'オフ'); b.classList.toggle('on', want()); b.setAttribute('aria-pressed', want()); });
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, () => setTimeout(resize, 60));
  return { can, enter, label, toggle() { const on = !want(); store(KEY, on ? 1 : 0); if (on) enter(); else if (now()) try { exit.call(document); } catch (e) { /* そのまま */ } label(); } };
})();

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
// iPhone 用の案内：ホーム画面に置くと、上下のバーが消えてアプリのように開く
function showGuide() {
  carry(); const ol = el('ol'), line = /\bLine\//i.test(navigator.userAgent);
  for (const t of [...(line ? ['LINEの中では追加できません。メニューから、Safariで開き直します。'] : []), 'Safariの共有ボタン（四角に上向きの矢印）を押します。見えない時は「…」の中にあります。', '「ホーム画面に追加」をえらび、「追加」を押します。', 'ホーム画面にできた、光る道と青りんごの絵から開きます。']) ol.append(el('li', t));
  const pic = el('img', null, 'ico'); pic.src = 'icon.png?v=' + VER; pic.alt = '';
  openModal('guide', el('h2', 'アプリのように遊ぶには'), pic, ol, el('p', '名前と進み具合は、そのまま引きつぎます。', 'gold'), row(btn('とじる', 'main', closeModal)));
}
let screen = '';
function show(id) { AOTALK.stop(); AOFILM.stop(); partyOff(); if (id !== 'play') FX.clear(); screen = id; if (id !== 'title') showOff(); BGM.set(id === 'play' ? TUNES[A] : 'lantern'); BGM.drums(0); for (const s of ['title', 'map', 'play']) $(s).classList.toggle('on', s === id); closeModal(); resize(); muteLabels(); }

// ---------- 絵 ----------
const circ = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
function rrPath(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const rr = (x, y, w, h, r) => { rrPath(x, y, w, h, r); ctx.fill(); };
function text(s, x, y, size, col) {
  ctx.font = `800 ${size}px "Kaisei Decol","Hiragino Mincho ProN","Noto Serif JP",serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
  else if (a >= 6) return FX.spots(NEWRIDE[a], t);
  else o.push([24, 38], [24, 50], [96, 38], [96, 50], [44, 34], [76, 34], [60, 22], [60, 34], [44, 54], [76, 54], [36, 64], [84, 64]);
  return o;
}
const NEWRIDE = { 6: 'ark', 7: 'king' };
function drawRide(a, lit, t, ground = true) {
  if (a >= 6) { FX.scene(NEWRIDE[a], ctx, lit.size, t, ground); bulbs(a, lit, t); return; }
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
  bulbs(a, lit, t);
}
function bulbs(a, lit, t) {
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
const litSet = (a, b) => new Set(Array.from({ length: SET }, (_, i) => i).filter(i => me && me.st[key(a, b * SET + i)]));   // 組 b の、点いている電球

// ---------- 背景 ----------
let W = 0, H = 0, clock = 0;
const calm = FX.calm;
const stars = Array.from({ length: 70 }, (_, i) => ({ x: Math.abs(Math.sin(i * 127.1 + 3) * 43758.5) % 1, y: Math.abs(Math.sin(i * 311.7 + 1) * 24634.6) % 1 * 0.8, r: 0.7 + (i % 3) * 0.5, p: i * 1.7, s: 0.8 + (i % 5) * 0.4 }));
function drawBG() {
  FX.sky(ctx, W, H, screen === 'play' ? SKY[A] : 'night');
  ctx.fillStyle = '#fff';
  for (const s of stars) { ctx.globalAlpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin((calm ? 0 : clock) * s.s + s.p)); circ(s.x * W, s.y * H, s.r); }
  ctx.globalAlpha = 1; FX.drawBack(ctx, W, H);
  if (screen === 'play' && g) {   // 盤の後ろの乗り物：塗るほど明かりがともっていく
    const box = $('tools').getBoundingClientRect(), wide = W > H, base = wide ? H : box.top, k = wide ? Math.min(W * 0.6 / 120, H * 0.8 / 80) : Math.min(W * 1.04 / 120, H * 0.42 / 80), n = g.done ? 12 : Math.floor(g.path.length / g.total * 12), hop = g.done && !calm ? Math.abs(Math.sin(clock * 6)) * 5 : 0;
    ctx.save(); ctx.globalAlpha = 1; ctx.translate((wide ? W * 0.42 : W / 2) - 60 * k, base - 72 * k - hop); ctx.scale(k, k); drawRide(A, new Set(Array.from({ length: n }, (_, i) => i)), calm ? 0 : clock, false); ctx.restore();
    ctx.globalAlpha = g.done ? 0.1 : 0.42; FX.sky(ctx, W, H, SKY[A]); ctx.globalAlpha = 1;   // 盤より前に出ないように、空の色をうすく重ねる
  }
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
  N = st.w * st.h; br = st.b || [];
  const gate = {}, bell = new Set(st.e || []); (st.r || []).forEach(([p, q, v]) => { gate[p + '-' + q] = gate[q + '-' + p] = v; });
  g = { path: [st.s], on: new Set([st.s]), mate, num, arrow, fence, gate, bell, born: clock, chain: 0, lastAdv: -9, turn: 0, total: st.sol.length, ms: ses.ms, hint: ses.hint, hintTo: 0, big: null, done: false, armed: false, pid: null, px: 0, py: 0,
    glow: new Map(), shake: 0, lastTick: performance.now(), nextOK: 0 };
  FX.clear();
  me.last = [a, i]; persist();
  $('pname').textContent = AREAS[a].name + ' ' + (i + 1);
  const info = $('info'), t = el('b', '★★★'); info.replaceChildren(AREAS[a].tip, el('br'), t, ' ヒントなしで ' + mmss(st.t * 1000) + ' 以内');
  show('play'); toast('');
}
function saveSession() {
  if (!g || g.done || !me) return;
  me.ses[key(A, I)] = { ms: Math.round(g.ms), hint: g.hint }; persist();
}
// 光の橋は「たてに渡る場所」（番号はマスと同じ）と「横に渡る場所」（番号は N+何番目の橋か）の2つに分けて控える
let N = 0, br = [];
const cell = c => c < N ? c : br[c - N];
const placeAt = (c, d) => { const i = br.indexOf(c); return i >= 0 && d % 2 ? N + i : c; };
const rungNow = () => g.path.reduce((n, c) => n + (g.bell.has(c) ? 1 : 0), 0) % 2;   // 鳴らした鐘の数が奇数なら1。扉は、扉の数と同じ時だけ開いている
const head = () => g.path[g.path.length - 1];
const isCell = c => c >= 0 && st.cells[c] === '.';
function dirTo(a, b) {
  const w = st.w, dx = b % w - a % w, dy = Math.floor(b / w) - Math.floor(a / w);
  for (let d = 0; d < 4; d++) if (DX[d] === dx && DY[d] === dy) return d;
  return -1;
}
// 場所 a から隣のマス b へ進めるか。進めない時は理由を返す（'' なら進める）
function why(a, b, rung = rungNow()) {
  const at = cell(a), d = dirTo(at, b);
  if (d < 0 || !isCell(b)) return 'far';
  if (br.includes(at) && (d % 2 === 1) !== (a >= N)) return 'bridge';
  if (g.on.has(placeAt(b, d))) return 'used';
  if (g.fence.has(at + '-' + b)) return 'fence';
  if (g.gate[at + '-' + b] !== undefined && g.gate[at + '-' + b] !== rung) return 'gate';
  if (g.arrow[a] !== undefined && g.arrow[a] !== d) return 'arrow';
  if (g.num[b] && g.num[b] !== nextNum()) return 'num';
  return '';
}
const nextNum = () => 1 + g.path.reduce((n, c) => Math.max(n, g.num[c] || 0), 0);
const SAY = { bridge: '橋の上では曲がれません。まっすぐ渡ります', gate: '扉が閉まっています。鐘を通ると入れ替わります', fence: '柵は通れません', arrow: '矢印の向きにしか出られません', num: '' };
function refuse(r) {
  if (!(r in SAY)) return;
  const now = performance.now(); if (now < g.nextOK) return; g.nextOK = now + 700;
  g.shake = 1; g.chain = 0; sfx.bump(); buzz(25); FX.spark(PX(head()), PY(head()), '#ff6b8b', 6, 80); toast(r === 'num' ? '先に ' + nextNum() + ' 番を通ってください' : SAY[r]);
}
function advance(c) {
  const b = placeAt(c, dirTo(cell(head()), c)), from = head();
  g.big = null; g.chain = clock - g.lastAdv < 0.9 ? g.chain + 1 : 1; g.lastAdv = clock;
  g.path.push(b); g.on.add(b); g.glow.set(b, clock);
  trail(from, b);
  let warped = false;
  if (g.mate[b]) { const q = g.mate[b].to; g.path.push(q); g.on.add(q); g.glow.set(q, clock); warped = true; g.armed = false; const k = '#ffc93c'; FX.ring(PX(b), PY(b), cs * 1.1, k, 5); FX.ring(PX(q), PY(q), cs * 1.4, k, 5, 0.6); FX.spark(PX(q), PY(q), k, 16, 150); }
  if (g.path.length >= g.total) { win(); return warped; }
  if (g.bell.has(b)) {
    g.turn = 1; sfx.bell(); buzz(30); FX.shake(0.35); for (const r of [1.2, 2.2, 3.4]) FX.ring(PX(b), PY(b), cs * r, '#ffd23c', 4, 0.5 + r * 0.1);
    for (const [p, q] of st.r) FX.spark((PX(p) + PX(q)) / 2, (PY(p) + PY(q)) / 2, '#fff', 5, 70);
  } else if (warped) { sfx.warp(); buzz(20); } else if (g.num[b]) { sfx.num(); buzz(20); if (onTrack()) FX.word(g.num[b] + '番！', PX(b), PY(b) - cs * 0.7, cs * 0.42); FX.ring(PX(b), PY(b), cs * 1.3, '#ffe27a', 5); } else sfx.step(g.path.length, g.chain);
  cheer(b);
  const h = head(), hc = cell(h);
  if (![0, 1, 2, 3].some(d => { const x = hc % st.w + DX[d], y = Math.floor(hc / st.w) + DY[d]; return x >= 0 && y >= 0 && x < st.w && y < st.h && !why(h, y * st.w + x); })) toast('行き止まりです。「もどす」か、線の途中をタップ');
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
  const h = cell(head()), w = st.w, dx = c % w - h % w, dy = Math.floor(c / w) - Math.floor(h / w);
  if ((dx && dy) || (!dx && !dy)) return;
  const n = Math.abs(dx + dy); if (n > reach) return;
  const u = Math.sign(dx) + Math.sign(dy) * w;
  if (n > 1) for (let k = 1, a = head(), rung = rungNow(); k <= n; k++) {
    const t = h + u * k, r = why(a, t, rung); if (r && !(r === 'num' && k > 1)) return;
    a = placeAt(t, dx ? 1 : 0); if (g.bell.has(t)) rung ^= 1;
  }
  for (let k = 1; k <= n && !g.done; k++) {
    const r = why(head(), h + u * k);
    if (r) { refuse(r); return; }
    if (advance(h + u * k)) return;
  }
}

const board = $('board');
const PAD = matchMedia('(min-width:700px) and (min-height:600px) and (any-pointer:coarse)');   // iPadなど大きい画面か（index.html の同じ条件とそろえる）
let bx = 0, by = 0, cs = 40;   // 盤面の左上とマスの大きさ
const PX = c => bx + (cell(c) % st.w + 0.5) * cs, PY = c => by + (Math.floor(cell(c) / st.w) + 0.5) * cs;
// 盤の出だし：スタートから波のようにマスが広がって現れる
function popIn(c) {
  if (calm) return 1; const s0 = [st.s], d = Math.min(...s0.map(q => Math.hypot(c % st.w - q % st.w, Math.floor(c / st.w) - Math.floor(q / st.w)))), k = (clock - g.born - d * 0.045) / 0.28;
  return k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
}
// 1マス進むごとの火花と波紋
function trail(from, to) { const x = PX(to), y = PY(to), col = charOf(me.char).apple; FX.ring(x, y, cs * (0.62 + Math.min(g.chain, 24) * 0.02), col, 3, 0.36); FX.spark(x, y, col, 4 + Math.min(6, g.chain >> 2), 90 + Math.min(g.chain, 30) * 3); }
const CHEER = { 8: 'いいね！', 16: 'のってる！', 24: 'すごい！', 32: 'とまらない！', 44: 'かみわざ！' };
const onTrack = () => g.path.every((c, i) => c === st.sol[i]);   // 今の線が、正しい道の途中か（答えは1通り）
function cheer(b) {   // 止まらずになぞり続けると、文字が飛び出す。まちがった道に入っている時は、ほめない
  const w = CHEER[g.chain]; if (!w || !onTrack()) return;
  FX.word(w, PX(b), PY(b) - cs * 0.9, Math.min(W * 0.085, 44), FX.COLORS[(g.chain >> 3) % 6]); FX.spark(PX(b), PY(b), '#ffe27a', 18, 210, 3.2); FX.ring(PX(b), PY(b), cs * 2, '#fff', 5, 0.55); sfx.kira(); buzz(15);
}
// 線の上を流れる電気
function current(p, jump) {
  if (calm || p.length < 3) return; const n = 1 + Math.floor(p.length / 12);
  for (let i = 0; i < n; i++) { const u = (clock * (g.done ? 16 : 7) + i * p.length / n) % (p.length - 1), a = Math.floor(u), f = u - a; if (jump(a + 1)) continue; const x = PX(p[a]) + (PX(p[a + 1]) - PX(p[a])) * f, y = PY(p[a]) + (PY(p[a + 1]) - PY(p[a])) * f; ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.35; circ(x, y, cs * 0.17); ctx.globalAlpha = 1; circ(x, y, cs * 0.08); }
}
// 点灯した時の見せ場。返すのは、結果の窓を出すまでの秒
// 点灯した時のお祝い：盤の光が走る → 専用の舞台（show.js）。さわるといつでも飛ばせる
let partyOn = false, partyT = 0, partyDone = null;
const IWAI = ['おめでとう！', 'すばらしい！', 'キラキラだね！', 'きれいに ともったね！', 'みんなで お祝いだ！'];
function celebrate(pts, cols, before, old, s, done) {
  const set = clearedIn(A, setOf(I)) === SET && before < SET, all = !old && Object.keys(me.st).length === STAGES.flat().length, level = all ? 2 : set || g.opened.length ? 1 : 0;
  buzz(level ? [40, 60, 40, 60, 40, 60, 160] : [30, 50, 80]); sfx.kira(); BGM.on(false); partyDone = done; $('skip').classList.add('on');
  const wait = FX.route({ W, H, pts, cols });
  partyT = setTimeout(() => partyGo({ level, stars: s, title: all ? '全面クリア！' : set ? '全点灯！' : '点灯！', sub: all ? '夜の遊園地が ぜんぶ光った！' : set ? AREAS[A].name + 'に明かりがもどった！' : IWAI[Math.floor(Math.random() * IWAI.length)] }), wait * 1000);
}
function partyGo(o) {
  const a = A, use = f => (c, ...v) => { const keep = ctx; ctx = c; try { f(...v); } finally { ctx = keep; } };
  partyOn = true; FX.clear(); document.body.classList.add('party'); AOSHOW.lead(Math.max(0, CHARS.findIndex(c => c.id === me.char)));
  AOSHOW.party({ ...o, sky: FX.SKY[SKY[a]] || FX.SKY.night, hero: use((i, s) => drawChar(CHARS[i], s)), ride: use((n, t) => drawRide(a, new Set(Array.from({ length: n }, (_, i) => i)), t, false)), bang: () => sfx.boom(), end: partyFin,
    cue: (k, n, d, top) => { if (k === 'note') { const f = 440 * Math.pow(2, (n - 69) / 12); if (top) { tone(f, d + 0.12, 0.085, 0, 'triangle'); tone(f * 2, d * 0.7, 0.022); tone(f / 2, d, 0.03, 0, 'triangle'); } else { tone(f, d, 0.12, 0, 'triangle'); hit(1.9, 0.35, BEAT8); } } else if (k === 'char') hit(0.9 + n * 0.12, 1.2); else if (k === 'star') { [1, 1.5, 2].forEach((m, i) => tone(988 * m * UP[n - 1], 0.5, 0.05, i * 0.03)); hit(1.4 + n * 0.2, 1.2); buzz(25); } else hit(0.5, 1.4); } });
  resize();
}
const BEAT8 = 0.18;
function partyFin() { clearTimeout(partyT); $('skip').classList.remove('on'); BGM.on(soundMode() === 0); const f = partyDone; partyDone = null; if (f) f(); }   // 終わった・飛ばした → おしゃべりか結果へ
function partySkip() { if (!partyDone) return; clearTimeout(partyT); if (partyOn) { AOSHOW.skip(); return; } partyGo({ level: 0, stars: 0, title: '点灯！', sub: '' }); AOSHOW.skip(); }
function partyOff() { clearTimeout(partyT); if (partyDone) { partyDone = null; BGM.on(soundMode() === 0); } $('skip').classList.remove('on'); if (partyOn) { partyOn = false; AOSHOW.stop(); document.body.classList.remove('party'); } }
$('skip').onclick = partySkip;
function resize() {
  W = innerWidth; H = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, 3), w = Math.round(W * dpr), h = Math.round(H * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (screen === 'title') showSize();
  if (partyOn) AOSHOW.resize(W, H, devicePixelRatio, H * (W <= H ? 0.7 : 0.8), W <= H);
  if (screen === 'play' && st) {
    const r = board.getBoundingClientRect();
    cs = Math.max(20, Math.min((r.width - 20) / st.w, (r.height - 20) / st.h, PAD.matches ? 124 : 78));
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
  const at = cell(head());
  if (!g.armed) { if (c === at) g.armed = true; return; }
  if (c === at) return;
  if (g.path.length > 1 && c === cell(backCell())) { g.chain = 0; stepBack(); g.big = null; sfx.back(); toast(''); return; }
  if (g.on.has(c) && (!br.includes(c) || g.on.has(placeAt(c, 1)))) return;
  goTo(c, 2);
}
board.addEventListener('pointerdown', e => {
  if (!g || g.done || g.pid !== null || modalKind) return;
  e.preventDefault(); initAudio();
  g.pid = e.pointerId; g.px = e.clientX; g.py = e.clientY;
  try { board.setPointerCapture(e.pointerId); } catch (err) { /* 取れなくても動く */ }
  const c = cellAt(e.clientX, e.clientY, 0); g.armed = true;
  if (c < 0 || c === cell(head())) return;
  let i = g.path.length - 1; while (i >= 0 && cell(g.path[i]) !== c) i--;
  if (i >= 0 && !(br.includes(c) && !why(head(), c))) jumpBack(i + 1); else goTo(c, 99);   // 橋の2回目は、戻らずに進む
});
board.addEventListener('pointermove', e => {
  if (!g || g.pid !== e.pointerId || g.done) return;
  const dx = e.clientX - g.px, dy = e.clientY - g.py, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (cs * 0.15)));
  for (let k = 1; k <= n && !g.done; k++) dragCell(cellAt(g.px + dx * k / n, g.py + dy * k / n, 0.12));   // 速くなぞっても飛ばさない
  g.px = e.clientX; g.py = e.clientY;
});
const lift = e => { if (g && g.pid === e.pointerId) { g.pid = null; g.armed = false; } };
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) board.addEventListener(t, lift);
// iPhone で長押しの虫めがねが出ないようにする（つまんで拡大する動きを止めるのは、下の「画面が大きくなったまま戻らない時の守り」）
board.addEventListener('touchstart', e => e.preventDefault(), { passive: false });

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
  g.done = true; g.pid = null; saveTick(); sfx.win(); const was = AREAS.map((_, i) => isOpen(i));
  const ms = Math.round(g.ms), k = key(A, I), s = g.hint ? 1 : Math.floor(ms / 1000) <= st.t ? 3 : 2, old = me.st[k], before = clearedIn(A, setOf(I));
  const better = !old || s > old.s || (s === old.s && ms < old.t);
  if (better) me.st[k] = { s, t: ms };   // 星が多い方、同じなら速い方を残す
  delete me.ses[k]; persist();
  submit();
  g.opened = AREAS.filter((_, i) => !was[i] && isOpen(i));
  const mine = g; celebrate(g.path.map(c => [PX(c), PY(c)]), [charOf(me.char).apple, '#ffe27a', '#fff'], before, old, s, () => { if (g === mine && screen === 'play') chat(scenes(old, before), SKY[A], () => { if (g === mine && screen === 'play') films(filmsDue(old, before), () => { if (g === mine && screen === 'play') showClear(s, ms, old, better, before); }); }); });
}
// ---------- 3人のおしゃべり（talk.js・serifu.js） ----------
const chat = (lines, sky, done) => AOTALK.play({ lines, sky, snd: (f, d, v, delay, type, to) => tone(f, d, v, delay || 0, type || 'sine', to || f), done });
function scenes(old, before) {   // 今の面を解いたことで来た「区切り」の場面。なければ空
  if (old) return []; const S = AOSERIFU, all = Object.keys(me.st).length, l = [];   // 前に解いた面では出さない
  if (all === STAGES.flat().length) return S.all;
  if (all === 1) l.push(...S.first('hitofude'));
  if (clearedIn(A, setOf(I)) === SET && before < SET) l.push(...S.set('hitofude', A, setOf(I)));
  if (all === STAGES.flat().length / 2) l.push(...S.half);
  for (const ar of g.opened || []) l.push(...S.open('hitofude', AREAS.indexOf(ar)));
  return l;
}
// ---------- 小芝居ムービー（movie.js・films.js） ----------
// 0＝はじめて遊ぶ時、1＝4つめのエリアが開いた時、2＝6つめのエリアが開いた時、3＝最後のエリアの最初の12面がそろった時、curtain＝全部の面を灯した時
const FILM = 'hito', ALL = STAGES.flat().length;
const film = (id, done) => { initAudio(); BGM.on(false); AOFILM.play({ id, ac, sound: soundMode() !== 2, music: soundMode() === 0, done: () => { BGM.on(soundMode() === 0); if (done) done(); } }); };
const films = (ids, done) => { const id = ids.shift(); if (id) film(id, () => films(ids, done)); else done(); };
function filmsDue(old, before) {
  if (old) return []; const l = [], op = (g.opened || []).map(a => AREAS.indexOf(a)), last = AREAS.length - 1;
  if (op.includes(3)) l.push(FILM + 1); if (op.includes(5)) l.push(FILM + 2);
  if (A === last && setOf(I) === 0 && clearedIn(A, 0) === SET && before < SET) l.push(FILM + 3);
  if (Object.keys(me.st).length === ALL) l.push('curtain'); return l;
}
function filmOpen(id) {   // 一覧で見られるか：この端末で遊んだ人のだれかが、そこまで進んでいればよい
  if (id === FILM + 0) return true; const keep = me;
  try { return Object.values(save.players).some(p => { me = p; return id === 'curtain' ? Object.keys(p.st).length === ALL : id === FILM + 3 ? clearedIn(AREAS.length - 1, 0) === SET : isOpen(id === FILM + 1 ? 3 : 5); }); } finally { me = keep; }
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
  const duo = el('div', null, 'duo'); duo.append(AOTALK.mini(AOSERIFU.star(s, old && better)), picture(120, 80, 'pic', () => drawRide(A, litSet(A, setOf(I)), 0))); box.push(duo);
  const now = clearedIn(A, setOf(I));
  if (now === SET && before < SET) box.push(el('p', '全部の明かりがともりました！', 'gold'));
  for (const ar of g.opened || []) box.push(el('p', '新しいエリア「' + ar.name + '」が開きました！', 'gold'));
  const nx = nextStage(), b = [btn('地図', 'sub', showMap), btn('もう一度', 'sub', () => openStage(A, I))];
  if (nx) b.push(btn('つぎの面', 'main', () => openStage(...nx)));
  box.push(row(...b));
  openModal('clear', ...box); $('box').classList.add('hold'); setTimeout(() => $('box').classList.remove('hold'), 350);   // 続けてさわった指で、ボタンまで押してしまわないように
}

function saveTick() { const n = performance.now(); if (g) { if (!g.done && !document.hidden) g.ms += Math.min(1000, n - g.lastTick); g.lastTick = n; } }

function drawBoard() {
  const ch = charOf(me.char), s = cs, pad = s * 0.05, X = PX, Y = PY, qk = FX.quakeXY(), left = g.total - g.path.length;
  ctx.save(); ctx.translate(qk[0], qk[1]);
  if (g.shake > 0) ctx.translate(Math.sin(g.shake * 25) * 4 * g.shake, 0);
  // マス
  for (let c = 0; c < st.cells.length; c++) {
    if (st.cells[c] !== '.') continue;
    const z = (s - pad * 2) * popIn(c), x = X(c) - z / 2, y = Y(c) - z / 2, on = g.on.has(c), i = br.indexOf(c);
    if (z <= 0) continue;
    ctx.fillStyle = i >= 0 ? '#0a0f33' : '#2c3380'; rr(x, y, z, z, s * 0.18);
    if (i >= 0) { ctx.save(); ctx.translate(X(c), Y(c)); FX.bridge(ctx, s, 0, on ? ch.apple : '', clock); FX.bridge(ctx, s, 1, g.on.has(N + i) ? ch.apple : '', clock); ctx.restore(); continue; }
    if (!on && !g.done && left <= 5) { ctx.globalAlpha = 0.35 + 0.35 * Math.sin(clock * 7); ctx.fillStyle = '#ffe27a'; rr(x, y, z, z, s * 0.18); ctx.globalAlpha = 1; }   // のこりわずかになったら光って知らせる
    if (on) {
      const k = Math.min(1, (clock - (g.glow.has(c) ? g.glow.get(c) : -9)) / 0.22);
      ctx.globalAlpha = 0.25 + 0.6 * k; ctx.fillStyle = ch.apple; const q = z * (0.6 + 0.4 * k + (FX.calm ? 0 : 0.2 * Math.sin(k * Math.PI))); rr(X(c) - q / 2, Y(c) - q / 2, q, q, s * 0.18 * q / z); ctx.globalAlpha = 1;
    } else if (!g.mate[c] && g.arrow[c] === undefined && !g.num[c] && !g.bell.has(c)) { ctx.fillStyle = '#5560b8'; circ(X(c), Y(c), s * 0.075); }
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
  current(g.path, i => g.mate[g.path[i]] && g.path[i - 1] === g.mate[g.path[i]].to);
  // 光の橋：横の橋が、たての線の上をまたぐ
  br.forEach((c, i) => {
    if (!g.on.has(N + i) && !g.on.has(c)) return; ctx.save(); ctx.translate(X(c), Y(c)); FX.bridge(ctx, s, 1, g.on.has(N + i) ? ch.apple : '', clock);
    if (g.on.has(N + i)) { const l = g.path.length - 1, tip = g.path[l] === N + i && !g.done, from = tip ? Math.sign(X(g.path[l - 1]) - X(c)) : -1; for (const [col, w] of [['rgba(10,14,50,.55)', 0.2], ['#fff6c9', 0.11]]) { ctx.strokeStyle = col; ctx.lineWidth = s * w; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(from * s / 2, 0); ctx.lineTo(tip ? 0 : s / 2, 0); ctx.stroke(); } }
    ctx.restore();
  });
  ctx.lineCap = 'round';
  g.path.forEach((c, i) => {
    if (br.includes(cell(c))) return;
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
  st.c.forEach(([p, q], j) => { for (const c of [p, q]) { ctx.save(); ctx.translate(X(c) - s * 0.05, Y(c)); drawCup(s * 0.34, ['#ff8fb1', '#ffc93c', '#8fd3ff', '#c9a6ff'][j % 4]); text('ABCD'[j], 0, s * 0.09, s * 0.26, '#12183f'); ctx.restore(); } });
  for (const c of g.bell) {   // 鐘：通るとゆれて鳴る
    const on = g.on.has(c), sw = on ? Math.sin((clock - (g.glow.has(c) ? g.glow.get(c) : -9)) * 16) * Math.max(0, 1 - (clock - (g.glow.has(c) ? g.glow.get(c) : -9)) / 1.2) * 0.6 : FX.calm ? 0 : Math.sin(clock * 2) * 0.06;
    ctx.save(); ctx.translate(X(c), Y(c)); ctx.fillStyle = on ? '#12301a' : '#12183f'; circ(0, 0, s * 0.38); ctx.translate(0, -s * 0.24); ctx.rotate(sw); ctx.fillStyle = on ? '#b8f27a' : '#ffd23c';
    ctx.beginPath(); ctx.moveTo(-s * 0.25, s * 0.4); ctx.quadraticCurveTo(-s * 0.16, s * 0.34, -s * 0.15, s * 0.18); ctx.quadraticCurveTo(-s * 0.13, 0, 0, 0); ctx.quadraticCurveTo(s * 0.13, 0, s * 0.15, s * 0.18); ctx.quadraticCurveTo(s * 0.16, s * 0.34, s * 0.25, s * 0.4); ctx.fill(); circ(0, s * 0.44, s * 0.06); circ(0, 0, s * 0.045); ctx.restore();
  }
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
  // 扉：赤ははじめ開いていて、青ははじめ閉じている。鐘で入れ替わる
  const rung = rungNow();
  for (const [p, q, v] of st.r || []) {
    const open = v === rung, k = g.turn > 0 ? g.turn : 0, gap = open ? 1 - k : k, col = v ? '#3f8cff' : '#ff4f6d', hi = v ? '#cfe4ff' : '#ffd5dc';
    ctx.save(); ctx.translate((X(p) + X(q)) / 2, (Y(p) + Y(q)) / 2); if (q !== p + 1) ctx.rotate(Math.PI / 2);
    for (const m of [-1, 1]) { const len = s * (0.47 - 0.33 * gap); ctx.fillStyle = '#0a0f33'; rr(-s * 0.115, m > 0 ? s * 0.5 - len - s * 0.03 : -s * 0.5, s * 0.23, len + s * 0.03, s * 0.06); ctx.fillStyle = col; rr(-s * 0.08, m > 0 ? s * 0.48 - len : -s * 0.48, s * 0.16, len, s * 0.05); }
    if (gap < 0.5) { ctx.fillStyle = hi; if (v) { ctx.save(); ctx.rotate(Math.PI / 4); ctx.fillRect(-s * 0.075, -s * 0.075, s * 0.15, s * 0.15); ctx.restore(); } else circ(0, 0, s * 0.09); }
    else { ctx.fillStyle = col; ctx.globalAlpha = 0.6; for (const y of [-0.08, 0.08]) circ(0, s * y, s * 0.03); ctx.globalAlpha = 1; }
    ctx.restore();
  }
  // スタートの印と、先頭にいる主人公
  ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.05; rrPath(X(st.s) - s * 0.42, Y(st.s) - s * 0.42, s * 0.84, s * 0.84, s * 0.15); ctx.stroke();
  const h = head();
  if (!g.done) { ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.35 + 0.3 * Math.sin(clock * 5); ctx.lineWidth = s * 0.06; ctx.beginPath(); ctx.arc(X(h), Y(h), s * 0.47, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.save(); ctx.translate(X(h), Y(h) + s * 0.4 - (g.done && !calm ? Math.abs(Math.sin(clock * 7)) * s * 0.2 : 0)); const k = s * 0.036; ctx.scale(k, k); drawChar(ch, g.pid !== null ? Math.sin(clock * 14) * 1.6 : 0); ctx.restore();
  ctx.restore();
  ctx.globalAlpha = 1;
}

let lastT = 0, lastDraw = 0, lastSave = 0;
function drawAll() { drawBG(); if (screen === 'play' && g) drawBoard(); FX.draw(ctx, W, H); }
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0); lastT = ts; clock += dt; FX.step(dt);
  if (AOFILM.on) return;   // ムービーの間は休む
  if (screen === 'title') { AOSHOW.step(AORINGO.isOpen() ? 0 : dt); return; }   // はじめの画面は show.js が描く
  if (partyOn) { if (!AOTALK.on) AOSHOW.step(dt); return; }   // お祝いの舞台も show.js が描く
  if (screen !== 'play' && ts - lastDraw < 48) return;   // 遊んでいない時は軽く
  lastDraw = ts;
  if (screen === 'play' && g) {
    if (!g.done) { if (modalKind) g.lastTick = performance.now(); else saveTick(); if (ts - lastSave > 3000) { lastSave = ts; saveSession(); } }
    const c = mmss(g.ms); if ($('pclock').textContent !== c) $('pclock').textContent = c;
    g.shake = Math.max(0, g.shake - dt * 4); BGM.drums(g.done || g.path.length > g.total * 0.7 ? 2 : g.path.length > g.total * 0.35 ? 1 : 0); g.turn = Math.max(0, g.turn - dt * 4);
  }
  drawAll();
}

// ---------- はじめの画面の花火大会（show.js） ----------
// 題名は1文字ずつはずむ
function logo(s) { const h = el('h1'); h.setAttribute('aria-label', 'あおりんご ' + s); h.append(el('small', 'あおりんご')); [...s].forEach((ch, i) => { const a = el('span', null, 'l'); a.style.setProperty('--i', i); a.append(el('i', ch)); h.append(a); }); return h; }
function showSize() {   // 地面の高さは、縦長の画面では題名のすぐ上に合わせる
  const h1 = $('title').querySelector('h1'), port = W <= H; AOSHOW.resize(W, H, devicePixelRatio, port && h1 ? Math.max(H * 0.26, h1.offsetTop + parseFloat(getComputedStyle(h1).paddingTop) - 20) : H * 0.93, port);
}
let opened = false, openT = 0;
function opening() { opened = true; if (calm) return; $('title').classList.add('op'); AOSHOW.opening(4.2); openT = setTimeout(openDone, 4200); }   // はじめて開いた時だけ、花火と題名を見せてからメニューを出す（さわるとすぐ出る）
function openDone() {   // さわった指が、出てきたボタンまで押してしまわないように、少しだけ待つ
  clearTimeout(openT); AOSHOW.opening(0); const c = $('title').classList; if (!c.contains('op')) return; c.replace('op', 'hold'); setTimeout(() => c.remove('hold'), 380);
}
function showOn() {
  document.body.classList.add('ttl'); showSize(); AOSHOW.lead(CHARS.findIndex(c => c.id === charId));
  AOSHOW.start({ bang: size => { const v = Math.min(0.03, size / 2600); tone(150 + Math.random() * 40, 0.32, v * 1.6, 0, 'triangle', 46); tone(1500 + Math.random() * 900, 0.12, v * 0.22, 0.05, 'triangle', 500); },
    hero: (c, i, s) => { const keep = ctx; ctx = c; try { drawChar(CHARS[i], s); } finally { ctx = keep; } } });
}
function showOff() { openDone(); AOSHOW.stop(); document.body.classList.remove('ttl'); }
document.addEventListener('pointerdown', e => {
  if (screen !== 'title' || modalKind || AOTALK.on || AOFILM.on || AORINGO.isOpen()) return;
  if ($('title').classList.contains('op')) openDone(); else if (!e.target.closest('button,input,label,a')) AOSHOW.tap(e.clientX, e.clientY);   // 夜空をさわると花火
});

// ---------- 画面 ----------
function showTitle() {
  const t = $('title'), h = logo('ひとふでナイト');
  const chars = el('div', null, 'chars');
  CHARS.forEach(c => { const b = btn(null, 'ch' + (c.id === charId ? ' on' : ''), () => { charId = c.id; chars.childNodes.forEach((x, i) => x.classList.toggle('on', CHARS[i].id === charId)); AOSHOW.lead(CHARS.indexOf(c)); }); b.append(charPic(c), el('span', c.name)); chars.append(b); });
  const lab = el('label', 'なまえ', 'namebox'), inp = el('input'); inp.type = 'text'; inp.maxLength = 8; inp.autocomplete = 'off'; inp.placeholder = 'いれてね'; inp.value = name; lab.append(inp);
  const again = el('p'); const note = () => { const n = inp.value.trim().slice(0, 8), p = P(n); again.textContent = p ? n + ' のつづき：' + Object.keys(p.st).length + '面' : '名前ごとに進み具合を分けて残します。'; }; inp.addEventListener('input', () => { inp.classList.remove('need'); note(); }); note();
  const go = () => {
    const n = inp.value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 8);
    if (!n) { inp.classList.remove('need'); void inp.offsetWidth; inp.classList.add('need'); inp.focus(); return; }
    FULL.enter(); name = n; inp.blur(); ensurePlayer(n, charId); me = P(n); if (Object.keys(me.st).length) submit(); if (AOFILM.seen(FILM + 0)) showMap(); else film(FILM + 0, showMap);   // はじめての時は、開幕のムービーから
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) go(); });
  t.replaceChildren(h, el('p', '一筆でなぞって、夜の遊園地に明かりをともそう'), chars, lab, again, row(btn('ランキング', 'sub', showRank), btn('ムービー', 'sub', () => AOFILM.menu({ game: 'hitofude', open: filmOpen, play: film })), btn('あそぶ', 'main', go), btn('', 'sub bgm', () => setSound(soundMode() === 0 ? 1 : 0)), ...(TIP ? [btn('全画面', 'sub tip', showGuide)] : FULL.can && !HOME ? [btn('', 'sub full', FULL.toggle)] : []), el('span', 'ver.' + VER, 'ver')), AORINGO.links('hitofude'));
  show('title'); FULL.label(); resize(); showOn(); if (!opened) opening();
}
function showMap() {
  const tt = totals(), bar = $('mapbar');
  bar.replaceChildren(btn('はじめ', 'sub', showTitle), el('div', name, 'grow'), el('span', '★' + tt.stars, 'gold'), btn(null, 'sub mute', () => {}), btn('順位', 'sub', showRank));
  const box = $('areas'); let target = null;
  box.replaceChildren(...AREAS.map((ar, a) => {
    const open = isOpen(a), d = el('div', null, 'area' + (open ? '' : ' lock')), hd = el('div', null, 'head'), tx = el('div');
    tx.append(el('h2', (a + 1) + '　' + ar.name), el('p', open ? ar.tip : '「' + AREAS[a - 1].name + '」を' + OPEN_AT + '面' + (OPEN_ALL[a] ? '解くか、全部で' + OPEN_ALL[a] + '面' : '') + '解くと開きます'));
    if (OPEN_ALL[a] && !cleared(a)) tx.firstChild.append(el('small', '新しいしかけ', 'new'));
    if (open) tx.append(el('p', '点灯 ' + cleared(a) + '/' + STAGES[a].length + '　★' + starsIn(a) + '/' + STAGES[a].length * 3, 'gold'));
    const nx = STAGES[a].findIndex((_, i) => !me.st[key(a, i)]);
    let cur = a === me.last[0] ? setOf(me.last[1]) : setOf(Math.max(0, nx)); if (a === me.last[0] && clearedIn(a, cur) === SET && nx >= 0) cur = setOf(nx);   // 最初に見せる組：遊んでいた組（全部解けていたら、次の面がある組）
    const pic = () => { const p = picture(120, 80, '', () => drawRide(a, litSet(a, cur), 0)); if (hd.firstChild && hd.firstChild !== tx) hd.firstChild.replaceWith(p); else hd.prepend(p); };
    hd.append(tx); pic(); d.append(hd);
    if (open) {
      const tabs = el('div', null, 'sets'), chips = el('div', null, 'chips');
      const fill = () => { chips.replaceChildren(); tabs.childNodes.forEach((x, b) => { x.classList.toggle('on', b === cur); x.setAttribute('aria-pressed', b === cur); }); STAGES[a].slice(cur * SET, cur * SET + SET).forEach((_, k) => {
        const i = cur * SET + k, r = me.st[key(a, i)], b = btn(String(i + 1), 'chip' + (r ? ' done' : '') + (i === nx ? ' next' : ''), () => openStage(a, i)), s = el('i');
        if (r) { s.append(el('b', '★'.repeat(r.s)), '★'.repeat(3 - r.s)); }
        b.setAttribute('aria-label', ar.name + ' ' + (i + 1) + '面' + (r ? ' 星' + r.s : '')); b.append(s); chips.append(b);
      }); };
      for (let b = 0; b < sets(a); b++) { const n = clearedIn(a, b), x = btn((b * SET + 1) + '〜' + (b * SET + SET), 'set' + (n === SET ? ' full' : ''), () => { cur = b; pic(); fill(); }); x.append(el('i', n === SET ? '全点灯' : n + '/' + SET)); tabs.append(x); }
      fill(); d.append(tabs, chips);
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
let busy = false, again = false;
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
  } catch (e) { /* 送れなかった記録は控えに残り、次の機会に送り直す */ }
  busy = false;
  if (again) { again = false; sync(); }
}
function showRank() { sync(); AORINGO.open('hitofude', name); }   // 3つのゲーム共通の画面（ranking.js）
async function checkUpdate() {   // 新しい版が置かれていたら、遊んでいない時に自動で読み込み直す（同じ版には1回だけ）
  try {
    const idle = () => !document.hidden && screen !== 'play' && !modalKind && !AOTALK.on && !AOFILM.on && !AORINGO.isOpen() && !(document.activeElement && document.activeElement.tagName === 'INPUT');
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
setInterval(() => { if (!document.hidden && listOf(UNSENT).length) sync(); }, 20000);
if (!LOCAL) setInterval(checkUpdate, 60000);

AOSHOW.attach($('show'), 'hitofude'); showTitle(); sync(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (screen === 'title') showSize(); }); checkUpdate(); requestAnimationFrame(frame);
// 画面が大きくなったまま戻らない時の守り。iPhone の Safari は「拡大しない」の指定を無視でき、いちど拡大すると読み直しても倍率が残る（別の宛先として開き直すと戻る）
// 大きさは「枠の幅 ÷ 見えている幅」で見る（Safari の「文字を大きく」は枠ごと変わるので、ここには出ない）
{
  const vv = window.visualViewport, root = document.documentElement, zoomOf = () => vv && vv.width ? root.clientWidth / vv.width : 1, isBig = () => zoomOf() > 1.04;
  const loose = LOCAL && /[?&]zoomok\b/.test(location.search);   // 手元の確認：わざと拡大できるようにして、戻り方を見る
  if (loose) document.head.insertAdjacentHTML('beforeend', '<style>*{touch-action:auto!important}</style>');
  // 1. つまんで拡大する動きを止める（大きくなってしまった後は、つまんで戻せるように通す）
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => { if (!loose && !isBig()) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', e => { if (!loose && e.cancelable && e.touches.length > 1 && !isBig()) e.preventDefault(); }, { passive: false });
  // 2. 大きくなっていたら、開き直して戻す。地図や面の途中なら、戻った後で同じ所を開く（面は、かかった時間とヒントの有無を残して最初から）
  const mem = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* 覚えられない端末でも進む */ } return null; };
  const fix = () => { if (screen === 'play') { saveTick(); saveSession(); } mem('hitofude_back', me && screen !== 'title' ? JSON.stringify(screen === 'play' ? [name, A, I] : [name]) : null); const q = new URLSearchParams(location.search); q.set('z', Date.now() % 100000); location.replace(location.pathname + '?' + q + location.hash); };
  // 自動で戻すのは1分に2回まで（うまく戻らない端末で、開き直しを繰り返さないため。覚えられない端末では自動にしない）
  const tried = () => { try { const a = (sessionStorage.getItem('hitofude_zoom') || '').split(',').filter(t => t && Date.now() - t < 60000); if (a.length >= 2) return true; a.push(Date.now()); sessionStorage.setItem('hitofude_zoom', a.join(',')); return false; } catch (e) { return true; } };
  // はじめの画面は、失う物がないので自動で戻す（なまえを打っている間・窓やランキングやムービーを開いている間は待つ）
  const canAuto = () => screen === 'title' && !modalKind && !AOTALK.on && !AOFILM.on && !AORINGO.isOpen() && !(document.activeElement && document.activeElement.tagName === 'INPUT');
  $('bigFix').addEventListener('click', fix);
  let timer = 0;
  const check = () => {
    const big = isBig(), bar = $('bigbar'); root.classList.toggle('bigview', big); bar.classList.toggle('on', big); clearTimeout(timer); if (!big) return;
    bar.style.transform = `translate(${vv.offsetLeft}px,${vv.offsetTop}px) scale(${1 / zoomOf()})`;
    timer = setTimeout(() => { if (isBig() && canAuto() && !tried()) fix(); }, 700);
  };
  if (vv) { vv.addEventListener('resize', check); vv.addEventListener('scroll', check); document.addEventListener('focusout', check); check(); }
  // 開き直した後：宛先の印を消し、地図や面の途中だったら同じ所を開く
  if (/[?&]z=\d/.test(location.search)) { const q = new URLSearchParams(location.search); q.delete('z'); const s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); }
  const back = mem('hitofude_back'); mem('hitofude_back', null);
  if (back) try { const [n, a, i] = JSON.parse(back), p = P(n); if (p) { name = n; charId = p.char; me = p; showMap(); if (a != null && STAGES[a] && STAGES[a][i] && isOpen(a)) openStage(a, i); } } catch (e) { /* 戻せなければ、はじめの画面から */ }
}
if (LOCAL) window.__game = { get g() { return g; }, get st() { return st; }, get me() { return me; }, openStage, why, cell, showMap, center: c => [PX(c), PY(c)], sync, fx: FX, draw: () => { drawAll(); } };
})();
