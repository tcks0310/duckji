/* =========================================================================
   덕지 황새 걷기 v2 — DUCKJI STORK WALK
   도립 진자(inverted pendulum) 균형 물리 + 4구간 덕지순례길 + 공식 아트 캐릭터 · 황새 다리
   - 물리·수치·칭호·저장 키·postMessage 브리지(1.0.0)는 v1 과 동일하다.
   - 캐릭터는 덕지 세계관 공식 아트(상체·신발)를 쓰고, 다리·배경·이펙트는 캔버스로 직접 그린다.
   ========================================================================= */
(() => {
'use strict';

/* ============================ utils ============================ */
const TAU = Math.PI * 2;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const mod = (a, n) => ((a % n) + n) % n;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const lerp = (a, b, t) => a + (b - a) * t;
function shade(hex, amt, toward) {           // hex 색을 toward 색 쪽으로 amt(0~1)만큼 섞는다
  const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const a = p(hex), b = p(toward || '#1a0826');
  return 'rgb(' + a.map((v, i) => Math.round(lerp(v, b[i], amt))).join(',') + ')';
}

/* ============================ data ============================ */
const DESIGN_H = 600;
const GROUND = 492;
const LIMIT = 48 * Math.PI / 180;      // 한계 각도 ±48°
const PX_PER_M = 110;                  // 바닥이 1m 에 흐르는 픽셀(디자인 좌표)
const FONT_D = 'DuckjiDisplay, Jua, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const FONT_S = 'DuckjiSans, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

const STAGES = [
  { name: '성수 순례길',   sub: 'SEONGSU TRAIL',           from: 0,   to: 30 },
  { name: '한강 철교',     sub: 'HAN RIVER BRIDGE',        from: 30,  to: 70 },
  { name: '천상계 구름길', sub: 'CELESTIAL CLOUD ROAD',    from: 70,  to: 120 },
  { name: '수호황룡의 전당', sub: 'GUARDIAN DRAGON HALL',   from: 120, to: Infinity }
];
const MILESTONES = [50, 100, 150];
const TITLES = [
  [150, '천상계 황새신'],
  [120, '황룡의 전당지기'],
  [90,  '균형의 달인'],
  [70,  '구름길 산책자'],
  [50,  '한강 철교 산책꾼'],
  [30,  '성수동 롱다리'],
  [10,  '성수동 삐약이'],
  [0,   '아기 황새']
];
function titleFor(d) { for (const [min, t] of TITLES) if (d >= min) return t; return '아기 황새'; }
function nextTitle(d) { for (let i = TITLES.length - 1; i >= 0; i--) if (TITLES[i][0] > d + 1e-9) return TITLES[i]; return null; }
function stageFor(d) { for (let i = STAGES.length - 1; i >= 0; i--) if (d >= STAGES[i].from) return i; return 0; }

/* 캐릭터: 물리 값(g·damp·torque·stride·noise)은 v1 과 동일.
   body/shoe 메타는 assets/sprites/*.webp 의 픽셀 좌표(hips = 다리가 붙는 자리, ankle = 신발 속 발목 자리). */
const CHARS = {
  duckji: {
    key: 'duckji', name: '덕지', hanja: '大吉', role: '밸런스형',
    portrait: 'assets/duckji.webp', body: 'assets/sprites/duckji-body.webp', shoe: 'assets/sprites/duckji-shoe.webp',
    bodyW: 380, bodyH: 432, hips: [[149.8, 385.6], [255.9, 420.2]], headX: 0.47,
    shoeW: 150, shoeH: 92, ankle: [62, 10], shoeRatio: 0.272,
    bw: 152, leg: ['#ffd85e', '#e9a92c', '#6e2f0c'], glow: 'rgba(255,90,70,',
    g: 6.8, damp: 1.0, torque: 7.0, stride: 1.0, noise: 1.0
  },
  ducksoon: {
    key: 'ducksoon', name: '덕순', hanja: '大利', role: '부드러운 복원력',
    portrait: 'assets/ducksoon.webp', body: 'assets/sprites/ducksoon-body.webp', shoe: 'assets/sprites/ducksoon-shoe.webp',
    bodyW: 380, bodyH: 403, hips: [[169.0, 385.2], [222.5, 385.2]], headX: 0.44,
    shoeW: 150, shoeH: 113, ankle: [70, 12], shoeRatio: 0.2,
    bw: 158, leg: ['#ffe07a', '#ebb042', '#6e2f0c'], glow: 'rgba(255,140,190,',
    g: 5.8, damp: 1.5, torque: 7.0, stride: 1.0, noise: 0.8
  },
  ducksuri: {
    key: 'ducksuri', name: '덕수리', hanja: '', role: '빠른 보폭·고수용',
    portrait: 'assets/ducksuri.webp', body: 'assets/sprites/ducksuri-body.webp', shoe: 'assets/sprites/ducksuri-shoe.webp',
    bodyW: 380, bodyH: 494, hips: [[170.4, 482.8], [278.5, 466.8]], headX: 0.55,
    shoeW: 150, shoeH: 74, ankle: [56, 10], shoeRatio: 0.31,
    bw: 156, leg: ['#ffd24a', '#dc9a1e', '#3a2408'], glow: 'rgba(255,214,98,',
    g: 8.2, damp: 0.7, torque: 6.6, stride: 1.35, noise: 1.2
  }
};

const LS_KEYS = { best: 'duckji_stork_best', plays: 'duckji_stork_plays', char: 'duckji_stork_char' };
const CONF_COLORS = ['#f5c542', '#ffe082', '#e6473a', '#ff8fd0', '#7fd8ff', '#fff8e7', '#c79bff'];

/* ============================ DOM ============================ */
const canvas = $('game');
const ctx = canvas.getContext('2d');
const el = {
  stageWrap: $('stageWrap'),
  hudDist: $('hudDist'), hudBest: $('hudBest'), hudStage: $('hudStage'), jbMe: $('jbMe'), jbBest: $('jbBest'),
  btnSound: $('btnSound'), soundLabel: $('soundLabel'), btnHowto: $('btnHowto'),
  windWarn: $('windWarn'), toast: $('toast'),
  titleScreen: $('titleScreen'), overScreen: $('overScreen'),
  btnStartTitle: $('btnStartTitle'), titleBest: $('titleBest'), titlePlays: $('titlePlays'), titleCharInfo: $('titleCharInfo'),
  overDist: $('overDist'), overRank: $('overRank'), overNew: $('overNew'), overBest: $('overBest'), overPlays: $('overPlays'),
  overStage: $('overStage'), overNext: $('overNext'), overImg: $('overImg'), titleHeroImg: $('titleHeroImg'),
  btnRetry: $('btnRetry'), btnChangeChar: $('btnChangeChar'), btnHowto2: $('btnHowto2'),
  controls: $('controls'), padLeft: $('padLeft'), padRight: $('padRight'),
  gaugeDot: $('gaugeDot'), hintLine: $('hintLine'),
  howtoModal: $('howtoModal'), howtoClose: $('howtoClose')
};
const charCards = Array.from(document.querySelectorAll('.char-card'));
const tabs = Array.from(document.querySelectorAll('.tab'));
const panes = Array.from(document.querySelectorAll('.pane'));
const segs = Array.from(document.querySelectorAll('.journey-bar .seg'));
const SEG_RANGE = [[0, 30], [30, 70], [70, 120], [120, 160]];

/* ============================ persistence ============================ */
let best = 0, plays = 0, charKey = 'duckji';
function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function loadSave() {
  const b = parseFloat(safeGet(LS_KEYS.best) || '');
  best = (isFinite(b) && b > 0) ? Math.round(b * 10) / 10 : 0;
  const p = parseInt(safeGet(LS_KEYS.plays) || '', 10);
  plays = (isFinite(p) && p > 0) ? p : 0;
  const c = safeGet(LS_KEYS.char);
  charKey = (c && CHARS[c]) ? c : 'duckji';
}
function syncTitleMeta() {
  el.titleBest.textContent = best.toFixed(1) + ' m';
  el.titlePlays.textContent = plays + '판';
  el.hudBest.textContent = 'BEST ' + best.toFixed(1) + ' m';
  el.titleCharInfo.textContent = CHARS[charKey].name + ' · ' + CHARS[charKey].role;
}

/* ============================ audio — 덕지 사운드 엔진 ============================
   전부 Web Audio API 실시간 합성(음원 파일 0개). 멜로디는 5음계 기반 오리지널 작곡이며 기존 곡을 인용하지 않는다.
   - 배경음악: 타이틀 + 4구간 테마(성수 순례길 · 한강 철교 · 천상계 구름길 · 수호황룡의 전당). 구간이 바뀌면 다음 박에서 전환.
     걸을수록 빨라지는 보폭에 맞춰 템포도 최대 +18% 까지 올라간다.
   - 효과음: 캐릭터 목소리(덕지·덕순 꽥 / 덕수리 끼약)와 캐릭터별 발소리, 돌풍 예고 풍경 소리·돌풍, 구간 징, 마일스톤 팡파르,
     최고 기록 돌파, 넘어짐(슬라이드 휘슬+쿵+용수철), 게임 오버 짧은 음악.
   - 버스: 음악 · 효과음 → 컴프레서 → 마스터. 종·패드·징은 합성 잔향(컨볼버)으로 보낸다. */
const AudioCtor = window.AudioContext || window.webkitAudioContext;
let ac = null, master = null, musicBus = null, sfxBus = null, verbIn = null, noiseBuf = null;
let soundOn = true;
let musicTimer = null, mNext = 0, mStep = 0, curSong = '', musicLevel = -1;

const NOTE_IDX = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function nm(s) { const m = /^([A-G][#b]?)(-?\d)$/.exec(s); return m ? 12 * (parseInt(m[2], 10) + 1) + NOTE_IDX[m[1]] : null; }
function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
/* 멜로디 표기: 토큰 하나 = 8분음표. "." 쉼표, "-" 앞 음 늘이기, "|" 마디 구분(무시) */
function seq(str) {
  const map = {}; let i = 0, last = null;
  for (const tk of str.trim().split(/\s+/)) {
    if (tk === '|') continue;
    if (tk === '-') { if (last) last.len += 2; }
    else if (tk === '.') last = null;
    else { last = { m: nm(tk), len: 2 }; map[i] = last; }
    i += 2;
  }
  return map;
}
const chordsOf = (arr) => arr.map((c) => c.split(' ').map(nm));

/* ---------- 곡 데이터 (8마디 × 16분음표 16칸) ---------- */
const SONGS = {
  title: {            // 덕지 테마 — C 장조 5음계, 느긋한 종소리
    bpm: 100, inst: 'bell', ratio: 2.0, leadVol: 0.15,
    lead: seq('G4 C5 E5 - D5 C5 D5 - | E5 G5 A5 - G5 E5 D5 - | C5 D5 E5 G5 A5 - G5 E5 | D5 - - - . . G4 - | G4 C5 E5 - D5 C5 D5 - | E5 G5 A5 - C6 A5 G5 - | A5 G5 E5 D5 C5 D5 E5 G5 | C5 - - - . . . .'),
    chords: chordsOf(['C3 E3 G3 D4', 'A2 C3 E3 G3', 'F2 A2 C3 E3', 'G2 B2 D3 A3', 'C3 E3 G3 D4', 'A2 C3 E3 G3', 'F2 A2 C3 E3', 'C3 E3 G3 C4']),
    roots: ['C2', 'A1', 'F1', 'G1', 'C2', 'A1', 'F1', 'C2'].map(nm),
    bass: 'R.......F.......', bassLen: 6, bassVol: 0.2, padVol: 0.05,
    arp: '0.1.2.1.0.1.2.3.', arpVol: 0.028,
    drums: { hat: '....o.......o...' }
  },
  stage0: {           // 성수 순례길 — 통통 튀는 밤거리 (C)
    bpm: 126, inst: 'pluck', leadVol: 0.2,
    lead: seq('C5 . E5 G5 . E5 G5 A5 | G5 . E5 . D5 E5 C5 . | A4 . C5 D5 . C5 D5 E5 | D5 . . G4 A4 C5 D5 . | C5 . E5 G5 . E5 G5 A5 | C6 . A5 . G5 A5 G5 E5 | D5 E5 G5 . E5 D5 C5 A4 | C5 . . . G4 . . .'),
    chords: chordsOf(['C3 E3 G3', 'A2 C3 E3', 'F2 A2 C3', 'G2 B2 D3', 'C3 E3 G3', 'A2 C3 E3', 'G2 B2 D3', 'C3 E3 G3']),
    roots: ['C2', 'A1', 'F1', 'G1', 'C2', 'A1', 'G1', 'C2'].map(nm),
    bass: 'R..R..O.R..F..O.', bassLen: 2, bassVol: 0.24, padVol: 0.03,
    drums: { kick: 'x.....x.x.......', clap: '....x.......x...', hat: 'x.o.x.o.x.o.x.o.' },
    fill: { kick: 'x.....x.x.x.x.x.', clap: '....x.......x.xx', hat: 'x.o.x.o.x.o.xxxx' }
  },
  stage1: {           // 한강 철교 — 달빛 종소리 (D)
    bpm: 118, inst: 'bell', ratio: 3.5, leadVol: 0.15,
    lead: seq('F#5 - - A5 - - B5 - | A5 - F#5 - E5 - - - | D5 - E5 - F#5 A5 - - | E5 - - - - - . . | F#5 - - A5 - - D6 - | B5 - A5 - F#5 - - - | E5 F#5 A5 - B5 A5 F#5 E5 | D5 - - - - - . .'),
    chords: chordsOf(['D3 F#3 A3 E4', 'B2 D3 F#3 A3', 'G2 B2 D3 F#3', 'A2 E3 A3 C#4', 'D3 F#3 A3 E4', 'B2 D3 F#3 A3', 'G2 B2 D3 F#3', 'D3 F#3 A3 D4']),
    roots: ['D2', 'B1', 'G1', 'A1', 'D2', 'B1', 'G1', 'D2'].map(nm),
    bass: 'R.......F...O...', bassLen: 4, bassVol: 0.2, padVol: 0.05,
    arp: '0123012301230123', arpVol: 0.03,
    drums: { kick: 'x.........x.....', wood: '....x.......x...', hat: 'o.o.o.o.o.o.o.o.' }
  },
  stage2: {           // 천상계 구름길 — 반짝이는 종과 신스 (F)
    bpm: 132, inst: 'bell', ratio: 3.5, leadVol: 0.16,
    lead: seq('A5 . C6 . D6 C6 A5 . | G5 . A5 C6 D6 . C6 . | F5 . G5 A5 C6 . D6 F6 | D6 - - - C6 . A5 . | A5 . C6 . D6 C6 A5 . | F6 . D6 . C6 D6 C6 A5 | G5 A5 C6 . A5 G5 F5 D5 | F5 - - - . . . .'),
    chords: chordsOf(['F3 A3 C4 G4', 'D3 F3 A3 C4', 'Bb2 D3 F3 C4', 'C3 E3 G3 D4', 'F3 A3 C4 G4', 'D3 F3 A3 C4', 'C3 E3 G3 D4', 'F3 A3 C4 F4']),
    roots: ['F1', 'D2', 'Bb1', 'C2', 'F1', 'D2', 'C2', 'F1'].map(nm),
    bass: 'R...R...F...O...', bassLen: 3, bassVol: 0.18, padVol: 0.05,
    arp: '0213021302130213', arpVol: 0.032, arpUp: 24,
    drums: { kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x...' }
  },
  stage3: {           // 수호황룡의 전당 — 북·징·가야금 느낌의 축제 (A 단조 5음계)
    bpm: 140, inst: 'gaya', leadVol: 0.19,
    lead: seq('A4 . C5 D5 E5 . G5 E5 | D5 . E5 D5 C5 . A4 . | A4 . C5 D5 E5 . A5 G5 | E5 - - - D5 . E5 . | G5 . A5 . G5 E5 D5 . | E5 . G5 . E5 D5 C5 . | D5 E5 G5 A5 C6 A5 G5 E5 | A5 - - - . . . .'),
    chords: chordsOf(['A2 E3 A3 C4', 'G2 D3 G3 B3', 'A2 E3 A3 C4', 'G2 D3 G3 B3', 'F2 C3 F3 A3', 'G2 D3 G3 B3', 'A2 E3 A3 C4', 'A2 E3 A3 E4']),
    roots: ['A1', 'G1', 'A1', 'G1', 'F1', 'G1', 'A1', 'A1'].map(nm),
    bass: 'R.....R.R.....O.', bassLen: 2, bassVol: 0.2, bassSaw: true, padVol: 0.035,
    drums: { buk: 'X.....x.x.....x.', tak: '....x..x....x.xo' },
    fill: { buk: 'X..x..x.x.x.xxxx', tak: '....x..x....x.xx' },
    gong: [0, 4], swell: [7, 8]
  }
};
const DRUM_VOL = { kick: 0.5, clap: 0.22, hat: 0.07, wood: 0.16, buk: 0.55, tak: 0.22 };
const STAGE_KEYS = [['C5', 'E5', 'G5', 'C6'], ['D5', 'F#5', 'A5', 'D6'], ['F5', 'A5', 'C6', 'F6'], ['A4', 'C5', 'E5', 'A5']].map((a) => a.map(nm));

/* ---------- 기본 노드 ---------- */
function O(type, f, t) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; }
function G(v) { const g = ac.createGain(); g.gain.value = v == null ? 1 : v; return g; }
function F(type, f, q) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; }
function P(p) { if (!ac.createStereoPanner) return G(1); const s = ac.createStereoPanner(); s.pan.value = p || 0; return s; }
function run(o, t, end) { o.start(t); o.stop(end + 0.05); }
function noiseSrc(t, dur) { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.start(t, Math.random() * 1.2, dur + 0.05); return s; }
function send(node, bus, rv) { node.connect(bus); if (rv) { const s = G(rv); node.connect(s); s.connect(verbIn); } }
function envAD(g, t, a, peak, end) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
}
const jit = (v) => v * (0.88 + Math.random() * 0.24);

/* ---------- 악기 ---------- */
function iPluck(t, m, dur, vel, bus) {
  const f = hz(m), end = t + Math.max(0.12, dur) + 0.25;
  const o1 = O('triangle', f, t), o2 = O('square', f * 1.004, t), g2 = G(0.16);
  const lp = F('lowpass', 5200, 3);
  lp.frequency.setValueAtTime(5200, t); lp.frequency.exponentialRampToValueAtTime(1000, t + 0.2);
  const g = G(0);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.006);
  g.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.14); g.gain.exponentialRampToValueAtTime(0.0001, end);
  o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); send(g, bus || musicBus, 0.16);
  run(o1, t, end); run(o2, t, end);
}
function iBell(t, m, dur, vel, bus, ratio, rv) {
  const f = hz(m), end = t + Math.max(0.9, dur * 1.6);
  const c = O('sine', f, t), mo = O('sine', f * (ratio || 3.5), t), mg = G(0);
  mg.gain.setValueAtTime(f * 2.0, t); mg.gain.exponentialRampToValueAtTime(f * 0.06, t + 0.7);
  mo.connect(mg); mg.connect(c.frequency);
  const g = G(0); envAD(g, t, 0.004, vel, end);
  c.connect(g); send(g, bus || musicBus, rv == null ? 0.4 : rv);
  run(c, t, end); run(mo, t, end);
}
function iPad(t, ms, dur, vel) {
  const end = t + dur + 0.5, lp = F('lowpass', 1500, 0.6), g = G(0);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.35);
  g.gain.setValueAtTime(vel, t + Math.max(0.4, dur)); g.gain.exponentialRampToValueAtTime(0.0001, end);
  for (const m of ms) for (const d of [-7, 7]) { const o = O('sawtooth', hz(m), t); o.detune.value = d; o.connect(lp); run(o, t, end); }
  lp.connect(g); send(g, musicBus, 0.45);
}
function iBass(t, m, dur, vel, saw) {
  const f = hz(m), end = t + dur + 0.08;
  const o = O(saw ? 'sawtooth' : 'triangle', f, t), s = O('sine', f, t), lp = F('lowpass', saw ? 520 : 900, 1), g = G(0);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.008);
  g.gain.exponentialRampToValueAtTime(vel * 0.5, t + Math.min(dur, 0.2) + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, end);
  o.connect(lp); s.connect(lp); lp.connect(g); send(g, musicBus, 0);
  run(o, t, end); run(s, t, end);
}
function iGaya(t, m, dur, vel) {      // 현을 뜯는 소리 + 꺾는 음 + 떠는 소리(농현 느낌)
  const f = hz(m), end = t + Math.max(0.3, dur) + 0.35;
  const o = O('sawtooth', f, t), o2 = O('triangle', f * 2, t), g2 = G(0.22);
  o.detune.setValueAtTime(70, t); o.detune.linearRampToValueAtTime(0, t + 0.07);
  const lfo = O('sine', 5.6, t), lg = G(0);
  lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + 0.16); lg.gain.linearRampToValueAtTime(20, t + 0.42);
  lfo.connect(lg); lg.connect(o.detune); lg.connect(o2.detune);
  const lp = F('lowpass', 3800, 6);
  lp.frequency.setValueAtTime(3800, t); lp.frequency.exponentialRampToValueAtTime(760, t + 0.3);
  const g = G(0);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.004);
  g.gain.exponentialRampToValueAtTime(vel * 0.32, t + 0.24); g.gain.exponentialRampToValueAtTime(0.0001, end);
  o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); send(g, musicBus, 0.25);
  run(o, t, end); run(o2, t, end); run(lfo, t, end);
}
function iBrass(t, m, dur, vel, bus) {
  const f = hz(m), end = t + dur + 0.14, lp = F('lowpass', 600, 1.2), g = G(0);
  lp.frequency.setValueAtTime(600, t); lp.frequency.exponentialRampToValueAtTime(3000, t + 0.04); lp.frequency.exponentialRampToValueAtTime(1700, t + 0.2);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.02);
  g.gain.setValueAtTime(vel, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, end);
  for (const d of [-8, 8]) { const o = O('sawtooth', f, t); o.detune.value = d; o.connect(lp); run(o, t, end); }
  lp.connect(g); send(g, bus || sfxBus, 0.25);
}
/* 타악기 */
function dNoise(t, v, type, f, q, dur, bus, rv) {
  const s = noiseSrc(t, dur), b = F(type, f, q), g = G(0);
  g.gain.setValueAtTime(Math.max(0.0002, v), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b); b.connect(g); send(g, bus || musicBus, rv || 0);
}
function dKick(t, v, bus) {
  const o = O('sine', 160, t), g = G(0);
  o.frequency.exponentialRampToValueAtTime(46, t + 0.13); envAD(g, t, 0.003, v, t + 0.32);
  o.connect(g); send(g, bus || musicBus, 0); run(o, t, t + 0.32);
}
function dClap(t, v) {
  for (const k of [0, 0.011, 0.022]) dNoise(t + k, v * 0.8, 'bandpass', 1500, 0.9, 0.03);
  dNoise(t + 0.03, v * 0.6, 'bandpass', 1300, 0.8, 0.16, musicBus, 0.25);
}
function dHat(t, v, open) { dNoise(t, v, 'highpass', 7200, 0.7, open ? 0.2 : 0.04); }
function dWood(t, v, f, bus) {
  const o = O('sine', f || 1150, t), g = G(0);
  envAD(g, t, 0.002, v, t + 0.07); o.connect(g); send(g, bus || musicBus, 0.1); run(o, t, t + 0.07);
  dNoise(t, v * 0.35, 'bandpass', 2600, 3, 0.025, bus || musicBus);
}
function dBuk(t, v, bus) {
  const o = O('sine', 100, t), g = G(0);
  o.frequency.exponentialRampToValueAtTime(52, t + 0.3); envAD(g, t, 0.004, v, t + 0.6);
  o.connect(g); send(g, bus || musicBus, 0.12); run(o, t, t + 0.6);
  dNoise(t, v * 0.45, 'lowpass', 350, 0.7, 0.1, bus || musicBus);
}
function dTak(t, v) {
  const o = O('triangle', 420, t), g = G(0);
  o.frequency.exponentialRampToValueAtTime(260, t + 0.05); envAD(g, t, 0.002, v, t + 0.1);
  o.connect(g); send(g, musicBus, 0.1); run(o, t, t + 0.1);
  dNoise(t, v * 0.55, 'bandpass', 3200, 2, 0.04);
}
function dGong(t, v, base, bus) {
  const R = [1, 1.48, 2.11, 2.63, 3.27, 4.12], A = [1, 0.6, 0.45, 0.3, 0.22, 0.15];
  R.forEach((r, i) => {
    const o = O('sine', base * r, t), g = G(0), end = t + 3.6 - i * 0.35;
    o.frequency.linearRampToValueAtTime(base * r * 0.995, end);
    envAD(g, t, 0.01, v * A[i], end); o.connect(g); send(g, bus || musicBus, 0.5); run(o, t, end);
  });
  dNoise(t, v * 0.4, 'bandpass', base * 6, 1.5, 0.25, bus || musicBus, 0.3);
}
function dCymbal(t, v, swell, bus) {
  const dur = swell ? 0.95 : 1.4, s = noiseSrc(t, dur), hp = F('highpass', 5500, 0.7), g = G(0);
  if (swell) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95); }
  else { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  s.connect(hp); hp.connect(g); send(g, bus || musicBus, 0.3);
}
/* 목소리 */
function vQuack(t, base, vel) {
  const o = O('sawtooth', base * 0.92, t), g = G(0);
  o.frequency.linearRampToValueAtTime(base, t + 0.025); o.frequency.exponentialRampToValueAtTime(base * 0.7, t + 0.14);
  const f1 = F('bandpass', 1100, 1.6), f2 = F('bandpass', 2500, 3), g2 = G(0.5);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
  o.connect(f1); o.connect(f2); f2.connect(g2); f1.connect(g); g2.connect(g); send(g, sfxBus, 0.12);
  run(o, t, t + 0.17);
}
function vScreech(t, vel) {
  const o = O('sawtooth', 1350, t), g = G(0), lfo = O('sine', 28, t), lg = G(40);
  o.frequency.linearRampToValueAtTime(1650, t + 0.05); o.frequency.exponentialRampToValueAtTime(1050, t + 0.24);
  lfo.connect(lg); lg.connect(o.frequency);
  const f1 = F('bandpass', 2400, 2.2);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
  o.connect(f1); f1.connect(g); send(g, sfxBus, 0.15); run(o, t, t + 0.26); run(lfo, t, t + 0.26);
}
function charVoice(key, t, vel) {
  vel = vel || 0.2;
  if (key === 'ducksuri') vScreech(t, vel * 0.8);
  else if (key === 'ducksoon') { vQuack(t, 760, vel * 0.85); vQuack(t + 0.15, 820, vel * 0.7); }
  else { vQuack(t, 540, vel); vQuack(t + 0.16, 500, vel * 0.8); }
}

