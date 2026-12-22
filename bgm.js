// ひとふでナイト・てわけナイト共通のBGM。このゲーム用に作った曲で、既存の曲は使っていない。
// 同じ中身を2つのゲームのフォルダに置く（tools/all-check.sh で確かめられる）。
// 8分音符を1コマとして8小節をくり返す。考えるじゃまにならないよう小さめに鳴らし、盤が埋まるほど太鼓が足されていく。
window.AOBGM = (() => {
'use strict';
const CHORD = {
  F: { r: 41, a: [65, 69, 72] }, G: { r: 43, a: [67, 71, 74] }, Em: { r: 40, a: [64, 67, 71] }, Am: { r: 45, a: [64, 69, 72] }, C: { r: 48, a: [64, 67, 72] },
  Dm: { r: 38, a: [65, 69, 74] }, Bb: { r: 46, a: [65, 70, 74] }, Gm: { r: 43, a: [67, 70, 74] }, E: { r: 40, a: [64, 68, 71] },
};
// 1小節ごとに「音の高さ:長さ(コマ)」を並べる。0 は休み
const SONGS = {
  lantern: { bpm: 112, ch: 'C Em F G Am Em F G', drum: 1, mel: ['76:2 79:1 84:3 83:1 79:1', '79:2 76:1 71:3 74:1 76:1', '77:2 81:1 84:2 81:1 77:2', '79:3 74:1 79:4', '81:2 84:1 88:3 86:1 84:1', '83:2 79:1 76:3 79:1 83:1', '81:2 77:1 81:2 84:1 86:2', '83:2 86:2 91:3 0:1'] },
  trio: { bpm: 122, ch: 'F C Dm Bb F C Bb C', drum: 1, mel: ['77:1 0:1 77:1 81:1 84:2 0:2', '79:1 0:1 79:1 76:1 72:2 0:2', '74:1 0:1 74:1 77:1 81:2 0:2', '82:1 81:1 79:1 77:1 74:2 0:2', '77:1 81:1 84:1 89:3 88:1 86:1', '84:2 79:1 84:1 88:2 84:2', '86:1 82:1 86:1 89:2 86:1 82:2', '84:2 88:2 84:3 0:1'] },
  walk: { bpm: 100, ch: 'F Am Bb C F Am Bb C', mel: ['72:2 77:2 76:1 77:1 72:2', '69:2 76:2 74:1 76:1 72:2', '70:2 74:2 77:3 0:1', '79:2 76:1 74:1 72:4', '81:2 79:1 77:3 72:2', '76:2 74:1 72:3 69:2', '74:2 77:1 79:3 77:2', '76:2 74:2 72:3 0:1'] },
  garden: { bpm: 88, ch: 'C G Am Em F C F G', mel: ['76:3 79:1 84:4', '83:3 79:1 74:4', '81:3 76:1 72:4', '79:3 76:1 71:4', '77:2 81:2 84:4', '79:2 76:2 72:4', '77:2 79:1 81:3 79:2', '79:6 0:2'] },
  think: { bpm: 106, ch: 'Am Dm G C F Dm E Am', mel: ['69:1 72:1 76:2 75:1 76:1 72:2', '74:1 77:1 81:2 80:1 81:1 77:2', '79:1 74:1 71:2 74:1 79:1 83:2', '84:2 79:2 76:3 0:1', '81:1 77:1 72:2 77:1 81:1 84:2', '86:1 84:1 81:2 77:1 74:1 77:2', '76:1 80:1 83:2 86:1 83:1 80:2', '81:4 0:4'] },
  star: { bpm: 96, ch: 'F G Em Am Dm G C C', mel: ['81:3 84:1 89:4', '83:3 86:1 91:4', '88:2 86:1 83:1 79:4', '84:2 83:1 81:1 76:4', '77:2 81:2 86:3 84:1', '83:2 79:2 86:4', '84:3 79:1 76:2 79:2', '84:6 0:2'] },
  deep: { bpm: 80, ch: 'Dm Am Bb F Gm Dm Bb C', mel: ['74:3 77:1 81:4', '76:3 72:1 69:4', '74:2 77:2 82:4', '81:3 77:1 72:4', '79:2 82:2 86:4', '81:2 77:2 74:4', '77:2 74:2 70:4', '72:2 76:2 79:4'] },
  castle: { bpm: 110, ch: 'Am E F C Dm Am E E', mel: ['69:2 0:1 69:1 72:2 71:1 69:1', '68:2 0:1 68:1 71:2 76:2', '77:2 76:1 74:1 72:2 69:2', '67:2 72:2 76:3 0:1', '74:2 0:1 74:1 77:2 76:1 74:1', '72:2 0:1 72:1 76:2 81:2', '80:1 81:1 80:1 77:1 76:2 71:2', '68:2 71:2 76:3 0:1'] },
};
for (const k in SONGS) {
  const s = SONGS[k]; s.key = k; s.ch = s.ch.split(' '); s.len = s.ch.length * 8; s.e8 = 60 / s.bpm / 2; s.at = new Array(s.len).fill(null);
  s.mel.forEach((bar, b) => { let p = b * 8; for (const q of bar.split(' ')) { const [n, l] = q.split(':').map(Number); if (n) s.at[p] = [n, l]; p += l; } if (p !== b * 8 + 8) throw new Error('小節の長さが違う ' + k + ' ' + (b + 1)); });
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function pluck(b, m, t, dur, vol) {      // 木琴のような音（効果音の「コトッ」になじませる）
  for (const [k, v, d] of [[1, 1, dur], [3.93, 0.16, Math.min(dur, 0.12)]]) { const o = b.ctx.createOscillator(), g = b.ctx.createGain(); o.type = 'sine'; o.frequency.value = hz(m) * k; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0006, t + d); o.connect(g); g.connect(b.main); o.start(t); o.stop(t + d + 0.02); }
}
function hold(b, m, t, dur, vol) { const o = b.ctx.createOscillator(), g = b.ctx.createGain(); o.type = 'triangle'; o.frequency.value = hz(m); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol * 0.8, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(b.main); o.start(t); o.stop(t + dur + 0.02); }
function brush(b, t, dur, vol, freq) { const s = b.ctx.createBufferSource(), f = b.ctx.createBiquadFilter(), g = b.ctx.createGain(); s.buffer = b.buf; f.type = 'highpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + dur); s.connect(f); f.connect(g); g.connect(b.main); s.start(t); s.stop(t + dur + 0.02); }
function kick(b, t) { const o = b.ctx.createOscillator(), g = b.ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.1); g.gain.setValueAtTime(0.17, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13); o.connect(g); g.connect(b.main); o.start(t); o.stop(t + 0.15); }
function band(ctx) { const main = ctx.createGain(), buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; main.connect(ctx.destination); return { ctx, main, buf }; }
function part(b, s, i, t, drums) {
  const bar = Math.floor(i / 8), k = i % 8, ch = CHORD[s.ch[bar]], E = s.e8, m = s.at[i];
  if (m) pluck(b, m[0], t, Math.max(0.35, m[1] * E * 1.3), 0.13);
  if (k === 0) hold(b, ch.r, t, E * 3.6, 0.12); else if (k === 4) hold(b, ch.r + 7, t, E * 3.4, 0.09);
  pluck(b, ch.a[[0, 1, 2, 1][k % 4]] + (bar > 3 && k > 3 ? 12 : 0), t, E * 1.6, 0.035);
  if (drums > 0) { if (k % 2) brush(b, t, 0.03, 0.022, 7000); if (k === 0) kick(b, t); }
  if (drums > 1) { if (k === 4 || k === 5) kick(b, t); if (k === 2 || k === 6) brush(b, t, 0.09, 0.05, 1600); }
}
let ac = null, b = null, cur = 'lantern', step = 0, next = 0, timer = null, on = true, drums = 0, vol = 0.8;
function tick() {
  if (!ac || !b) return;
  try {
    if (document.hidden || !on) { next = 0; b.main.gain.setTargetAtTime(0, ac.currentTime, 0.06); return; }   // 画面を閉じている間とオフの時は鳴らさない
    if (ac.state !== 'running') return;
    const now = ac.currentTime, s = SONGS[cur]; if (next < now) next = now + 0.06;
    while (next < now + 0.3) { part(b, s, step, next, Math.max(drums, s.drum || 0)); step = (step + 1) % s.len; next += s.e8; }
    b.main.gain.setTargetAtTime(vol, now, 0.2);
  } catch (e) { /* 曲が鳴らせなくても遊べる */ }
}
return {
  SONGS, start(ctx) { if (!ctx || timer) return; try { ac = ctx; b = band(ctx); b.main.gain.value = 0; timer = setInterval(tick, 60); } catch (e) { b = null; } },
  set(k) { if (k !== cur) { cur = k; step = 0; if (ac) next = Math.max(next, ac.currentTime + 0.12); } },
  on(v) { on = !!v; tick(); }, drums(n) { drums = n; }, get state() { return { on, song: cur, step, running: !!timer, ctx: ac && ac.state, gain: b && b.main.gain.value }; },
  async render(k, dr = 2) { const s = SONGS[k], sr = 44100, oc = new OfflineAudioContext(1, Math.ceil(sr * (s.len * s.e8 + 0.6)), sr), q = band(oc); q.main.gain.value = vol; for (let i = 0; i < s.len; i++) part(q, s, i, 0.05 + i * s.e8, dr); const d = (await oc.startRendering()).getChannelData(0); let p = 0, e = 0; for (const v of d) { p = Math.max(p, Math.abs(v)); e += v * v; } return { song: k, sec: +(d.length / sr).toFixed(1), peak: +p.toFixed(3), rms: +Math.sqrt(e / d.length).toFixed(3) }; },
};
})();
