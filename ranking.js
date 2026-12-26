// あおりんごのゲーム共通：まとめたランキングの画面と、ゲームどうしを行き来するリンク
// 同じ中身を5つのゲーム（ナイトラン・ひとふで・てわけ・てつたび・ダウンヒル）のフォルダに置く。直す時は5つとも同じにする（tools/all-check.sh で確かめられる）。
// トップ画面（aoringo/rank.js）にも同じ順位を出している。ゲームを足す・順位の決まりを変える時は、そちらも直す。
window.AORINGO = (() => {
'use strict';
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), PUBLIC = /\.github\.io$/.test(location.hostname);
const GAS = id => 'https://script.google.com/macros/s/' + id + '/exec';
const COLOR = { oomori: '#9be15d', ryo: '#ff7a6b', miniko: '#ffb3d1', 0: '#9be15d', 1: '#ff7a6b', 2: '#ffb3d1', 3: '#62d6bd', 4: '#e2383a', 5: '#ffe173', 6: '#f4f6fb' };   // 数字は、てつたびナイトとダウンヒルナイトの7人
const SHOW = 5;         // 1つのゲームで見せる人数（自分がそれより下なら、自分の行も足す）
const num = v => Number(v) || 0;
const time = d => { const t = Math.floor(num(d) / 10), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(t % 60).padStart(2, '0'); };
const byStar = (a, b) => num(b.stars) - num(a.stars) || num(b.clears) - num(a.clears) || num(a.time) - num(b.time);
const starRow = r => ['★' + num(r.stars), num(r.clears) + '面 ' + time(r.time)];
const lap = v => { const t = num(v) / 1000, m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 9.995 ? '0' : '') + s.toFixed(2); };   // ミリ秒 → 1:23.45
const oku = v => { const a = Math.round(num(v)), o = Math.floor(a / 10000), m = a % 10000; return (o ? o.toLocaleString('en-US') + '億' : '') + (m || !o ? m + '万' : '') + '円'; };   // 1＝1万円
const stored = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
// key = スマホの中の控えの名前の頭（ゲーム本体が書く。ここでは読むだけ）
const GAMES = [
  { id: 'run', dir: 'aoringo-night-run', name: 'ナイトラン', key: 'aoringo', rule: '全ステージの合計点', above: (a, b) => num(b.score) - num(a.score), cells: r => [num(r.score).toLocaleString('ja-JP') + '点', ''],
    api: GAS('AKfycby3tC4PRFIWFOCkQkchboOPa_bLBPY_hsSuvT1NSXkPR8cPYDq9yjG49M4UBOo4gmnUWA') },
  { id: 'hitofude', dir: 'aoringo-hitofude', name: 'ひとふでナイト', key: 'hitofude', rule: '★の多い順（満点864）', above: byStar, cells: starRow,
    api: GAS('AKfycbxTo0rZftq5pZ1wmigeo8sysRFtbgJTx1ECQsut5cb95JSgLY1Z5qEBc-1xawQzlh6alw') },
  { id: 'tewake', dir: 'aoringo-tewake', name: 'てわけナイト', key: 'tewake', rule: '★の多い順（満点864）', above: byStar, cells: starRow,
    api: GAS('AKfycbyGWZPgVbXgS99FsLrFBNIUAAEjuXwLhySjSo-O9SQw9QW5WXpjiG5piVDauiBjV0zwqw') },
  // tabs＝記録を分ける区分（旅の年数）。記録は {name, char, by:{年数:総資産}} の形で、選んだ年数の分だけを並べる
  { id: 'sugoroku', dir: 'aoringo-sugoroku', name: 'てつたびナイト', key: 'aosu', rule: '旅の終わりの総資産（年数ごとの最高）', tabs: [1, 2, 3, 5, 10], tab: y => y + '年の旅', last: true,
    above: (a, b) => num(b.total) - num(a.total), cells: r => [oku(r.total), ''],
    api: GAS('AKfycbwVVbbiinyzIrqG1TEEEKCDyHCQziqSGj6SBW2NmRuezTXhe-CyUSqqKi8DMUPZeDN7') },
  // 区分＝コース。記録は {name, char, by:{コース:ミリ秒}} の形で、小さいほど上。q＝読む時に宛先へ足す印（部屋の中継係と同じ宛先のため）
  // more＝行き来のリンクは下の MORE の並びで出す。own＝このゲームで使っている名前（名前の置き場がほかのゲームと別）
  { id: 'bike', dir: 'aoringo-bike', name: 'ダウンヒルナイト', key: 'aobike', rule: 'コースごとの最速タイム', tabs: ['yuki', 'yoko', 'hoshi'], tab: k => ({ yuki: 'りんご山', yoko: 'ちょうちん横丁', hoshi: '天の川' })[k], more: true, q: 's=1',
    own: () => { try { return String(JSON.parse(stored('aoBike') || '{}').name || ''); } catch (e) { return ''; } },
    above: (a, b) => num(a.total) - num(b.total), cells: r => [lap(r.total), ''],
    api: GAS('AKfycbydI5kz65zIeh0NsNcD-XQcrNLDbUn9wQ1uHm9NKosDsTZLspyaE7i-RxrlHf4pDQhA0Q') },
];
const CSS = `
.ao-links{display:flex;flex-wrap:wrap;gap:min(8px,1.6vw);justify-content:center}
.ao-links a{padding:9px min(14px,2.1vw);border:2px solid #55589a;border-radius:999px;background:rgba(11,16,38,.75);color:#ffe27a;font-size:min(14px,3.2vw);font-weight:700;line-height:1.2;text-decoration:none;white-space:nowrap}
@media (orientation:portrait) and (max-width:560px){.ao-links{gap:1vw}.ao-links a{padding:9px 1.6vw;font-size:min(13px,3vw)}}
.ao-links a:active{background:rgba(80,92,190,.95)}
.ao-links a.ao-top{position:fixed;left:calc(10px + env(safe-area-inset-left));top:calc(10px + env(safe-area-inset-top));z-index:6;display:flex;align-items:center;gap:7px;min-height:40px;padding:0 15px 0 12px!important;border:2px solid #55589a;border-radius:999px;background:rgba(11,16,38,.75);color:#ffe27a;font-size:14px!important;font-weight:700;line-height:1;text-decoration:none;white-space:nowrap}
.ao-links a.ao-top::before{content:'';width:8px;height:8px;border:solid currentColor;border-width:0 0 2.5px 2.5px;transform:rotate(45deg);margin-left:3px}
.res .ao-links a.ao-top{display:none}
#aorank{position:fixed;inset:0;z-index:50;display:flex;background:rgba(8,10,36,.86);overflow-y:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;
  padding:calc(12px + env(safe-area-inset-top)) calc(12px + env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left));color:#fff;font-size:16px}
#aorank *{box-sizing:border-box}
#aorank .in{margin:auto;width:100%;max-width:430px;background:#181e54;border:2px solid rgba(255,255,255,.22);border-radius:22px;padding:14px 12px;text-align:center}
#aorank h2{margin:0 0 8px;font-size:23px;line-height:1.2;color:#b8f27a}
#aorank section{background:rgba(11,16,38,.55);border-radius:14px;padding:9px 8px;margin-top:9px;text-align:left;scroll-margin:10px 0 76px}
#aorank .hd{display:flex;align-items:center;gap:8px;padding:0 6px 4px}
#aorank h3{margin:0;flex:1;font-size:17px;line-height:1.3;color:#ffe27a;white-space:nowrap}
#aorank .hd a{padding:5px 12px;border:2px solid rgba(255,255,255,.4);border-radius:999px;color:#fff;font-size:13px;font-weight:700;text-decoration:none;white-space:nowrap}
#aorank .hd small{font-size:12.5px;color:#b8f27a;font-weight:700;padding:6px 0;white-space:nowrap}
#aorank p{margin:2px 6px;font-size:12.5px;line-height:1.5;color:#cfd0ee}
#aorank .r{display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:9px;font-size:16px;line-height:1.35;font-variant-numeric:tabular-nums}
#aorank .r.me{background:rgba(170,235,100,.25)}
#aorank .r b{width:1.3em;text-align:right;color:#ffe27a}
#aorank .r i{width:12px;height:12px;border-radius:50%;flex:none}
#aorank .r span{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:700;font-size:15px}
#aorank .r em{font-style:normal;font-weight:800;display:flex;align-items:baseline;gap:5px;white-space:nowrap}
#aorank .r em small{font-size:11.5px;font-weight:400;opacity:.85}
#aorank button{font:inherit;font-size:18px;font-weight:800;color:#12301a;background:#b8f27a;border:0;border-radius:999px;padding:10px 34px;margin-top:13px;box-shadow:0 4px 0 #4c9a3c}
#aorank .tabs{display:flex;flex-wrap:wrap;gap:5px;padding:1px 6px 5px}
#aorank .tabs button{font-size:12.5px;line-height:1.3;font-weight:700;color:#cfd0ee;background:transparent;border:1.5px solid rgba(255,255,255,.35);border-radius:999px;padding:3px 10px;margin:0;box-shadow:none}
#aorank .tabs button.on{color:#12301a;background:#ffe27a;border-color:#ffe27a}
@media (min-width:640px){   /* 横向きのスマホ・タブレット：2列（あまった1つは、まん中に置く） */
  #aorank .in{max-width:900px}
  #aorank .g3{display:flex;flex-wrap:wrap;justify-content:center;gap:9px}
  #aorank section{margin-top:0;min-width:0;flex:0 0 calc((100% - 9px) / 2)}
}
@media (min-width:1100px){   /* 広い画面：3列 */
  #aorank .in{max-width:1240px}
  #aorank section{flex-basis:calc((100% - 18px) / 3)}
}
@media (min-width:1640px){   /* とても広い画面：5つを横に並べる */
  #aorank .in{max-width:1600px}
  #aorank section{flex-basis:calc((100% - 36px) / 5)}
}
@media (max-height:460px){#aorank .in{padding:9px 10px}#aorank h2{font-size:19px;margin-bottom:5px}#aorank button{margin-top:8px;padding:7px 30px;font-size:16px}}
`;
const el = (tag, text, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
document.head.append(el('style', CSS));

const local = (g, kind) => { try { const a = JSON.parse(localStorage.getItem(g.key + '_' + kind + '_v1')); return Array.isArray(a) ? a.filter(r => r && typeof r.name === 'string') : []; } catch (e) { return []; } };
const state = {};       // ゲームごとに { list:家族の順位, bad:つながらなかった }
const sel = {};         // 区分のあるゲームで、いま見せている区分
let root = null, me = '', here = '', timer = 0, back = null;

const source = g => [...((state[g.id] || {}).list || local(g, 'rank')), ...local(g, 'unsent')];   // 家族の順位に、まだ送れていない自分の記録を重ねる。つながらない時はこのスマホの記録
function tabOf(g) {     // 見せる区分：選んだもの。無ければ、記録のいちばん多い区分
  const src = source(g), n = y => src.filter(r => r.by && num(r.by[y]) > 0).length, has = g.tabs.filter(y => n(y) > 0);
  return { has, y: has.includes(sel[g.id]) ? sel[g.id] : has.slice().sort((a, b) => n(b) - n(a))[0] || g.tabs[0] };
}
function rows(g) {
  const best = new Map(); let src = source(g);
  if (g.tabs) { const y = tabOf(g).y; src = src.filter(r => r.by && num(r.by[y]) > 0).map(r => ({ name: r.name, char: r.char, total: num(r.by[y]) })); }
  for (const r of src) { const c = best.get(r.name); if (!c || g.above(r, c) < 0) best.set(r.name, r); }
  return [...best.values()].sort(g.above);
}
const mine = g => (g.id === here ? '' : (g.own ? g.own() : stored('aoringo_name_v1')).trim().slice(0, 8)) || me;   // 自分の行：ほかのゲームは、そのゲームで使っている名前で探す
function section(g) {
  const s = state[g.id] || {}, d = el('section'), hd = el('div', null, 'hd'), list = rows(g), who = mine(g);
  hd.append(el('h3', g.name));
  if (g.id === here) hd.append(el('small', 'いまのゲーム')); else { const a = el('a', 'あそぶ ›'); a.href = '../' + g.dir + '/'; a.setAttribute('aria-label', g.name + 'であそぶ'); hd.append(a); }
  d.append(hd); d.dataset.game = g.id;
  if (g.tabs) {
    const t = tabOf(g), bar = el('div', null, 'tabs');
    t.has.forEach(y => { const b = el('button', g.tab(y), y === t.y ? 'on' : ''); b.type = 'button'; b.setAttribute('aria-pressed', y === t.y); b.addEventListener('click', () => { sel[g.id] = y; draw(); }); bar.append(b); });
    if (t.has.length) d.append(bar);
  }
  list.forEach((r, i) => {
    if (i >= SHOW && r.name !== who) return;
    const [main, sub] = g.cells(r), row = el('div', null, 'r' + (r.name === who ? ' me' : '')), dot = el('i'), em = el('em', main);
    dot.style.background = COLOR[r.char] || COLOR.oomori; if (sub) em.append(el('small', sub));
    row.append(el('b', String(i + 1)), dot, el('span', r.name.slice(0, 8)), em); d.append(row);
  });
  if (!list.length && (s.list || s.bad)) d.append(el('p', 'まだ記録がありません'));
  d.append(el('p', s.list ? g.rule : s.bad ? 'つながりません。このスマホの記録だけ出しています' : '家族の順位を読み込み中…'));
  return d;
}
let follow = false;   // 開いてすぐの間だけ：いまのゲームの順位が下にかくれていたら、見える所まで送る（指でさわったら、やめる）
function draw() {
  if (!root) return; root.querySelector('.g3').replaceChildren(...GAMES.map(section));
  const cur = follow && root.querySelector('[data-game="' + here + '"]'); if (cur) cur.scrollIntoView({ block: 'nearest' });
}
async function read(g) {
  const url = PUBLIC ? g.api : LOCAL ? '../' + g.dir + '/api/scores' : '';
  try {
    if (!url) throw new Error('no api');
    const j = await Promise.race([fetch(url + '?' + (g.q ? g.q + '&' : '') + 't=' + Date.now()).then(r => r.json()), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 20000))]);
    if (!j || !Array.isArray(j.scores)) throw new Error('bad answer');
    state[g.id] = { list: j.scores.filter(r => r && typeof r.name === 'string') };
  } catch (e) { state[g.id] = { list: (state[g.id] || {}).list, bad: true }; }
  draw();
}
const refresh = () => { if (!document.hidden) GAMES.forEach(read); };
function close() { if (!root) return; root.remove(); root = null; clearInterval(timer); if (back && back.isConnected) back.focus({ preventScroll: true }); back = null; }
function open(game, name, opt) {   // opt.tab＝区分のあるゲームで、はじめに見せる区分
  close(); here = game; me = name || ''; back = document.activeElement; if (opt && opt.tab != null) sel[game] = opt.tab;
  root = el('div'); root.id = 'aorank'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'ランキング');
  const box = el('div', null, 'in'), b = el('button', 'とじる'); b.type = 'button'; b.addEventListener('click', close);
  box.append(el('h2', 'ランキング'), el('div', null, 'g3'), b); root.append(box);
  root.addEventListener('click', e => { if (e.target === root) close(); });
  root.addEventListener('touchmove', e => e.stopPropagation(), { passive: true });   // ゲーム側の「画面を動かさない」しかけに止められないように
  for (const k of ['wheel', 'touchstart', 'pointerdown']) root.addEventListener(k, () => { follow = false; }, { passive: true });
  document.body.append(root); follow = true; draw(); b.focus({ preventScroll: true });
  refresh(); timer = setInterval(refresh, 20000);
}
addEventListener('keydown', e => { if (!root) return; follow = false; e.stopImmediatePropagation(); if (e.key === 'Escape') close(); }, true);

const MORE = [{ dir: 'aoringo-jan', name: 'まーじゃんナイト' }, { id: 'bike', dir: 'aoringo-bike', name: 'ダウンヒルナイト' }, { dir: 'aoringo-kakoi', name: 'かこいナイト' }];   // 行き来のリンクを、この並びで出すゲーム（まーじゃん・かこいは順位表なし）
function links(game) {   // ほかのゲームへの入口（並び順は決めてある。last＝後ろに置くゲーム）
  const d = el('nav', null, 'ao-links'); d.setAttribute('aria-label', 'ほかのゲーム');
  const top = el('a', 'トップへ', 'ao-top'); top.href = '../aoringo/'; top.setAttribute('aria-label', 'あおりんごシリーズのトップへ'); d.append(top);   // 題名の画面の左上（結果の画面では出さない）
  [...GAMES.filter(g => g.id !== game && !g.last && !g.more), ...MORE.filter(g => g.id !== game), ...GAMES.filter(g => g.id !== game && g.last)].forEach(g => { const a = el('a', g.name.replace(/ナイト$/, '')); a.setAttribute('aria-label', g.name); a.href = '../' + g.dir + '/'; d.append(a); });
  return d;
}
return { open, close, links, isOpen: () => !!root };
})();