/* ---------- 엔진 ---------- */
function makeReverb() {
  const len = Math.floor(ac.sampleRate * 2.3), buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const cv = ac.createConvolver(); cv.buffer = buf; return cv;
}
function ensureAudio() {
  if (!AudioCtor) return false;
  try {
    if (!ac) {
      ac = new AudioCtor();
      noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 2), ac.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
      master = G(soundOn ? 0.85 : 0);
      comp.connect(master); master.connect(ac.destination);
      musicBus = G(0.36); musicBus.connect(comp);
      sfxBus = G(0.9); sfxBus.connect(comp);
      const verb = makeReverb(), verbOut = G(0.32);
      verbIn = G(1); verbIn.connect(verb); verb.connect(verbOut); verbOut.connect(comp);
      mNext = ac.currentTime + 0.1; mStep = 0; curSong = '';
      musicTimer = setInterval(musicTick, 25);
    }
    if (ac.state === 'suspended' && soundOn && !document.hidden) ac.resume();
    return true;
  } catch (err) { ac = null; return false; }
}
function updateSoundUi() {
  el.btnSound.classList.toggle('off', !soundOn);
  el.soundLabel.textContent = soundOn ? '사운드 ON' : '사운드 OFF';
  el.btnSound.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
}
function setSound(on) {
  soundOn = on;
  updateSoundUi();
  if (on) ensureAudio();
  if (master && ac) {
    try { master.gain.setTargetAtTime(soundOn ? 0.85 : 0, ac.currentTime, 0.03); } catch (e) {}
  }
}
function sfxReady() { return !!(ac && soundOn && ac.state === 'running'); }
function wantSong() { return (state === 'playing' || state === 'falling') ? 'stage' + stageIdx : 'title'; }
function stepDur(S) {
  const boost = state === 'playing' ? 1 + Math.min(dist, 150) * 0.0012 : 1;
  return 60 / (S.bpm * boost) / 4;
}
function musicTick() {
  if (!ac || ac.state !== 'running') return;
  // 상황별 음악 음량: 게임 방법 창·게임 오버·타이틀에서는 살짝 줄인다
  const lv = (state === 'over' ? 0.6 : (state === 'title' ? 0.85 : 1)) * (howtoOpen ? 0.45 : 1);
  if (lv !== musicLevel) { musicLevel = lv; try { musicBus.gain.setTargetAtTime(0.36 * lv, ac.currentTime, 0.2); } catch (e) {} }
  if (mNext < ac.currentTime - 0.3) mNext = ac.currentTime + 0.05;   // 멈췄다 돌아오면 박자를 다시 잡는다
  const ahead = ac.currentTime + 0.18;
  let guard = 0;
  while (mNext < ahead && guard++ < 32) {
    const w = wantSong();
    if (w !== curSong && mStep % 4 === 0) { curSong = w; mStep = 0; }
    const S = SONGS[curSong] || SONGS.title;
    playStep(S, mStep % 128, mNext);
    mNext += stepDur(S); mStep++;
  }
}
function playStep(S, i, t) {
  if (!soundOn) return;
  const bar = Math.floor(i / 16), s = i % 16, sd = stepDur(S), ch = S.chords[bar];
  // 멜로디
  const n = S.lead[i];
  if (n) {
    const dur = n.len * sd, v = jit(S.leadVol);
    if (S.inst === 'pluck') iPluck(t, n.m, dur, v);
    else if (S.inst === 'gaya') iGaya(t, n.m, dur, v);
    else iBell(t, n.m, dur, v, musicBus, S.ratio);
  }
  // 패드 · 베이스 · 아르페지오
  if (s === 0 && S.padVol) iPad(t, ch, 16 * sd * 0.98, S.padVol);
  const b = S.bass[s];
  if (b && b !== '.') {
    const r = S.roots[bar] + (b === 'O' ? 12 : b === 'F' ? 7 : 0);
    iBass(t, r, S.bassLen * sd, jit(S.bassVol), S.bassSaw);
  }
  if (S.arp && S.arp[s] !== '.') {
    const idx = parseInt(S.arp[s], 10) % ch.length;
    iBell(t, ch[idx] + (S.arpUp || 12), sd * 2, jit(S.arpVol), musicBus, 2.0, 0.5);
  }
  // 타악기
  const pat = (bar === 7 && S.fill) ? S.fill : S.drums;
  for (const k in pat) {
    const c = pat[k][s];
    if (!c || c === '.') continue;
    const v = DRUM_VOL[k] * (c === 'X' ? 1.3 : c === 'o' ? 0.5 : 1) * (0.9 + Math.random() * 0.2);
    if (k === 'kick') dKick(t, v); else if (k === 'clap') dClap(t, v); else if (k === 'hat') dHat(t, v);
    else if (k === 'wood') dWood(t, v, s % 8 === 4 ? 1150 : 1350); else if (k === 'buk') dBuk(t, v); else if (k === 'tak') dTak(t, v);
  }
  if (S.gong && s === 0 && S.gong.indexOf(bar) >= 0) dGong(t, 0.16, 82);
  if (S.swell && bar === S.swell[0] && s === S.swell[1]) dCymbal(t, 0.14, true);
}

/* ---------- 효과음 ---------- */
function now() { return ac.currentTime + 0.01; }
function sndClick() {
  ensureAudio(); if (!sfxReady()) return;
  const t = now(), o = O('sine', 900, t), g = G(0);
  o.frequency.exponentialRampToValueAtTime(620, t + 0.05); envAD(g, t, 0.003, 0.08, t + 0.07);
  o.connect(g); send(g, sfxBus, 0); run(o, t, t + 0.07);
}
function sndSelect(key) { ensureAudio(); if (!sfxReady()) return; charVoice(key || charKey, now(), 0.2); }
function sndStart() {
  ensureAudio(); if (!sfxReady()) return;
  const t = now();
  charVoice(charKey, t, 0.18);
  ['C5', 'E5', 'G5', 'C6'].forEach((s, i) => iPluck(t + 0.22 + i * 0.07, nm(s), 0.12, 0.16, sfxBus));
  dKick(t + 0.5, 0.4, sfxBus); dCymbal(t + 0.5, 0.08, false, sfxBus);
}
function sndStep(i) {
  if (!sfxReady()) return;
  const t = now(), alt = i % 2;
  if (charKey === 'ducksuri') {               // 묵직한 운동화 쿵
    const o = O('sine', alt ? 125 : 110, t), g = G(0);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.09); envAD(g, t, 0.003, 0.3, t + 0.13);
    o.connect(g); send(g, sfxBus, 0); run(o, t, t + 0.13);
    dNoise(t, 0.08, 'lowpass', 600, 0.7, 0.06, sfxBus);
  } else if (charKey === 'ducksoon') {        // 사뿐한 또각
    dWood(t, 0.13, alt ? 1500 : 1700, sfxBus);
    const o = O('sine', 180, t), g = G(0);
    o.frequency.exponentialRampToValueAtTime(80, t + 0.06); envAD(g, t, 0.003, 0.1, t + 0.08);
    o.connect(g); send(g, sfxBus, 0); run(o, t, t + 0.08);
  } else {                                    // 덕지: 통통 + 운동화 끽
    const o = O('sine', alt ? 170 : 150, t), g = G(0);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.07); envAD(g, t, 0.003, 0.2, t + 0.1);
    o.connect(g); send(g, sfxBus, 0); run(o, t, t + 0.1);
    dWood(t, 0.07, alt ? 1250 : 1100, sfxBus);
    if (alt) { const q = O('sine', 1900, t + 0.01), qg = G(0); q.frequency.exponentialRampToValueAtTime(2500, t + 0.06); envAD(qg, t + 0.01, 0.005, 0.025, t + 0.07); q.connect(qg); send(qg, sfxBus, 0); run(q, t + 0.01, t + 0.07); }
  }
}
function sndWarn(level) {
  if (!sfxReady()) return;
  const t = now(), o = O('triangle', 880 + level * 520, t), g = G(0);
  envAD(g, t, 0.004, 0.05 + level * 0.03, t + 0.07);
  o.connect(g); send(g, sfxBus, 0); run(o, t, t + 0.07);
  if (level > 0.5) { const o2 = O('square', 440 + level * 260, t), g2 = G(0); envAD(g2, t, 0.004, 0.02, t + 0.06); o2.connect(g2); send(g2, sfxBus, 0); run(o2, t, t + 0.06); }
}
function sndGustWarn(dir) {        // 풍경 소리 — 바람이 미는 쪽에서 들린다
  if (!sfxReady()) return;
  const t = now(), pan = P(dir * 0.7); pan.connect(sfxBus);
  ['E7', 'C7', 'A6'].forEach((s, i) => iBell(t + i * 0.09, nm(s), 0.3, 0.07, pan, 3.5, 0.5));
}
function sndGust(dir) {
  if (!sfxReady()) return;
  const t = now(), s = noiseSrc(t, 0.9), bp = F('bandpass', 300, 1.2), g = G(0), pan = P(-dir * 0.8);
  bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(1600, t + 0.35); bp.frequency.exponentialRampToValueAtTime(500, t + 0.85);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.26, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.88);
  if (pan.pan) pan.pan.linearRampToValueAtTime(dir * 0.8, t + 0.8);
  s.connect(bp); bp.connect(g); g.connect(pan); pan.connect(sfxBus);
}
function sndStage(ns) {
  if (!sfxReady()) return;
  const t = now(), key = STAGE_KEYS[ns || 0];
  dGong(t, 0.2, [98, 110, 131, 87][ns || 0], sfxBus);
  key.forEach((m, i) => iBell(t + 0.08 + i * 0.08, m, 0.4, 0.11, sfxBus, 3.5, 0.4));
}
function sndBest() {
  if (!sfxReady()) return;
  const t = now();
  ['G5', 'A5', 'C6', 'D6', 'E6', 'G6'].forEach((s, i) => iBell(t + i * 0.055, nm(s), 0.25, 0.1, sfxBus, 3.5, 0.4));
  dNoise(t + 0.1, 0.05, 'highpass', 8000, 0.7, 0.5, sfxBus, 0.4);
}
function sndFanfare() {
  if (!sfxReady()) return;
  const t = now(), key = STAGE_KEYS[stageIdx] || STAGE_KEYS[0];
  [0, 0.06, 0.12, 0.2, 0.26, 0.3].forEach((k, i) => dBuk(t + k, 0.25 + i * 0.05, sfxBus));
  const hits = [[0.34, 0.1], [0.46, 0.1], [0.58, 0.1], [0.74, 0.55]];
  hits.forEach(([k, d]) => key.forEach((m, j) => iBrass(t + k, m - (j === 0 ? 12 : 0), d, 0.07, sfxBus)));
  dCymbal(t + 0.74, 0.16, false, sfxBus);
  iBell(t + 0.74, key[3] + 12, 0.6, 0.08, sfxBus, 3.5, 0.5);
}
function sndCrash() {
  if (!sfxReady()) return;
  const t = now();
  const w = O('sine', 1500, t), wg = G(0), lfo = O('sine', 7, t), lg = G(25);   // 슬라이드 휘슬
  w.frequency.exponentialRampToValueAtTime(280, t + 0.55); lfo.connect(lg); lg.connect(w.detune);
  envAD(wg, t, 0.02, 0.11, t + 0.6); w.connect(wg); send(wg, sfxBus, 0.15); run(w, t, t + 0.6); run(lfo, t, t + 0.6);
  dBuk(t + 0.55, 0.55, sfxBus); dNoise(t + 0.55, 0.25, 'lowpass', 900, 0.7, 0.25, sfxBus);   // 쿵
  dCymbal(t + 0.56, 0.08, false, sfxBus);
  const b = O('sine', 220, t + 0.68), bg = G(0);                                          // 용수철 뾰잉
  b.frequency.linearRampToValueAtTime(340, t + 0.74); b.frequency.linearRampToValueAtTime(190, t + 0.82); b.frequency.linearRampToValueAtTime(300, t + 0.9); b.frequency.linearRampToValueAtTime(210, t + 1.0);
  envAD(bg, t + 0.68, 0.01, 0.1, t + 1.05); b.connect(bg); send(bg, sfxBus, 0.1); run(b, t + 0.68, t + 1.05);
}
function sndOver(isNew) {
  if (!sfxReady()) return;
  const t = now() + 0.1;
  if (isNew) {
    ['C5', 'E5', 'G5', 'C6'].forEach((s, i) => iBrass(t + i * 0.11, nm(s), i === 3 ? 0.6 : 0.09, 0.08, sfxBus));
    ['E6', 'G6', 'C7'].forEach((s, i) => iBell(t + 0.33 + i * 0.07, nm(s), 0.5, 0.09, sfxBus, 3.5, 0.5));
    dCymbal(t + 0.33, 0.12, false, sfxBus); charVoice(charKey, t + 0.9, 0.16);
  } else {
    ['E5', 'D5', 'C5', 'A4'].forEach((s, i) => iPluck(t + i * 0.16, nm(s), 0.14, 0.15, sfxBus));
    const o = O('triangle', hz(nm('G4')), t + 0.7), g = G(0), lfo = O('sine', 6, t + 0.7), lg = G(30);
    lfo.connect(lg); lg.connect(o.detune); envAD(g, t + 0.7, 0.02, 0.14, t + 1.5);
    o.connect(g); send(g, sfxBus, 0.25); run(o, t + 0.7, t + 1.5); run(lfo, t + 0.7, t + 1.5);
  }
}
document.addEventListener('visibilitychange', () => {   // 탭이 숨으면 소리도 쉰다
  if (!ac) return;
  try { if (document.hidden) ac.suspend(); else if (soundOn) ac.resume(); } catch (e) {}
});

/* ============================ images ============================ */
function loadImg(src) { const im = new Image(); im.decoding = 'async'; im.src = src; return im; }
function ready(im) { return !!(im && im.complete && im.naturalWidth > 0); }
const IMG = { body: {}, shoe: {}, shoeBack: {} };
for (const k in CHARS) {
  IMG.body[k] = loadImg(CHARS[k].body);
  const s = loadImg(CHARS[k].shoe);
  IMG.shoe[k] = s;
  s.addEventListener('load', () => { IMG.shoeBack[k] = tintCopy(s, 'rgba(26,8,38,.34)'); });
}
IMG.crown = loadImg('assets/duckcrown.webp');
IMG.dragon = loadImg('assets/duckyong.webp');
/* 뒤쪽 다리 신발: 원본 위에 어두운 색을 source-atop 으로 덮은 사본 */
function tintCopy(im, color) {
  try {
    const c = document.createElement('canvas');
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    return c;
  } catch (e) { return null; }
}

/* ============================ canvas sizing ============================ */
let CW = 0, CH = 0, DPR = 1, SW = 1, W = 1000;
function resize() {
  const r = canvas.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  CW = r.width; CH = r.height;
  canvas.width = Math.round(CW * DPR);
  canvas.height = Math.round(CH * DPR);
  SW = CH / DESIGN_H;
  W = CW / SW;
}

/* ============================ state ============================ */
const PHYS_H = 1 / 120;
let state = 'title';        // title | playing | falling | over
let dist = 0, theta = 0, omega = 0, playTime = 0, stepPhase = 0, lastStepIdx = 0;
let bgDist = 0, titleT = 0, physAcc = 0;
let gustNextAt = 1e9, gustDir = 1, gustMag = 0, gustUntil = 0;
let miIdx = 0, stageIdx = 0, stageFlash = 0, shake = 0, hallTimer = 0;
let fallT = 0, fallDir = 1, overShown = false, overT = 0;
let finalDist = 0, newRecord = false, warnNextAt = 0, bestAtStart = 0, passedBest = false;
let howtoOpen = false;
let keyLeft = false, keyRight = false;
let latchL = 0, latchR = 0;   // 짧은 톡(pointerdown→up이 한 프레임 안에 끝나는 경우)도 최소 60ms 입력으로 인정
const padPointers = { left: new Set(), right: new Set() };
const canvasPointers = new Map();
let toastTimer = null;

function cur() { return CHARS[charKey]; }
function heldLeft() {
  if (keyLeft || padPointers.left.size > 0 || performance.now() < latchL) return true;
  for (const s of canvasPointers.values()) if (s === 'left') return true;
  return false;
}
function heldRight() {
  if (keyRight || padPointers.right.size > 0 || performance.now() < latchR) return true;
  for (const s of canvasPointers.values()) if (s === 'right') return true;
  return false;
}
function clearInputs() {
  keyLeft = false; keyRight = false;
  padPointers.left.clear(); padPointers.right.clear(); canvasPointers.clear();
  el.padLeft.classList.remove('held'); el.padRight.classList.remove('held');
}

/* ============================ particles / waves ============================ */
const parts = [];
const waves = [];
function addParticle(p) { if (parts.length > 340) parts.splice(0, parts.length - 340); parts.push(p); }
function spawnDust(x, y, n) {
  n = n || 2;
  for (let i = 0; i < n; i++) addParticle({ type: 'dust', x: x + (Math.random() - .5) * 26, y: y - 2, vx: (Math.random() - .5) * 40, vy: -12 - Math.random() * 28, life: .42 + Math.random() * .22, max: .64, size: 4 + Math.random() * 5 });
}
function spawnConfetti(n, x0, y0, spread) {
  for (let i = 0; i < n; i++) addParticle({
    type: 'confetti', x: (x0 == null ? Math.random() * W : x0 + (Math.random() - .5) * 30), y: (y0 == null ? -10 - Math.random() * 80 : y0),
    vx: (Math.random() - .5) * (spread == null ? 40 : spread), vy: 45 + Math.random() * 75, life: 5.5, max: 5.5,
    size: 4 + Math.random() * 5, color: CONF_COLORS[Math.floor(Math.random() * CONF_COLORS.length)],
    rot: Math.random() * TAU, vr: (Math.random() - .5) * 9, sway: Math.random() * TAU
  });
}
function spawnFirework(x, y, n) {
  const cols = ['#ffe082', '#ff8fd0', '#7fd8ff', '#f5c542', '#fff8e7', '#ff9c6b'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = 60 + Math.random() * 160;
    addParticle({ type: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: .7 + Math.random() * .45, max: 1.15, size: 2.2 + Math.random() * 2.4, color: cols[Math.floor(Math.random() * cols.length)], grav: 105 });
  }
}
function updateParticles(dt, frozen) {
  if (frozen) return;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt;
    if (p.life <= 0 || p.y > 640) { parts.splice(i, 1); continue; }
    if (p.type === 'confetti') { p.x += (p.vx + Math.sin(p.life * 3 + p.sway) * 34) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
    else if (p.type === 'spark') { p.vy += (p.grav || 95) * dt; p.vx *= (1 - 1.5 * dt); p.vy *= (1 - 1.1 * dt); p.x += p.vx * dt; p.y += p.vy * dt; }
    else if (p.type === 'dust') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 22 * dt; }
  }
}

/* ============================ overlays / toasts ============================ */
function showOverlay(node) { node.classList.add('show'); }
function hideOverlay(node) { node.classList.remove('show'); }
function showToast(main, sub, cls, dur) {
  el.toast.className = 'toast ' + (cls || '');
  el.toast.innerHTML = '';
  const m = document.createElement('div'); m.className = 'toast-main'; m.textContent = main; el.toast.appendChild(m);
  if (sub) { const s = document.createElement('div'); s.className = 'toast-sub'; s.textContent = sub; el.toast.appendChild(s); }
  void el.toast.offsetWidth;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), dur || 2200);
}
function updateStageHud(i) { el.hudStage.textContent = (i + 1) + '구간 · ' + STAGES[i].name; }

/* ============================ char selection ============================ */
function selectChar(key, persist) {
  if (!CHARS[key]) return;
  const changed = key !== charKey;
  charKey = key;
  charCards.forEach((b) => {
    const on = b.dataset.char === key;
    b.classList.toggle('sel', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  el.titleCharInfo.textContent = CHARS[key].name + ' · ' + CHARS[key].role;
  el.overImg.src = CHARS[key].portrait;
  el.overImg.alt = CHARS[key].name;
  el.titleHeroImg.src = CHARS[key].portrait;
  if (persist && changed) {
    safeSet(LS_KEYS.char, key);
    sndSelect(key);
  }
}

/* ============================ game flow ============================ */
function startGame() {
  if (state === 'playing' || state === 'falling') return;
  ensureAudio(); sndStart();
  state = 'playing';
  dist = 0; playTime = 0; stepPhase = 0; lastStepIdx = 0;
  theta = (Math.random() < 0.5 ? -1 : 1) * 0.03; omega = 0;
  bgDist = 0; physAcc = 0; stageIdx = 0; miIdx = 0; stageFlash = 0; shake = 0;
  gustUntil = 0; gustDir = Math.random() < 0.5 ? -1 : 1; gustNextAt = 7.5 + Math.random() * 2.5;
  fallT = 0; overShown = false; finalDist = 0; newRecord = false; warnNextAt = 0; hallTimer = 0;
  bestAtStart = best; passedBest = false;
  parts.length = 0; waves.length = 0;
  hideOverlay(el.titleScreen); hideOverlay(el.overScreen);
  el.controls.classList.remove('idle');
  el.hintLine.innerHTML = '<kbd>←</kbd><kbd>→</kbd> 또는 좌/우 패드를 짧게 톡톡!';
  el.windWarn.classList.remove('show');
  updateStageHud(0);
  showToast('1구간 · 성수 순례길', '넘어지려는 반대쪽을 톡톡! 균형을 잡아 멀리 가세요', '', 2300);
  bridgeRunStart();
}
function showTitle() {
  state = 'title';
  dist = 0; theta = 0; omega = 0; bgDist = 0; titleT = 0; physAcc = 0; stageIdx = 0; miIdx = 0;
  stageFlash = 0; shake = 0; gustUntil = 0; gustNextAt = 1e9; fallT = 0; overShown = false;
  parts.length = 0; waves.length = 0;
  hideOverlay(el.overScreen); showOverlay(el.titleScreen);
  el.controls.classList.add('idle');
  el.hintLine.innerHTML = '<kbd>Space</kbd> 시작 · <kbd>←</kbd><kbd>→</kbd> 균형 잡기';
  el.windWarn.classList.remove('show');
  updateStageHud(0);
  syncTitleMeta();
  bridgePost('DUCKJI_STORK_TITLE', { character: charKey, characterName: CHARS[charKey].name, best: best, plays: plays });
}
function onStep(si) {
  const C = cur();
  omega += (Math.random() * 2 - 1) * C.noise * (0.10 + 1.2 * Math.exp(-dist / 25));
  const fx = charFootX();
  spawnDust(fx + (si % 2 ? 18 : -18), GROUND + 2, 2);
  sndStep(si);
}
function onMilestone(m) {
  showToast(m + 'm 돌파!', '칭호 · ' + titleFor(m), 'milestone', 2600);
  sndFanfare();
  spawnFirework(W * 0.22, 130, 26);
  spawnFirework(W * 0.78, 110, 26);
  spawnFirework(W * 0.5, 84, 22);
  spawnConfetti(56);
  stageFlash = Math.max(stageFlash, 0.5);
  gustNextAt = Math.max(gustNextAt, playTime + 2.2);
  if (gustUntil > 0) { gustUntil = 0; gustNextAt = playTime + 5; gustDir = Math.random() < 0.5 ? -1 : 1; }
}
function onStageEnter(ns) {
  stageIdx = ns;
  updateStageHud(ns);
  showToast((ns + 1) + '구간 · ' + STAGES[ns].name, STAGES[ns].sub, '', 2300);
  stageFlash = 0.85;
  sndStage(ns);
  if (ns === 3) spawnConfetti(30);
}
function onPassBest() {
  passedBest = true;
  showToast('최고 기록 돌파!', '지금부터는 새 기록이에요', 'best', 1800);
  sndBest();
  spawnFirework(charFootX() + 40, 150, 18);
}
function triggerFall() {
  if (state !== 'playing') return;
  state = 'falling';
  fallT = 0; fallDir = theta >= 0 ? 1 : -1;
  finalDist = dist;
  shake = 16;
  waves.push({ x: charFootX(), y: GROUND + 4, life: 0.6, max: 0.6 });
  spawnDust(charFootX(), GROUND + 2, 16);
  sndCrash();
  /* --- record only here, at game over --- */
  const d = Math.round(finalDist * 10) / 10;
  newRecord = d > best + 1e-9;
  if (newRecord) { best = d; safeSet(LS_KEYS.best, best.toFixed(1)); }
  plays += 1;
  safeSet(LS_KEYS.plays, String(plays));
  syncTitleMeta();
  el.windWarn.classList.remove('show');
}
function showOver() {
  state = 'over'; overT = 0;
  el.overDist.textContent = fmt1(finalDist);
  el.overRank.textContent = titleFor(finalDist);
  el.overNew.classList.toggle('show', newRecord);
  el.overBest.textContent = best.toFixed(1) + ' m';
  el.overPlays.textContent = plays + '회';
  el.overStage.textContent = (stageIdx + 1) + '구간';
  const nx = nextTitle(Math.round(finalDist * 10) / 10);
  el.overNext.innerHTML = '';
  if (nx) {
    el.overNext.append('다음 칭호 ‘' + nx[1] + '’까지 ');
    const b = document.createElement('b'); b.textContent = fmt1(Math.max(0.1, nx[0] - finalDist)) + 'm';
    el.overNext.append(b, ' 남았어요!');
  } else {
    el.overNext.textContent = '최고 칭호 달성! 덕용도 감탄한 천상계 황새신이에요.';
  }
  el.controls.classList.add('idle');
  el.hintLine.innerHTML = '<kbd>Space</kbd> 로 다시 걷기';
  showOverlay(el.overScreen);
  syncTitleMeta();
  sndOver(newRecord);
  bridgeGameOver();
}

/* ============================ physics (v1 과 동일) ============================ */
function stepPhysics(h) {
  const C = cur();
  const gScale = 1 + Math.min(dist, 200) / 200 * 0.30;
  const g = C.g * gScale;
  const speed = 1.8 * C.stride * (1 + Math.min(dist, 150) * 0.008);
  const inp = (heldRight() ? 1 : 0) - (heldLeft() ? 1 : 0);

  // --- gusts ---
  if (gustUntil <= 0 && playTime >= gustNextAt) {
    gustMag = (1.0 + 3.0 * Math.min(dist, 150) / 150) * (0.8 + Math.random() * 0.4) * (C.g / 6.8);
    gustUntil = playTime + 0.5 + Math.random() * 0.35;
    gustNextAt = 1e9;
    sndGust(gustDir);
  }
  if (gustUntil > 0 && playTime >= gustUntil) {
    gustUntil = 0;
    gustDir = Math.random() < 0.5 ? -1 : 1;
    gustNextAt = playTime + 4.5 + Math.random() * 3.0;
  }
  const gustT = gustUntil > 0 ? gustDir * gustMag : 0;

  // --- walk ---
  dist += speed * h;
  bgDist = dist;
  playTime += h;
  stepPhase += Math.PI * speed / 0.78 * h;
  const si = Math.floor(stepPhase / Math.PI);
  if (si !== lastStepIdx) {
    lastStepIdx = si;
    onStep(si);
  }

  // --- inverted pendulum ---
  const a = g * Math.sin(theta) - C.damp * omega + inp * C.torque + gustT;
  omega += a * h;
  theta += omega * h;

  if (Math.abs(theta) > 0.56 && playTime >= warnNextAt) {
    warnNextAt = playTime + 0.2;
    sndWarn(clamp((Math.abs(theta) - 0.56) / (LIMIT - 0.56), 0, 1));
  }

  // --- milestones & stage ---
  while (miIdx < MILESTONES.length && dist >= MILESTONES[miIdx]) {
    const m = MILESTONES[miIdx++];
    onMilestone(m);
  }
  const ns = stageFor(dist);
  if (ns !== stageIdx) onStageEnter(ns);
  if (!passedBest && bestAtStart >= 5 && dist > bestAtStart) onPassBest();

  if (Math.abs(theta) > LIMIT) triggerFall();
}
function stepFall(h) {
  const C = cur();
  const g = C.g * (1 + Math.min(dist, 200) / 200 * 0.30);
  const a = g * Math.sin(theta) * 1.15 - 1.1 * omega;
  omega += a * h;
  theta += omega * h;
  const lim = fallDir * 1.5;
  theta = fallDir > 0 ? Math.min(theta, lim) : Math.max(theta, lim);
  fallT += h;
  if (fallT >= 0.95 && !overShown) { overShown = true; showOver(); }
}

/* ============================ update ============================ */
function update(dt) {
  const pausedNow = howtoOpen || document.hidden;
  if (state === 'title') {
    titleT += dt; bgDist += dt * 0.85;
    theta = Math.sin(titleT * 1.4) * 0.03; omega = 0; stepPhase = 0.55;
  } else if (state === 'playing') {
    if (!pausedNow) {
      physAcc += dt;
      let guard = 0;
      while (physAcc >= PHYS_H && guard++ < 14) {
        physAcc -= PHYS_H;
        stepPhysics(PHYS_H);
        if (state !== 'playing') break;
      }
    }
  } else if (state === 'falling') {
    physAcc += dt;
    let guard = 0;
    while (physAcc >= PHYS_H && guard++ < 14) {
      physAcc -= PHYS_H;
      stepFall(PHYS_H);
      if (state !== 'falling') break;
    }
  } else if (state === 'over') {
    overT += dt;
  }
  updateParticles(dt, pausedNow && state === 'playing');
  for (let i = waves.length - 1; i >= 0; i--) { waves[i].life -= dt; if (waves[i].life <= 0) waves.splice(i, 1); }
  stageFlash = Math.max(0, stageFlash - dt * 1.5);
  shake = Math.max(0, shake - dt * 46);

  if (stageIdx === 3 && state !== 'title' && !pausedNow) {
    hallTimer -= dt;
    if (hallTimer <= 0) {
      hallTimer = 0.13 + Math.random() * 0.1;
      spawnConfetti(1);
      if (Math.random() < 0.11) spawnFirework(W * (0.15 + Math.random() * 0.7), 80 + Math.random() * 150, 20);
    }
  }
  syncDom();
}

/* ============================ DOM sync ============================ */
let lastHudDist = '', lastHudBest = '', lastStageTxt = '', warnText = null, warnNow = null, lastGaugeLeft = '', lastGaugeDanger = null;
let lastMe = '', lastBestPos = '', lastFill = [-1, -1, -1, -1];
const JB_MAX = 160;
function syncDom() {
  const shown = state === 'title' ? 0 : dist;
  const dTxt = shown.toFixed(1);
  if (dTxt !== lastHudDist) { el.hudDist.textContent = dTxt; lastHudDist = dTxt; }
  const bTxt = 'BEST ' + best.toFixed(1) + ' m';
  if (bTxt !== lastHudBest) { el.hudBest.textContent = bTxt; lastHudBest = bTxt; }
  const sTxt = (stageIdx + 1) + '구간 · ' + STAGES[stageIdx].name;
  if (sTxt !== lastStageTxt) { el.hudStage.textContent = sTxt; lastStageTxt = sTxt; }

  // journey bar
  for (let i = 0; i < 4; i++) {
    const r = SEG_RANGE[i];
    const f = Math.round(clamp((shown - r[0]) / (r[1] - r[0]), 0, 1) * 200) / 200;
    if (f !== lastFill[i]) { segs[i].style.setProperty('--fill', f); lastFill[i] = f; }
  }
  const me = (clamp(shown, 0, JB_MAX) / JB_MAX * 100).toFixed(1) + '%';
  if (me !== lastMe) { el.jbMe.style.left = me; lastMe = me; }
  const bRef = state === 'playing' || state === 'falling' ? bestAtStart : best;
  const bp = bRef > 0 ? (clamp(bRef, 0, JB_MAX) / JB_MAX * 100).toFixed(1) + '%' : '';
  if (bp !== lastBestPos) { el.jbBest.style.left = bp || '0%'; el.jbBest.classList.toggle('on', !!bp); lastBestPos = bp; }

  // gauge
  const v = (state === 'playing' || state === 'falling') ? clamp(theta / LIMIT, -1, 1) : 0;
  const left = (50 + v * 48).toFixed(1) + '%';
  if (left !== lastGaugeLeft) { el.gaugeDot.style.left = left; lastGaugeLeft = left; }
  const danger = Math.abs(v) > 0.68;
  if (danger !== lastGaugeDanger) { el.gaugeDot.classList.toggle('danger', danger); lastGaugeDanger = danger; }

  // wind warning
  let w = '', now = false;
  if (state === 'playing' && !howtoOpen && !document.hidden) {
    const side = gustDir > 0 ? '오른쪽' : '왼쪽';
    const arrow = gustDir > 0 ? '>>>' : '<<<';
    if (gustUntil > 0) { w = arrow + '  돌풍! ' + side + '으로 쏠려요 — 반대로 톡!'; now = true; }
    else if (gustNextAt < 1e8 && gustNextAt - playTime < 1.5 && playTime > 1.5) w = arrow + '  돌풍 예고! ' + side + '으로 쏠려요 — 미리 대비!';
  }
  if (w !== warnText) {
    warnText = w;
    el.windWarn.classList.toggle('show', !!w);
    if (w) { el.windWarn.textContent = w; el.toast.classList.remove('show'); }   // 돌풍 경고가 우선
    if (w && !now) sndGustWarn(gustDir);                                           // 돌풍 예고 풍경 소리 (예고마다 1번)
  }
  if (now !== warnNow) { el.windWarn.classList.toggle('now', now); warnNow = now; }
}

/* ============================ drawing helpers ============================ */
function stars(t, n, yMax, seed, rgb) {
  rgb = rgb || '255,248,231';
  for (let i = 0; i < n; i++) {
    const x = hash(seed + i * 7.3) * W, y = hash(seed + i * 3.1 + 5) * yMax, r = 0.8 + hash(seed + i * 11.7) * 1.6;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.8 + hash(i + seed) * 1.5) + i));
    ctx.fillStyle = 'rgba(' + rgb + ',' + (tw * 0.85) + ')';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
}
function star4(x, y, r, color, alpha) {
  ctx.save(); ctx.translate(x, y); if (alpha != null) ctx.globalAlpha *= alpha;
  ctx.fillStyle = color; ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 - Math.PI / 2, rad = k % 2 ? r * 0.24 : r;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function glow(x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const s of stops) g.addColorStop(s[0], s[1]);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function eachTile(scrollPx, spacing, fn) {
  const start = Math.floor(scrollPx / spacing) - 1, end = Math.ceil((scrollPx + W) / spacing) + 1;
  for (let i = start; i <= end; i++) fn(i, i * spacing - scrollPx);
}
function drawCloud(x, y, r, c1, c2, alpha) {
  ctx.save(); if (alpha != null) ctx.globalAlpha *= alpha;
  const g = ctx.createLinearGradient(0, y - r * 0.7, 0, y + r * 0.6);
  g.addColorStop(0, c2); g.addColorStop(1, c1);
  ctx.fillStyle = g; ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, TAU);
  ctx.arc(x + r * 0.62, y + r * 0.12, r * 0.48, 0, TAU);
  ctx.arc(x - r * 0.62, y + r * 0.14, r * 0.46, 0, TAU);
  ctx.arc(x + r * 0.28, y - r * 0.34, r * 0.5, 0, TAU);
  ctx.arc(x - r * 0.32, y - r * 0.26, r * 0.44, 0, TAU);
  ctx.fill(); ctx.restore();
}
function crownAt(x, y, w, alpha) {
  if (!ready(IMG.crown)) return;
  const h = w * IMG.crown.naturalHeight / IMG.crown.naturalWidth;
  ctx.save(); if (alpha != null) ctx.globalAlpha *= alpha;
  ctx.drawImage(IMG.crown, x - w / 2, y - h / 2, w, h);
  ctx.restore();
}
function textGlow(txt, x, y, font, color, blur) {
  ctx.save();
  ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = color; ctx.shadowBlur = blur || 10;
  ctx.fillStyle = color; ctx.fillText(txt, x, y);
  ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillText(txt, x, y);
  ctx.restore();
}

/* ============================ STAGE 0 — 성수 순례길 ============================ */
const SIGN_NAMES = ['덕지', '순례길', 'DUCKJI', '성수', '굿즈', '덕룸', '덕순', '덕지 팝업'];
const SIGN_COLORS = ['#ffd76a', '#ff8fd0', '#7fe3ff', '#ffd76a', '#9dff9b', '#c9a2ff', '#ff9c7a', '#7fe3ff'];
function drawStage0(t) {
  const d = bgDist;
  let g = ctx.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, '#12061e'); g.addColorStop(0.5, '#2a0d3d'); g.addColorStop(1, '#5a1f72');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 600);
  stars(t, 58, 260, 11);

  // moon
  const mx = W * 0.84, my = 92;
  glow(mx, my, 130, [[0, 'rgba(255,224,130,.30)'], [0.35, 'rgba(255,224,130,.12)'], [1, 'rgba(255,224,130,0)']]);
  ctx.fillStyle = '#ffeab4'; ctx.beginPath(); ctx.arc(mx, my, 32, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(214,184,130,.45)';
  ctx.beginPath(); ctx.arc(mx - 10, my - 6, 6, 0, TAU); ctx.arc(mx + 12, my + 8, 4, 0, TAU); ctx.arc(mx + 2, my + 16, 3, 0, TAU); ctx.fill();

  // far skyline
  eachTile(d * 7, 96, (i, x) => {
    const h = 84 + hash(i * 3.3 + 1) * 128;
    ctx.fillStyle = '#1d0c30'; ctx.fillRect(x, GROUND - 20 - h, 90, h + 20);
    const rows = Math.floor(h / 26);
    for (let r = 0; r < rows; r++) for (let c = 0; c < 4; c++) {
      if (hash(i * 13.7 + r * 7.1 + c * 3.3) > 0.55) {
        ctx.fillStyle = hash(i + r + c) > 0.72 ? 'rgba(255,224,130,.5)' : 'rgba(200,150,255,.22)';
        ctx.fillRect(x + 8 + c * 20, GROUND - 20 - h + 14 + r * 26, 9, 11);
      }
    }
  });
  // low mist
  let mg = ctx.createLinearGradient(0, GROUND - 170, 0, GROUND);
  mg.addColorStop(0, 'rgba(120,50,150,0)'); mg.addColorStop(1, 'rgba(150,70,170,.28)');
  ctx.fillStyle = mg; ctx.fillRect(0, GROUND - 170, W, 170);

  // mid shop buildings
  eachTile(d * 18, 178, (i, x) => {
    const flagship = mod(i, 4) === 0;
    const h = (flagship ? 190 : 135) + hash(i * 5.3 + 7) * (flagship ? 40 : 85), w = 152, top = GROUND - h;
    const bg = ctx.createLinearGradient(0, top, 0, GROUND);
    bg.addColorStop(0, flagship ? '#3a1240' : '#2c1146'); bg.addColorStop(1, '#1c0b2e');
    ctx.fillStyle = bg; rr(x, top, w, h, 6); ctx.fill();
    ctx.strokeStyle = flagship ? 'rgba(245,197,66,.4)' : 'rgba(245,197,66,.16)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = flagship ? '#5a1a2a' : '#3a1860'; ctx.fillRect(x - 4, top - 10, w + 8, 12);
    // upper windows
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const lit = hash(i * 9.1 + r * 4.7 + c * 2.2 + 3) > 0.45;
      ctx.fillStyle = lit ? 'rgba(255,214,120,.82)' : 'rgba(120,90,170,.25)';
      rr(x + 14 + c * 33, top + (flagship ? 60 : 14) + r * 28, 20, 16, 3); ctx.fill();
    }
    // shopfront
    const wy = GROUND - 58;
    const sf = ctx.createLinearGradient(0, wy, 0, wy + 46);
    sf.addColorStop(0, 'rgba(255,236,170,.95)'); sf.addColorStop(1, 'rgba(255,196,110,.8)');
    ctx.fillStyle = sf; rr(x + 10, wy, w - 20, 46, 4); ctx.fill();
    ctx.fillStyle = 'rgba(40,15,40,.55)';
    for (let c = 0; c < 3; c++) ctx.fillRect(x + 14 + c * 44, wy, 4, 46);
    // awning
    ctx.save(); ctx.beginPath(); ctx.rect(x + 4, wy - 14, w - 8, 14); ctx.clip();
    for (let k = 0; k < 9; k++) { ctx.fillStyle = k % 2 ? '#f5c542' : (flagship ? '#b5222a' : '#7a2a8f'); ctx.fillRect(x + 4 + k * 19, wy - 14, 19, 14); }
    ctx.restore();
    ctx.strokeStyle = '#2a0f3f'; ctx.lineWidth = 2; ctx.strokeRect(x + 4, wy - 14, w - 8, 14);
    if (flagship) {
      // DUCK CROWN 매장 — 공식 엠블럼 간판
      const sx = x + w / 2, sy = top + 30;
      glow(sx, sy, 70, [[0, 'rgba(255,200,90,.35)'], [1, 'rgba(255,200,90,0)']]);
      ctx.fillStyle = 'rgba(20,6,16,.94)'; rr(x + 12, top + 10, w - 24, 40, 8); ctx.fill();
      ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2; ctx.stroke();
      crownAt(x + 34, sy, 30);
      textGlow('DUCK CROWN', x + 90, sy + 1, '13px ' + FONT_D, '#ffe082', 8);
    } else {
      // neon sign
      const si = Math.floor(hash(i * 3.7 + 2) * SIGN_NAMES.length);
      const col = SIGN_COLORS[si], name = SIGN_NAMES[si];
      ctx.font = '15px ' + FONT_D;
      const tw = Math.max(46, ctx.measureText(name).width + 22);
      ctx.fillStyle = 'rgba(18,7,28,.92)'; rr(x + w - tw - 4, top - 28, tw, 27, 6); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
      textGlow(name, x + w - 4 - tw / 2, top - 14, '15px ' + FONT_D, col, 9);
    }
  });

  // ground (sidewalk + bricks)
  let gg = ctx.createLinearGradient(0, GROUND, 0, 600);
  gg.addColorStop(0, '#4d2574'); gg.addColorStop(0.27, '#34164f'); gg.addColorStop(0.28, '#24103a'); gg.addColorStop(1, '#170a26');
  ctx.fillStyle = gg; ctx.fillRect(0, GROUND, W, 600 - GROUND);
  ctx.fillStyle = 'rgba(245,197,66,.75)'; ctx.fillRect(0, GROUND, W, 3);
  ctx.save(); ctx.beginPath(); ctx.rect(0, GROUND, W, 54); ctx.clip();
  ctx.strokeStyle = 'rgba(245,197,66,.16)'; ctx.lineWidth = 2;
  eachTile(d * PX_PER_M, 78, (i, x) => { ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.lineTo(x - 26, GROUND + 54); ctx.stroke(); });
  ctx.beginPath(); ctx.moveTo(0, GROUND + 27); ctx.lineTo(W, GROUND + 27); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(12,4,22,.55)'; ctx.fillRect(0, GROUND + 54, W, 4);
  ctx.strokeStyle = 'rgba(245,197,66,.07)'; ctx.lineWidth = 1.5;
  eachTile(d * 140, 46, (i, x) => {
    const y = GROUND + 64 + (i % 2) * 20;
    ctx.strokeRect(x, y, 44, 18);
  });

  // street lamps
  eachTile(d * 42, 330, (i, x) => {
    const lx = x + 60, top = GROUND - 224;
    const cg = ctx.createLinearGradient(0, top, 0, GROUND);
    cg.addColorStop(0, 'rgba(255,224,140,.26)'); cg.addColorStop(1, 'rgba(255,224,140,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(lx + 20, top); ctx.lineTo(lx + 112, GROUND); ctx.lineTo(lx - 72, GROUND); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#170b26'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(lx, GROUND + 4); ctx.lineTo(lx, top + 14); ctx.quadraticCurveTo(lx, top - 2, lx + 24, top); ctx.stroke();
    ctx.strokeStyle = 'rgba(245,197,66,.35)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(lx - 1.5, GROUND + 2); ctx.lineTo(lx - 1.5, top + 16); ctx.stroke();
    glow(lx + 26, top + 2, 58, [[0, 'rgba(255,224,130,.55)'], [0.4, 'rgba(255,224,130,.2)'], [1, 'rgba(255,224,130,0)']]);
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(lx + 26, top + 2, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#241035'; rr(lx + 14, top - 10, 26, 8, 4); ctx.fill();
    // banner
    ctx.fillStyle = '#a31f2e'; rr(lx + 4, top + 44, 22, 56, 4); ctx.fill();
    ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 1.4; ctx.stroke();
    crownAt(lx + 15, top + 56, 15);
    ctx.fillStyle = '#ffe9a8'; ctx.font = '12px ' + FONT_D;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('덕', lx + 15, top + 74); ctx.fillText('지', lx + 15, top + 89);
  });

  // signposts
  eachTile(d * 54, 600, (i, x) => {
    const px = x + 40;
    ctx.fillStyle = '#180b28'; ctx.fillRect(px - 4, GROUND - 98, 8, 104);
    const bg = ctx.createLinearGradient(0, GROUND - 128, 0, GROUND - 86);
    bg.addColorStop(0, '#4a1d72'); bg.addColorStop(1, '#2a1048');
    ctx.fillStyle = bg; rr(px - 56, GROUND - 130, 132, 42, 9); ctx.fill();
    ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2; ctx.stroke();
    crownAt(px - 38, GROUND - 109, 20);
    ctx.fillStyle = '#ffe9a8'; ctx.font = '16px ' + FONT_D;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('덕지순례길', px - 24, GROUND - 108);
    ctx.fillStyle = '#f5c542'; ctx.fillText('→', px + 56, GROUND - 108);
  });
}

/* ============================ STAGE 1 — 한강 철교 ============================ */
function drawStage1(t) {
  const d = bgDist;
  let g = ctx.createLinearGradient(0, 0, 0, 400);
  g.addColorStop(0, '#0b122e'); g.addColorStop(0.55, '#1c2158'); g.addColorStop(1, '#3a2a72');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 600);
  stars(t, 64, 280, 23);

  const mx = W * 0.80, my = 104;
  glow(mx, my, 170, [[0, 'rgba(255,240,190,.36)'], [0.4, 'rgba(200,210,255,.14)'], [1, 'rgba(200,210,255,0)']]);
  ctx.fillStyle = '#fff4cf'; ctx.beginPath(); ctx.arc(mx, my, 42, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(215,195,150,.4)';
  ctx.beginPath(); ctx.arc(mx - 12, my - 8, 8, 0, TAU); ctx.arc(mx + 14, my + 6, 5, 0, TAU); ctx.arc(mx + 2, my + 18, 4, 0, TAU); ctx.arc(mx - 16, my + 12, 3, 0, TAU); ctx.fill();

  const RT = 398;
  eachTile(d * 5, 58, (i, x) => {
    const h = 18 + hash(i * 2.7 + 3) * 66, w = 48 + hash(i * 1.3) * 14;
    ctx.fillStyle = '#141238'; ctx.fillRect(x, RT - h, w, h);
    for (let k = 0; k < 4; k++) {
      if (hash(i * 9.7 + k * 3.1) > 0.62) {
        ctx.fillStyle = 'rgba(255,220,140,.7)';
        ctx.fillRect(x + 6 + (k % 3) * 14, RT - h + 6 + Math.floor(k / 3) * 14, 5, 6);
      }
    }
  });
  for (let i = 0; i < 44; i++) {
    const x = hash(i * 4.3 + 7) * W, y = RT - 4 - hash(i * 2.2) * 40;
    ctx.fillStyle = 'rgba(255,214,130,' + (0.3 + 0.4 * Math.abs(Math.sin(t * 1.6 + i))) + ')';
    ctx.fillRect(x, y, 3, 3);
  }

  let rg = ctx.createLinearGradient(0, RT, 0, GROUND);
  rg.addColorStop(0, '#1a2358'); rg.addColorStop(0.5, '#141a4c'); rg.addColorStop(1, '#0c1135');
  ctx.fillStyle = rg; ctx.fillRect(0, RT, W, GROUND - RT);
  ctx.save(); ctx.beginPath(); ctx.rect(0, RT, W, GROUND - RT); ctx.clip();
  eachTile(d * 10, 90, (i, x) => {
    const y = RT + 14 + (i % 4) * 18;
    ctx.strokeStyle = 'rgba(140,180,255,.16)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 22, y - 4, x + 44, y); ctx.quadraticCurveTo(x + 66, y + 4, x + 86, y); ctx.stroke();
  });
  for (let k = 0; k < 11; k++) {
    const y = RT + 6 + k * 8, w = 26 + Math.sin(t * 2.2 + k * 0.9) * 14 + k * 2.4;
    ctx.fillStyle = 'rgba(255,240,190,' + (0.34 * (1 - k / 13)) + ')';
    ctx.beginPath(); ctx.ellipse(mx + Math.sin(t * 1.7 + k) * 7, y, w, 2.6, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();

  eachTile(d * 30, 470, (i, x) => {
    const bx = x + 70, sp = 470, top = GROUND - 332, base = GROUND - 4, ctrl = 2 * top - base;
    const arch = (u) => (1 - u) * (1 - u) * base + 2 * (1 - u) * u * ctrl + u * u * base;
    ctx.strokeStyle = '#3c3470'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(bx, base); ctx.quadraticCurveTo(bx + sp / 2, ctrl, bx + sp, base); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,180,255,.35)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(bx + 12, base - 4); ctx.quadraticCurveTo(bx + sp / 2, ctrl + 12, bx + sp - 12, base - 4); ctx.stroke();
    for (let k = 1; k < 8; k++) {
      const u = k / 8, ax = bx + sp * u, ay = arch(u);
      ctx.strokeStyle = 'rgba(90,80,150,.78)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, GROUND - 56); ctx.stroke();
      if (k < 7) {
        const u2 = (k + 1) / 8, ax2 = bx + sp * u2, ay2 = arch(u2);
        ctx.strokeStyle = 'rgba(90,80,150,.36)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax2, GROUND - 56); ctx.moveTo(ax2, ay2); ctx.lineTo(ax, GROUND - 56); ctx.stroke();
      }
    }
    ctx.fillStyle = '#40387a'; ctx.fillRect(bx - 12, GROUND - 54, 24, 56);
    ctx.fillStyle = '#40387a'; ctx.fillRect(bx + sp - 12, GROUND - 54, 24, 56);
    glow(bx + sp / 2, top + 2, 24, [[0, 'rgba(255,224,130,.55)'], [1, 'rgba(255,224,130,0)']]);
    ctx.fillStyle = '#ffe082'; ctx.beginPath(); ctx.arc(bx + sp / 2, top + 2, 4, 0, TAU); ctx.fill();
  });

  eachTile(d * 58, 92, (i, x) => {
    const px = x + 20;
    ctx.fillStyle = '#1b1540'; ctx.fillRect(px - 3, GROUND - 50, 6, 52);
    ctx.fillStyle = '#f5c542'; ctx.beginPath(); ctx.arc(px, GROUND - 52, 5, 0, TAU); ctx.fill();
    if (i % 2 === 0) {
      ctx.fillStyle = '#221a4c'; ctx.fillRect(px - 3, GROUND - 92, 6, 42);
      glow(px, GROUND - 96, 34, [[0, 'rgba(255,224,140,.75)'], [0.4, 'rgba(255,224,140,.25)'], [1, 'rgba(255,224,140,0)']]);
      ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(px, GROUND - 96, 6.5, 0, TAU); ctx.fill();
    }
  });
  ctx.fillStyle = '#3a2f6e'; ctx.fillRect(0, GROUND - 56, W, 7);
  ctx.fillStyle = 'rgba(245,197,66,.55)'; ctx.fillRect(0, GROUND - 56, W, 2);

  let dg = ctx.createLinearGradient(0, GROUND, 0, 600);
  dg.addColorStop(0, '#2c2254'); dg.addColorStop(0.25, '#1c163e'); dg.addColorStop(1, '#0d0a22');
  ctx.fillStyle = dg; ctx.fillRect(0, GROUND, W, 600 - GROUND);
  ctx.fillStyle = 'rgba(245,197,66,.7)'; ctx.fillRect(0, GROUND, W, 3);
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 2;
  eachTile(d * PX_PER_M, 86, (i, x) => { ctx.beginPath(); ctx.moveTo(x, GROUND + 4); ctx.lineTo(x - 22, 600); ctx.stroke(); });
  ctx.beginPath(); ctx.moveTo(0, GROUND + 30); ctx.lineTo(W, GROUND + 30); ctx.stroke();
  eachTile(d * PX_PER_M, 150, (i, x) => { ctx.fillStyle = 'rgba(245,197,66,.32)'; rr(x, GROUND + 44, 64, 6, 3); ctx.fill(); });
}

/* ============================ STAGE 2 — 천상계 구름길 ============================ */
function drawStage2(t) {
  const d = bgDist;
  let g = ctx.createLinearGradient(0, 0, 0, 450);
  g.addColorStop(0, '#180a3a'); g.addColorStop(0.45, '#4a1f82'); g.addColorStop(0.82, '#9c4a9e'); g.addColorStop(1, '#eda25c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 600);
  stars(t, 92, 320, 37, '255,248,231');

  const sx = W * 0.74, sy = 170;
  glow(sx, sy, 300, [[0, 'rgba(255,232,150,.55)'], [0.3, 'rgba(255,210,120,.22)'], [1, 'rgba(255,200,120,0)']]);
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 0.05);
  for (let k = 0; k < 12; k++) {
    ctx.rotate(TAU / 12);
    ctx.fillStyle = 'rgba(255,236,170,.075)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(480, -26); ctx.lineTo(480, 26); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#fff0b8'; ctx.beginPath(); ctx.arc(sx, sy, 56, 0, TAU); ctx.fill();
  glow(sx, sy, 96, [[0, 'rgba(255,245,200,.85)'], [0.6, 'rgba(255,230,150,.3)'], [1, 'rgba(255,230,150,0)']]);

  for (let i = 0; i < 16; i++) {
    const x = mod(hash(i * 3.7 + 2) * W - d * 20, W + 80) - 40;
    const y = 110 + hash(i * 7.1 + 9) * 250 + Math.sin(t * 1.2 + i) * 10;
    star4(x, y, 5 + hash(i * 1.9) * 8, '#ffe9a8', 0.5 + 0.45 * Math.abs(Math.sin(t * 1.5 + i)));
  }
  eachTile(d * 12, 240, (i, x) => drawCloud(x + hash(i * 3.1) * 60, 372 + hash(i * 1.7) * 18, 86 + hash(i * 2.3) * 30, '#8a5fc4', '#b78eea', 0.9));
  // 천상계 금빛 문(멀리) — 덕크라운 문장
  eachTile(d * 16, 900, (i, x) => {
    const gx = x + 300, gy = 300;
    ctx.save(); ctx.globalAlpha = 0.55;
    ctx.strokeStyle = 'rgba(255,220,140,.8)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(gx - 60, gy + 80); ctx.lineTo(gx - 60, gy - 20); ctx.quadraticCurveTo(gx, gy - 70, gx + 60, gy - 20); ctx.lineTo(gx + 60, gy + 80); ctx.stroke();
    ctx.restore();
    crownAt(gx, gy - 52, 40, 0.75);
  });
  eachTile(d * 30, 280, (i, x) => drawCloud(x + hash(i * 5.1) * 70, 430 + hash(i * 2.7) * 16, 72 + hash(i * 4.3) * 34, '#d79a3d', '#ffe6a4', 1));
  eachTile(d * 46, 170, (i, x) => {
    const px = x + hash(i) * 50, y = 230 + hash(i * 2.9 + 1) * 170 + Math.sin(t * 1.6 + i) * 9;
    glow(px, y, 22, [[0, 'rgba(255,224,130,.7)'], [1, 'rgba(255,224,130,0)']]);
    star4(px, y, 6, '#fff0b8', 0.95);
  });

  let rg = ctx.createLinearGradient(0, GROUND + 8, 0, 600);
  rg.addColorStop(0, '#e9b65c'); rg.addColorStop(0.35, '#b97d32'); rg.addColorStop(1, '#5c3212');
  ctx.fillStyle = rg; ctx.fillRect(0, GROUND + 8, W, 600 - GROUND - 8);
  eachTile(d * PX_PER_M, 64, (i, x) => {
    const r = 34 + hash(i * 3.3) * 12, y = GROUND + 8;
    const cg = ctx.createLinearGradient(x, y - r, x, y + r);
    cg.addColorStop(0, '#fff3cf'); cg.addColorStop(0.5, '#f2c56f'); cg.addColorStop(1, '#c48a34');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  });
  eachTile(d * PX_PER_M, 64, (i, x) => { ctx.fillStyle = 'rgba(255,248,231,.5)'; ctx.beginPath(); ctx.ellipse(x, GROUND - 16, 22, 5, 0, 0, TAU); ctx.fill(); });
  eachTile(d * PX_PER_M, 140, (i, x) => star4(x + 30, GROUND + 48 + (i % 3) * 16, 5, '#fff3c4', 0.7));
}

/* ============================ STAGE 3 — 수호황룡의 전당 ============================ */
function drawStage3(t) {
  const d = bgDist;
  let g = ctx.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, '#18061f'); g.addColorStop(0.5, '#3b0e32'); g.addColorStop(1, '#7a2230');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 600);

  const narrowS = W < 700;
  const wx = narrowS ? W * 0.62 : W * 0.68, wy = narrowS ? 250 : 262, R = narrowS ? 150 : 190;
  glow(wx, wy, 360, [[0, 'rgba(255,190,90,.42)'], [0.5, 'rgba(255,140,70,.14)'], [1, 'rgba(255,120,60,0)']]);
  // 월문(月門) 안의 수호황룡 덕용
  ctx.save();
  ctx.beginPath(); ctx.arc(wx, wy, R, 0, TAU);
  const ig = ctx.createRadialGradient(wx, wy, 20, wx, wy, R);
  ig.addColorStop(0, 'rgba(140,40,50,.95)'); ig.addColorStop(1, 'rgba(60,12,34,.95)');
  ctx.fillStyle = ig; ctx.fill(); ctx.clip();
  // 구름 무늬
  ctx.strokeStyle = 'rgba(255,214,120,.12)'; ctx.lineWidth = 3;
  for (let k = 0; k < 6; k++) {
    const cy = wy - R + 40 + k * 64;
    ctx.beginPath();
    for (let x = wx - R; x <= wx + R; x += 40) { ctx.moveTo(x, cy); ctx.arc(x + 20, cy, 20, Math.PI, 0); }
    ctx.stroke();
  }
  if (ready(IMG.dragon)) {
    const dw = R * 2.05, dh = dw * IMG.dragon.naturalHeight / IMG.dragon.naturalWidth;
    const fy = Math.sin(t * 0.9) * 6;
    glow(wx, wy + 10, R * 0.9, [[0, 'rgba(255,220,130,.40)'], [1, 'rgba(255,220,130,0)']]);
    ctx.globalAlpha = 0.82;
    ctx.drawImage(IMG.dragon, wx - dw / 2 + 6, wy - dh / 2 + 14 + fy, dw, dh);
    ctx.globalAlpha = 1;
    const vg = ctx.createRadialGradient(wx, wy, R * 0.55, wx, wy, R);
    vg.addColorStop(0, 'rgba(40,6,24,0)'); vg.addColorStop(1, 'rgba(40,6,24,.55)');
    ctx.fillStyle = vg; ctx.fillRect(wx - R, wy - R, R * 2, R * 2);
  }
  ctx.restore();
  ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(wx, wy, R, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,190,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(wx, wy, R - 6, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,40,0,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(wx, wy, R + 5, 0, TAU); ctx.stroke();
  crownAt(wx, wy - R - 6, 54);

  // floor
  let fg = ctx.createLinearGradient(0, GROUND, 0, 600);
  fg.addColorStop(0, '#5a1530'); fg.addColorStop(0.3, '#34101f'); fg.addColorStop(1, '#16060d');
  ctx.fillStyle = fg; ctx.fillRect(0, GROUND, W, 600 - GROUND);
  ctx.fillStyle = 'rgba(245,197,66,.8)'; ctx.fillRect(0, GROUND, W, 3);
  ctx.strokeStyle = 'rgba(245,197,66,.12)'; ctx.lineWidth = 2;
  eachTile(d * PX_PER_M, 120, (i, x) => { ctx.beginPath(); ctx.moveTo(x, GROUND + 2); ctx.lineTo(x - 40, 600); ctx.stroke(); });
  ctx.beginPath(); ctx.moveTo(0, GROUND + 42); ctx.lineTo(W, GROUND + 42); ctx.stroke();
  eachTile(d * PX_PER_M, 150, (i, x) => { ctx.fillStyle = 'rgba(245,197,66,.25)'; rr(x, GROUND + 60, 70, 7, 3); ctx.fill(); });

  // pillars + banners + lanterns
  eachTile(d * 45, 380, (i, x) => {
    const pw = 46, px = x + 170;
    const pg = ctx.createLinearGradient(px, 0, px + pw, 0);
    pg.addColorStop(0, '#6b4312'); pg.addColorStop(0.3, '#f7cf6a'); pg.addColorStop(0.55, '#fff0b8'); pg.addColorStop(0.8, '#d99a2e'); pg.addColorStop(1, '#6b4312');
    ctx.fillStyle = pg; ctx.fillRect(px, -20, pw, GROUND + 24);
    ctx.strokeStyle = 'rgba(90,50,0,.35)'; ctx.lineWidth = 2;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(px + k * pw / 4, 0); ctx.lineTo(px + k * pw / 4, GROUND); ctx.stroke(); }
    ctx.fillStyle = '#f5c542'; rr(px - 10, -10, pw + 20, 24, 4); ctx.fill();
    ctx.fillStyle = '#c88a1a'; rr(px - 12, GROUND - 14, pw + 24, 22, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,184,.6)'; ctx.fillRect(px - 10, -10, pw + 20, 4);
    // banner (大吉 · 大利)
    const bx = px + 150, sway = Math.sin(t * 1.3 + i) * 2;
    ctx.save(); ctx.translate(bx, 34); ctx.rotate(sway * 0.01);
    ctx.fillStyle = '#a31f2e'; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.lineTo(26, 104); ctx.lineTo(0, 122); ctx.lineTo(-26, 104); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2.5; ctx.stroke();
    crownAt(0, 18, 26);
    ctx.fillStyle = '#ffe082'; ctx.font = '700 22px ' + FONT_S; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const pair = mod(i, 2) ? ['大', '利'] : ['大', '吉'];
    ctx.fillText(pair[0], 0, 52); ctx.fillText(pair[1], 0, 80);
    ctx.restore();
    // lantern
    const lx = px - 100, ly = 70 + Math.sin(t * 1.4 + i) * 4;
    glow(lx, ly, 46, [[0, 'rgba(255,200,110,.6)'], [1, 'rgba(255,200,110,0)']]);
    ctx.fillStyle = '#e2552e'; ctx.beginPath(); ctx.ellipse(lx, ly, 15, 19, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f5c542'; ctx.fillRect(lx - 8, ly - 22, 16, 5); ctx.fillRect(lx - 8, ly + 17, 16, 5);
    ctx.fillStyle = 'rgba(255,230,160,.85)'; ctx.beginPath(); ctx.ellipse(lx - 3, ly - 4, 5, 8, 0, 0, TAU); ctx.fill();
  });
}

/* ============================ 거리 표지판 · BEST 깃발 ============================ */
function drawTrackMarks(t) {
  if (state === 'title') return;
  const fx = charFootX();
  const m0 = Math.floor((dist - fx / PX_PER_M) / 10) * 10, m1 = dist + (W - fx) / PX_PER_M + 10;
  for (let m = Math.max(10, m0); m <= m1; m += 10) {
    const x = fx + (m - dist) * PX_PER_M;
    if (x < -60 || x > W + 60) continue;
    const big = m % 50 === 0;
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, GROUND + 6, 16, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1238'; ctx.fillRect(x - 2.5, GROUND - (big ? 58 : 40), 5, big ? 60 : 42);
    const pw = big ? 58 : 44, ph = big ? 26 : 20, py = GROUND - (big ? 82 : 60);
    const pg = ctx.createLinearGradient(0, py, 0, py + ph);
    pg.addColorStop(0, big ? '#fff1b8' : '#fde6a8'); pg.addColorStop(1, big ? '#f0a92a' : '#d8a046');
    ctx.fillStyle = pg; rr(x - pw / 2, py, pw, ph, 6); ctx.fill();
    ctx.strokeStyle = '#5e2f03'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#4a2602'; ctx.font = (big ? 16 : 13) + 'px ' + FONT_D; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(m + 'm', x, py + ph / 2 + 1);
  }
  const bRef = bestAtStart;
  if (bRef >= 5) {
    const x = fx + (bRef - dist) * PX_PER_M;
    if (x > -120 && x < W + 120) {
      const top = GROUND - 176;
      glow(x, top + 30, 70, [[0, 'rgba(255,214,98,.35)'], [1, 'rgba(255,214,98,0)']]);
      const pg = ctx.createLinearGradient(x - 3, 0, x + 3, 0);
      pg.addColorStop(0, '#8a5a12'); pg.addColorStop(0.5, '#fff0b8'); pg.addColorStop(1, '#8a5a12');
      ctx.fillStyle = pg; ctx.fillRect(x - 3, top, 6, GROUND - top + 2);
      crownAt(x, top - 8, 26);
      // 펄럭이는 깃발
      ctx.save(); ctx.translate(x + 3, top + 6);
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (let k = 0; k <= 10; k++) { const u = k / 10; ctx.lineTo(u * 96, Math.sin(t * 6 - u * 5) * 4 * u); }
      for (let k = 10; k >= 0; k--) { const u = k / 10; ctx.lineTo(u * 96, 40 + Math.sin(t * 6 - u * 5) * 4 * u); }
      ctx.closePath();
      const fg = ctx.createLinearGradient(0, 0, 0, 40); fg.addColorStop(0, '#ff5a48'); fg.addColorStop(1, '#a3151b');
      ctx.fillStyle = fg; ctx.fill(); ctx.strokeStyle = '#ffd75a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffe9a8'; ctx.font = '13px ' + FONT_D; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('BEST', 10, 13); ctx.font = '15px ' + FONT_D; ctx.fillText(fmt1(bRef) + 'm', 10, 29);
      ctx.restore();
    }
  }
}

/* ============================ character ============================ */
function charFootX() {
  const narrow = W < 700;
  if (state === 'title') return narrow ? W * 0.5 : W * 0.70;
  return narrow ? W * 0.48 : W * 0.45;
}
/* 2관절 IK — 무릎(황새의 발목 관절)이 진행 방향 뒤쪽으로 꺾인다 */
function solveKnee(hx, hy, ax, ay, L1, L2) {
  let dx = ax - hx, dy = ay - hy, d = Math.hypot(dx, dy) || 1;
  const dc = Math.min(d, (L1 + L2) * 0.999);
  const ux = dx / d, uy = dy / d;
  const a = (L1 * L1 - L2 * L2 + dc * dc) / (2 * dc);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  return [hx + ux * a - uy * h, hy + uy * a + ux * h];
}
function strokeSeg(x1, y1, x2, y2, w, col) {
  ctx.strokeStyle = col; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function drawLeg(H, K, A, tw, sw, cols, back) {
  const [light, mid, line] = cols;
  const base = back ? shade(mid, 0.28) : mid;
  const hi = back ? shade(light, 0.32) : light;
  const ol = back ? shade(line, 0.2) : line;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 외곽선
  strokeSeg(H[0], H[1], K[0], K[1], tw + 4.5, ol);
  strokeSeg(K[0], K[1], A[0], A[1], sw + 4.5, ol);
  // 몸통 색
  strokeSeg(H[0], H[1], K[0], K[1], tw, base);
  strokeSeg(K[0], K[1], A[0], A[1], sw, base);
  // 하이라이트(왼쪽 위 빛)
  const hl = (x1, y1, x2, y2, w) => {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    const ox = (-dy / L) * w * 0.22, oy = (dx / L) * w * 0.22;
    const s = dy >= 0 ? 1 : -1;
    ctx.globalAlpha = back ? 0.5 : 0.9;
    strokeSeg(x1 - ox * s, y1 - oy * s, x2 - ox * s, y2 - oy * s, w * 0.34, hi);
    ctx.globalAlpha = 1;
  };
  hl(H[0], H[1], K[0], K[1], tw);
  hl(K[0], K[1], A[0], A[1], sw);
  // 정강이 비늘 무늬
  ctx.strokeStyle = back ? 'rgba(40,12,20,.28)' : 'rgba(110,47,12,.32)'; ctx.lineWidth = 1.3;
  const dx = A[0] - K[0], dy = A[1] - K[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let k = 1; k <= 5; k++) {
    const u = 0.42 + k * 0.1, cx = K[0] + dx * u, cy = K[1] + dy * u, r = sw * 0.42;
    ctx.beginPath(); ctx.moveTo(cx - nx * r, cy - ny * r); ctx.quadraticCurveTo(cx + dx / L * 2.2, cy + dy / L * 2.2, cx + nx * r, cy + ny * r); ctx.stroke();
  }
  // 무릎 관절
  ctx.fillStyle = base; ctx.strokeStyle = ol; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(K[0], K[1], tw * 0.62, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = hi; ctx.globalAlpha = back ? 0.4 : 0.85;
  ctx.beginPath(); ctx.arc(K[0] - tw * 0.18, K[1] - tw * 0.2, tw * 0.22, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
}
function drawShoe(C, A, rot, ss, back) {
  const src = back ? (IMG.shoeBack[C.key] || IMG.shoe[C.key]) : IMG.shoe[C.key];
  if (!src || (src instanceof HTMLImageElement && !ready(src))) {
    ctx.fillStyle = back ? '#7a1a1a' : '#e24236';
    ctx.beginPath(); ctx.ellipse(A[0] + 8, A[1] + 12, 20, 11, 0, 0, TAU); ctx.fill();
    return;
  }
  ctx.save();
  ctx.translate(A[0], A[1]); ctx.rotate(rot);
  ctx.drawImage(src, -C.ankle[0] * ss, -C.ankle[1] * ss, C.shoeW * ss, C.shoeH * ss);
  ctx.restore();
}
function drawSweat(t, hx, hy, danger) {
  const n = 1 + Math.floor(danger * 3);
  const dir = theta > 0 ? -1 : 1;
  for (let i = 0; i < n; i++) {
    const u = (t * 1.9 + i * 0.31) % 1;
    const dx = dir * (14 + u * 52) + Math.sin(t * 11 + i * 2) * 5;
    const dy = -6 - u * 46 + u * u * 30 + i * 10;
    const r = 5.2 * (1 - 0.35 * u);
    const a = (1 - u) * Math.min(1, danger * 1.4 + 0.25);
    ctx.save(); ctx.translate(hx + dx, hy + dy); ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.8); ctx.bezierCurveTo(r * 1.1, -r * 0.5, r, r * 0.9, 0, r * 1.15);
    ctx.bezierCurveTo(-r, r * 0.9, -r * 1.1, -r * 0.5, 0, -r * 1.8); ctx.closePath();
    ctx.fillStyle = '#8fe3ff'; ctx.fill(); ctx.strokeStyle = '#2a7fa8'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(-r * 0.3, r * 0.1, r * 0.26, 0, TAU); ctx.fill();
    ctx.restore();
  }
  if (danger > 0.45) {
    ctx.save(); ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 18);
    ctx.font = '36px ' + FONT_D; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.strokeStyle = '#4a0d05'; ctx.strokeText('!', hx + 34 * dir * -1, hy - 40);
    ctx.fillStyle = '#ff6b4a'; ctx.fillText('!', hx + 34 * dir * -1, hy - 40);
    ctx.restore();
  }
}
function drawDizzy(t, hx, hy, alpha) {
  for (let i = 0; i < 3; i++) {
    const a = t * 3.2 + i * TAU / 3;
    star4(hx + Math.cos(a) * 34, hy + Math.sin(a) * 10, 8, '#ffe082', alpha * (0.65 + 0.35 * Math.sin(a)));
  }
}
function drawCharacter(t) {
  const C = cur();
  const body = IMG.body[charKey];
  const narrow = W < 700, isTitle = state === 'title';
  if (narrow && isTitle) return;            // 모바일 타이틀은 DOM 초상(.title-hero)이 대신 보여 준다
  const fx = charFootX();
  let legLen = narrow ? 150 : 204;
  let bw = C.bw * (narrow ? 0.84 : (isTitle ? 1.06 : 1));
  if (narrow && state === 'playing') {
    const f = 1 - 0.22 * clamp((Math.abs(theta) - 0.35) / (LIMIT - 0.35), 0, 1);
    legLen *= f; bw *= f;
  }
  const fallen = state === 'falling' || state === 'over';
  if (fallen) legLen *= (1 - 0.30 * clamp((state === 'falling' ? fallT : 1) / 0.4, 0, 1));

  const k = bw / C.bodyW;
  const px = (C.hips[0][0] + C.hips[1][0]) / 2, py = (C.hips[0][1] + C.hips[1][1]) / 2;
  const cosT = Math.cos(theta), sinT = Math.sin(theta);
  const bob = state === 'playing' ? -Math.abs(Math.sin(stepPhase)) * 3 : (isTitle ? Math.sin(t * 2.1) * 2.2 : 0);
  const squash = state === 'playing' ? 1 + 0.025 * Math.cos(stepPhase * 2) : (isTitle ? 1 + 0.012 * Math.sin(t * 4.2) : 1);
  // 넘어질 때 상체가 바닥을 파고들지 않도록 들어 올린다
  let lift0 = 0;
  if (fallen) {
    const xs = [-px * k, (C.bodyW - px) * k], ys = [-py * k - legLen, (C.bodyH - py) * k - legLen];
    let maxY = -1e9;
    for (const lx of xs) for (const ly of ys) maxY = Math.max(maxY, lx * sinT + ly * cosT);
    lift0 = Math.max(0, maxY - 4);
  }
  const toWorld = (lx, ly) => [fx + lx * cosT - ly * sinT, GROUND - lift0 + lx * sinT + ly * cosT];

  const ss = (bw * C.shoeRatio) / C.shoeW;
  const ankleH = (C.shoeH - C.ankle[1]) * ss * 0.9;
  const tw = bw * 0.085, sw = bw * 0.066;
  const legNom = legLen - ankleH;
  const L1 = legNom * 0.53, L2 = legNom * 0.53;

  // 바닥 그림자 · 타이틀 스포트라이트
  if (isTitle) {
    glow(fx, GROUND + 4, 150, [[0, C.glow + '.30)'], [0.55, C.glow + '.10)'], [1, C.glow + '0)']]);
  }
  ctx.fillStyle = 'rgba(0,0,0,.36)';
  ctx.beginPath(); ctx.ellipse(fx + (fallen ? fallDir * 40 : 0), GROUND + 8, bw * 0.5 * (1 - 0.2 * Math.abs(sinT)) + (fallen ? 30 : 0), 11, 0, 0, TAU); ctx.fill();

  // 다리 2개 (뒤 → 앞)
  const isT = isTitle, A0 = isT ? 14 : 24, liftH = 26;
  const phase = isT ? 0.55 : stepPhase;
  const order = [{ li: 0, ph: phase + Math.PI, back: true }, { li: 1, ph: phase, back: false }];
  for (const L of order) {
    const hp = C.hips[L.li];
    const H = toWorld((hp[0] - px) * k, (hp[1] - py) * k * squash - legLen + bob);
    let footX, lift = 0;
    if (isT) footX = fx + (L.li ? 15 : -15);
    else {
      footX = fx + Math.cos(L.ph) * A0 + theta * 12;
      lift = fallen ? 0 : Math.max(0, -Math.sin(L.ph)) * liftH;
    }
    const A = [footX, GROUND - lift - ankleH];
    const K = solveKnee(H[0], H[1], A[0], A[1], L1, L2);
    // 발 그림자
    ctx.fillStyle = 'rgba(0,0,0,' + (0.22 - lift * 0.005) + ')';
    ctx.beginPath(); ctx.ellipse(footX + C.shoeW * ss * 0.12, GROUND + 4, C.shoeW * ss * 0.42 * (1 - lift / 70), 4.5, 0, 0, TAU); ctx.fill();
    drawLeg(H, K, A, tw, sw, C.leg, L.back);
    const rot = fallen ? fallDir * 0.15 : -lift / liftH * 0.32;
    drawShoe(C, A, rot, ss, L.back);
  }

  // 상체 (발 접지점을 축으로 회전)
  ctx.save();
  ctx.translate(fx, GROUND - lift0); ctx.rotate(theta); ctx.translate(0, -legLen + bob);
  ctx.scale(1 / squash, squash);
  if (ready(body)) {
    ctx.drawImage(body, -px * k, -py * k, bw, C.bodyH * k);
  } else {
    ctx.fillStyle = '#f5c542';
    ctx.beginPath(); ctx.ellipse(0, -C.bodyH * k * 0.45, bw * 0.42, C.bodyH * k * 0.42, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();

  // 머리 위치(땀·어지러움)
  const head = toWorld((C.bodyW * C.headX - px) * k, (-py + C.bodyH * 0.22) * k - legLen + bob);
  const danger = state === 'playing' ? clamp((Math.abs(theta) - 0.50) / (LIMIT - 0.50), 0, 1) : (state === 'falling' ? 1 : 0);
  if (danger > 0.02 && state === 'playing') drawSweat(t, head[0], head[1] - 30, danger);
  if (state === 'over' || (state === 'falling' && fallT > 0.45)) drawDizzy(t, head[0], head[1] - 20, state === 'over' ? 1 : clamp((fallT - 0.45) / 0.3, 0, 1));

  // 꽝!
  if (fallen) {
    const bt = state === 'falling' ? fallT : 0.95;
    const fade = state === 'over' ? 0 : clamp(1 - (fallT - 0.55) / 0.4, 0, 1);
    if (fade > 0.01) {
      const u = clamp(bt / 0.22, 0, 1);
      ctx.save();
      ctx.translate(fx + 60 * fallDir, GROUND - 250); ctx.rotate(-0.10 * fallDir);
      ctx.scale(0.6 + u * 0.7, 0.6 + u * 0.7); ctx.globalAlpha = Math.min(1, fade * 1.5);
      // 폭발 별
      ctx.fillStyle = '#ffcf4a'; ctx.beginPath();
      for (let s = 0; s < 24; s++) { const a = s * TAU / 24, r = s % 2 ? 46 : 70; ctx.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#7a1a05'; ctx.lineWidth = 4; ctx.stroke();
      ctx.font = '58px ' + FONT_D;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = 12; ctx.strokeStyle = '#5c0a10'; ctx.strokeText('꽝!', 0, 2);
      ctx.fillStyle = '#ff4a3d'; ctx.fillText('꽝!', 0, 2);
      ctx.restore();
    }
  }
}

/* ============================ particles / waves / overlay fx ============================ */
function drawParticles() {
  for (const p of parts) {
    if (p.type === 'confetti') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color; ctx.globalAlpha = Math.min(1, p.life / 1.2);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore();
    } else if (p.type === 'spark') {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.5, 0, TAU); ctx.fill(); ctx.restore();
    } else if (p.type === 'dust') {
      const a = clamp(p.life / p.max, 0, 1) * 0.6;
      ctx.fillStyle = 'rgba(200,180,220,' + a + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a), 0, TAU); ctx.fill();
    }
  }
}
function drawWaves() {
  for (const w of waves) {
    const u = 1 - w.life / w.max, r = 20 + u * 260;
    ctx.strokeStyle = 'rgba(255,224,130,' + ((1 - u) * 0.8) + ')'; ctx.lineWidth = 6 * (1 - u) + 1.5;
    ctx.beginPath(); ctx.ellipse(w.x, w.y, r, r * 0.32, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,' + ((1 - u) * 0.35) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(w.x, w.y, r * 0.7, r * 0.22, 0, 0, TAU); ctx.stroke();
  }
}
function drawWindStreaks(t) {
  if (state !== 'playing' || gustUntil <= 0) return;
  ctx.save(); ctx.strokeStyle = 'rgba(200,240,255,.45)'; ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const y = 90 + hash(i * 3.3) * 360, len = 60 + hash(i * 1.7) * 90;
    const x = mod(hash(i * 5.1) * W + gustDir * t * 900, W + 200) - 100;
    ctx.lineWidth = 1.5 + hash(i) * 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - gustDir * len, y + Math.sin(t * 8 + i) * 3); ctx.stroke();
  }
  ctx.restore();
}
function drawOverlayFx(t) {
  if (stageFlash > 0.01) {
    ctx.fillStyle = 'rgba(255,236,190,' + Math.min(0.6, stageFlash * 0.5) + ')';
    ctx.fillRect(-20, -20, W + 40, 640);
  }
  if (state === 'playing') {
    const d = clamp((Math.abs(theta) - 0.52) / (LIMIT - 0.52), 0, 1);
    if (d > 0.01) {
      const g = ctx.createRadialGradient(W / 2, 300, Math.min(W, 600) * 0.25, W / 2, 300, Math.max(W, 600) * 0.72);
      const a = d * (0.30 + 0.10 * Math.sin(t * 16));
      g.addColorStop(0, 'rgba(255,60,40,0)'); g.addColorStop(1, 'rgba(255,50,30,' + a + ')');
      ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, 640);
    }
  }
  const vg = ctx.createLinearGradient(0, 505, 0, 600);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(5,0,10,.42)');
  ctx.fillStyle = vg; ctx.fillRect(0, 505, W, 95);
}

/* ============================ render loop ============================ */
function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(DPR * SW, 0, 0, DPR * SW, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  if (shake > 0.05) ctx.translate((Math.random() * 2 - 1) * shake * 0.5, (Math.random() * 2 - 1) * shake * 0.5);

  if (stageIdx === 0) drawStage0(t);
  else if (stageIdx === 1) drawStage1(t);
  else if (stageIdx === 2) drawStage2(t);
  else drawStage3(t);

  drawTrackMarks(t);
  drawCharacter(t);
  drawWindStreaks(t);
  drawParticles();
  drawWaves();
  drawOverlayFx(t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  if (!lastTs) lastTs = ts;
  let dt = (ts - lastTs) / 1000; lastTs = ts;
  if (dt > 0.1) dt = 0.1;
  if (CW < 2 || CH < 2) { resize(); if (CW < 2) return; }
  update(dt);
  render(ts / 1000);
}

/* ============================ how-to modal ============================ */
function openHowto() {
  howtoOpen = true;
  el.howtoModal.classList.add('open');
  el.howtoModal.setAttribute('aria-hidden', 'false');
  sndClick();
}
function closeHowto() {
  if (!howtoOpen) return;
  howtoOpen = false;
  el.howtoModal.classList.remove('open');
  el.howtoModal.setAttribute('aria-hidden', 'true');
  sndClick();
}
function switchTab(idx) {
  tabs.forEach((b) => {
    const on = Number(b.dataset.tab) === idx;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  panes.forEach((p) => p.classList.toggle('active', Number(p.dataset.pane) === idx));
  sndClick();
}

/* ============================ input ============================ */
function bindPad(btn, side) {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ensureAudio();
    try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    padPointers[side].add(e.pointerId);
    if (side === 'left') latchL = performance.now() + 60; else latchR = performance.now() + 60;
    btn.classList.add('held');
  });
  const up = (e) => {
    padPointers[side].delete(e.pointerId);
    if (padPointers[side].size === 0) btn.classList.remove('held');
  };
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('lostpointercapture', up);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}
function bindInputs() {
  window.addEventListener('keydown', (e) => {
    const k = e.code;
    if (k === 'Escape') { if (howtoOpen) closeHowto(); return; }
    if (howtoOpen) return;
    if (k === 'Space') {
      e.preventDefault();
      if (!e.repeat) {
        ensureAudio();
        if (state === 'title' || state === 'over') startGame();
      }
      return;
    }
    if (k === 'ArrowLeft' || k === 'KeyA') { e.preventDefault(); keyLeft = true; latchL = performance.now() + 60; el.padLeft.classList.add('held'); }
    else if (k === 'ArrowRight' || k === 'KeyD') { e.preventDefault(); keyRight = true; latchR = performance.now() + 60; el.padRight.classList.add('held'); }
  });
  window.addEventListener('keyup', (e) => {
    const k = e.code;
    if (k === 'ArrowLeft' || k === 'KeyA') { keyLeft = false; if (padPointers.left.size === 0) el.padLeft.classList.remove('held'); }
    else if (k === 'ArrowRight' || k === 'KeyD') { keyRight = false; if (padPointers.right.size === 0) el.padRight.classList.remove('held'); }
  });
  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInputs(); });

  bindPad(el.padLeft, 'left');
  bindPad(el.padRight, 'right');

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing' || howtoOpen) return;
    e.preventDefault();
    ensureAudio();
    const r = canvas.getBoundingClientRect();
    const side = (e.clientX - r.left) < r.width / 2 ? 'left' : 'right';
    canvasPointers.set(e.pointerId, side);
    if (side === 'left') latchL = performance.now() + 60; else latchR = performance.now() + 60;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  const cUp = (e) => { canvasPointers.delete(e.pointerId); };
  canvas.addEventListener('pointerup', cUp);
  canvas.addEventListener('pointercancel', cUp);
  canvas.addEventListener('lostpointercapture', cUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  el.btnStartTitle.addEventListener('click', () => { ensureAudio(); startGame(); });
  el.btnRetry.addEventListener('click', () => { ensureAudio(); startGame(); });
  el.btnChangeChar.addEventListener('click', () => { ensureAudio(); sndClick(); showTitle(); });
  el.btnHowto.addEventListener('click', openHowto);
  el.btnHowto2.addEventListener('click', openHowto);
  el.btnSound.addEventListener('click', () => { setSound(!soundOn); if (soundOn) sndClick(); else ensureAudio(); });
  el.howtoClose.addEventListener('click', closeHowto);
  el.howtoModal.addEventListener('click', (e) => { if (e.target === el.howtoModal) closeHowto(); });

  charCards.forEach((b) => b.addEventListener('click', () => selectChar(b.dataset.char, true)));
  tabs.forEach((b) => b.addEventListener('click', () => switchTab(Number(b.dataset.tab))));
}

/* ============================ host bridge (optional iframe postMessage) ============================ */
/* 단독 실행(window.parent === window)에서는 아무 것도 하지 않는다.
   iframe 안에서 열리면 아래 이벤트를 부모 창으로 postMessage 한다.
     DUCKJI_STORK_READY    준비 완료 · sync 응답
     DUCKJI_STORK_START    걷기 시작
     DUCKJI_STORK_GAMEOVER 게임 오버 (distance, title, character, isNewBest, plays ...)
     DUCKJI_STORK_TITLE    타이틀로 복귀
   부모 창 → 게임 명령:
     { type: 'DUCKJI_STORK_COMMAND', command: 'start' | 'restart' | 'home' | 'sync' | 'openHowto' | 'closeHowto' }
     { type: 'DUCKJI_STORK_COMMAND', command: 'setCharacter', character: 'duckji' | 'ducksoon' | 'ducksuri' }
     { type: 'DUCKJI_STORK_COMMAND', command: 'setSound', enabled: true | false }
   주소에 ?parentOrigin=https%3A%2F%2Fduckji.com 을 붙이면 그 출처로만 이벤트를 보낸다. */
const BRIDGE_VERSION = '1.0.0';
const PARENT_ORIGIN = (() => {
  try {
    if (window.parent === window) return '*';
    const q = new URLSearchParams(window.location.search).get('parentOrigin');
    return q || '*';
  } catch (e) { return '*'; }
})();
let bridgeRunSeq = 0;
let bridgeRunId = '';
let bridgeStartedAt = 0;
let bridgeStartedIso = '';

function bridgePost(type, payload) {
  if (window.parent === window) return;            // 단독 실행: 부모 창 없음 → 조용히 무시
  const msg = Object.assign({ type: type, version: BRIDGE_VERSION }, payload || {});
  try { window.parent.postMessage(msg, PARENT_ORIGIN); } catch (e) {}
}
function bridgeReadyPayload() {
  return {
    state: state,
    best: best,
    plays: plays,
    character: charKey,
    characterName: CHARS[charKey].name,
    soundOn: !!soundOn
  };
}
function bridgePostReady() {
  if (window.parent === window) return;
  bridgePost('DUCKJI_STORK_READY', bridgeReadyPayload());
}
function bridgeRunStart() {
  bridgeRunSeq += 1;
  bridgeStartedAt = Date.now();
  bridgeStartedIso = new Date(bridgeStartedAt).toISOString();
  bridgeRunId = 'sw-' + bridgeStartedAt.toString(36) + '-' + bridgeRunSeq.toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  bridgePost('DUCKJI_STORK_START', {
    character: charKey,
    characterName: CHARS[charKey].name,
    plays: plays,
    best: best,
    runId: bridgeRunId,
    startedAt: bridgeStartedIso
  });
}
function bridgeGameOver() {
  const d = Math.round(finalDist * 10) / 10;
  const now = Date.now();
  bridgePost('DUCKJI_STORK_GAMEOVER', {
    distance: d,
    title: titleFor(finalDist),
    character: charKey,
    characterName: CHARS[charKey].name,
    isNewBest: !!newRecord,
    plays: plays,
    best: best,
    stage: stageIdx + 1,
    stageName: STAGES[stageIdx].name,
    runId: bridgeRunId || ('sw-' + now.toString(36)),
    startedAt: bridgeStartedIso || null,
    playedAt: new Date(now).toISOString(),
    durationMs: bridgeStartedAt ? Math.max(0, now - bridgeStartedAt) : null
  });
}
function bridgeOnMessage(e) {
  if (window.parent === window) return;            // 단독 실행: 무시
  if (e.source !== window.parent) return;          // 부모 창에서 온 메시지만 처리
  if (PARENT_ORIGIN !== '*' && e.origin !== PARENT_ORIGIN) return;
  const data = e.data;
  if (!data || typeof data !== 'object' || data.type !== 'DUCKJI_STORK_COMMAND') return;
  switch (data.command) {
    case 'sync': bridgePostReady(); break;
    case 'start':
    case 'restart': if (state === 'title' || state === 'over') startGame(); break;
    case 'home': if (state !== 'title') showTitle(); break;
    case 'setCharacter': if (data.character && CHARS[data.character]) selectChar(data.character, true); break;
    case 'setSound': setSound(!!data.enabled); break;
    case 'openHowto': openHowto(); break;
    case 'closeHowto': closeHowto(); break;
    default: break;
  }
}
function bindHostBridge() {
  if (window.parent === window) return;
  window.addEventListener('message', bridgeOnMessage);
}

/* ============================ init ============================ */
function init() {
  loadSave();
  selectChar(charKey, false);
  syncTitleMeta();
  updateStageHud(0);
  updateSoundUi();         // 기본 ON (사운드 컨텍스트는 첫 제스처에 생성)
  resize();
  if (window.ResizeObserver) {
    try { new ResizeObserver(() => resize()).observe(el.stageWrap); } catch (e) {}
  }
  window.addEventListener('resize', resize);
  try { if (document.fonts && document.fonts.load) { document.fonts.load('20px DuckjiDisplay'); document.fonts.load('700 20px DuckjiSans'); } } catch (e) {}
  bindInputs();
  bindHostBridge();
  requestAnimationFrame(frame);
  bridgePostReady();        // iframe 호스트에 준비 완료 알림 (단독 실행에서는 무시)
}
init();

})();
