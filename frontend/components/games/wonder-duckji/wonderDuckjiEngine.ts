/* =============================================================================
 * 덕지 팡팡 v2 — 여덟 황금알 대모험 · 게임 엔진
 *
 * 프레임워크에 묶이지 않는 순수 TypeScript 엔진입니다.
 *   · React 컴포넌트(WonderDuckjiGame.tsx)와 standalone/index.html 이 이 파일 하나를 같이 씁니다.
 *   · mountWonderDuckji(호스트 요소, 옵션) → 핸들(destroy 등)
 *
 * v2 에서 달라진 점 (8길 규칙·수치·점수는 v1 과 동일)
 *   · 화면 비율 왜곡 없음: 900×460 게임 세계를 기기 픽셀비에 맞춰 선명하게, 남는 공간은 하늘·땅으로 자연스럽게 채움
 *   · 폰 세로 / 폰 가로 / PC 레이아웃 자동 전환, 가로에선 거의 전체화면 + 반투명 터치 버튼
 *   · 고정 타임스텝 물리(1/240초) — 60Hz 폰과 144Hz 모니터에서 점프 높이·속도가 같음
 *   · 시차 스크롤 배경·별·달, 새로 그린 적·과일·황금알·도끼, HD 캐릭터, 파티클·흔들림·보스 연출
 *   · 정밀 스케줄링 BGM(평상시/보스전) + 레이어드 효과음, 안드로이드 진동
 *   · 점프 입력 버퍼, 도끼 꾹 누르기 연사, 멀티터치, 탭 전환 시 자동 일시정지
 * ========================================================================== */

/* =============================== 공개 타입 =============================== */

/** 한 판(런)이 끝났을 때 결과 */
export type WonderDuckjiResult = {
  /** 런 전체 누적 점수 (길 보너스 포함) — v1 onScoreSubmit 의 score 와 같음 */
  score: number;
  /** 도달한 길 1~8 — v1 onScoreSubmit 의 stage 와 같음 */
  stage: number;
  /** 8길까지 모두 정복했는지 */
  cleared: boolean;
  isNewBest: boolean;
  fruits: number;
  eggs: number;
  enemies: number;
  bossHits: number;
  /** 실제 플레이 시간(초, 일시정지 제외) */
  playSeconds: number;
};

export type WonderDuckjiOptions = {
  /** 캐릭터 이미지 폴더. 기본값 "/game-files/wonder-duckji/assets" */
  imgBasePath?: string;
  /** v1 과 동일: 런 종료 시 1회 (score, 도달한 길 1~8) */
  onScoreSubmit?: (score: number, stage: number) => void;
  /** v2: 런 종료 시 1회, 상세 결과 */
  onRunEnd?: (result: WonderDuckjiResult) => void;
};

export type WonderDuckjiDebug = {
  phase: () => string;
  state: () => {
    stage: number;
    score: number;
    hearts: number;
    vitality: number;
    distance: number;
    bossHp: number | null;
    playerY: number;
    onGround: boolean;
    enemies: Array<{ type: string; x: number; y: number }>;
  };
  jump: () => void;
  attack: () => void;
  /** 테스트용: 보스 직전으로 이동 */
  skipToBoss: () => void;
  /** 테스트용: 보스에게 n 대미지 */
  hitBoss: (n: number) => void;
  /** 테스트용: 무적 */
  setGod: (on: boolean) => void;
  fps: () => number;
  quality: () => { dpr: number; particles: number; hd: boolean; level: number; drawMs: number };
  layout: () => { mode: string; s: number; view: { x: number; y: number; w: number; h: number }; controlsOverlay: boolean };
  controls: () => Array<{ ctl: string; x: number; y: number; w: number; h: number; visible: boolean }>;
};

export type WonderDuckjiHandle = {
  start: () => void;
  pause: () => void;
  resume: () => void;
  destroy: () => void;
  readonly debug: WonderDuckjiDebug;
};

/* =============================== 규칙 상수 (v1 과 동일) =============================== */

const VIEW_W = 900;
const VIEW_H = 460;
const GROUND_Y = 376;
const VIT_MAX = 16;
const MAX_HEARTS = 3;
const STAGE_GOAL = 680;

/* v2 전용 (연출·조작 감) */
const FIXED_DT = 1 / 240;
const JUMP_BUFFER = 0.12;
const INTRO_TIME = 1.55;
const RESUME_STEP = 0.4;
const CLEAR_DELAY = 1.25;
const DYING_TIME = 0.95;

const STORAGE_KEY = {
  bestScore: "wonder_duckji_best_score",
  bestStage: "wonder_duckji_best_stage",
  plays: "wonder_duckji_plays",
  settings: "wonder_duckji_settings_v2",
} as const;

const FONT_STACK =
  '"Jua", "Do Hyeon", "Pretendard Variable", "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
const UI_STACK =
  '"Pretendard Variable", "Pretendard", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Noto Sans CJK KR", sans-serif';

const C = {
  gold: "#f6c445",
  goldBright: "#ffe27a",
  goldDim: "#b68421",
  cream: "#fff7e6",
  muted: "#d7b9c8",
  danger: "#ff5d6c",
  ok: "#5be095",
  plum: "#150710",
  plumBorder: "#63274c",
} as const;

/* =============================== 길 데이터 =============================== */

type ImageKey =
  | "duckji"
  | "ducksoon"
  | "blaze"
  | "siren"
  | "kraken"
  | "peter"
  | "arc"
  | "nox"
  | "grimo"
  | "clow";

type Stage = {
  name: string;
  epithet: string;
  sky1: string;
  sky2: string;
  hill: string;
  bush: string;
  ground: string;
  dirt: string;
  bossName: string;
  bossImg: ImageKey;
  bossHp: number;
  speed: number;
  vitDrain: number;
  pitRate: number;
  enemyStep: number;
  bulletCount: number;
  bulletSpeed: number;
  shootCd: number;
  /** v2 연출용 강조색 (보스 오라·탄) */
  accent: string;
};

/** 여덟 길 — 수치는 v1 과 동일, epithet·accent 는 연출용 */
const STAGES: readonly Stage[] = [
  { name: "1길 · 불꽃 늑대 블레이즈", epithet: "불꽃 늑대", sky1: "#1b2e4b", sky2: "#3b5678", hill: "#21463a", bush: "#18332a", ground: "#468a44", dirt: "#5c3923", bossName: "블레이즈", bossImg: "blaze", bossHp: 5, speed: 248, vitDrain: 1.55, pitRate: 0.14, enemyStep: 245, bulletCount: 1, bulletSpeed: 295, shootCd: 1.65, accent: "#ff8a3d" },
  { name: "2길 · 바다 뱀 사이렌", epithet: "바다 뱀", sky1: "#102c44", sky2: "#225a7a", hill: "#143e52", bush: "#0e2c3b", ground: "#2c7c8c", dirt: "#1b3d4a", bossName: "사이렌", bossImg: "siren", bossHp: 6, speed: 256, vitDrain: 1.48, pitRate: 0.18, enemyStep: 230, bulletCount: 1, bulletSpeed: 325, shootCd: 1.5, accent: "#5ac8ff" },
  { name: "3길 · 심해 문어 크라켄", epithet: "심해 문어", sky1: "#0c1f33", sky2: "#16425b", hill: "#0f3045", bush: "#091e2c", ground: "#226873", dirt: "#112b33", bossName: "크라켄", bossImg: "kraken", bossHp: 7, speed: 264, vitDrain: 1.42, pitRate: 0.2, enemyStep: 215, bulletCount: 2, bulletSpeed: 340, shootCd: 1.42, accent: "#38d6c8" },
  { name: "4길 · 거짓 고양이 피터", epithet: "거짓 고양이", sky1: "#291c3a", sky2: "#52356b", hill: "#33224a", bush: "#211433", ground: "#5d3f7a", dirt: "#2d1a3d", bossName: "피터", bossImg: "peter", bossHp: 8, speed: 270, vitDrain: 1.36, pitRate: 0.22, enemyStep: 200, bulletCount: 2, bulletSpeed: 360, shootCd: 1.34, accent: "#8fe07a" },
  { name: "5길 · 하늘 독수리 아크", epithet: "하늘 독수리", sky1: "#1f2a4d", sky2: "#4b5d8c", hill: "#2a3559", bush: "#1c233d", ground: "#536996", dirt: "#27314a", bossName: "아크", bossImg: "arc", bossHp: 10, speed: 276, vitDrain: 1.3, pitRate: 0.24, enemyStep: 188, bulletCount: 2, bulletSpeed: 380, shootCd: 1.25, accent: "#ff5a5a" },
  { name: "6길 · 그림자 늑대 녹스", epithet: "그림자 늑대", sky1: "#1c1229", sky2: "#3c2152", hill: "#261638", bush: "#160c21", ground: "#4c2b66", dirt: "#21102e", bossName: "녹스", bossImg: "nox", bossHp: 11, speed: 282, vitDrain: 1.24, pitRate: 0.25, enemyStep: 178, bulletCount: 3, bulletSpeed: 395, shootCd: 1.18, accent: "#4aa8ff" },
  { name: "7길 · 바위 드래곤 그리모", epithet: "바위 드래곤", sky1: "#2e1414", sky2: "#63281e", hill: "#3d1a16", bush: "#260f0c", ground: "#753324", dirt: "#361510", bossName: "그리모", bossImg: "grimo", bossHp: 13, speed: 288, vitDrain: 1.18, pitRate: 0.26, enemyStep: 168, bulletCount: 3, bulletSpeed: 415, shootCd: 1.1, accent: "#f0c060" },
  { name: "8길 · 최종 수문장 클로우", epithet: "최종 수문장", sky1: "#14081f", sky2: "#3b114d", hill: "#240a33", bush: "#14051c", ground: "#571f6b", dirt: "#1f0929", bossName: "클로우", bossImg: "clow", bossHp: 15, speed: 295, vitDrain: 1.12, pitRate: 0.28, enemyStep: 158, bulletCount: 3, bulletSpeed: 435, shootCd: 1.0, accent: "#b07cff" },
];

const stageAt = (i: number): Stage => STAGES[Math.min(Math.max(i, 0), STAGES.length - 1)] as Stage;
const clampStage = (v: number): number => Math.min(Math.max(v, 1), STAGES.length);

type FruitKindName = "apple" | "banana" | "peach" | "melon";
type FruitKind = { kind: FruitKindName; val: number; pts: number };
const FRUIT_KINDS: readonly FruitKind[] = [
  { kind: "apple", val: 3, pts: 100 },
  { kind: "banana", val: 3, pts: 120 },
  { kind: "peach", val: 4, pts: 150 },
  { kind: "melon", val: 5, pts: 200 },
];
const FRUIT_COLOR: Record<FruitKindName, string> = { apple: "#ff4d5a", banana: "#ffe259", peach: "#ff8fb1", melon: "#f6c445" };

const IMAGE_KEYS: readonly ImageKey[] = ["duckji", "ducksoon", "blaze", "siren", "kraken", "peter", "arc", "nox", "grimo", "clow"];

/* =============================== 공용 함수 =============================== */

const numberFormatter = new Intl.NumberFormat("ko-KR");
const fmt = (v: number): string => numberFormatter.format(Math.round(v));
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);

function pick<T>(arr: readonly T[]): T {
  const v = arr[Math.floor(Math.random() * arr.length)];
  if (v === undefined) throw new Error("empty pool");
  return v;
}

type Rect = { x: number; y: number; w: number; h: number };
const rectHit = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexRgb(a);
  const [r2, g2, b2] = hexRgb(b);
  return `rgb(${Math.round(lerp(r1, r2, t))},${Math.round(lerp(g1, g2, t))},${Math.round(lerp(b1, b2, t))})`;
}
const lighten = (h: string, t: number): string => mix(h, "#ffffff", t);
const darken = (h: string, t: number): string => mix(h, "#000000", t);
function mixA(a: string, b: string, t: number, alpha: number): string {
  const [r1, g1, b1] = hexRgb(a);
  const [r2, g2, b2] = hexRgb(b);
  return `rgba(${Math.round(lerp(r1, r2, t))},${Math.round(lerp(g1, g2, t))},${Math.round(lerp(b1, b2, t))},${alpha.toFixed(3)})`;
}
function rgba(h: string, a: number): string {
  const [r, g, b] = hexRgb(h);
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

function readStoredInt(key: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw === null ? Number.NaN : parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}
function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 저장이 막힌 환경은 조용히 무시 */
  }
}

type GraphicsMode = "auto" | "high" | "low";
type Settings = {
  bgm: boolean;
  sfx: boolean;
  vibration: boolean;
  shake: boolean;
  graphics: GraphicsMode;
  autoRun: boolean;
  swap: boolean;
};
const DEFAULT_SETTINGS: Settings = { bgm: true, sfx: true, vibration: true, shake: true, graphics: "auto", autoRun: true, swap: false };

function readSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY.settings);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const v = JSON.parse(raw) as Partial<Settings>;
    const b = (x: unknown, d: boolean): boolean => (typeof x === "boolean" ? x : d);
    return {
      bgm: b(v.bgm, true),
      sfx: b(v.sfx, true),
      vibration: b(v.vibration, true),
      shake: b(v.shake, true),
      autoRun: b(v.autoRun, true),
      swap: b(v.swap, false),
      graphics: v.graphics === "high" || v.graphics === "low" || v.graphics === "auto" ? v.graphics : "auto",
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/* =============================== 캔버스 도우미 =============================== */

type Layer = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };

function makeLayer(w: number, h: number): Layer {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is not available");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

function rrect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

function starPath(c: CanvasRenderingContext2D, x: number, y: number, r: number, inner: number, rot: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) c.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    else c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath();
}

function heartPath(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.beginPath();
  c.moveTo(x, y + s * 0.3);
  c.bezierCurveTo(x, y, x - s * 0.5, y - s * 0.05, x - s * 0.5, y + s * 0.3);
  c.bezierCurveTo(x - s * 0.5, y + s * 0.6, x - s * 0.1, y + s * 0.75, x, y + s * 0.95);
  c.bezierCurveTo(x + s * 0.1, y + s * 0.75, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  c.bezierCurveTo(x + s * 0.5, y - s * 0.05, x, y, x, y + s * 0.3);
  c.closePath();
}

function scaleImage(src: HTMLImageElement | HTMLCanvasElement, tw: number, th: number): HTMLCanvasElement {
  let cur: HTMLImageElement | HTMLCanvasElement = src;
  let cw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  let ch = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const w = Math.max(1, Math.round(tw));
  const h = Math.max(1, Math.round(th));
  while (cw / 2 >= w && ch / 2 >= h) {
    const step = makeLayer(Math.ceil(cw / 2), Math.ceil(ch / 2));
    step.ctx.drawImage(cur, 0, 0, step.canvas.width, step.canvas.height);
    cur = step.canvas;
    cw = step.canvas.width;
    ch = step.canvas.height;
  }
  const out = makeLayer(w, h);
  out.ctx.drawImage(cur, 0, 0, w, h);
  return out.canvas;
}

function tintSilhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const l = makeLayer(src.width, src.height);
  l.ctx.drawImage(src, 0, 0);
  l.ctx.globalCompositeOperation = "source-in";
  l.ctx.fillStyle = color;
  l.ctx.fillRect(0, 0, src.width, src.height);
  return l.canvas;
}

/* =============================== 사운드 =============================== */

type Voice = "square" | "triangle" | "sine" | "sawtooth" | "pulse25" | "pulse12";
const midi = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

/* 평상시 테마 — v1 BGM 멜로디(C5 E5 G5 E5 A5 G5 E5 C5 | D5 F5 A5 F5 G5 E5 D5 C5) 를 8분음표로 */
const THEME_NORMAL = {
  lead: [72, 76, 79, 76, 81, 79, 76, 72, 74, 77, 81, 77, 79, 76, 74, 72],
  bass: [48, 48, 48, 48, 50, 50, 43, 43],
  chord: [
    [60, 64, 67],
    [62, 65, 69],
    [55, 59, 62],
  ],
};
/* 보스 테마 — v1 보스 멜로디(E4 G4 A4 B4 C5 B4 A4 G4 | F4 A4 C5 D5 E5 D5 C5 A4) */
const THEME_BOSS = {
  lead: [64, 67, 69, 71, 72, 71, 69, 67, 65, 69, 72, 74, 76, 74, 72, 69],
  bass: [45, 45, 45, 45, 41, 41, 43, 43],
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private waves = new Map<string, PeriodicWave>();
  private bgmTimer: number | null = null;
  private nextStep = 0;
  private step = 0;
  private disposed = false;
  private readonly Ctor: typeof AudioContext | undefined;
  bgmOn = true;
  sfxOn = true;
  boss = false;
  stage = 0;

  constructor() {
    this.Ctor =
      typeof window === "undefined"
        ? undefined
        : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  }

  unlock(): void {
    if (!this.bgmOn && !this.sfxOn) return;
    const ac = this.ensure();
    if (!ac) return;
    try {
      if (ac.state !== "running") void ac.resume();
      const b = ac.createBuffer(1, 1, 22050);
      const s = ac.createBufferSource();
      s.buffer = b;
      s.connect(ac.destination);
      s.start(0);
    } catch {
      /* 무시 */
    }
  }

  private ensure(): AudioContext | null {
    if (this.disposed || !this.Ctor) return null;
    if (this.ctx) return this.ctx;
    try {
      const ac = new this.Ctor();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 10;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      const master = ac.createGain();
      master.gain.value = 0.85;
      master.connect(comp);
      comp.connect(ac.destination);
      const bgm = ac.createGain();
      bgm.gain.value = 0.38;
      bgm.connect(master);
      const sfx = ac.createGain();
      sfx.gain.value = 0.95;
      sfx.connect(master);
      const len = Math.floor(ac.sampleRate * 0.5);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      this.ctx = ac;
      this.bgmBus = bgm;
      this.sfxBus = sfx;
      this.noise = buf;
      return ac;
    } catch {
      return null;
    }
  }

  private wave(ac: AudioContext, duty: number): PeriodicWave {
    const k = `p${duty}`;
    const got = this.waves.get(k);
    if (got) return got;
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let i = 1; i < n; i += 1) real[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
    const w = ac.createPeriodicWave(real, imag);
    this.waves.set(k, w);
    return w;
  }

  private live(kind: "bgm" | "sfx"): AudioContext | null {
    if (kind === "bgm" ? !this.bgmOn : !this.sfxOn) return null;
    const ac = this.ensure();
    if (!ac) return null;
    if (ac.state === "suspended") void ac.resume().catch(() => undefined);
    return ac;
  }

  private tone(bus: "bgm" | "sfx", at: number, freq: number, dur: number, voice: Voice, gain: number, slideTo?: number, attack = 0.004): void {
    const ac = this.live(bus);
    const dest = bus === "bgm" ? this.bgmBus : this.sfxBus;
    if (!ac || !dest) return;
    try {
      const t = Math.max(at, ac.currentTime);
      const osc = ac.createOscillator();
      if (voice === "pulse25") osc.setPeriodicWave(this.wave(ac, 0.25));
      else if (voice === "pulse12") osc.setPeriodicWave(this.wave(ac, 0.125));
      else osc.type = voice;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      /* 무시 */
    }
  }

  private hiss(bus: "bgm" | "sfx", at: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q = 0.8, sweepTo?: number): void {
    const ac = this.live(bus);
    const dest = bus === "bgm" ? this.bgmBus : this.sfxBus;
    if (!ac || !dest || !this.noise) return;
    try {
      const t = Math.max(at, ac.currentTime);
      const src = ac.createBufferSource();
      src.buffer = this.noise;
      const f = ac.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, t);
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
      f.Q.value = q;
      const g = ac.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(dest);
      src.start(t, Math.random() * 0.3);
      src.stop(t + dur + 0.02);
    } catch {
      /* 무시 */
    }
  }

  private now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  startBgm(): void {
    this.stopBgm();
    if (!this.bgmOn) return;
    const ac = this.live("bgm");
    if (!ac) return;
    this.step = 0;
    this.nextStep = ac.currentTime + 0.06;
    this.bgmTimer = window.setInterval(() => this.schedule(), 25);
    this.schedule();
  }

  stopBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  get bgmRunning(): boolean {
    return this.bgmTimer !== null;
  }

  private stepDur(): number {
    return this.boss ? 0.074 : 0.086 - this.stage * 0.0016;
  }

  private schedule(): void {
    const ac = this.ctx;
    if (!ac || this.disposed || !this.bgmOn || ac.state !== "running") return;
    if (this.nextStep < ac.currentTime - 0.1) this.nextStep = ac.currentTime + 0.03;
    while (this.nextStep < ac.currentTime + 0.14) {
      this.playStep(this.step, this.nextStep);
      this.nextStep += this.stepDur();
      this.step += 1;
    }
  }

  private playStep(step: number, t: number): void {
    const s = step % 32;
    const d = this.stepDur();
    if (this.boss) {
      const th = THEME_BOSS;
      if (s % 4 === 0) this.tone("bgm", t, 150, 0.12, "sine", 0.55, 42, 0.002);
      if (s % 8 === 4) {
        this.hiss("bgm", t, 0.1, 0.22, "bandpass", 1800, 0.7);
        this.tone("bgm", t, 200, 0.06, "triangle", 0.12, 120);
      }
      if (s % 2 === 1) this.hiss("bgm", t, 0.03, 0.05, "highpass", 7000, 0.6);
      const root = th.bass[Math.floor(s / 4)] ?? 45;
      this.tone("bgm", t, midi(root + (s % 2 ? 12 : 0)), d * 1.6, "triangle", 0.3, undefined, 0.003);
      if (s % 2 === 0) {
        const n = th.lead[s / 2];
        if (n !== undefined) {
          this.tone("bgm", t, midi(n + 12), d * 1.8, "pulse25", 0.07, undefined, 0.003);
          this.tone("bgm", t, midi(n), d * 1.8, "sawtooth", 0.025);
        }
      }
      return;
    }
    const th = THEME_NORMAL;
    if (s % 8 === 0 || s % 16 === 11) this.tone("bgm", t, 150, 0.13, "sine", 0.5, 42, 0.002);
    if (s % 8 === 4) {
      this.hiss("bgm", t, 0.1, 0.18, "bandpass", 1900, 0.7);
      this.tone("bgm", t, 190, 0.06, "triangle", 0.1, 120);
    }
    if (s % 2 === 0) this.hiss("bgm", t, 0.03, 0.05, "highpass", 7000, 0.6);
    if (s % 2 === 0) {
      const root = th.bass[Math.floor(s / 4)] ?? 48;
      this.tone("bgm", t, midi(root + (s % 4 === 2 ? 12 : 0)), d * 2.1, "triangle", 0.3, undefined, 0.003);
      const n = th.lead[s / 2];
      if (n !== undefined) this.tone("bgm", t, midi(n), d * 1.9, "pulse25", 0.075, undefined, 0.003);
    } else if (Math.floor(step / 32) % 2 === 1) {
      const ch = th.chord[Math.floor(s / 12) % th.chord.length] ?? [60, 64, 67];
      const n = ch[(s >> 1) % ch.length];
      if (n !== undefined) this.tone("bgm", t, midi(n + 12), d * 0.9, "pulse12", 0.035);
    }
  }

  /* ---------- 효과음 ---------- */
  jump(second: boolean): void {
    const t = this.now();
    if (second) this.tone("sfx", t, 420, 0.14, "square", 0.065, 900);
    else this.tone("sfx", t, 290, 0.14, "square", 0.07, 580);
  }
  land(): void {
    this.hiss("sfx", this.now(), 0.05, 0.05, "lowpass", 600, 0.7);
  }
  axe(): void {
    const t = this.now();
    this.tone("sfx", t, 520, 0.09, "triangle", 0.07, 220);
    this.hiss("sfx", t, 0.07, 0.04, "bandpass", 900, 1.2, 2400);
  }
  thunk(): void {
    const t = this.now();
    this.tone("sfx", t, 240, 0.12, "sawtooth", 0.08, 120);
    this.hiss("sfx", t, 0.05, 0.1, "highpass", 2400, 0.7);
  }
  clink(): void {
    const t = this.now();
    this.tone("sfx", t, 1200, 0.08, "square", 0.05, 900);
    this.tone("sfx", t + 0.03, 1800, 0.06, "sine", 0.04);
  }
  kill(): void {
    const t = this.now();
    this.tone("sfx", t, 330, 0.1, "square", 0.06, 660);
    this.tone("sfx", t, 140, 0.1, "sine", 0.28, 50, 0.002);
    this.hiss("sfx", t, 0.06, 0.12, "highpass", 2200, 0.7);
  }
  fruit(): void {
    const t = this.now();
    this.tone("sfx", t, 587, 0.07, "sine", 0.09);
    this.tone("sfx", t + 0.055, 880, 0.1, "sine", 0.09);
  }
  egg(): void {
    const t = this.now();
    this.tone("sfx", t, 440, 0.06, "square", 0.07);
    this.tone("sfx", t + 0.05, 660, 0.08, "square", 0.07);
    this.tone("sfx", t + 0.1, 990, 0.12, "square", 0.07);
  }
  item(): void {
    const t = this.now();
    [659, 784, 988, 1318].forEach((f, i) => this.tone("sfx", t + i * 0.05, f, 0.12, "pulse25", 0.07));
    this.tone("sfx", t + 0.2, 2093, 0.25, "sine", 0.04);
  }
  hurt(): void {
    const t = this.now();
    this.tone("sfx", t, 160, 0.24, "sawtooth", 0.1, 65);
    this.hiss("sfx", t, 0.14, 0.14, "lowpass", 900, 0.8);
  }
  guard(): void {
    const t = this.now();
    this.tone("sfx", t, 700, 0.12, "square", 0.06, 350);
    this.hiss("sfx", t, 0.1, 0.12, "highpass", 3000, 0.7);
  }
  fall(): void {
    this.tone("sfx", this.now(), 600, 0.5, "triangle", 0.08, 90);
  }
  bossHit(): void {
    const t = this.now();
    this.tone("sfx", t, 240, 0.12, "sawtooth", 0.08, 120);
    this.tone("sfx", t, 120, 0.14, "sine", 0.35, 45, 0.002);
    this.hiss("sfx", t, 0.08, 0.14, "bandpass", 1400, 0.9);
  }
  bossAppear(): void {
    const t = this.now();
    for (let i = 0; i < 3; i += 1) {
      this.tone("sfx", t + i * 0.28, 440, 0.22, "sawtooth", 0.06, 660);
    }
    this.tone("sfx", t, 70, 0.9, "sine", 0.3, 50);
  }
  bossDown(): void {
    const t = this.now();
    this.hiss("sfx", t, 0.6, 0.3, "lowpass", 1800, 0.7, 120);
    this.tone("sfx", t, 110, 0.6, "sine", 0.45, 35, 0.002);
    [523, 659, 784, 1046].forEach((f, i) => this.tone("sfx", t + 0.3 + i * 0.1, f, 0.16, "triangle", 0.1));
  }
  clear(): void {
    const t = this.now();
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone("sfx", t + i * 0.09, f, 0.18, "pulse25", 0.08));
    this.tone("sfx", t + 0.45, 2093, 0.4, "sine", 0.05);
  }
  gameOver(): void {
    const t = this.now();
    [523, 440, 349, 262].forEach((f, i) => this.tone("sfx", t + i * 0.16, f, 0.24, "triangle", 0.1));
    this.tone("sfx", t + 0.66, 98, 0.8, "sine", 0.25, 70);
  }
  count(go: boolean): void {
    const t = this.now();
    if (go) {
      this.tone("sfx", t, 880, 0.26, "pulse25", 0.085);
      this.tone("sfx", t, 1320, 0.26, "square", 0.035);
    } else this.tone("sfx", t, 440, 0.12, "pulse25", 0.075);
  }
  click(): void {
    this.tone("sfx", this.now(), 900, 0.035, "sine", 0.05, 1200);
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === "running") void this.ctx.suspend().catch(() => undefined);
  }
  resume(): void {
    if (this.ctx && this.ctx.state === "suspended" && (this.bgmOn || this.sfxOn)) void this.ctx.resume().catch(() => undefined);
  }
  dispose(): void {
    this.disposed = true;
    this.stopBgm();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}

/* =============================== 내부 타입 =============================== */

type Phase = "loading" | "title" | "intro" | "playing" | "boss" | "paused" | "clearing" | "dying" | "clear" | "gameover" | "final";

type Player = {
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
  jumps: number;
  onGround: boolean;
  skate: boolean;
  invulnTimer: number;
  fairyTimer: number;
  atkCooldown: number;
  stumbleTimer: number;
  runFrame: number;
};

type Fruit = FruitKind & { x: number; y: number; ph: number };
type Egg = { x: number; y: number; w: number; h: number; ph: number };
type DropKind = "skate" | "fairy" | "meat";
type Drop = { x: number; y: number; vy: number; kind: DropKind };
type EnemyKind = "snail" | "snake" | "bat" | "firebat" | "rock" | "beetle" | "fire" | "log";
type Enemy = {
  type: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  baseY: number;
  t: number;
  hp: number;
  indestructible?: boolean;
  shot?: boolean;
  flash: number;
};
type Pit = { x: number; w: number };
type Axe = { x: number; y: number; vx: number; vy: number; rot: number };
type Boss = {
  name: string;
  imgKey: ImageKey;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  t: number;
  shootTimer: number;
  hitFlash: number;
};
type Bullet = { x: number; y: number; vx: number; vy: number; r: number; boss: boolean };

/** 0 점(빛) · 1 불꽃선 · 2 별 · 3 조각 · 4 연기 */
type Particle = { x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; size: number; color: string; shape: 0 | 1 | 2 | 3 | 4; rot: number; vr: number; screen: boolean };
type Popup = { x: number; y: number; text: string; color: string; t: number; life: number; size: number };
type Ring = { x: number; y: number; r0: number; r1: number; t: number; life: number; color: string; width: number };
type Banner = { text: string; sub: string; color: string; t: number; life: number; big: boolean };

type Layout = {
  W: number;
  H: number;
  mode: "portrait" | "landscape";
  s: number;
  view: Rect;
  hud: Rect;
  hudInside: boolean;
  btnReserve: number;
  controls: Rect;
  controlsOverlay: boolean;
  hint: Rect | null;
  ins: { t: number; r: number; b: number; l: number };
  pad: number;
};

type SpriteCache = { img: HTMLCanvasElement; white: HTMLCanvasElement; w: number; h: number };

/* =============================== 아이콘 =============================== */

const ICON = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="s" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="s" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"/><path class="s" d="M19.4 13.5l1.6 1.2-1.8 3.1-1.9-.6a7.6 7.6 0 0 1-1.8 1l-.4 2h-3.6l-.4-2a7.6 7.6 0 0 1-1.8-1l-1.9.6L5.6 14.7l1.6-1.2a7 7 0 0 1 0-2.9L5.6 9.3l1.8-3.1 1.9.6a7.6 7.6 0 0 1 1.8-1l.4-2h3.6l.4 2a7.6 7.6 0 0 1 1.8 1l1.9-.6 1.8 3.1-1.6 1.2a7 7 0 0 1 0 2.9z"/></svg>',
  full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M5 12h11M12 7l5 5-5 5"/><circle cx="5" cy="12" r="1.6"/></svg>',
  pad: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M9 12H4M6.5 9.5l-2.5 2.5 2.5 2.5M15 12h5M17.5 9.5l2.5 2.5-2.5 2.5"/></svg>',
  jump: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M12 19V6M6.5 11.5L12 6l5.5 5.5"/></svg>',
  axe: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 3.5c3.6.4 6.4 3.2 6.8 6.8l-6.4-1.2-1.6-1.6z"/><path class="s" d="M13 9L4.5 19.5"/></svg>',
  left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5v14L6 12z"/></svg>',
  right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5v14L18 12z"/></svg>',
  rotate: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect class="s" x="7" y="3" width="10" height="18" rx="2"/><path class="s" d="M3 14a9 9 0 0 0 6 7M21 10a9 9 0 0 0-6-7"/></svg>',
};

/* =============================== DOM 템플릿 =============================== */

const BOSS_ROSTER = STAGES.map(
  (s, i) => `<figure><img data-sprite="${s.bossImg}" alt=""><figcaption>${i + 1}길 ${s.bossName}<small>HP ${s.bossHp}</small></figcaption></figure>`,
).join("");

const GUIDE_TABS = [
  `
<div class="wdj-guide-item"><div class="wdj-guide-ico">🏃</div><div><strong>기본은 간편 오토런!</strong>덕지가 알아서 앞으로 달려요. <b>점프</b>와 <b>도끼</b> 버튼 두 개만 누르면 됩니다. 가로 화면에선 화면 왼쪽을 탭하면 점프, 오른쪽을 탭하면 도끼예요.</div></div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">⬆️</div><div><strong>2단 점프</strong>공중에서 한 번 더 누르면 2단 점프! 착지 직전에 미리 눌러도 착지하자마자 뛰어요.</div></div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">🪓</div><div><strong>도끼는 꾹 누르면 연사</strong>버튼이나 키를 누르고 있으면 계속 던져요.</div></div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">🕹️</div><div><strong>클래식 모드</strong>위쪽 모드 버튼이나 설정에서 바꾸면 ◀ ▶ 로 직접 움직여요.</div></div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">⌨️</div><div><strong>PC 키보드</strong><kbd>Space</kbd>/<kbd>↑</kbd>/<kbd>W</kbd> 점프 · <kbd>Z</kbd>/<kbd>J</kbd>/<kbd>Enter</kbd> 도끼 · <kbd>←</kbd><kbd>→</kbd>/<kbd>A</kbd><kbd>D</kbd> 이동 · <kbd>Esc</kbd> 일시정지</div></div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">🍎</div><div><strong>체력 게이지</strong>달리는 동안 체력이 줄어요. 과일로 채우세요. 체력이 0이 되거나 적·낭떠러지에 당하면 하트가 1개 줄어요.</div></div>`,
  `
<div class="wdj-guide-item"><div class="wdj-guide-ico">🥚</div><div><strong>황금알을 깨세요!</strong>도끼로 맞히거나 밟으면 알이 깨지며 보상이 나와요.</div></div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">🛹</div><div><strong>스케이트보드</strong>더 빨리 달리고, 1번 부딪혀도 보드만 깨지고 덕지는 무사해요.</div></div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">🧚</div><div><strong>덕순 요정 (무적)</strong>8초 동안 덕순 요정이 맴돌며 닿는 적을 모두 날려버려요.</div></div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">🍖</div><div><strong>황금 고기</strong>체력을 한 번에 다 채우고 +500점!</div></div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">🍌</div><div><strong>과일 점수</strong>사과 +100 · 바나나 +120 · 복숭아 +150 · 황금멜론 +200 · 잡몹 +220 · 보스 1방 +150 · 길 클리어 1000 + 남은 체력×50 + 길 보너스</div></div>`,
  `
<div class="wdj-roster">${BOSS_ROSTER}</div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">🔥</div><div><strong>뒤로 갈수록 늘어나는 함정</strong>2길부터 <b>불기둥</b>(도끼 안 통함·점프로), 3길부터 <b>굴러오는 바위</b>(2방), 4길부터 <b>화염박쥐</b>(불탄 낙하), 5길부터 <b>2방 맷집 갑충</b>!</div></div>
<div class="wdj-guide-item"><div class="wdj-guide-ico">🪵</div><div><strong>통나무 주의</strong>도끼로 안 부서지고, 걸리면 비틀거리며 체력 -2. 점프로 넘어가세요.</div></div>`,
];

const ROOT_HTML = `
<canvas class="wdj-canvas" role="img" aria-label="덕지 팡팡 게임 화면. 점프는 Space 또는 위 화살표, 도끼는 Z 키입니다."></canvas>
<div class="wdj-probe" aria-hidden="true"></div>
<div class="wdj-topbtns">
  <button type="button" class="wdj-iconbtn wdj-only-play" data-act="pause" aria-label="일시정지" title="일시정지 (Esc)">${ICON.pause}</button>
  <button type="button" class="wdj-iconbtn" data-act="mode" aria-label="조작 방식 바꾸기" title="오토런 / 클래식">${ICON.auto}</button>
  <button type="button" class="wdj-iconbtn" data-act="sound" aria-label="소리 끄기" title="소리 켜기/끄기">${ICON.soundOn}</button>
  <button type="button" class="wdj-iconbtn" data-act="fullscreen" aria-label="전체화면" title="전체화면" hidden>${ICON.full}</button>
  <button type="button" class="wdj-iconbtn" data-act="settings" aria-label="설정" title="설정">${ICON.gear}</button>
</div>
<div class="wdj-controls" aria-label="조작 버튼">
  <button type="button" class="wdj-ctl wdj-ctl-move" data-ctl="left" aria-label="뒤로">${ICON.left}</button>
  <button type="button" class="wdj-ctl wdj-ctl-move" data-ctl="right" aria-label="앞으로">${ICON.right}</button>
  <button type="button" class="wdj-ctl wdj-ctl-jump" data-ctl="jump" aria-label="점프">${ICON.jump}<b>점프</b><small>Space</small></button>
  <button type="button" class="wdj-ctl wdj-ctl-axe" data-ctl="axe" aria-label="도끼 던지기">${ICON.axe}<b>도끼</b><small>Z</small></button>
</div>
<div class="wdj-rotate" hidden>
  ${ICON.rotate}<span>폰을 <b>가로</b>로 돌리면 화면이 훨씬 커져요</span>
  <button type="button" class="wdj-chip" data-act="landscape" hidden>가로 전체화면</button>
</div>

<div class="wdj-screen wdj-loading" data-screen="loading">
  <div class="wdj-loader">
    <div class="wdj-logo">덕지 팡팡</div>
    <div class="wdj-loadbar"><i data-bind="loadbar"></i></div>
    <small>모험 준비 중…</small>
  </div>
</div>

<div class="wdj-screen" data-screen="title" hidden>
  <div class="wdj-panel wdj-panel-title" role="dialog" aria-modal="false" aria-label="덕지 팡팡 시작 화면">
    <div class="wdj-heroes">
      <img data-sprite="ducksoon" alt="덕순" class="wdj-hero wdj-hero-l">
      <img data-sprite="duckji" alt="덕지" class="wdj-hero wdj-hero-m">
      <img data-sprite="blaze" alt="블레이즈" class="wdj-hero wdj-hero-r" data-bind-src="titleBoss">
    </div>
    <div class="wdj-title-text">
      <h1 class="wdj-logo">덕지 팡팡</h1>
      <p class="wdj-tagline">여덟 황금알 대모험</p>
      <p class="wdj-desc">여덟 길 수문장을 돌파하는 횡스크롤 액션! 과일로 체력을 지키고, 황금알을 깨서 스케이트보드와 덕순 요정을 얻으세요.</p>
      <div class="wdj-stats">
        <div class="wdj-stat"><small>최고 점수</small><strong data-bind="best">0</strong></div>
        <div class="wdj-stat"><small>최고 길</small><strong data-bind="bestStage">1길</strong></div>
        <div class="wdj-stat"><small>도전 횟수</small><strong data-bind="plays">0</strong></div>
      </div>
      <div class="wdj-seg wdj-mode-seg" role="radiogroup" aria-label="조작 방식">
        <button type="button" role="radio" data-setting="autoRun" data-value="on">🏃 오토런 <small>점프·도끼만</small></button>
        <button type="button" role="radio" data-setting="autoRun" data-value="off">🕹️ 클래식 <small>◀ ▶ 직접 이동</small></button>
      </div>
      <div class="wdj-btnrow">
        <button type="button" class="wdj-btn wdj-btn-sub" data-act="guide">게임방법</button>
        <button type="button" class="wdj-btn wdj-btn-main" data-act="start">모험 시작! 🥚</button>
      </div>
      <p class="wdj-keyhint"><kbd>Space</kbd> 점프 · <kbd>Z</kbd> 도끼 · <kbd>←</kbd><kbd>→</kbd> 이동 · <kbd>Enter</kbd> 시작</p>
    </div>
  </div>
</div>

<div class="wdj-screen" data-screen="pause" hidden>
  <div class="wdj-panel wdj-panel-small" role="dialog" aria-modal="true" aria-label="일시정지">
    <h2 class="wdj-logo">일시정지</h2>
    <p data-bind="pauseStage">1길</p>
    <div class="wdj-btncol">
      <button type="button" class="wdj-btn wdj-btn-main" data-act="resume">계속하기 ▶</button>
      <button type="button" class="wdj-btn wdj-btn-sub" data-act="restart">1길부터 다시</button>
      <div class="wdj-btnrow">
        <button type="button" class="wdj-btn wdj-btn-sub" data-act="guide">게임방법</button>
        <button type="button" class="wdj-btn wdj-btn-sub" data-act="title">타이틀로</button>
      </div>
    </div>
  </div>
</div>

<div class="wdj-screen" data-screen="clear" hidden>
  <div class="wdj-panel wdj-panel-result" role="dialog" aria-modal="false" aria-labelledby="wdj-clear-title">
    <div class="wdj-result-art"><img data-bind-src="clearBoss" alt=""><span class="wdj-ko">격파!</span></div>
    <h2 class="wdj-logo" id="wdj-clear-title" data-bind="clearTitle">블레이즈 격파!</h2>
    <div class="wdj-bonus">
      <div><span>길 클리어</span><b>+1,000</b></div>
      <div><span>남은 체력</span><b data-bind="bonusVit">+0</b></div>
      <div><span>길 보너스</span><b data-bind="bonusStage">+0</b></div>
    </div>
    <div class="wdj-final"><small>현재 점수</small><strong data-bind="clearScore">0</strong></div>
    <div class="wdj-next"><img data-bind-src="nextBoss" alt=""><div><small>다음 관문 · 난이도 상승!</small><b data-bind="nextName">2길</b></div></div>
    <div class="wdj-btnrow">
      <button type="button" class="wdj-btn wdj-btn-sub" data-act="guide">게임방법</button>
      <button type="button" class="wdj-btn wdj-btn-main" data-act="next">다음 길로 ▶</button>
    </div>
  </div>
</div>

<div class="wdj-screen" data-screen="gameover" hidden>
  <div class="wdj-panel wdj-panel-result" role="dialog" aria-modal="false" aria-labelledby="wdj-over-title">
    <h2 class="wdj-logo wdj-logo-sad" id="wdj-over-title">게임 오버</h2>
    <p data-bind="overStage">1길에서 멈췄어요</p>
    <div class="wdj-final"><small>최종 점수</small><strong data-bind="overScore">0</strong></div>
    <div class="wdj-newbest" data-bind="overNew" hidden>🏆 신기록 달성!</div>
    <div class="wdj-stats wdj-stats-4">
      <div class="wdj-stat"><small>도달</small><strong data-bind="rStage">1길</strong></div>
      <div class="wdj-stat"><small>처치</small><strong data-bind="rEnemies">0</strong></div>
      <div class="wdj-stat"><small>과일</small><strong data-bind="rFruits">0</strong></div>
      <div class="wdj-stat"><small>황금알</small><strong data-bind="rEggs">0</strong></div>
    </div>
    <p class="wdj-records">최고 점수 <b data-bind="best">0</b> · 최고 <b data-bind="bestStage">1길</b> · 도전 <b data-bind="plays">0</b>회</p>
    <div class="wdj-btnrow">
      <button type="button" class="wdj-btn wdj-btn-sub" data-act="title">타이틀</button>
      <button type="button" class="wdj-btn wdj-btn-main" data-act="start">다시 도전!</button>
    </div>
  </div>
</div>

<div class="wdj-screen" data-screen="final" hidden>
  <div class="wdj-panel wdj-panel-result" role="dialog" aria-modal="false" aria-labelledby="wdj-final-title">
    <div class="wdj-heroes wdj-heroes-final">
      <img data-sprite="ducksoon" alt="" class="wdj-hero wdj-hero-l">
      <img data-sprite="duckji" alt="" class="wdj-hero wdj-hero-m">
      <img data-sprite="clow" alt="" class="wdj-hero wdj-hero-r wdj-hero-ko">
    </div>
    <h2 class="wdj-logo" id="wdj-final-title">8길 완전 정복!</h2>
    <p>여덟 황금알을 모두 구출했어요!</p>
    <div class="wdj-final"><small>최종 점수</small><strong data-bind="finalScore">0</strong></div>
    <div class="wdj-newbest" data-bind="finalNew" hidden>🏆 신기록 달성!</div>
    <p class="wdj-records">최고 점수 <b data-bind="best">0</b> · 도전 <b data-bind="plays">0</b>회</p>
    <div class="wdj-btnrow">
      <button type="button" class="wdj-btn wdj-btn-sub" data-act="title">타이틀</button>
      <button type="button" class="wdj-btn wdj-btn-main" data-act="start">처음부터 다시!</button>
    </div>
  </div>
</div>

<div class="wdj-modal" data-modal="guide" hidden>
  <div class="wdj-modal-card" role="dialog" aria-modal="true" aria-labelledby="wdj-guide-title">
    <div class="wdj-modal-head">
      <h2 id="wdj-guide-title">📖 덕지 팡팡 게임 방법</h2>
      <button type="button" class="wdj-chip" data-act="closeModal">닫기 ✕</button>
    </div>
    <div class="wdj-tabs" role="tablist" aria-label="게임 방법 항목">
      <button type="button" role="tab" data-tab="0" aria-selected="true">조작법</button>
      <button type="button" role="tab" data-tab="1" aria-selected="false">알 &amp; 아이템</button>
      <button type="button" role="tab" data-tab="2" aria-selected="false">8길 보스 &amp; 팁</button>
    </div>
    <div class="wdj-modal-body" role="tabpanel">
      <div data-tabpanel="0">${GUIDE_TABS[0]}</div>
      <div data-tabpanel="1" hidden>${GUIDE_TABS[1]}</div>
      <div data-tabpanel="2" hidden>${GUIDE_TABS[2]}</div>
    </div>
  </div>
</div>

<div class="wdj-modal" data-modal="settings" hidden>
  <div class="wdj-modal-card wdj-modal-narrow" role="dialog" aria-modal="true" aria-labelledby="wdj-settings-title">
    <div class="wdj-modal-head">
      <h2 id="wdj-settings-title">⚙️ 설정</h2>
      <button type="button" class="wdj-chip" data-act="closeModal">닫기 ✕</button>
    </div>
    <div class="wdj-modal-body">
      <div class="wdj-setrow wdj-setrow-col">
        <span>조작 방식</span>
        <div class="wdj-seg wdj-seg-2" role="radiogroup" aria-label="조작 방식">
          <button type="button" role="radio" data-setting="autoRun" data-value="on">오토런</button>
          <button type="button" role="radio" data-setting="autoRun" data-value="off">클래식 (◀ ▶)</button>
        </div>
      </div>
      <div class="wdj-setrow"><span>버튼 좌우 바꾸기 <small>(도끼 왼쪽 · 점프 오른쪽)</small></span><button type="button" class="wdj-toggle" role="switch" aria-checked="false" aria-label="버튼 좌우 바꾸기" data-setting="swap"><i></i></button></div>
      <div class="wdj-setrow"><span>배경음악</span><button type="button" class="wdj-toggle" role="switch" aria-checked="true" aria-label="배경음악" data-setting="bgm"><i></i></button></div>
      <div class="wdj-setrow"><span>효과음</span><button type="button" class="wdj-toggle" role="switch" aria-checked="true" aria-label="효과음" data-setting="sfx"><i></i></button></div>
      <div class="wdj-setrow" data-row="vibration"><span>진동 <small>(안드로이드)</small></span><button type="button" class="wdj-toggle" role="switch" aria-checked="true" aria-label="진동" data-setting="vibration"><i></i></button></div>
      <div class="wdj-setrow"><span>화면 흔들림</span><button type="button" class="wdj-toggle" role="switch" aria-checked="true" aria-label="화면 흔들림" data-setting="shake"><i></i></button></div>
      <div class="wdj-setrow wdj-setrow-col">
        <span>그래픽</span>
        <div class="wdj-seg" role="radiogroup" aria-label="그래픽 품질">
          <button type="button" role="radio" data-setting="graphics" data-value="auto">자동</button>
          <button type="button" role="radio" data-setting="graphics" data-value="high">고화질</button>
          <button type="button" role="radio" data-setting="graphics" data-value="low">절전</button>
        </div>
        <small class="wdj-setnote">자동: 기기 성능에 맞춰 해상도·이펙트를 조절해요.</small>
      </div>
    </div>
  </div>
</div>
<div class="wdj-sr" aria-live="polite" data-bind="live"></div>
`;

/* =============================== 엔진 =============================== */

class WonderDuckjiGame {
  private readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly probe: HTMLDivElement;
  private readonly base: string;
  private readonly opts: WonderDuckjiOptions;
  private readonly sound = new SoundEngine();
  private settings: Settings;

  /* 흐름 */
  private phase: Phase = "loading";
  private phaseAt = 0;
  private pausedFrom: Phase | null = null;
  private introKind: "stage" | "resume" = "stage";
  private resumeTo: "playing" | "boss" = "playing";
  private introShown = -1;
  private modal: "guide" | "settings" | null = null;
  private modalPausedGame = false;

  /* 기록 */
  private bestScore = 0;
  private bestStage = 1;
  private plays = 0;
  private runBestBefore = 0;

  /* 판 상태 (v1 과 동일한 변수) */
  private stageIdx = 0;
  private score = 0;
  private hearts = MAX_HEARTS;
  private vitality = VIT_MAX;
  private vitTimer = 0;
  private distance = 0;
  private cameraX = 0;
  private spawnCursor = 460;
  private keys = { left: false, right: false };
  private player: Player = { x: 150, y: GROUND_Y - 64, w: 50, h: 64, vy: 0, jumps: 0, onGround: true, skate: false, invulnTimer: 0, fairyTimer: 0, atkCooldown: 0, stumbleTimer: 0, runFrame: 0 };
  private axes: Axe[] = [];
  private fruits: Fruit[] = [];
  private eggs: Egg[] = [];
  private drops: Drop[] = [];
  private enemies: Enemy[] = [];
  private pits: Pit[] = [];
  private boss: Boss | null = null;
  private bullets: Bullet[] = [];

  /* v2 입력 */
  private jumpBuffer = 0;
  private axeHeld = false;
  private axePointers = new Set<number>();
  private ctlPointers = new Map<number, string>();
  private god = false;
  private runStats = { fruits: 0, eggs: 0, enemies: 0, bossHits: 0, playSeconds: 0 };

  /* 시간 */
  private rafId: number | null = null;
  private lastTs = 0;
  private real = 0;
  private fx = 0;
  private acc = 0;

  /* 레이아웃·렌더 */
  private layout: Layout | null = null;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private needsLayout = true;
  private layoutKey = "";
  private lastLayoutAt = -1;
  private imagesVersion = 0;
  private fontsVersion = 0;
  private stageLayersFor = "";
  private skyLayer: Layer | null = null;
  private strips: { clouds: Layer; far: Layer; mid: Layer; ground: Layer } | null = null;
  private spriteCache = new Map<string, SpriteCache>();
  private iconCache = new Map<string, HTMLCanvasElement>();
  private axeSprite: HTMLCanvasElement | null = null;
  private glow = new Map<string, HTMLCanvasElement>();
  private images = new Map<ImageKey, HTMLImageElement>();
  private imageUrl = new Map<ImageKey, string>();
  private hd = false;
  private hdLoading = false;
  private fontWeight = 800;
  private touchSeen = false;

  /* 이펙트 */
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private rings: Ring[] = [];
  private banners: Banner[] = [];
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private flashColor = "255,93,108";
  private flashA = 0;
  private displayScore = 0;
  private heartLostAt = -10;
  private landSquash = 0;
  private dustTimer = 0;
  private bossDownAt = -10;
  private bossIntroAt = -10;
  private confettiUntil = 0;
  private lastHearts = MAX_HEARTS;

  /* 품질 */
  private autoLevel = 0;
  private drawEma = 4;
  private frameEma = 16.7;
  private lastDowngrade = 0;
  private fpsEma = 60;
  private reducedMotion = false;

  /* 정리 */
  private destroyed = false;
  private disposers: Array<() => void> = [];
  private timeouts = new Set<number>();
  private countAnim: number | null = null;

  constructor(host: HTMLElement, options: WonderDuckjiOptions) {
    this.opts = options;
    this.base = (options.imgBasePath ?? "/game-files/wonder-duckji/assets").replace(/\/+$/, "");
    this.settings = readSettings();
    this.sound.bgmOn = this.settings.bgm;
    this.sound.sfxOn = this.settings.sfx;
    this.bestScore = readStoredInt(STORAGE_KEY.bestScore, 0);
    this.bestStage = clampStage(readStoredInt(STORAGE_KEY.bestStage, 1));
    this.plays = readStoredInt(STORAGE_KEY.plays, 0);
    this.reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.touchSeen = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

    const root = document.createElement("div");
    root.className = "wdj-root";
    root.tabIndex = -1;
    root.setAttribute("data-phase", "loading");
    root.innerHTML = ROOT_HTML;
    host.appendChild(root);
    this.root = root;
    const canvas = root.querySelector<HTMLCanvasElement>(".wdj-canvas");
    const probe = root.querySelector<HTMLDivElement>(".wdj-probe");
    if (!canvas || !probe) throw new Error("wonder-duckji: DOM build failed");
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("wonder-duckji: 2D canvas is not available");
    this.canvas = canvas;
    this.ctx = ctx;
    this.probe = probe;

    this.bindEvents();
    this.syncSettingsUi();
    this.syncRecordsUi();
    this.relayout();
    this.rafId = window.requestAnimationFrame(this.frame);
    void this.loadAssets();
  }

  /* ------------------------------------------------------------------ */
  /* 이벤트                                                              */
  /* ------------------------------------------------------------------ */

  private on(target: EventTarget, type: string, fn: (e: Event) => void, opts?: AddEventListenerOptions): void {
    target.addEventListener(type, fn, opts);
    this.disposers.push(() => target.removeEventListener(type, fn, opts));
  }

  private later(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timeouts.delete(id);
      if (!this.destroyed) fn();
    }, ms);
    this.timeouts.add(id);
  }

  private bindEvents(): void {
    const c = this.canvas;
    this.on(c, "pointerdown", (e) => this.onCanvasDown(e as PointerEvent));
    this.on(c, "pointerup", (e) => this.onCanvasUp(e as PointerEvent));
    this.on(c, "pointercancel", (e) => this.onCanvasUp(e as PointerEvent));
    this.on(c, "contextmenu", (e) => e.preventDefault());
    this.on(c, "touchstart", (e) => e.preventDefault(), { passive: false });
    this.on(this.root, "gesturestart", (e) => e.preventDefault());

    this.root.querySelectorAll<HTMLButtonElement>("[data-ctl]").forEach((b) => {
      this.on(b, "pointerdown", (e) => this.onCtlDown(e as PointerEvent, b));
      this.on(b, "pointerup", (e) => this.onCtlUp(e as PointerEvent));
      this.on(b, "pointercancel", (e) => this.onCtlUp(e as PointerEvent));
      this.on(b, "lostpointercapture", (e) => this.onCtlUp(e as PointerEvent));
      this.on(b, "contextmenu", (e) => e.preventDefault());
      this.on(b, "touchstart", (e) => e.preventDefault(), { passive: false });
    });

    this.on(this.root, "click", (e) => this.onUiClick(e as MouseEvent));
    this.on(this.root, "pointerdown", (e) => {
      this.sound.unlock();
      if ((e as PointerEvent).pointerType === "touch" && !this.touchSeen) {
        this.touchSeen = true;
        this.needsLayout = true;
        this.layoutKey = "";
      }
    }, { capture: true });
    this.on(window, "keydown", (e) => this.onKey(e as KeyboardEvent, true));
    this.on(window, "keyup", (e) => this.onKey(e as KeyboardEvent, false));
    this.on(document, "visibilitychange", () => {
      if (document.hidden) {
        this.autoPause();
        this.sound.suspend();
      } else if (this.phase !== "paused") this.sound.resume();
    });
    this.on(window, "blur", () => {
      this.releaseInputs();
      this.autoPause();
    });
    this.on(window, "pagehide", () => this.autoPause());
    this.on(document, "fullscreenchange", () => this.syncFullscreenUi());
    this.on(document, "webkitfullscreenchange", () => this.syncFullscreenUi());

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        this.needsLayout = true;
      });
      ro.observe(this.root);
      this.disposers.push(() => ro.disconnect());
    }
    this.on(window, "resize", () => {
      this.needsLayout = true;
    });
    this.on(window, "orientationchange", () => {
      this.needsLayout = true;
    });
    if (typeof document.fonts !== "undefined") {
      const onFonts = (): void => {
        this.detectFont();
        this.fontsVersion += 1;
        this.needsLayout = true;
      };
      document.fonts.addEventListener("loadingdone", onFonts);
      this.disposers.push(() => document.fonts.removeEventListener("loadingdone", onFonts));
    }

    const d = document as Document & { webkitFullscreenEnabled?: boolean };
    const fsOk = Boolean(document.fullscreenEnabled || d.webkitFullscreenEnabled);
    const fsBtn = this.root.querySelector<HTMLButtonElement>('[data-act="fullscreen"]');
    if (fsBtn && fsOk) fsBtn.hidden = false;
    const scr = screen as Screen & { orientation?: ScreenOrientation & { lock?: (o: string) => Promise<void> } };
    const lockOk = fsOk && Boolean(scr.orientation && typeof scr.orientation.lock === "function");
    const landBtn = this.root.querySelector<HTMLButtonElement>('[data-act="landscape"]');
    if (landBtn && lockOk) landBtn.hidden = false;
    const vib = this.root.querySelector<HTMLElement>('[data-row="vibration"]');
    if (vib && typeof navigator.vibrate !== "function") vib.hidden = true;
  }

  private isActionPhase(): boolean {
    return this.phase === "playing" || this.phase === "boss";
  }

  private onCanvasDown(e: PointerEvent): void {
    if (e.button !== undefined && e.button > 0) return;
    e.preventDefault();
    this.sound.unlock();
    try {
      this.root.focus({ preventScroll: true });
    } catch {
      /* 무시 */
    }
    if (!this.isActionPhase() && this.phase !== "intro") return;
    const r = this.canvas.getBoundingClientRect();
    const leftHalf = e.clientX - r.left < r.width / 2;
    const jumpSide = this.settings.swap ? !leftHalf : leftHalf;
    if (jumpSide) {
      this.ctlPointers.set(e.pointerId, "jump");
      this.doJump();
    } else {
      this.ctlPointers.set(e.pointerId, "axe");
      this.axePointers.add(e.pointerId);
      this.axeHeld = true;
      this.doAttack();
    }
  }

  private onCanvasUp(e: PointerEvent): void {
    this.ctlPointers.delete(e.pointerId);
    if (this.axePointers.delete(e.pointerId) && this.axePointers.size === 0) this.axeHeld = false;
  }

  private onCtlDown(e: PointerEvent, b: HTMLButtonElement): void {
    e.preventDefault();
    e.stopPropagation();
    this.sound.unlock();
    try {
      b.setPointerCapture(e.pointerId);
    } catch {
      /* 무시 */
    }
    const ctl = b.getAttribute("data-ctl") ?? "";
    this.ctlPointers.set(e.pointerId, ctl);
    b.classList.add("wdj-pressed");
    if (ctl === "jump") this.doJump();
    else if (ctl === "axe") {
      this.axePointers.add(e.pointerId);
      this.axeHeld = true;
      this.doAttack();
    } else if (ctl === "left") this.keys.left = true;
    else if (ctl === "right") this.keys.right = true;
  }

  private onCtlUp(e: PointerEvent): void {
    const ctl = this.ctlPointers.get(e.pointerId);
    if (ctl === undefined) return;
    this.ctlPointers.delete(e.pointerId);
    const b = this.root.querySelector<HTMLElement>(`[data-ctl="${ctl}"]`);
    if (b && ![...this.ctlPointers.values()].includes(ctl)) b.classList.remove("wdj-pressed");
    if (ctl === "axe") {
      this.axePointers.delete(e.pointerId);
      if (this.axePointers.size === 0) this.axeHeld = false;
    } else if (ctl === "left") this.keys.left = [...this.ctlPointers.values()].includes("left");
    else if (ctl === "right") this.keys.right = [...this.ctlPointers.values()].includes("right");
  }

  private releaseInputs(): void {
    this.keys.left = false;
    this.keys.right = false;
    this.axeHeld = false;
    this.axePointers.clear();
    this.ctlPointers.clear();
    this.root.querySelectorAll(".wdj-pressed").forEach((el) => el.classList.remove("wdj-pressed"));
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    const t = e.target as HTMLElement | null;
    if (t && t !== document.body && t !== document.documentElement && t !== this.root && !this.root.contains(t)) {
      const tag = t.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable) return;
      return;
    }
    if (this.root.getClientRects().length === 0) return;
    if (!down) {
      if (e.code === "ArrowLeft" || e.code === "KeyA") this.keys.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") this.keys.right = false;
      if (e.code === "KeyZ" || e.code === "KeyJ" || e.code === "Enter" || e.code === "NumpadEnter") {
        if (this.axePointers.size === 0) this.axeHeld = false;
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      if (this.modal) {
        e.preventDefault();
        this.closeModal();
      } else if (this.isActionPhase() || this.phase === "intro") {
        e.preventDefault();
        this.pause();
      } else if (this.phase === "paused") {
        e.preventDefault();
        this.resume();
      }
      return;
    }
    if (this.modal) return;
    if (e.code === "KeyP" && (this.isActionPhase() || this.phase === "intro")) {
      e.preventDefault();
      this.pause();
      return;
    }
    if (this.isActionPhase() || this.phase === "intro") {
      switch (e.code) {
        case "Space":
        case "ArrowUp":
        case "KeyW":
          e.preventDefault();
          if (!e.repeat) this.doJump();
          return;
        case "KeyZ":
        case "KeyJ":
        case "Enter":
        case "NumpadEnter":
          e.preventDefault();
          if (!e.repeat) {
            this.axeHeld = true;
            this.doAttack();
          }
          return;
        case "ArrowLeft":
        case "KeyA":
          e.preventDefault();
          this.keys.left = true;
          return;
        case "ArrowRight":
        case "KeyD":
          e.preventDefault();
          this.keys.right = true;
          return;
        default:
          return;
      }
    }
    const isActivate = e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter";
    if (!isActivate || e.repeat) return;
    if (t instanceof HTMLButtonElement && this.root.contains(t)) return;
    if (this.phase === "title" || this.phase === "gameover" || this.phase === "final") {
      e.preventDefault();
      this.sound.unlock();
      this.start();
    } else if (this.phase === "clear") {
      e.preventDefault();
      this.nextStage();
    } else if (this.phase === "paused") {
      e.preventDefault();
      this.resume();
    }
  }

  private onUiClick(e: MouseEvent): void {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.classList.contains("wdj-modal")) {
      this.closeModal();
      return;
    }
    const tab = target.closest<HTMLElement>("[data-tab]");
    if (tab && this.root.contains(tab)) {
      this.showTab(Number(tab.getAttribute("data-tab")) || 0);
      this.sound.click();
      return;
    }
    const btn = target.closest<HTMLElement>("[data-act],[data-setting]");
    if (!btn || !this.root.contains(btn)) return;
    this.sound.unlock();
    const setting = btn.getAttribute("data-setting");
    if (setting) {
      this.changeSetting(setting, btn.getAttribute("data-value"));
      this.sound.click();
      return;
    }
    switch (btn.getAttribute("data-act")) {
      case "start":
      case "restart":
        this.start();
        break;
      case "next":
        this.nextStage();
        break;
      case "resume":
        this.resume();
        break;
      case "pause":
        this.pause();
        break;
      case "title":
        this.sound.click();
        this.toTitle();
        break;
      case "guide":
        this.sound.click();
        this.openModal("guide");
        break;
      case "settings":
        this.sound.click();
        this.openModal("settings");
        break;
      case "closeModal":
        this.sound.click();
        this.closeModal();
        break;
      case "mode":
        this.changeSetting("autoRun", this.settings.autoRun ? "off" : "on");
        this.sound.click();
        this.toast(this.settings.autoRun ? "오토런 모드" : "클래식 모드 (◀ ▶ 이동)");
        break;
      case "sound": {
        const on = !(this.settings.bgm || this.settings.sfx);
        this.settings.bgm = on;
        this.settings.sfx = on;
        this.applySound();
        this.saveSettings();
        this.syncSettingsUi();
        if (on) this.sound.click();
        break;
      }
      case "fullscreen":
        this.toggleFullscreen(false);
        break;
      case "landscape":
        this.toggleFullscreen(true);
        break;
      default:
        break;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 설정 / UI                                                            */
  /* ------------------------------------------------------------------ */

  private changeSetting(key: string, value: string | null): void {
    const s = this.settings;
    if (key === "bgm") s.bgm = !s.bgm;
    else if (key === "sfx") s.sfx = !s.sfx;
    else if (key === "vibration") {
      s.vibration = !s.vibration;
      if (s.vibration) this.vibrate(20);
    } else if (key === "shake") s.shake = !s.shake;
    else if (key === "swap") {
      s.swap = !s.swap;
      this.layoutKey = "";
      this.needsLayout = true;
    } else if (key === "autoRun") {
      s.autoRun = value !== "off";
      this.keys.left = false;
      this.keys.right = false;
      this.layoutKey = "";
      this.needsLayout = true;
    } else if (key === "graphics" && (value === "auto" || value === "high" || value === "low")) {
      s.graphics = value;
      this.autoLevel = 0;
      this.needsLayout = true;
    }
    this.applySound();
    this.saveSettings();
    this.syncSettingsUi();
  }

  private applySound(): void {
    this.sound.bgmOn = this.settings.bgm;
    this.sound.sfxOn = this.settings.sfx;
    if (!this.settings.bgm) this.sound.stopBgm();
    else if (this.isActionPhase() && !this.sound.bgmRunning) this.sound.startBgm();
  }

  private saveSettings(): void {
    writeStored(STORAGE_KEY.settings, JSON.stringify(this.settings));
  }

  private syncSettingsUi(): void {
    const s = this.settings;
    this.root.querySelectorAll<HTMLElement>(".wdj-toggle[data-setting]").forEach((el) => {
      const k = el.getAttribute("data-setting") as keyof Settings | null;
      if (k) el.setAttribute("aria-checked", s[k] === true ? "true" : "false");
    });
    this.root.querySelectorAll<HTMLElement>('[data-setting="graphics"]').forEach((el) => {
      el.setAttribute("aria-checked", el.getAttribute("data-value") === s.graphics ? "true" : "false");
    });
    this.root.querySelectorAll<HTMLElement>('[data-setting="autoRun"]').forEach((el) => {
      el.setAttribute("aria-checked", (el.getAttribute("data-value") === "on") === s.autoRun ? "true" : "false");
    });
    const snd = this.root.querySelector<HTMLButtonElement>('[data-act="sound"]');
    if (snd) {
      const on = s.bgm || s.sfx;
      snd.innerHTML = on ? ICON.soundOn : ICON.soundOff;
      snd.setAttribute("aria-label", on ? "소리 끄기" : "소리 켜기");
    }
    const mode = this.root.querySelector<HTMLButtonElement>('[data-act="mode"]');
    if (mode) {
      mode.innerHTML = s.autoRun ? ICON.auto : ICON.pad;
      mode.setAttribute("aria-label", s.autoRun ? "지금 오토런 — 클래식으로 바꾸기" : "지금 클래식 — 오토런으로 바꾸기");
    }
    this.root.setAttribute("data-mode", s.autoRun ? "auto" : "classic");
  }

  private bind(name: string, text: string): void {
    this.root.querySelectorAll<HTMLElement>(`[data-bind="${name}"]`).forEach((el) => {
      el.textContent = text;
    });
  }

  private bindSrc(name: string, key: ImageKey): void {
    const url = this.imageUrl.get(key);
    this.root.querySelectorAll<HTMLImageElement>(`[data-bind-src="${name}"]`).forEach((el) => {
      if (url) el.src = url;
    });
  }

  private syncRecordsUi(): void {
    this.bind("best", fmt(this.bestScore));
    this.bind("bestStage", `${this.bestStage}길`);
    this.bind("plays", fmt(this.plays));
  }

  private announce(text: string): void {
    this.bind("live", text);
  }

  private toast(text: string): void {
    this.pushBanner(text, "", C.goldBright, 1.0, false);
  }

  private showScreen(name: string | null): void {
    this.root.querySelectorAll<HTMLElement>("[data-screen]").forEach((el) => {
      const on = el.getAttribute("data-screen") === name;
      if (on && el.hidden) {
        el.hidden = false;
        el.classList.remove("wdj-enter");
        void el.offsetWidth;
        el.classList.add("wdj-enter");
      } else if (!on) el.hidden = true;
    });
    if (name && name !== "loading" && typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const main = this.root.querySelector<HTMLButtonElement>(`[data-screen="${name}"] .wdj-btn-main`);
      try {
        main?.focus({ preventScroll: true });
      } catch {
        /* 무시 */
      }
    }
  }

  private setPhase(p: Phase): void {
    this.phase = p;
    this.phaseAt = this.fx;
    this.root.setAttribute("data-phase", p);
  }

  private showTab(i: number): void {
    this.root.querySelectorAll<HTMLElement>("[data-tab]").forEach((el) => {
      el.setAttribute("aria-selected", el.getAttribute("data-tab") === String(i) ? "true" : "false");
    });
    this.root.querySelectorAll<HTMLElement>("[data-tabpanel]").forEach((el) => {
      el.hidden = el.getAttribute("data-tabpanel") !== String(i);
    });
  }

  private openModal(which: "guide" | "settings"): void {
    if (this.isActionPhase() || this.phase === "intro") {
      this.pause(false);
      this.modalPausedGame = true;
    }
    this.modal = which;
    this.releaseInputs();
    this.root.querySelectorAll<HTMLElement>("[data-modal]").forEach((el) => {
      el.hidden = el.getAttribute("data-modal") !== which;
    });
    const close = this.root.querySelector<HTMLButtonElement>(`[data-modal="${which}"] [data-act="closeModal"]`);
    try {
      close?.focus({ preventScroll: true });
    } catch {
      /* 무시 */
    }
  }

  private closeModal(): void {
    if (!this.modal) return;
    this.modal = null;
    this.root.querySelectorAll<HTMLElement>("[data-modal]").forEach((el) => {
      el.hidden = true;
    });
    if (this.modalPausedGame) {
      this.modalPausedGame = false;
      this.resume();
    }
  }

  private closeModalSilently(): void {
    this.modal = null;
    this.modalPausedGame = false;
    this.root.querySelectorAll<HTMLElement>("[data-modal]").forEach((el) => {
      el.hidden = true;
    });
  }

  private toggleFullscreen(landscape: boolean): void {
    const d = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
    const el = this.root as HTMLDivElement & { webkitRequestFullscreen?: () => void };
    const current = document.fullscreenElement ?? d.webkitFullscreenElement ?? null;
    try {
      if (current && !landscape) {
        if (document.exitFullscreen) void document.exitFullscreen().catch(() => undefined);
        else d.webkitExitFullscreen?.();
        return;
      }
      const lock = (): void => {
        if (!landscape) return;
        const scr = screen as Screen & { orientation?: ScreenOrientation & { lock?: (o: string) => Promise<void> } };
        const o = scr.orientation;
        if (o && typeof o.lock === "function") void o.lock("landscape").catch(() => undefined);
      };
      if (current) lock();
      else if (el.requestFullscreen) void el.requestFullscreen({ navigationUI: "hide" }).then(lock, () => undefined);
      else el.webkitRequestFullscreen?.();
    } catch {
      /* 무시 */
    }
  }

  private syncFullscreenUi(): void {
    const d = document as Document & { webkitFullscreenElement?: Element | null };
    const on = (document.fullscreenElement ?? d.webkitFullscreenElement ?? null) === this.root;
    const b = this.root.querySelector<HTMLButtonElement>('[data-act="fullscreen"]');
    if (b) {
      b.innerHTML = on ? ICON.unfull : ICON.full;
      b.setAttribute("aria-label", on ? "전체화면 끝내기" : "전체화면");
    }
    this.needsLayout = true;
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.settings.vibration) return;
    try {
      if (typeof navigator.vibrate === "function") navigator.vibrate(pattern);
    } catch {
      /* 무시 */
    }
  }

  /* ------------------------------------------------------------------ */
  /* 에셋                                                                */
  /* ------------------------------------------------------------------ */

  private loadImage(urls: string[]): Promise<{ img: HTMLImageElement; url: string }> {
    return new Promise((resolve, reject) => {
      const tryAt = (i: number): void => {
        const url = urls[i];
        if (url === undefined) {
          reject(new Error("image load failed"));
          return;
        }
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          const done = (): void => resolve({ img, url });
          if (typeof img.decode === "function") img.decode().then(done, done);
          else done();
        };
        img.onerror = () => tryAt(i + 1);
        img.src = url;
      };
      tryAt(0);
    });
  }

  private wantHd(): boolean {
    if (this.settings.graphics === "low") return false;
    const L = this.layout;
    if (!L) return false;
    /* 보스(138 논리px)가 기기 화면에 300px 이상으로 그려질 때 */
    return 138 * L.s * this.targetDpr() > 300;
  }

  private async loadAssets(): Promise<void> {
    this.showScreen("loading");
    const hd = this.wantHd();
    let done = 0;
    const bar = this.root.querySelector<HTMLElement>('[data-bind="loadbar"]');
    const tasks = IMAGE_KEYS.map(async (key) => {
      const urls = hd ? [`${this.base}/hd/${key}.webp`, `${this.base}/${key}.webp`, `${this.base}/${key}.png`] : [`${this.base}/${key}.webp`, `${this.base}/${key}.png`];
      try {
        const { img, url } = await this.loadImage(urls);
        this.images.set(key, img);
        this.imageUrl.set(key, url);
      } catch {
        /* 이미지가 없어도 도형으로 대체해 진행 */
      }
      done += 1;
      if (bar) bar.style.width = `${Math.round((done / IMAGE_KEYS.length) * 100)}%`;
    });
    const fontWait = this.waitFont();
    await Promise.all(tasks);
    await fontWait;
    if (this.destroyed) return;
    this.hd = hd && IMAGE_KEYS.every((k) => (this.imageUrl.get(k) ?? "").includes("/hd/"));
    this.applyDomSprites();
    this.imagesVersion += 1;
    this.needsLayout = true;
    this.later(() => this.toTitle(), 120);
  }

  private async upgradeHd(): Promise<void> {
    if (this.hd || this.hdLoading) return;
    this.hdLoading = true;
    const loaded = await Promise.all(
      IMAGE_KEYS.map(async (key) => {
        try {
          const r = await this.loadImage([`${this.base}/hd/${key}.webp`]);
          return { key, ...r };
        } catch {
          return null;
        }
      }),
    );
    this.hdLoading = false;
    this.hd = true;
    if (this.destroyed || !loaded.every((x) => x !== null)) return;
    for (const x of loaded) {
      if (!x) continue;
      this.images.set(x.key, x.img);
      this.imageUrl.set(x.key, x.url);
    }
    this.applyDomSprites();
    this.imagesVersion += 1;
    this.needsLayout = true;
  }

  private async waitFont(): Promise<void> {
    if (typeof document.fonts === "undefined") return;
    try {
      await Promise.race([
        Promise.all([document.fonts.load('40px "Jua"', "덕지팡팡0123"), document.fonts.ready]),
        new Promise((r) => window.setTimeout(r, 2500)),
      ]);
    } catch {
      /* 무시 */
    }
    this.detectFont();
  }

  private detectFont(): void {
    try {
      this.fontWeight = document.fonts && document.fonts.check('20px "Jua"', "덕지") ? 400 : 800;
    } catch {
      this.fontWeight = 800;
    }
  }

  private applyDomSprites(): void {
    this.root.querySelectorAll<HTMLImageElement>("img[data-sprite]").forEach((img) => {
      const key = img.getAttribute("data-sprite") as ImageKey | null;
      const url = key ? this.imageUrl.get(key) : undefined;
      if (url && img.getAttribute("src") !== url) {
        img.src = url;
        img.draggable = false;
      }
    });
    this.bindSrc("titleBoss", stageAt(Math.max(0, this.bestStage - 1)).bossImg);
  }

  /* ------------------------------------------------------------------ */
  /* 레이아웃                                                            */
  /* ------------------------------------------------------------------ */

  private targetDpr(): number {
    const dev = window.devicePixelRatio || 1;
    const g = this.settings.graphics;
    let d: number;
    if (g === "high") d = Math.min(dev, 3);
    else if (g === "low") d = Math.min(dev, 1);
    else d = Math.min(dev, [2, 1.5, 1][this.autoLevel] ?? 1);
    const cap = g === "high" ? 9e6 : 4.2e6;
    const px = Math.max(1, this.W * this.H);
    if (px * d * d > cap) d = Math.max(1, Math.sqrt(cap / px));
    return d;
  }

  private particleScale(): number {
    const g = this.settings.graphics;
    let s = g === "high" ? 1.2 : g === "low" ? 0.45 : ([1, 0.7, 0.45][this.autoLevel] ?? 0.45);
    if (this.reducedMotion) s *= 0.6;
    return s;
  }

  private safeInsets(): { t: number; r: number; b: number; l: number } {
    const cs = getComputedStyle(this.probe);
    const rect = this.root.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    return {
      t: Math.max(0, (parseFloat(cs.paddingTop) || 0) - Math.max(0, rect.top)),
      r: Math.max(0, (parseFloat(cs.paddingRight) || 0) - Math.max(0, vw - rect.right)),
      b: Math.max(0, (parseFloat(cs.paddingBottom) || 0) - Math.max(0, vh - rect.bottom)),
      l: Math.max(0, (parseFloat(cs.paddingLeft) || 0) - Math.max(0, rect.left)),
    };
  }

  private computeLayout(ins: { t: number; r: number; b: number; l: number }): Layout {
    const W = this.W;
    const H = this.H;
    const pad = clamp(Math.min(W, H) * 0.02, 6, 14);
    const L = ins.l;
    const R = W - ins.r;
    const T = ins.t;
    const B = H - ins.b;
    const aw = R - L;
    const ah = B - T;
    let btnN = 0;
    this.root.querySelectorAll<HTMLElement>(".wdj-topbtns > button").forEach((b) => {
      if (b.hidden) return;
      if (b.getAttribute("data-act") === "pause" || getComputedStyle(b).display !== "none") btnN += 1;
    });
    const btnReserve = btnN * 44 + pad;

    if (ah > aw * 0.95) {
      /* ---- 세로: HUD 위 · 게임 화면(가로 꽉 채움) · 버튼 아래 ---- */
      const s = aw / VIEW_W;
      const vw = aw;
      const vh = VIEW_H * s;
      const hudH = clamp(ah * 0.15, 112, 140);
      const ctrlH = clamp(ah * 0.22, 118, 210);
      const top = T + hudH;
      const bottom = B - ctrlH - pad;
      const spare = Math.max(0, bottom - top - vh);
      const vy = top + spare * 0.3;
      const gapBelow = bottom - (vy + vh);
      return {
        W,
        H,
        mode: "portrait",
        s,
        view: { x: L, y: vy, w: vw, h: vh },
        hud: { x: L + pad, y: T + pad * 0.5, w: aw - pad * 2, h: hudH - pad },
        hudInside: false,
        btnReserve,
        controls: { x: L + pad, y: B - ctrlH, w: aw - pad * 2, h: ctrlH - pad },
        controlsOverlay: false,
        hint: gapBelow >= 70 && this.touchSeen ? { x: L + pad, y: vy + vh + 10, w: aw - pad * 2, h: Math.min(gapBelow - 20, 120) } : null,
        ins,
        pad,
      };
    }

    /* ---- 가로 ---- */
    let s = Math.min(aw / VIEW_W, ah / VIEW_H);
    let vw = VIEW_W * s;
    let vh = VIEW_H * s;
    let spareV = ah - vh;
    const hudOut = spareV >= 120;
    if (hudOut) {
      /* 위에 HUD, 아래에 버튼 자리를 만들 수 있으면 화면을 조금 줄여서라도 겹치지 않게 */
      const need = 76 + (this.touchSeen ? 110 : 0);
      if (spareV < need) {
        s = Math.min(aw / VIEW_W, (ah - need) / VIEW_H);
        vw = VIEW_W * s;
        vh = VIEW_H * s;
        spareV = ah - vh;
      }
    }
    const vx = L + (aw - vw) / 2;
    const hudH = hudOut ? 70 * clamp(vw / 1000, 1, 1.4) : clamp(vh * 0.17, 54, 86);
    const vy = hudOut ? T + Math.max(hudH, (spareV - (this.touchSeen ? 110 : 0)) * 0.5) : T + spareV / 2;
    const below = B - (vy + vh);
    const ctrlBelow = below >= 96;
    const ctrlH = ctrlBelow ? Math.min(below - pad, 150) : clamp(vh * 0.28, 70, 120);
    return {
      W,
      H,
      mode: "landscape",
      s,
      view: { x: vx, y: vy, w: vw, h: vh },
      hud: hudOut ? { x: Math.max(L + pad, vx), y: vy - hudH, w: Math.min(aw - pad * 2, vw), h: hudH - 6 } : { x: vx + pad, y: vy + pad * 0.6, w: vw - pad * 2, h: hudH },
      hudInside: !hudOut,
      btnReserve,
      controls: ctrlBelow ? { x: vx, y: vy + vh + 6, w: vw, h: ctrlH } : { x: Math.max(L, vx - 0), y: vy + vh - ctrlH - pad, w: Math.min(aw, vw), h: ctrlH },
      controlsOverlay: !ctrlBelow,
      hint: null,
      ins,
      pad,
    };
  }

  private relayout(): void {
    this.needsLayout = false;
    this.lastLayoutAt = this.real;
    const r = this.root.getBoundingClientRect();
    this.W = Math.max(280, Math.round(r.width));
    this.H = Math.max(240, Math.round(r.height));
    const dpr = this.targetDpr();
    const ins = this.safeInsets();
    const key = [this.W, this.H, dpr.toFixed(3), ins.t, ins.r, ins.b, ins.l, this.fontWeight, this.fontsVersion, this.imagesVersion, this.touchSeen, this.settings.autoRun, this.settings.swap].join("|");
    if (key === this.layoutKey && this.layout) return;
    this.layoutKey = key;
    this.dpr = dpr;
    const cw = Math.round(this.W * dpr);
    const ch = Math.round(this.H * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    const L = this.computeLayout(ins);
    this.layout = L;
    this.root.setAttribute("data-layout", L.mode);
    if (this.touchSeen) this.root.setAttribute("data-touch", "");
    const st = this.root.style;
    st.setProperty("--wdj-it", `${ins.t}px`);
    st.setProperty("--wdj-ir", `${ins.r}px`);
    st.setProperty("--wdj-ib", `${ins.b}px`);
    st.setProperty("--wdj-il", `${ins.l}px`);
    st.setProperty("--wdj-pad", `${L.pad.toFixed(1)}px`);
    st.setProperty("--wdj-btn-top", `${(L.mode === "portrait" ? L.hud.y : L.hudInside ? L.view.y + L.pad * 0.6 : L.hud.y).toFixed(1)}px`);
    st.setProperty("--wdj-btn-right", `${(L.mode === "portrait" ? this.W - (L.hud.x + L.hud.w) : Math.max(L.pad + ins.r, this.W - (L.view.x + L.view.w) + L.pad)).toFixed(1)}px`);
    this.placeControls(L);
    this.stageLayersFor = "";
    this.spriteCache.clear();
    this.iconCache.clear();
    this.glow.clear();
    this.buildAxe();
    if (!this.hd && this.phase !== "loading" && this.wantHd()) void this.upgradeHd();
  }

  private placeControls(L: Layout): void {
    const wrap = this.root.querySelector<HTMLElement>(".wdj-controls");
    if (!wrap) return;
    wrap.classList.toggle("wdj-overlay", L.controlsOverlay);
    const classic = !this.settings.autoRun;
    const r = L.controls;
    const set = (ctl: string, x: number, y: number, w: number, h: number, show: boolean): void => {
      const b = wrap.querySelector<HTMLElement>(`[data-ctl="${ctl}"]`);
      if (!b) return;
      b.style.left = `${x.toFixed(1)}px`;
      b.style.top = `${y.toFixed(1)}px`;
      b.style.width = `${w.toFixed(1)}px`;
      b.style.height = `${h.toFixed(1)}px`;
      b.hidden = !show;
    };
    const swap = this.settings.swap;
    const gap = 10;
    if (L.controlsOverlay) {
      const size = clamp(r.h, 64, 112);
      const y = r.y + r.h - size;
      const lx = L.view.x + L.pad + Math.max(0, L.ins.l - L.view.x);
      const rx = L.view.x + L.view.w - size - L.pad - Math.max(0, L.view.x + L.view.w - (this.W - L.ins.r));
      const mv = size * 0.72;
      if (classic) {
        set("left", lx, y + size - mv, mv, mv, true);
        set("right", lx + mv + 8, y + size - mv, mv, mv, true);
        set(swap ? "jump" : "axe", rx, y, size, size, true);
        set(swap ? "axe" : "jump", rx - size - 10, y + size * 0.2, size * 0.86, size * 0.86, true);
      } else {
        set(swap ? "axe" : "jump", lx, y, size, size, true);
        set(swap ? "jump" : "axe", rx, y, size, size, true);
        set("left", 0, 0, 1, 1, false);
        set("right", 0, 0, 1, 1, false);
      }
    } else if (classic) {
      const mw = r.w * 0.17;
      set("left", r.x, r.y + r.h * 0.18, mw, r.h * 0.82, true);
      set("right", r.x + mw + gap * 0.6, r.y + r.h * 0.18, mw, r.h * 0.82, true);
      const rest = r.w - (mw * 2 + gap * 1.6) - gap;
      const bw = rest / 2;
      const x0 = r.x + mw * 2 + gap * 1.6 + gap;
      set(swap ? "axe" : "jump", x0, r.y, bw, r.h, true);
      set(swap ? "jump" : "axe", x0 + bw + gap, r.y, bw, r.h, true);
    } else {
      const bw = (r.w - gap) / 2;
      set(swap ? "axe" : "jump", r.x, r.y, bw, r.h, true);
      set(swap ? "jump" : "axe", r.x + bw + gap, r.y, bw, r.h, true);
      set("left", 0, 0, 1, 1, false);
      set("right", 0, 0, 1, 1, false);
    }
    const hint = this.root.querySelector<HTMLElement>(".wdj-rotate");
    if (hint) {
      if (L.hint) {
        hint.hidden = false;
        hint.style.left = `${L.hint.x}px`;
        hint.style.top = `${L.hint.y}px`;
        hint.style.width = `${L.hint.w}px`;
        hint.style.height = `${L.hint.h}px`;
      } else hint.hidden = true;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 정적 레이어                                                          */
  /* ------------------------------------------------------------------ */

  private font(size: number): string {
    return `${this.fontWeight} ${Math.max(6, size).toFixed(1)}px ${FONT_STACK}`;
  }
  private uiFont(size: number, weight = 700): string {
    return `${weight} ${Math.max(6, size).toFixed(1)}px ${UI_STACK}`;
  }

  private glowSprite(color: string): HTMLCanvasElement {
    const got = this.glow.get(color);
    if (got) return got;
    const s = 64;
    const l = makeLayer(s, s);
    const gr = l.ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, rgba(color, 1));
    gr.addColorStop(0.3, rgba(color, 0.55));
    gr.addColorStop(1, rgba(color, 0));
    l.ctx.fillStyle = gr;
    l.ctx.fillRect(0, 0, s, s);
    this.glow.set(color, l.canvas);
    return l.canvas;
  }

  /** 누끼 스프라이트를 논리 박스(w×h)에 비율 유지로 맞춘 캐시 (기기 해상도) */
  private sprite(key: ImageKey, boxW: number, boxH: number): SpriteCache | null {
    const L = this.layout;
    const img = this.images.get(key);
    if (!L || !img || !img.naturalWidth) return null;
    const k = `${key}|${boxW}|${boxH}`;
    const got = this.spriteCache.get(k);
    if (got) return got;
    const sc = Math.min(boxW / img.naturalWidth, boxH / img.naturalHeight);
    const w = img.naturalWidth * sc;
    const h = img.naturalHeight * sc;
    const px = L.s * this.dpr;
    const scaled = scaleImage(img, w * px, h * px);
    const out = { img: scaled, white: tintSilhouette(scaled, "#ffffff"), w, h };
    this.spriteCache.set(k, out);
    return out;
  }

  /** HUD 아이콘(CSS px 크기) */
  private icon(key: ImageKey, size: number): HTMLCanvasElement | null {
    const img = this.images.get(key);
    if (!img || !img.naturalWidth) return null;
    const k = `${key}|${size}`;
    const got = this.iconCache.get(k);
    if (got) return got;
    const sc = Math.min(size / img.naturalWidth, size / img.naturalHeight) * this.dpr;
    const c = scaleImage(img, img.naturalWidth * sc, img.naturalHeight * sc);
    this.iconCache.set(k, c);
    return c;
  }

  private buildAxe(): void {
    const L = this.layout;
    if (!L) return;
    const px = L.s * this.dpr;
    const size = 34;
    const l = makeLayer(size * px, size * px);
    const c = l.ctx;
    c.scale(px, px);
    c.translate(size / 2, size / 2);
    const hg = c.createLinearGradient(-3, 0, 3, 0);
    hg.addColorStop(0, "#c48a4a");
    hg.addColorStop(0.5, "#8b5527");
    hg.addColorStop(1, "#4d2a10");
    rrect(c, -3, -13, 6, 27, 3);
    c.fillStyle = hg;
    c.fill();
    c.fillStyle = "#d33a4f";
    c.fillRect(-3, 6, 6, 4);
    c.beginPath();
    c.moveTo(2, -13);
    c.quadraticCurveTo(18, -9, 14, 5);
    c.quadraticCurveTo(8, 1, 2, 1);
    c.closePath();
    const bg = c.createLinearGradient(2, -12, 14, 4);
    bg.addColorStop(0, "#fff6cf");
    bg.addColorStop(0.45, "#f6c445");
    bg.addColorStop(1, "#a86f16");
    c.fillStyle = bg;
    c.fill();
    c.strokeStyle = "#6b420a";
    c.lineWidth = 1.2;
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.8)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(4, -11);
    c.quadraticCurveTo(13, -8, 13, 0);
    c.stroke();
    this.axeSprite = l.canvas;
  }

  /** 길이 바뀌거나 화면 크기가 바뀌면 하늘·시차 스트립을 새로 그림 */
  private ensureStageLayers(): void {
    const L = this.layout;
    if (!L) return;
    const key = `${this.stageIdx}|${this.layoutKey}`;
    if (key === this.stageLayersFor && this.skyLayer && this.strips) return;
    this.stageLayersFor = key;
    const st = stageAt(this.stageIdx);
    const d = this.dpr;
    const s = L.s;
    const px = s * d;
    const groundScreen = L.view.y + GROUND_Y * s;

    /* 하늘 (화면 공간 전체) */
    const sky = makeLayer(this.W * d, this.H * d);
    {
      const c = sky.ctx;
      c.scale(d, d);
      const top = Math.min(0, L.view.y - 200);
      const g = c.createLinearGradient(0, top, 0, groundScreen);
      g.addColorStop(0, darken(st.sky1, 0.35));
      g.addColorStop(0.45, st.sky1);
      g.addColorStop(1, st.sky2);
      c.fillStyle = g;
      c.fillRect(0, 0, this.W, groundScreen + 2);
      /* 별 */
      let seed = 17 + this.stageIdx * 31;
      const rnd = (): number => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      const n = Math.round((this.W * groundScreen) / 2600);
      for (let i = 0; i < n; i += 1) {
        const x = rnd() * this.W;
        const y = rnd() * groundScreen * 0.75;
        const r = rnd() * 1.3 + 0.3;
        c.fillStyle = `rgba(255,250,230,${(0.25 + rnd() * 0.6) * (1 - y / groundScreen)})`;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
      /* 달 + 빛무리 */
      const mx = L.view.x + L.view.w * 0.78;
      const my = L.view.y + 70 * s;
      const mr = Math.max(14, 34 * s);
      const halo = c.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 5);
      halo.addColorStop(0, mixA(st.accent, "#ffffff", 0.5, 0.35));
      halo.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = halo;
      c.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
      const mg = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
      mg.addColorStop(0, "#fffbe6");
      mg.addColorStop(1, "#f3dca0");
      c.fillStyle = mg;
      c.beginPath();
      c.arc(mx, my, mr, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "rgba(180,150,90,0.25)";
      c.beginPath();
      c.arc(mx + mr * 0.3, my + mr * 0.15, mr * 0.22, 0, Math.PI * 2);
      c.arc(mx - mr * 0.25, my + mr * 0.35, mr * 0.14, 0, Math.PI * 2);
      c.fill();
      /* 땅 아래 (세로 화면의 남는 공간) */
      const dg = c.createLinearGradient(0, groundScreen, 0, this.H);
      dg.addColorStop(0, st.dirt);
      dg.addColorStop(1, darken(st.dirt, 0.6));
      c.fillStyle = dg;
      c.fillRect(0, groundScreen, this.W, this.H - groundScreen);
    }
    this.skyLayer = sky;

    /* 구름 스트립 (640 논리px 반복) */
    const clouds = makeLayer(640 * px, 180 * px);
    {
      const c = clouds.ctx;
      c.scale(px, px);
      const blobs: Array<[number, number, number]> = [
        [80, 70, 1],
        [330, 40, 0.7],
        [520, 95, 0.85],
      ];
      for (const [x, y, k] of blobs) {
        c.fillStyle = "rgba(255,255,255,0.10)";
        c.beginPath();
        c.ellipse(x + 40 * k, y + 22 * k, 70 * k, 18 * k, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.16)";
        c.beginPath();
        c.arc(x, y + 10 * k, 22 * k, 0, Math.PI * 2);
        c.arc(x + 28 * k, y, 30 * k, 0, Math.PI * 2);
        c.arc(x + 60 * k, y + 8 * k, 24 * k, 0, Math.PI * 2);
        c.arc(x + 86 * k, y + 16 * k, 16 * k, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.08)";
        c.beginPath();
        c.ellipse(x + 34 * k, y - 8 * k, 26 * k, 10 * k, 0, 0, Math.PI * 2);
        c.fill();
      }
    }

    /* 먼 산 (600 반복) */
    const far = makeLayer(600 * px, GROUND_Y * px);
    {
      const c = far.ctx;
      c.scale(px, px);
      const peaks: Array<[number, number, number]> = [
        [0, 190, 300],
        [300, 150, 300],
        [600, 190, 300],
        [150, 240, 220],
        [450, 220, 240],
      ];
      const back = lighten(st.hill, 0.12);
      for (const [cx, hgt, wid] of peaks.slice(0, 3)) {
        c.fillStyle = back;
        c.beginPath();
        c.moveTo(cx - wid / 2 - 40, GROUND_Y);
        c.quadraticCurveTo(cx - wid * 0.15, GROUND_Y - hgt * 1.25, cx, GROUND_Y - hgt);
        c.quadraticCurveTo(cx + wid * 0.15, GROUND_Y - hgt * 1.25, cx + wid / 2 + 40, GROUND_Y);
        c.fill();
      }
      for (const [cx, hgt, wid] of peaks.slice(3)) {
        const g = c.createLinearGradient(0, GROUND_Y - hgt, 0, GROUND_Y);
        g.addColorStop(0, lighten(st.hill, 0.22));
        g.addColorStop(1, st.hill);
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(cx - wid / 2, GROUND_Y);
        c.lineTo(cx - wid * 0.08, GROUND_Y - hgt + 10);
        c.quadraticCurveTo(cx, GROUND_Y - hgt - 6, cx + wid * 0.08, GROUND_Y - hgt + 10);
        c.lineTo(cx + wid / 2, GROUND_Y);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.18)";
        c.beginPath();
        c.moveTo(cx - wid * 0.08, GROUND_Y - hgt + 10);
        c.quadraticCurveTo(cx, GROUND_Y - hgt - 6, cx + wid * 0.08, GROUND_Y - hgt + 10);
        c.lineTo(cx + wid * 0.04, GROUND_Y - hgt + 24);
        c.lineTo(cx - wid * 0.02, GROUND_Y - hgt + 16);
        c.lineTo(cx - wid * 0.06, GROUND_Y - hgt + 26);
        c.closePath();
        c.fill();
      }
    }

    /* 언덕 + 수풀 (320 반복) */
    const mid = makeLayer(320 * px, (GROUND_Y + 2) * px);
    {
      const c = mid.ctx;
      c.scale(px, px);
      const g = c.createLinearGradient(0, GROUND_Y - 90, 0, GROUND_Y);
      g.addColorStop(0, lighten(st.bush, 0.08));
      g.addColorStop(1, darken(st.bush, 0.15));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-10, GROUND_Y + 2);
      c.quadraticCurveTo(80, GROUND_Y - 70, 170, GROUND_Y - 20);
      c.quadraticCurveTo(250, GROUND_Y - 60, 330, GROUND_Y + 2);
      c.closePath();
      c.fill();
      c.fillStyle = st.bush;
      for (const [x, r] of [
        [40, 34],
        [90, 26],
        [200, 30],
        [250, 22],
        [300, 28],
      ] as const) {
        c.beginPath();
        c.arc(x, GROUND_Y, r, Math.PI, 0);
        c.fill();
      }
      c.fillStyle = "rgba(255,255,255,0.07)";
      for (const [x, r] of [
        [40, 34],
        [200, 30],
      ] as const) {
        c.beginPath();
        c.arc(x - r * 0.25, GROUND_Y - r * 0.55, r * 0.35, 0, Math.PI * 2);
        c.fill();
      }
      /* 나무 실루엣 */
      c.fillStyle = darken(st.bush, 0.25);
      c.fillRect(146, GROUND_Y - 56, 6, 56);
      c.beginPath();
      c.arc(149, GROUND_Y - 66, 20, 0, Math.PI * 2);
      c.arc(137, GROUND_Y - 54, 14, 0, Math.PI * 2);
      c.arc(162, GROUND_Y - 54, 15, 0, Math.PI * 2);
      c.fill();
    }

    /* 땅 (96 반복, GROUND_Y ~ VIEW_H) */
    const gh = VIEW_H - GROUND_Y;
    const ground = makeLayer(96 * px, gh * px);
    {
      const c = ground.ctx;
      c.scale(px, px);
      const dg = c.createLinearGradient(0, 0, 0, gh);
      dg.addColorStop(0, lighten(st.dirt, 0.06));
      dg.addColorStop(1, darken(st.dirt, 0.25));
      c.fillStyle = dg;
      c.fillRect(0, 0, 96, gh);
      c.fillStyle = "rgba(0,0,0,0.18)";
      c.fillRect(0, 40, 96, 2);
      c.fillRect(0, 64, 96, 2);
      c.fillStyle = "rgba(255,255,255,0.08)";
      c.fillRect(6, 24, 22, 7);
      c.fillRect(54, 24, 22, 7);
      for (const [x, y, r] of [
        [20, 50, 3],
        [70, 56, 2.5],
        [44, 72, 3.5],
        [86, 46, 2],
      ] as const) {
        c.fillStyle = "rgba(0,0,0,0.25)";
        c.beginPath();
        c.ellipse(x, y + 1, r * 1.3, r, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.12)";
        c.beginPath();
        c.ellipse(x - 0.5, y - 0.5, r * 0.9, r * 0.6, 0, 0, Math.PI * 2);
        c.fill();
      }
      const gg = c.createLinearGradient(0, 0, 0, 16);
      gg.addColorStop(0, lighten(st.ground, 0.25));
      gg.addColorStop(1, st.ground);
      c.fillStyle = gg;
      c.fillRect(0, 0, 96, 14);
      c.fillStyle = darken(st.ground, 0.25);
      c.fillRect(0, 13, 96, 3);
      c.fillStyle = st.ground;
      for (let x = 0; x < 96; x += 8) {
        c.beginPath();
        c.moveTo(x, 14);
        c.lineTo(x + 4, 20);
        c.lineTo(x + 8, 14);
        c.fill();
      }
      c.fillStyle = lighten(st.ground, 0.45);
      for (let x = 2; x < 96; x += 12) c.fillRect(x, 1, 5, 2);
    }
    this.strips = { clouds, far, mid, ground };
  }

  /* ------------------------------------------------------------------ */
  /* 게임 흐름                                                           */
  /* ------------------------------------------------------------------ */

  start(): void {
    if (this.destroyed || this.phase === "loading") return;
    this.closeModalSilently();
    this.plays += 1;
    writeStored(STORAGE_KEY.plays, String(this.plays));
    this.syncRecordsUi();
    this.runBestBefore = this.bestScore;
    this.player.skate = false;
    this.player.fairyTimer = 0;
    this.runStats = { fruits: 0, eggs: 0, enemies: 0, bossHits: 0, playSeconds: 0 };
    this.resetStage(0, false);
    this.beginIntro();
  }

  nextStage(): void {
    if (this.phase !== "clear") return;
    const next = this.stageIdx + 1 >= STAGES.length ? 0 : this.stageIdx + 1;
    this.bestStage = Math.max(this.bestStage, clampStage(next + 1));
    writeStored(STORAGE_KEY.bestStage, String(this.bestStage));
    this.syncRecordsUi();
    this.resetStage(next, true);
    this.beginIntro();
  }

  private beginIntro(): void {
    this.stopCountAnim();
    this.showScreen(null);
    this.sound.stopBgm();
    this.sound.boss = false;
    this.sound.stage = this.stageIdx;
    this.introKind = "stage";
    this.introShown = -1;
    this.resumeTo = "playing";
    this.releaseInputs();
    this.setPhase("intro");
    this.sound.egg();
    const st = stageAt(this.stageIdx);
    this.pushBanner(`${this.stageIdx + 1}길`, `${st.epithet} ${st.bossName}`, C.goldBright, INTRO_TIME * 0.62, true);
    this.announce(`${st.name} 시작`);
  }

  private resetStage(idx: number, keepStats: boolean): void {
    this.stageIdx = idx;
    if (!keepStats) {
      this.score = 0;
      this.hearts = MAX_HEARTS;
      this.displayScore = 0;
    }
    this.lastHearts = this.hearts;
    this.vitality = VIT_MAX;
    this.vitTimer = 0;
    this.distance = 0;
    this.cameraX = 0;
    this.spawnCursor = 460;
    this.axes = [];
    this.fruits = [];
    this.eggs = [];
    this.drops = [];
    this.enemies = [];
    this.pits = [];
    this.boss = null;
    this.bullets = [];
    this.particles = [];
    this.popups = [];
    this.rings = [];
    this.banners = [];
    const p = this.player;
    p.x = 150;
    p.y = GROUND_Y - p.h;
    p.vy = 0;
    p.jumps = 0;
    p.onGround = true;
    p.invulnTimer = 1;
    p.stumbleTimer = 0;
    p.atkCooldown = 0;
    this.jumpBuffer = 0;
    this.acc = 0;
  }

  private autoPause(): void {
    if (this.isActionPhase() || this.phase === "intro") this.pause();
  }

  pause(showMenu = true): void {
    if (!(this.isActionPhase() || this.phase === "intro")) return;
    this.pausedFrom = this.phase;
    this.releaseInputs();
    this.setPhase("paused");
    this.sound.stopBgm();
    this.sound.suspend();
    this.bind("pauseStage", `${stageAt(this.stageIdx).name} · 점수 ${fmt(this.score)}`);
    if (showMenu) this.showScreen("pause");
    this.announce("일시정지");
  }

  resume(): void {
    if (this.phase !== "paused") return;
    this.sound.resume();
    this.showScreen(null);
    const from = this.pausedFrom;
    this.pausedFrom = null;
    if (from === "intro" && this.introKind === "stage") {
      this.introShown = -1;
      this.setPhase("intro");
      return;
    }
    this.introKind = "resume";
    if (from === "boss" || from === "playing") this.resumeTo = from;
    this.introShown = -1;
    this.setPhase("intro");
  }

  private beginAction(): void {
    const to = this.introKind === "resume" ? this.resumeTo : "playing";
    this.setPhase(to);
    this.sound.boss = to === "boss";
    this.sound.startBgm();
    if (this.introKind === "stage") this.pushBanner("출발!", "", C.goldBright, 0.6, true);
  }

  private saveHighScore(): void {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      writeStored(STORAGE_KEY.bestScore, String(this.bestScore));
    }
    const reached = clampStage(this.stageIdx + 1);
    if (reached > this.bestStage) {
      this.bestStage = reached;
      writeStored(STORAGE_KEY.bestStage, String(this.bestStage));
    }
    this.syncRecordsUi();
  }

  private submitRun(cleared: boolean): void {
    const result: WonderDuckjiResult = {
      score: this.score,
      stage: clampStage(this.stageIdx + 1),
      cleared,
      isNewBest: this.score > this.runBestBefore && this.score > 0,
      fruits: this.runStats.fruits,
      eggs: this.runStats.eggs,
      enemies: this.runStats.enemies,
      bossHits: this.runStats.bossHits,
      playSeconds: Math.round(this.runStats.playSeconds),
    };
    try {
      this.opts.onScoreSubmit?.(result.score, result.stage);
    } catch {
      /* 연동 콜백 오류가 게임을 멈추지 않도록 */
    }
    try {
      this.opts.onRunEnd?.(result);
    } catch {
      /* 무시 */
    }
  }

  private triggerGameOver(): void {
    this.setPhase("dying");
    this.sound.stopBgm();
    this.saveHighScore();
    this.sound.gameOver();
    this.vibrate([40, 60, 40, 60, 80]);
    this.player.vy = -520;
    this.announce(`게임 오버. ${fmt(this.score)}점`);
    this.submitRun(false);
  }

  private showGameOver(): void {
    this.setPhase("gameover");
    const st = stageAt(this.stageIdx);
    this.bind("overStage", `${st.name}에서 멈췄어요`);
    this.bind("rStage", `${this.stageIdx + 1}길`);
    this.bind("rEnemies", fmt(this.runStats.enemies));
    this.bind("rFruits", fmt(this.runStats.fruits));
    this.bind("rEggs", fmt(this.runStats.eggs));
    const nb = this.root.querySelector<HTMLElement>('[data-bind="overNew"]');
    const isNew = this.score > this.runBestBefore && this.score > 0;
    if (nb) nb.hidden = !isNew;
    this.showScreen("gameover");
    this.countUp("overScore", this.score);
    if (isNew) this.later(() => this.confetti(1.4), 500);
  }

  private triggerStageClear(): void {
    const vitBonus = Math.ceil(this.vitality) * 50;
    const stageBonus = this.stageIdx * 300;
    this.score += 1000 + vitBonus + stageBonus;
    this.saveHighScore();
    this.setPhase("clearing");
    this.sound.stopBgm();
    this.sound.bossDown();
    this.vibrate([30, 40, 60]);
    this.bossDownAt = this.fx;
    const b = this.boss;
    if (b) {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      this.rings.push({ x: cx, y: cy, r0: 10, r1: 200, t: this.fx, life: 0.6, color: "255,240,200", width: 10 });
      this.rings.push({ x: cx, y: cy, r0: 4, r1: 140, t: this.fx + 0.12, life: 0.5, color: hexRgb(stageAt(this.stageIdx).accent).join(","), width: 6 });
      this.burst(cx, cy, stageAt(this.stageIdx).accent, 40, 520, true);
      this.burst(cx, cy, "#ffe27a", 30, 420, true);
    }
    this.flash("255,245,220", 0.5);
    this.shake(12);
    this.pushBanner(`${stageAt(this.stageIdx).bossName} 격파!`, "", C.goldBright, CLEAR_DELAY, true);
    this.bind("bonusVit", `+${fmt(vitBonus)}`);
    this.bind("bonusStage", `+${fmt(stageBonus)}`);
    this.announce(`${stageAt(this.stageIdx).bossName} 격파!`);
    if (this.stageIdx + 1 >= STAGES.length) this.submitRun(true);
  }

  private showClear(): void {
    const st = stageAt(this.stageIdx);
    if (this.stageIdx + 1 >= STAGES.length) {
      this.setPhase("final");
      const nb = this.root.querySelector<HTMLElement>('[data-bind="finalNew"]');
      if (nb) nb.hidden = !(this.score > this.runBestBefore && this.score > 0);
      this.showScreen("final");
      this.countUp("finalScore", this.score);
      this.sound.clear();
      this.confetti(3);
      return;
    }
    const nx = stageAt(this.stageIdx + 1);
    this.setPhase("clear");
    this.bind("clearTitle", `${st.bossName} 격파! 클리어!`);
    this.bindSrc("clearBoss", st.bossImg);
    this.bindSrc("nextBoss", nx.bossImg);
    this.bind("nextName", nx.name);
    this.showScreen("clear");
    this.countUp("clearScore", this.score);
    this.sound.clear();
  }

  private countUp(bind: string, value: number): void {
    const el = this.root.querySelector<HTMLElement>(`[data-bind="${bind}"]`);
    if (!el) return;
    this.stopCountAnim();
    const t0 = performance.now();
    const step = (): void => {
      if (this.destroyed) return;
      const k = clamp((performance.now() - t0) / 800, 0, 1);
      el.textContent = fmt(value * easeOutCubic(k));
      this.countAnim = k < 1 ? window.requestAnimationFrame(step) : null;
    };
    this.countAnim = window.requestAnimationFrame(step);
  }

  private stopCountAnim(): void {
    if (this.countAnim !== null) {
      window.cancelAnimationFrame(this.countAnim);
      this.countAnim = null;
    }
  }

  private toTitle(): void {
    this.stopCountAnim();
    this.sound.stopBgm();
    this.closeModalSilently();
    this.releaseInputs();
    this.resetStage(0, false);
    this.player.invulnTimer = 0;
    this.stageLayersFor = "";
    this.bindSrc("titleBoss", stageAt(Math.max(0, this.bestStage - 1)).bossImg);
    this.setPhase("title");
    this.syncRecordsUi();
    this.showScreen("title");
  }

  /* ------------------------------------------------------------------ */
  /* 게임 로직 (v1 update 를 고정 타임스텝으로)                           */
  /* ------------------------------------------------------------------ */

  private hurtPlayer(fall = false): void {
    const p = this.player;
    if (this.god) return;
    if (!fall && p.fairyTimer > 0) return;
    if (!fall && p.invulnTimer > 0) return;
    if (!fall && p.skate) {
      p.skate = false;
      p.invulnTimer = 1.6;
      this.sound.guard();
      this.addPopup(p.x + 20, p.y, "보드 방어!", C.goldBright);
      this.burst(p.x + 23, p.y + 45, C.gold, 12, 260, false);
      this.shake(5);
      this.vibrate(25);
      return;
    }
    this.hearts -= 1;
    this.sound.hurt();
    this.burst(p.x + 23, p.y + 28, C.danger, 14, 280, false);
    this.shake(12);
    this.flash("255,60,80", 0.3);
    this.vibrate([35, 40, 35]);
    this.heartLostAt = this.fx;
    if (this.hearts <= 0) {
      this.hearts = 0;
      this.triggerGameOver();
      return;
    }
    this.vitality = VIT_MAX;
    p.invulnTimer = 2;
    if (fall) {
      p.y = 120;
      p.vy = 0;
      p.x = Math.max(this.cameraX + 120, p.x - 40);
    }
    this.addPopup(p.x + 20, p.y, "하트 -1", C.danger);
  }

  private doJump(): void {
    if (!this.isActionPhase()) return;
    const p = this.player;
    if (p.jumps < 2) {
      const second = p.jumps === 1;
      p.vy = p.jumps === 0 ? -575 : -515;
      p.onGround = false;
      p.jumps += 1;
      this.jumpBuffer = 0;
      this.sound.jump(second);
      this.dustBurst(p.x + 22, p.y + p.h, 5);
      if (second) this.rings.push({ x: p.x + p.w / 2, y: p.y + p.h, r0: 6, r1: 34, t: this.fx, life: 0.28, color: "255,247,230", width: 3 });
    } else {
      this.jumpBuffer = JUMP_BUFFER;
    }
  }

  private doAttack(): void {
    if (!this.isActionPhase()) return;
    const p = this.player;
    if (p.atkCooldown > 0) return;
    p.atkCooldown = 0.23;
    this.sound.axe();
    this.axes.push({ x: p.x + p.w - 6, y: p.y + 20, vx: 620 + (p.skate ? 70 : 0), vy: -240, rot: 0 });
  }

  private spawnChunk(): void {
    const stage = stageAt(this.stageIdx);
    const si = this.stageIdx;
    const targetEnd = this.cameraX + VIEW_W + 450;
    while (this.spawnCursor < targetEnd && this.spawnCursor < STAGE_GOAL * 6.2) {
      const roll = Math.random();
      if (roll < stage.pitRate && this.spawnCursor > 620) {
        const pitWidth = 90 + Math.random() * (45 + si * 5);
        this.pits.push({ x: this.spawnCursor, w: pitWidth });
        for (let i = 0; i < 3; i += 1) {
          const fk = FRUIT_KINDS[i % FRUIT_KINDS.length] as FruitKind;
          this.fruits.push({ x: this.spawnCursor + pitWidth * (0.2 + i * 0.3), y: GROUND_Y - 125 - (i === 1 ? 25 : 0), ...fk, ph: Math.random() * 6 });
        }
        this.spawnCursor += pitWidth + Math.max(125, 175 - si * 5) + Math.random() * 75;
        continue;
      }
      const fk = pick(FRUIT_KINDS);
      this.fruits.push({ x: this.spawnCursor + 20, y: GROUND_Y - (Math.random() < 0.5 ? 54 : 118), ...fk, ph: Math.random() * 6 });
      if (Math.random() < 0.25) this.eggs.push({ x: this.spawnCursor + 85, y: GROUND_Y - 40, w: 34, h: 40, ph: Math.random() * 6 });

      const er = Math.random();
      const ex = this.spawnCursor + 145;
      const add = (e: Omit<Enemy, "flash">): void => {
        this.enemies.push({ ...e, flash: 0 });
      };
      if (si >= 1 && er < 0.22) add({ type: "fire", x: ex, y: GROUND_Y - 48, w: 34, h: 48, vx: 0, baseY: GROUND_Y - 48, t: Math.random() * 4, hp: 99, indestructible: true });
      else if (si >= 2 && er < 0.38) add({ type: "rock", x: ex, y: GROUND_Y - 38, w: 38, h: 38, vx: -135 - si * 8, baseY: GROUND_Y - 38, t: Math.random() * 2, hp: 2 });
      else if (si >= 4 && er < 0.54) add({ type: "beetle", x: ex, y: GROUND_Y - 36, w: 42, h: 36, vx: -95 - si * 6, baseY: GROUND_Y - 36, t: 0, hp: 2 });
      else if (si >= 3 && er < 0.68) add({ type: "firebat", x: ex, y: GROUND_Y - 140, w: 42, h: 34, vx: -115 - si * 8, baseY: GROUND_Y - 140, t: Math.random() * 4, hp: 1, shot: false });
      else if (er < 0.78) add({ type: "snail", x: ex, y: GROUND_Y - 34, w: 38, h: 34, vx: -55, baseY: GROUND_Y - 34, t: 0, hp: 1 });
      else if (er < 0.88) add({ type: "snake", x: ex, y: GROUND_Y - 40, w: 36, h: 40, vx: -85 - si * 5, baseY: GROUND_Y - 40, t: Math.random() * 3, hp: 1 });
      else if (er < 0.94) add({ type: "bat", x: ex, y: GROUND_Y - 135, w: 42, h: 32, vx: -110 - si * 6, baseY: GROUND_Y - 135, t: Math.random() * 4, hp: 1 });
      else add({ type: "log", x: ex, y: GROUND_Y - 32, w: 40, h: 32, vx: 0, baseY: GROUND_Y - 32, t: 0, hp: 99, indestructible: true });

      this.spawnCursor += stage.enemyStep + Math.random() * 85;
    }
  }

  private spawnBoss(): void {
    const stage = stageAt(this.stageIdx);
    this.setPhase("boss");
    this.resumeTo = "boss";
    this.boss = { name: stage.bossName, imgKey: stage.bossImg, x: this.cameraX + VIEW_W - 260, y: GROUND_Y - 140, w: 124, h: 138, hp: stage.bossHp, maxHp: stage.bossHp, t: 0, shootTimer: 1.2, hitFlash: 0 };
    this.addPopup(this.cameraX + VIEW_W / 2, 140, `수문장 출현! ${stage.bossName}`, C.danger);
    this.bossIntroAt = this.fx;
    this.sound.boss = true;
    this.sound.startBgm();
    this.sound.bossAppear();
    this.vibrate([20, 30, 20]);
    this.pushBanner("WARNING", `수문장 ${stage.bossName} 출현!`, C.danger, 1.3, true);
  }

  private openEgg(egg: Egg): void {
    this.sound.egg();
    this.runStats.eggs += 1;
    this.burst(egg.x + 17, egg.y + 20, C.goldBright, 14, 260, false);
    this.shards(egg.x + 17, egg.y + 20);
    const roll = Math.random();
    let kind: DropKind = "meat";
    if (!this.player.skate && roll < 0.44) kind = "skate";
    else if (roll < 0.74) kind = "fairy";
    this.drops.push({ x: egg.x, y: egg.y - 8, vy: -220, kind });
  }

  private isOverPit(cx: number): boolean {
    return this.pits.some((pit) => cx > pit.x + 10 && cx < pit.x + pit.w - 10);
  }

  private playerBulletBox(): Rect {
    const p = this.player;
    return { x: p.x + 10, y: p.y + 10, w: p.w - 20, h: p.h - 14 };
  }

  private resolveBulletHits(dt: number, removeOffTop: boolean): void {
    const list = this.bullets;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const b = list[i];
      if (!b) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < this.cameraX - 40 || (removeOffTop && b.y < 0) || b.y > GROUND_Y + 10) {
        list.splice(i, 1);
        continue;
      }
      if (rectHit(this.playerBulletBox(), { x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2 })) {
        list.splice(i, 1);
        this.hurtPlayer(false);
        if (!this.isActionPhase()) return;
      }
    }
  }

  /** 고정 타임스텝 한 칸 — v1 update() 와 같은 순서·수치 */
  private step(dt: number): void {
    if (!this.isActionPhase()) return;
    const stage = stageAt(this.stageIdx);
    const p = this.player;
    this.runStats.playSeconds += dt;
    p.atkCooldown = Math.max(0, p.atkCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.stumbleTimer = Math.max(0, p.stumbleTimer - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (p.fairyTimer > 0) p.fairyTimer = Math.max(0, p.fairyTimer - dt);
    if (this.axeHeld) this.doAttack();

    this.vitTimer += dt;
    if (this.vitTimer >= stage.vitDrain) {
      this.vitTimer = 0;
      this.vitality -= 1;
      if (this.vitality <= 0) {
        this.vitality = 0;
        this.hurtPlayer(false);
        if (this.god) this.vitality = VIT_MAX;
        return;
      }
    }

    let baseSpeed = stage.speed + (p.skate ? 75 : 0);
    if (p.stumbleTimer > 0) baseSpeed *= 0.4;
    const auto = this.settings.autoRun;

    if (this.phase === "playing") {
      if (auto) p.x += baseSpeed * dt;
      else {
        if (this.keys.right) p.x += baseSpeed * dt;
        if (this.keys.left) p.x = Math.max(this.cameraX + 20, p.x - baseSpeed * 0.85 * dt);
      }
      this.cameraX = Math.max(this.cameraX, p.x - 190);
      this.distance = Math.floor(p.x / 6.2);
      if (this.distance >= STAGE_GOAL && !this.boss) this.spawnBoss();
      else this.spawnChunk();
    } else {
      if (this.keys.left) p.x = Math.max(this.cameraX + 24, p.x - baseSpeed * 0.85 * dt);
      if (this.keys.right) p.x = Math.min(this.cameraX + VIEW_W - 290, p.x + baseSpeed * 0.85 * dt);
    }

    p.runFrame += dt * (p.skate ? 14 : 11);

    const wasGround = p.onGround;
    const vyBefore = p.vy;
    p.vy += 1480 * dt;
    p.y += p.vy * dt;
    const footX = p.x + p.w * 0.5;
    const overPit = this.phase === "playing" && this.isOverPit(footX);
    if (!overPit && p.y + p.h >= GROUND_Y && p.vy >= 0) {
      p.y = GROUND_Y - p.h;
      p.vy = 0;
      p.onGround = true;
      p.jumps = 0;
      if (!wasGround) {
        if (vyBefore > 300) {
          this.landSquash = 1;
          this.dustBurst(p.x + 25, GROUND_Y, 6);
          this.sound.land();
        }
        if (this.jumpBuffer > 0) this.doJump();
      }
    } else if (overPit && p.y + p.h >= GROUND_Y) {
      p.onGround = false;
    }
    if (p.y > VIEW_H + 40) {
      this.sound.fall();
      if (this.god) {
        p.y = 120;
        p.vy = 0;
        p.x += 120;
        return;
      }
      this.hurtPlayer(true);
      return;
    }

    /* 도끼 */
    for (let i = this.axes.length - 1; i >= 0; i -= 1) {
      const a = this.axes[i];
      if (!a) continue;
      a.x += a.vx * dt;
      a.vy += 560 * dt;
      a.y += a.vy * dt;
      a.rot += 16 * dt;
      if (a.y > VIEW_H + 20 || a.x > this.cameraX + VIEW_W + 60) this.axes.splice(i, 1);
    }

    /* 과일 */
    for (let i = this.fruits.length - 1; i >= 0; i -= 1) {
      const f = this.fruits[i];
      if (!f) continue;
      if (rectHit(p, { x: f.x - 16, y: f.y - 16, w: 32, h: 32 })) {
        this.vitality = Math.min(VIT_MAX, this.vitality + f.val);
        this.score += f.pts;
        this.runStats.fruits += 1;
        this.sound.fruit();
        this.addPopup(f.x, f.y - 10, `+${f.pts}`, C.goldBright);
        this.burst(f.x, f.y, FRUIT_COLOR[f.kind], 8, 180, false);
        this.fruits.splice(i, 1);
      }
    }

    /* 황금알 */
    for (let i = this.eggs.length - 1; i >= 0; i -= 1) {
      const egg = this.eggs[i];
      if (!egg) continue;
      let broken = false;
      for (let j = this.axes.length - 1; j >= 0; j -= 1) {
        const a = this.axes[j];
        if (a && rectHit({ x: a.x - 16, y: a.y - 16, w: 32, h: 32 }, egg)) {
          this.axes.splice(j, 1);
          broken = true;
          break;
        }
      }
      if (!broken && rectHit(p, egg)) broken = true;
      if (broken) {
        this.openEgg(egg);
        this.eggs.splice(i, 1);
      }
    }

    /* 드롭 */
    for (let i = this.drops.length - 1; i >= 0; i -= 1) {
      const dr = this.drops[i];
      if (!dr) continue;
      dr.vy += 800 * dt;
      dr.y += dr.vy * dt;
      if (dr.y > GROUND_Y - 36) {
        dr.y = GROUND_Y - 36;
        dr.vy = 0;
      }
      if (rectHit(p, { x: dr.x - 16, y: dr.y - 16, w: 36, h: 36 })) {
        if (dr.kind === "skate") {
          p.skate = true;
          this.addPopup(p.x, p.y - 10, "스케이트보드 장착!", C.goldBright);
        } else if (dr.kind === "fairy") {
          p.fairyTimer = 8;
          this.addPopup(p.x, p.y - 10, "덕순 요정 무적!", C.ok);
        } else {
          this.vitality = VIT_MAX;
          this.score += 500;
          this.addPopup(p.x, p.y - 10, "체력 풀회복 +500!", C.goldBright);
        }
        this.sound.item();
        this.vibrate(20);
        this.rings.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, r0: 10, r1: 70, t: this.fx, life: 0.4, color: dr.kind === "fairy" ? "124,245,171" : "255,226,122", width: 5 });
        this.burst(p.x + p.w / 2, p.y + p.h / 2, dr.kind === "fairy" ? "#7cf5ab" : C.goldBright, 16, 300, true);
        this.drops.splice(i, 1);
      }
    }

    /* 적 */
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      if (!e) continue;
      e.t += dt;
      e.x += e.vx * dt;
      e.flash = Math.max(0, e.flash - dt);
      if (e.type === "snake") e.y = e.baseY - Math.abs(Math.sin(e.t * (3.4 + this.stageIdx * 0.2))) * 48;
      else if (e.type === "bat" || e.type === "firebat") {
        e.y = e.baseY + Math.sin(e.t * 4.4) * 34;
        if (e.type === "firebat" && !e.shot && e.x - p.x < 240 && e.x > p.x) {
          e.shot = true;
          this.bullets.push({ x: e.x + 10, y: e.y + 24, vx: -60, vy: 220, r: 8, boss: false });
        }
      } else if (e.type === "rock") e.y = e.baseY - Math.abs(Math.sin(e.t * 5.2)) * 42;
      else if (e.type === "fire") {
        const flare = (Math.sin(e.t * 3.8) + 1) * 0.5;
        e.h = 34 + flare * 38;
        e.y = GROUND_Y - e.h;
      }
      if (e.x < this.cameraX - 120) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (!e.indestructible) {
        let hit = false;
        for (let j = this.axes.length - 1; j >= 0; j -= 1) {
          const a = this.axes[j];
          if (a && rectHit({ x: a.x - 16, y: a.y - 16, w: 32, h: 32 }, e)) {
            this.axes.splice(j, 1);
            hit = true;
            break;
          }
        }
        if (hit) {
          e.hp = (e.hp || 1) - 1;
          if (e.hp <= 0) {
            this.score += 220;
            this.runStats.enemies += 1;
            this.sound.kill();
            this.burst(e.x + e.w / 2, e.y + e.h / 2, C.goldBright, 10, 260, false);
            this.burst(e.x + e.w / 2, e.y + e.h / 2, this.enemyColor(e.type), 8, 200, false);
            this.rings.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, r0: 4, r1: 30, t: this.fx, life: 0.25, color: "255,245,210", width: 3 });
            this.addPopup(e.x, e.y, "+220", C.goldBright);
            this.enemies.splice(i, 1);
          } else {
            e.x += 22;
            e.flash = 0.15;
            this.sound.clink();
            this.burst(e.x + e.w / 2, e.y + e.h / 2, "#ff9f1a", 6, 200, false);
            this.addPopup(e.x, e.y, "딱! (1방 더!)", "#ff9f1a");
          }
          continue;
        }
      }
      if (rectHit({ x: p.x + 8, y: p.y + 8, w: p.w - 16, h: p.h - 12 }, e)) {
        if (p.fairyTimer > 0 && !e.indestructible) {
          this.score += 250;
          this.runStats.enemies += 1;
          this.sound.kill();
          this.burst(e.x + e.w / 2, e.y + e.h / 2, C.ok, 12, 260, false);
          this.addPopup(e.x, e.y, "요정 격파 +250", C.ok);
          this.enemies.splice(i, 1);
        } else if (e.type === "log") {
          if (p.stumbleTimer <= 0 && p.invulnTimer <= 0 && !this.god) {
            p.stumbleTimer = 0.7;
            this.vitality = Math.max(1, this.vitality - 2);
            this.sound.hurt();
            this.shake(5);
            this.addPopup(p.x, p.y - 10, "통나무 걸림!", "#ff9b6a");
          }
        } else {
          this.hurtPlayer(false);
          if (!this.isActionPhase()) return;
          if (!e.indestructible) this.enemies.splice(i, 1);
        }
      }
    }

    /* 보스전 */
    const boss = this.boss;
    if (this.phase === "boss" && boss) {
      boss.t += dt;
      boss.hitFlash = Math.max(0, boss.hitFlash - dt);
      boss.y = GROUND_Y - boss.h - 10 + Math.sin(boss.t * (2.2 + this.stageIdx * 0.22)) * (22 + this.stageIdx * 2);
      boss.shootTimer -= dt;
      if (boss.shootTimer <= 0) {
        boss.shootTimer = stage.shootCd;
        const count = stage.bulletCount;
        for (let b = 0; b < count; b += 1) {
          const vyOffset = count === 1 ? 0 : (b - (count - 1) / 2) * 85;
          this.bullets.push({ x: boss.x + 12, y: boss.y + boss.h * 0.5 + (Math.random() < 0.35 ? -36 : 16), vx: -stage.bulletSpeed, vy: vyOffset, r: 11, boss: true });
        }
        this.burst(boss.x + 12, boss.y + boss.h * 0.5, stage.accent, 6, 160, false);
      }
      for (let j = this.axes.length - 1; j >= 0; j -= 1) {
        const a = this.axes[j];
        if (a && rectHit({ x: a.x - 18, y: a.y - 18, w: 36, h: 36 }, boss)) {
          this.axes.splice(j, 1);
          boss.hp -= 1;
          boss.hitFlash = 0.14;
          this.score += 150;
          this.runStats.bossHits += 1;
          this.sound.bossHit();
          this.shake(4);
          this.vibrate(12);
          this.burst(a.x, a.y, C.goldBright, 10, 300, false);
          this.addPopup(a.x, a.y - 10, "+150", C.goldBright);
          if (boss.hp <= 0) {
            this.triggerStageClear();
            return;
          }
        }
      }
      this.resolveBulletHits(dt, true);
    }
    if (this.phase === "playing") this.resolveBulletHits(dt, false);

    /* 정리 */
    const behind = this.cameraX - 260;
    if (this.fruits.length > 40) this.fruits = this.fruits.filter((f) => f.x > behind);
    if (this.eggs.length > 24) this.eggs = this.eggs.filter((e) => e.x + e.w > behind);
    if (this.pits.length > 16) this.pits = this.pits.filter((pt) => pt.x + pt.w > behind);
    if (this.drops.length > 16) this.drops = this.drops.filter((dd) => dd.x > behind);
  }

  private enemyColor(t: EnemyKind): string {
    switch (t) {
      case "snail":
        return "#c96f32";
      case "snake":
        return "#d291ff";
      case "bat":
        return "#9b59b6";
      case "firebat":
        return "#ff5733";
      case "rock":
        return "#9aa6ad";
      case "beetle":
        return "#3aa0d8";
      default:
        return "#ffe27a";
    }
  }

  /* ------------------------------------------------------------------ */
  /* 이펙트                                                              */
  /* ------------------------------------------------------------------ */

  private addParticle(p: Particle): void {
    const max = Math.round(500 * this.particleScale());
    if (this.particles.length >= max) this.particles.shift();
    this.particles.push(p);
  }

  private burst(x: number, y: number, color: string, count: number, speed: number, stars: boolean): void {
    const n = Math.max(2, Math.round(count * this.particleScale()));
    for (let i = 0; i < n; i += 1) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.5;
      const sp = speed * (0.35 + Math.random() * 0.75);
      const kind: Particle["shape"] = stars && i % 3 === 0 ? 2 : i % 2 === 0 ? 1 : 0;
      this.addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, g: 520, drag: 2.6, life: 0, max: rand(0.35, 0.7), size: kind === 2 ? rand(4, 7) : rand(1.8, 3.4), color: i % 4 === 0 ? "#fff6d0" : color, shape: kind, rot: rand(0, 6), vr: rand(-8, 8), screen: false });
    }
  }

  private shards(x: number, y: number): void {
    const n = Math.round(8 * this.particleScale()) + 2;
    for (let i = 0; i < n; i += 1) {
      this.addParticle({ x, y, vx: rand(-180, 180), vy: rand(-360, -120), g: 1100, drag: 0.5, life: 0, max: rand(0.5, 0.8), size: rand(4, 7), color: i % 2 ? C.gold : "#fff1b8", shape: 3, rot: rand(0, 6), vr: rand(-14, 14), screen: false });
    }
  }

  private dustBurst(x: number, y: number, n: number): void {
    const k = Math.round(n * this.particleScale()) + 1;
    for (let i = 0; i < k; i += 1) {
      this.addParticle({ x: x + rand(-8, 8), y: y - 2, vx: rand(-90, 40), vy: rand(-60, -10), g: 60, drag: 3, life: 0, max: rand(0.3, 0.5), size: rand(3, 6), color: "rgba(230,220,210,0.55)", shape: 4, rot: 0, vr: 0, screen: false });
    }
  }

  private confetti(seconds: number): void {
    this.confettiUntil = this.fx + seconds;
  }

  private addPopup(x: number, y: number, text: string, color: string): void {
    this.popups.push({ x, y, text, color, t: this.fx, life: 0.9, size: text.length > 6 ? 0.85 : 1 });
    if (this.popups.length > 24) this.popups.shift();
  }

  private pushBanner(text: string, sub: string, color: string, life: number, big: boolean): void {
    this.banners = this.banners.filter((b) => b.big !== big && this.fx - b.t < b.life);
    this.banners.push({ text, sub, color, t: this.fx, life, big });
  }

  private shake(mag: number): void {
    if (!this.settings.shake || this.reducedMotion) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  private flash(rgb: string, a: number): void {
    this.flashColor = rgb;
    this.flashA = Math.max(this.flashA, a);
  }

  /* ------------------------------------------------------------------ */
  /* 루프                                                                */
  /* ------------------------------------------------------------------ */

  private readonly frame = (ts: number): void => {
    if (this.destroyed) return;
    this.rafId = window.requestAnimationFrame(this.frame);
    if (!this.lastTs) this.lastTs = ts;
    const raw = Math.max(0, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    const dt = Math.min(0.05, raw);
    this.real += dt;
    if (raw > 0 && raw < 0.5) {
      this.frameEma = this.frameEma * 0.95 + raw * 1000 * 0.05;
      this.fpsEma = 1000 / this.frameEma;
    }
    if (this.root.getClientRects().length === 0) return;
    if (this.needsLayout && (!this.layout || this.real - this.lastLayoutAt > 0.1)) this.relayout();
    if (this.phase !== "paused") this.update(dt);
    const t0 = performance.now();
    this.render();
    this.drawEma = this.drawEma * 0.94 + (performance.now() - t0) * 0.06;
    this.adaptQuality();
  };

  private adaptQuality(): void {
    if (this.settings.graphics !== "auto" || !this.isActionPhase()) return;
    if (this.autoLevel >= 2 || this.real - this.lastDowngrade < 3) return;
    const slow = (this.frameEma > 26 && this.drawEma > 6) || this.drawEma > 12 || this.frameEma > 31;
    if (slow && this.fx - this.phaseAt > 2) {
      this.autoLevel += 1;
      this.lastDowngrade = this.real;
      this.needsLayout = true;
    }
  }

  private update(dt: number): void {
    this.fx += dt;
    const fx = this.fx;

    if (this.phase === "intro") {
      const k = fx - this.phaseAt;
      if (this.introKind === "stage") {
        if (k >= INTRO_TIME) {
          this.sound.count(true);
          this.beginAction();
        }
      } else {
        const n = Math.floor(k / RESUME_STEP);
        if (n !== this.introShown && n < 3) {
          this.introShown = n;
          this.sound.count(false);
        }
        if (k >= RESUME_STEP * 3) {
          this.sound.count(true);
          this.beginAction();
        }
      }
    }

    if (this.isActionPhase()) {
      this.acc += dt;
      let guard = 0;
      while (this.acc >= FIXED_DT && guard < 14) {
        this.acc -= FIXED_DT;
        guard += 1;
        this.step(FIXED_DT);
        if (!this.isActionPhase()) {
          this.acc = 0;
          break;
        }
      }
      /* 달리기 먼지 */
      const p = this.player;
      if (p.onGround && (this.settings.autoRun || this.keys.left || this.keys.right) && this.phase === "playing") {
        this.dustTimer -= dt;
        if (this.dustTimer <= 0) {
          this.dustTimer = p.skate ? 0.05 : 0.11;
          if (p.skate) {
            this.addParticle({ x: p.x + 6, y: GROUND_Y - 2, vx: rand(-160, -60), vy: rand(-80, -20), g: 300, drag: 2, life: 0, max: 0.3, size: rand(1.5, 2.5), color: "#ffe27a", shape: 1, rot: 0, vr: 0, screen: false });
          } else this.dustBurst(p.x + 14, GROUND_Y, 1);
        }
      }
      if (p.fairyTimer > 0 && Math.random() < dt * 30 * this.particleScale()) {
        const a = this.fx * 8;
        this.addParticle({ x: p.x + p.w / 2 + Math.cos(a) * 36, y: p.y + 8 + Math.sin(a) * 18, vx: rand(-20, 20), vy: rand(-30, 10), g: 20, drag: 1, life: 0, max: 0.5, size: rand(2, 4), color: "#a8ffcf", shape: 2, rot: 0, vr: 3, screen: false });
      }
      if (this.hearts !== this.lastHearts) this.lastHearts = this.hearts;
    } else if (this.phase === "title") {
      this.cameraX += 70 * dt;
      this.player.x = this.cameraX + 190;
      this.player.runFrame += dt * 11;
    } else if (this.phase === "dying") {
      const p = this.player;
      p.vy += 1480 * dt;
      p.y += p.vy * dt;
      if (fx - this.phaseAt >= DYING_TIME) this.showGameOver();
    } else if (this.phase === "clearing") {
      if (fx - this.phaseAt >= CLEAR_DELAY) this.showClear();
    }

    this.landSquash = Math.max(0, this.landSquash - dt * 6);
    this.displayScore += (this.score - this.displayScore) * Math.min(1, dt * 12);
    if (Math.abs(this.score - this.displayScore) < 0.5) this.displayScore = this.score;

    /* 파티클 */
    const parts = this.particles;
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const pt = parts[i];
      if (!pt) continue;
      pt.life += dt;
      if (pt.life >= pt.max) {
        parts.splice(i, 1);
        continue;
      }
      const dr = Math.exp(-pt.drag * dt);
      pt.vx *= dr;
      pt.vy = pt.vy * dr + pt.g * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vr * dt;
    }
    this.popups = this.popups.filter((p) => fx - p.t < p.life);
    this.rings = this.rings.filter((r) => fx - r.t < r.life);
    this.banners = this.banners.filter((b) => fx - b.t < b.life);

    if (fx < this.confettiUntil && Math.random() < dt * 70 * this.particleScale()) {
      const cols = ["#ffe27a", "#ff7aa8", "#7cf5ab", "#5ac8ff", "#ffffff", "#ff8a3d"];
      this.addParticle({ x: rand(0, this.W), y: -10, vx: rand(-40, 40), vy: rand(80, 200), g: 120, drag: 0.6, life: 0, max: rand(1.8, 2.8), size: rand(4, 8), color: pick(cols), shape: 3, rot: rand(0, 6), vr: rand(-10, 10), screen: true });
    }

    if (this.shakeMag > 0.2) {
      this.shakeX = rand(-1, 1) * this.shakeMag;
      this.shakeY = rand(-1, 1) * this.shakeMag * 0.7;
      this.shakeMag *= Math.exp(-dt * 14);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
    this.flashA = Math.max(0, this.flashA - dt * 1.8);
  }

  /* ------------------------------------------------------------------ */
  /* 렌더                                                                */
  /* ------------------------------------------------------------------ */

  private render(): void {
    const c = this.ctx;
    const L = this.layout;
    const d = this.dpr;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    if (!L) {
      c.fillStyle = C.plum;
      c.fillRect(0, 0, this.canvas.width, this.canvas.height);
      return;
    }
    this.ensureStageLayers();
    if (this.skyLayer) c.drawImage(this.skyLayer.canvas, 0, 0);
    const s = L.s;
    const sx = this.shakeX;
    const sy = this.shakeY;

    /* 시차 배경 — 캔버스 전체 폭 */
    this.drawStrip(this.strips?.clouds ?? null, 640, 0.12, 20, 180, this.real * 6);
    this.drawStrip(this.strips?.far ?? null, 600, 0.25, 0, GROUND_Y, 0);
    this.drawStrip(this.strips?.mid ?? null, 320, 0.48, 0, GROUND_Y + 2, 0);

    /* 월드 */
    c.save();
    c.setTransform(d, 0, 0, d, 0, 0);
    c.beginPath();
    c.rect(L.view.x, 0, L.view.w, this.H);
    c.clip();
    c.setTransform(d * s, 0, 0, d * s, d * (L.view.x + sx - this.cameraX * s), d * (L.view.y + sy));
    this.drawGround(c, L);
    this.drawWorld(c, L);
    c.restore();

    /* 레터박스(초광폭) 바깥은 어둡게 */
    c.setTransform(d, 0, 0, d, 0, 0);
    if (L.view.x > 2) {
      c.fillStyle = "rgba(15,5,11,0.62)";
      c.fillRect(0, 0, L.view.x, this.H);
      c.fillRect(L.view.x + L.view.w, 0, this.W - (L.view.x + L.view.w), this.H);
      const g1 = c.createLinearGradient(L.view.x - 18, 0, L.view.x, 0);
      g1.addColorStop(0, "rgba(246,196,69,0)");
      g1.addColorStop(1, "rgba(246,196,69,0.35)");
      c.fillStyle = g1;
      c.fillRect(L.view.x - 2, 0, 2, this.H);
      c.fillRect(L.view.x + L.view.w, 0, 2, this.H);
    }

    this.drawPopups(c, L);
    this.drawLowVit(c, L);
    this.drawHud(c, L);
    this.drawBanners(c, L);
    this.drawIntro(c, L);
    this.drawScreenParticles(c);

    if (this.flashA > 0.01) {
      c.fillStyle = `rgba(${this.flashColor},${this.flashA.toFixed(3)})`;
      c.fillRect(0, 0, this.W, this.H);
    }
    if (this.phase === "paused") {
      c.fillStyle = "rgba(12,4,9,0.55)";
      c.fillRect(0, 0, this.W, this.H);
    }
  }

  /** 반복 스트립을 캔버스 전체 폭으로 깔기 (논리 좌표 y0~y0+h) */
  private drawStrip(layer: Layer | null, tileW: number, factor: number, y0: number, h: number, drift: number): void {
    const L = this.layout;
    if (!L || !layer) return;
    const c = this.ctx;
    const s = L.s;
    const d = this.dpr;
    c.setTransform(d * s, 0, 0, d * s, d * L.view.x, d * L.view.y);
    const left = -L.view.x / s;
    const right = (this.W - L.view.x) / s;
    const off = -(((this.cameraX * factor + drift) % tileW) + tileW) % tileW;
    for (let x = off + Math.floor((left - off) / tileW) * tileW; x < right; x += tileW) {
      c.drawImage(layer.canvas, x, y0, tileW, h);
    }
  }

  private drawGround(c: CanvasRenderingContext2D, L: Layout): void {
    const g = this.strips?.ground;
    const s = L.s;
    const left = this.cameraX - L.view.x / s;
    const right = this.cameraX + (this.W - L.view.x) / s;
    if (g) {
      const off = Math.floor(left / 96) * 96;
      for (let x = off; x < right; x += 96) c.drawImage(g.canvas, x, GROUND_Y, 96, VIEW_H - GROUND_Y);
    }
    /* 낭떠러지 */
    const bottom = Math.min((this.H - L.view.y) / s + 10, VIEW_H + 46);
    const st = stageAt(this.stageIdx);
    for (const pit of this.pits) {
      if (pit.x + pit.w < left || pit.x > right) continue;
      const pg = c.createLinearGradient(0, GROUND_Y, 0, bottom);
      pg.addColorStop(0, darken(st.dirt, 0.7));
      pg.addColorStop(0.55, "#040103");
      pg.addColorStop(1, mixA(st.dirt, "#000000", 0.55, 0));
      c.fillStyle = pg;
      c.fillRect(pit.x, GROUND_Y, pit.w, bottom - GROUND_Y);
      c.fillStyle = darken(st.dirt, 0.45);
      c.fillRect(pit.x, GROUND_Y + 10, 6, VIEW_H - GROUND_Y - 10);
      c.fillRect(pit.x + pit.w - 6, GROUND_Y + 10, 6, VIEW_H - GROUND_Y - 10);
      c.fillStyle = st.ground;
      rrect(c, pit.x - 4, GROUND_Y - 1, 10, 16, 4);
      c.fill();
      rrect(c, pit.x + pit.w - 6, GROUND_Y - 1, 10, 16, 4);
      c.fill();
    }
  }

  private drawWorld(c: CanvasRenderingContext2D, L: Layout): void {
    const s = L.s;
    const left = this.cameraX - L.view.x / s - 60;
    const right = this.cameraX + (this.W - L.view.x) / s + 60;
    const fx = this.fx;

    /* 과일 */
    for (const f of this.fruits) {
      if (f.x < left || f.x > right) continue;
      this.drawFruit(c, f, f.x, f.y + Math.sin(fx * 3 + f.ph) * 2.5);
    }
    /* 황금알 */
    for (const egg of this.eggs) {
      if (egg.x < left || egg.x > right) continue;
      this.drawEgg(c, egg);
    }
    /* 드롭 */
    for (const dr of this.drops) this.drawDrop(c, dr);
    /* 적 */
    for (const e of this.enemies) {
      if (e.x < left || e.x > right) continue;
      this.drawEnemy(c, e);
    }
    /* 보스 */
    if (this.boss && this.phase !== "clear" && this.phase !== "final") this.drawBoss(c, this.boss);
    /* 탄 */
    const st = stageAt(this.stageIdx);
    for (const b of this.bullets) {
      const col = b.boss ? st.accent : "#ff6b35";
      const gl = this.glowSprite(col);
      c.globalCompositeOperation = "lighter";
      c.drawImage(gl, b.x - b.r * 2.6, b.y - b.r * 2.6, b.r * 5.2, b.r * 5.2);
      c.drawImage(gl, b.x - b.r * 2.6 - b.vx * 0.03, b.y - b.r * 2.2 - b.vy * 0.03, b.r * 4.4, b.r * 4.4);
      c.globalCompositeOperation = "source-over";
      const g = c.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 1, b.x, b.y, b.r);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.35, lighten(col, 0.5));
      g.addColorStop(1, col);
      c.fillStyle = g;
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      c.fill();
    }
    /* 도끼 */
    const ax = this.axeSprite;
    for (const a of this.axes) {
      if (!ax) break;
      for (let k = 2; k >= 0; k -= 1) {
        const tx = a.x - a.vx * 0.012 * k;
        const ty = a.y - a.vy * 0.012 * k;
        c.save();
        c.globalAlpha = k === 0 ? 1 : 0.22 / k;
        c.translate(tx, ty);
        c.rotate(a.rot - 16 * 0.012 * k);
        c.drawImage(ax, -17, -17, 34, 34);
        c.restore();
      }
    }
    /* 덕지 */
    this.drawPlayer(c);
    /* 파티클·링 (월드) */
    this.drawRings(c);
    this.drawParticles(c, false);
  }

  private drawFruit(c: CanvasRenderingContext2D, f: Fruit, x: number, y: number): void {
    c.save();
    c.translate(x, y);
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.beginPath();
    c.ellipse(1, 14, 9, 2.5, 0, 0, Math.PI * 2);
    c.fill();
    if (f.kind === "apple") {
      const g = c.createRadialGradient(-4, -2, 2, 0, 2, 13);
      g.addColorStop(0, "#ff9aa2");
      g.addColorStop(0.5, "#ff4d5a");
      g.addColorStop(1, "#a8162a");
      c.fillStyle = g;
      c.beginPath();
      c.arc(-4, 2, 9, 0, Math.PI * 2);
      c.arc(4, 2, 9, 0, Math.PI * 2);
      c.arc(0, 6, 8, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#5c3010";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -6);
      c.lineTo(1, -12);
      c.stroke();
      c.fillStyle = "#5be095";
      c.beginPath();
      c.ellipse(6, -11, 6, 3, -0.4, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.7)";
      c.beginPath();
      c.ellipse(-6, -2, 2.5, 4, -0.5, 0, Math.PI * 2);
      c.fill();
    } else if (f.kind === "banana") {
      c.lineCap = "round";
      c.strokeStyle = "#b8860b";
      c.lineWidth = 9;
      c.beginPath();
      c.arc(-2, -4, 12, 0.35, 2.3);
      c.stroke();
      c.strokeStyle = "#ffe259";
      c.lineWidth = 7;
      c.beginPath();
      c.arc(-2, -4, 12, 0.35, 2.3);
      c.stroke();
      c.strokeStyle = "rgba(255,255,255,0.6)";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(-2, -4, 10, 0.7, 1.8);
      c.stroke();
      c.fillStyle = "#5c3a10";
      c.beginPath();
      c.arc(9.5, 0.5, 2, 0, Math.PI * 2);
      c.arc(-12.5, 4, 2, 0, Math.PI * 2);
      c.fill();
    } else if (f.kind === "peach") {
      const g = c.createRadialGradient(-4, -1, 2, 0, 3, 13);
      g.addColorStop(0, "#ffe0e8");
      g.addColorStop(0.5, "#ffb3c6");
      g.addColorStop(1, "#ff5d8f");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 3, 12, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(200,40,90,0.45)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(1, -8);
      c.quadraticCurveTo(5, 3, 1, 14);
      c.stroke();
      c.fillStyle = "#5be095";
      c.beginPath();
      c.ellipse(-4, -10, 6, 3, 0.4, 0, Math.PI * 2);
      c.fill();
    } else {
      const g = c.createRadialGradient(-4, -3, 2, 0, 2, 14);
      g.addColorStop(0, "#fff3b0");
      g.addColorStop(0.5, "#f6c445");
      g.addColorStop(1, "#b07818");
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, 2, 11, 13, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(120,80,10,0.4)";
      c.lineWidth = 1.2;
      for (const k of [-5, 0, 5]) {
        c.beginPath();
        c.moveTo(k, -10);
        c.quadraticCurveTo(k * 1.8, 2, k, 14);
        c.stroke();
      }
      c.fillStyle = "#5be095";
      rrect(c, -4, -15, 8, 5, 2);
      c.fill();
    }
    const tw = Math.sin(this.fx * 4 + f.ph);
    if (tw > 0.75) {
      c.globalAlpha = (tw - 0.75) * 4;
      starPath(c, 8, -9, 4, 0.35, 0);
      c.fillStyle = "#fff";
      c.fill();
    }
    c.restore();
  }

  private drawEgg(c: CanvasRenderingContext2D, egg: Egg): void {
    const cx = egg.x + 17;
    const cy = egg.y + 21;
    const wob = Math.sin(this.fx * 5 + egg.ph) * 0.08;
    c.fillStyle = "rgba(0,0,0,0.22)";
    c.beginPath();
    c.ellipse(cx, GROUND_Y - 1, 14, 3.5, 0, 0, Math.PI * 2);
    c.fill();
    const gl = this.glowSprite("#ffe27a");
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.35 + 0.15 * Math.sin(this.fx * 3 + egg.ph);
    c.drawImage(gl, cx - 34, cy - 34, 68, 68);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.save();
    c.translate(cx, cy + 19);
    c.rotate(wob);
    c.translate(0, -19);
    const g = c.createRadialGradient(-5, -8, 2, 0, 0, 22);
    g.addColorStop(0, "#fffbe0");
    g.addColorStop(0.35, "#ffe27a");
    g.addColorStop(0.8, "#e0a52c");
    g.addColorStop(1, "#9a6510");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, -19);
    c.bezierCurveTo(12, -19, 15, 2, 15, 6);
    c.bezierCurveTo(15, 15, 8, 19, 0, 19);
    c.bezierCurveTo(-8, 19, -15, 15, -15, 6);
    c.bezierCurveTo(-15, 2, -12, -19, 0, -19);
    c.fill();
    c.strokeStyle = "#8a5a0c";
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = "#ff9f1a";
    c.beginPath();
    c.arc(-4, -6, 3.2, 0, Math.PI * 2);
    c.arc(5, 3, 2.4, 0, Math.PI * 2);
    c.arc(-6, 8, 2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.75)";
    c.beginPath();
    c.ellipse(-6, -10, 2.5, 5, -0.4, 0, Math.PI * 2);
    c.fill();
    c.restore();
    const tw = Math.sin(this.fx * 2.6 + egg.ph * 2);
    if (tw > 0.6) {
      c.save();
      c.globalAlpha = (tw - 0.6) * 2.5;
      starPath(c, cx + 11, cy - 15, 5, 0.3, this.fx);
      c.fillStyle = "#fff";
      c.fill();
      c.restore();
    }
  }

  private drawDrop(c: CanvasRenderingContext2D, dr: Drop): void {
    const x = dr.x;
    const y = dr.y;
    const bob = dr.vy === 0 ? Math.sin(this.fx * 5) * 2 : 0;
    const gl = this.glowSprite(dr.kind === "fairy" ? "#7cf5ab" : "#ffe27a");
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.55;
    c.drawImage(gl, x - 22, y - 22 + bob, 64, 64);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    if (dr.kind === "skate") this.drawBoard(c, x + 15, y + 22 + bob, 32, this.fx * 10);
    else if (dr.kind === "fairy") {
      const sp = this.sprite("ducksoon", 34, 34);
      if (sp) c.drawImage(sp.img, x - 2 + (34 - sp.w) / 2, y - 4 + bob + (34 - sp.h), sp.w, sp.h);
    } else {
      c.save();
      c.translate(x + 14, y + 14 + bob);
      c.rotate(-0.3);
      c.fillStyle = "#f4efe2";
      rrect(c, 8, -3, 12, 6, 3);
      c.fill();
      c.beginPath();
      c.arc(20, -3, 3.5, 0, Math.PI * 2);
      c.arc(20, 3, 3.5, 0, Math.PI * 2);
      c.fill();
      const g = c.createRadialGradient(-4, -4, 2, 0, 0, 15);
      g.addColorStop(0, "#ffd08a");
      g.addColorStop(0.5, "#d9772f");
      g.addColorStop(1, "#8a3a12");
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "rgba(255,240,200,0.6)";
      c.beginPath();
      c.ellipse(-5, -4, 4, 2.5, -0.4, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  private drawBoard(c: CanvasRenderingContext2D, cx: number, y: number, w: number, spin: number): void {
    c.save();
    c.translate(cx, y);
    const g = c.createLinearGradient(0, -4, 0, 3);
    g.addColorStop(0, "#ff8a95");
    g.addColorStop(1, "#c92a3e");
    rrect(c, -w / 2, -4, w, 6, 3);
    c.fillStyle = g;
    c.fill();
    c.fillStyle = "#2a1020";
    c.fillRect(-w / 2 + 3, -4, w - 6, 1.6);
    for (const wx of [-w / 2 + 6, w / 2 - 6]) {
      c.fillStyle = "#ffe27a";
      c.beginPath();
      c.arc(wx, 5, 3.6, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#b68421";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(wx + Math.cos(spin) * 3, 5 + Math.sin(spin) * 3);
      c.lineTo(wx - Math.cos(spin) * 3, 5 - Math.sin(spin) * 3);
      c.stroke();
    }
    c.restore();
  }

  private drawEnemy(c: CanvasRenderingContext2D, e: Enemy): void {
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    const t = e.t;
    const outline = "rgba(25,8,18,0.85)";
    c.save();
    c.lineJoin = "round";
    if (e.type !== "bat" && e.type !== "firebat" && e.type !== "fire") {
      c.fillStyle = "rgba(0,0,0,0.22)";
      c.beginPath();
      c.ellipse(cx, GROUND_Y - 1, e.w * 0.45, 3.5, 0, 0, Math.PI * 2);
      c.fill();
    }
    switch (e.type) {
      case "snail": {
        const st = Math.sin(t * 6) * 1.5;
        c.fillStyle = "#b8e986";
        c.strokeStyle = outline;
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(cx - 3 - st * 0.5, cy + 9, 17 + st, 6.5, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.strokeStyle = "#7fb35a";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(cx - 14, cy + 4);
        c.lineTo(cx - 17, cy - 8);
        c.moveTo(cx - 10, cy + 4);
        c.lineTo(cx - 10, cy - 9);
        c.stroke();
        for (const [ex, ey] of [
          [cx - 17, cy - 9],
          [cx - 10, cy - 10],
        ] as const) {
          c.fillStyle = "#fff";
          c.beginPath();
          c.arc(ex, ey, 3, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = "#111";
          c.beginPath();
          c.arc(ex - 1, ey, 1.4, 0, Math.PI * 2);
          c.fill();
        }
        const g = c.createRadialGradient(cx, cy - 4, 2, cx + 3, cy - 1, 13);
        g.addColorStop(0, "#f2a35e");
        g.addColorStop(1, "#8a4214");
        c.fillStyle = g;
        c.beginPath();
        c.arc(cx + 4, cy - 1, 12.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = outline;
        c.lineWidth = 1.5;
        c.stroke();
        c.strokeStyle = "#5c2e11";
        c.lineWidth = 2;
        c.beginPath();
        for (let a = 0; a < Math.PI * 3.2; a += 0.3) {
          const r = 1 + a * 1.1;
          const px = cx + 4 + Math.cos(a) * r;
          const py = cy - 1 + Math.sin(a) * r;
          if (a === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.stroke();
        c.fillStyle = "rgba(255,255,255,0.4)";
        c.beginPath();
        c.ellipse(cx, cy - 8, 4, 2, -0.5, 0, Math.PI * 2);
        c.fill();
        break;
      }
      case "snake": {
        c.strokeStyle = outline;
        c.lineWidth = 1.5;
        c.fillStyle = "#7d3c98";
        c.beginPath();
        c.ellipse(cx + 2, cy + 12, 15, 7, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        const g = c.createLinearGradient(cx - 12, 0, cx + 12, 0);
        g.addColorStop(0, "#b26ad9");
        g.addColorStop(1, "#6c2a8a");
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(cx, cy + 3, 10, 13, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = "#f3d2ff";
        c.beginPath();
        c.ellipse(cx - 3, cy + 5, 4, 9, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#c47cf0";
        c.beginPath();
        c.ellipse(cx - 5, cy - 8, 11, 8.5, -0.15, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        if (Math.sin(t * 9) > 0) {
          c.strokeStyle = "#ff4757";
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(cx - 15, cy - 6);
          c.lineTo(cx - 21, cy - 6);
          c.lineTo(cx - 24, cy - 8);
          c.moveTo(cx - 21, cy - 6);
          c.lineTo(cx - 24, cy - 4);
          c.stroke();
        }
        c.fillStyle = "#ffe27a";
        c.beginPath();
        c.ellipse(cx - 8, cy - 10, 3, 2.6, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#111";
        c.fillRect(cx - 8.6, cy - 12, 1.3, 4);
        break;
      }
      case "bat":
      case "firebat": {
        const fire = e.type === "firebat";
        const flap = Math.sin(t * 16);
        if (fire) {
          const gl = this.glowSprite("#ff6b35");
          c.globalCompositeOperation = "lighter";
          c.globalAlpha = 0.5 + 0.2 * Math.sin(t * 10);
          c.drawImage(gl, cx - 30, cy - 30, 60, 60);
          c.globalAlpha = 1;
          c.globalCompositeOperation = "source-over";
        }
        c.strokeStyle = outline;
        c.lineWidth = 1.3;
        for (const side of [-1, 1]) {
          c.fillStyle = fire ? "#8b1e1e" : "#4a235a";
          c.beginPath();
          c.moveTo(cx + side * 5, cy - 2);
          c.quadraticCurveTo(cx + side * 16, cy - 14 - flap * 9, cx + side * 23, cy - 8 + flap * 6);
          c.lineTo(cx + side * 19, cy + 2 + flap * 2);
          c.lineTo(cx + side * 14, cy - 1 + flap * 2);
          c.lineTo(cx + side * 10, cy + 5);
          c.closePath();
          c.fill();
          c.stroke();
        }
        const g = c.createRadialGradient(cx - 2, cy - 3, 1, cx, cy, 10);
        g.addColorStop(0, fire ? "#ffb37a" : "#b07cc6");
        g.addColorStop(1, fire ? "#c0392b" : "#5b2c6f");
        c.fillStyle = g;
        c.beginPath();
        c.arc(cx, cy, 9, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = fire ? "#8b1e1e" : "#4a235a";
        c.beginPath();
        c.moveTo(cx - 7, cy - 5);
        c.lineTo(cx - 5, cy - 13);
        c.lineTo(cx - 2, cy - 7);
        c.moveTo(cx + 7, cy - 5);
        c.lineTo(cx + 5, cy - 13);
        c.lineTo(cx + 2, cy - 7);
        c.fill();
        c.fillStyle = "#ffe27a";
        c.beginPath();
        c.arc(cx - 3.5, cy - 2, 2.3, 0, Math.PI * 2);
        c.arc(cx + 3.5, cy - 2, 2.3, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#fff";
        c.beginPath();
        c.moveTo(cx - 3, cy + 4);
        c.lineTo(cx - 2, cy + 7);
        c.lineTo(cx - 1, cy + 4);
        c.moveTo(cx + 1, cy + 4);
        c.lineTo(cx + 2, cy + 7);
        c.lineTo(cx + 3, cy + 4);
        c.fill();
        if (fire && this.isActionPhase() && Math.random() < 0.3) {
          this.addParticle({ x: cx + rand(-6, 6), y: cy + 6, vx: rand(-20, 20), vy: rand(20, 60), g: -40, drag: 1, life: 0, max: 0.35, size: rand(1.5, 3), color: "#ffb347", shape: 0, rot: 0, vr: 0, screen: false });
        }
        break;
      }
      case "fire": {
        const base = GROUND_Y;
        const top = e.y;
        const w = e.w;
        const gl = this.glowSprite("#ff6b35");
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = 0.55;
        c.drawImage(gl, cx - w * 1.4, base - e.h * 0.9 - w * 0.4, w * 2.8, e.h * 1.3 + w * 0.6);
        c.globalAlpha = 1;
        c.globalCompositeOperation = "source-over";
        const layers: Array<[number, string, string]> = [
          [1, "#c0392b", "#ff6b35"],
          [0.7, "#ff6b35", "#ffb347"],
          [0.42, "#ffd56a", "#fff6c4"],
        ];
        for (const [k, c1, c2] of layers) {
          const hw = (w / 2) * k;
          const h = (base - top) * (0.55 + 0.45 * k);
          const tip = base - h;
          const wob = Math.sin(t * 13 + k * 5) * 3 * k;
          const g = c.createLinearGradient(0, tip, 0, base);
          g.addColorStop(0, c2);
          g.addColorStop(1, c1);
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(cx - hw, base);
          c.quadraticCurveTo(cx - hw * 1.1, tip + h * 0.45, cx + wob, tip);
          c.quadraticCurveTo(cx + hw * 1.1, tip + h * 0.45, cx + hw, base);
          c.closePath();
          c.fill();
        }
        c.fillStyle = "#3a1a0a";
        rrect(c, e.x + 1, base - 6, w - 2, 8, 3);
        c.fill();
        c.fillStyle = "#ff8a3d";
        c.fillRect(e.x + 5, base - 6, w - 10, 2);
        if (this.isActionPhase() && Math.random() < 0.25) {
          this.addParticle({ x: cx + rand(-8, 8), y: top + 6, vx: rand(-25, 25), vy: rand(-110, -50), g: -30, drag: 1, life: 0, max: rand(0.4, 0.7), size: rand(1.5, 3), color: Math.random() < 0.5 ? "#ffb347" : "#ff6b35", shape: 0, rot: 0, vr: 0, screen: false });
        }
        break;
      }
      case "rock": {
        c.translate(cx, cy);
        c.rotate(-t * 8);
        const g = c.createRadialGradient(-6, -6, 2, 0, 0, 19);
        g.addColorStop(0, "#b8c2c7");
        g.addColorStop(0.6, "#7f8c8d");
        g.addColorStop(1, "#4b555b");
        c.fillStyle = g;
        c.beginPath();
        for (let i = 0; i < 9; i += 1) {
          const a = (i / 9) * Math.PI * 2;
          const r = 17 + (i % 3 === 0 ? 1.5 : i % 2 ? -1 : 0.5);
          if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath();
        c.fill();
        c.strokeStyle = "#2c3e50";
        c.lineWidth = 2;
        c.stroke();
        c.strokeStyle = "rgba(30,40,50,0.6)";
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(-6, -2);
        c.lineTo(0, 3);
        c.lineTo(5, 0);
        c.moveTo(2, -10);
        c.lineTo(4, -5);
        c.stroke();
        c.fillStyle = "rgba(255,255,255,0.25)";
        c.beginPath();
        c.ellipse(-6, -8, 5, 3, -0.6, 0, Math.PI * 2);
        c.fill();
        if (e.hp < 2) {
          c.strokeStyle = "#ffe27a";
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(-10, 4);
          c.lineTo(-3, 8);
          c.lineTo(2, 14);
          c.stroke();
        }
        break;
      }
      case "beetle": {
        const step = Math.sin(t * 14);
        c.strokeStyle = "#0d2a3c";
        c.lineWidth = 2;
        c.beginPath();
        for (const lx of [-10, 0, 10]) {
          c.moveTo(cx + lx, cy + 10);
          c.lineTo(cx + lx + step * 3 * (lx === 0 ? -1 : 1), cy + 17);
        }
        c.stroke();
        const g = c.createLinearGradient(0, cy - 14, 0, cy + 10);
        g.addColorStop(0, "#5fc6ff");
        g.addColorStop(0.5, "#1b6fa0");
        g.addColorStop(1, "#0d3550");
        c.fillStyle = g;
        c.beginPath();
        c.arc(cx + 2, cy + 8, 18, Math.PI, 0);
        c.closePath();
        c.fill();
        c.strokeStyle = outline;
        c.lineWidth = 1.5;
        c.stroke();
        c.strokeStyle = "rgba(0,0,0,0.35)";
        c.beginPath();
        c.moveTo(cx + 2, cy - 10);
        c.lineTo(cx + 2, cy + 8);
        c.stroke();
        c.fillStyle = "rgba(255,255,255,0.45)";
        c.beginPath();
        c.ellipse(cx - 4, cy - 4, 6, 2.5, -0.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#123049";
        c.beginPath();
        c.arc(cx - 15, cy + 3, 7, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = C.gold;
        c.beginPath();
        c.moveTo(cx - 18, cy - 1);
        c.quadraticCurveTo(cx - 30, cy - 10, cx - 26, cy - 16);
        c.quadraticCurveTo(cx - 22, cy - 6, cx - 14, cy - 3);
        c.closePath();
        c.fill();
        c.strokeStyle = "#8a5a0c";
        c.lineWidth = 1;
        c.stroke();
        c.fillStyle = "#ff4757";
        c.beginPath();
        c.arc(cx - 17, cy + 2, 2.4, 0, Math.PI * 2);
        c.fill();
        if (e.hp < 2) {
          c.strokeStyle = "#ffe27a";
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(cx + 6, cy - 9);
          c.lineTo(cx + 2, cy - 3);
          c.lineTo(cx + 8, cy + 2);
          c.stroke();
        }
        break;
      }
      default: {
        const g = c.createLinearGradient(0, e.y + 4, 0, e.y + e.h);
        g.addColorStop(0, "#9a5a2c");
        g.addColorStop(1, "#4d2a10");
        c.fillStyle = g;
        rrect(c, e.x + 2, e.y + 4, e.w - 4, e.h - 4, 9);
        c.fill();
        c.strokeStyle = "#2e1606";
        c.lineWidth = 1.8;
        c.stroke();
        c.strokeStyle = "rgba(40,20,5,0.55)";
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(e.x + 16, e.y + 10);
        c.lineTo(e.x + 34, e.y + 10);
        c.moveTo(e.x + 18, e.y + 20);
        c.lineTo(e.x + 36, e.y + 20);
        c.stroke();
        c.fillStyle = "#d8a066";
        c.beginPath();
        c.ellipse(e.x + 9, cy + 2, 6.5, 11.5, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "#8a5a2c";
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(e.x + 9, cy + 2, 4, 7, 0, 0, Math.PI * 2);
        c.ellipse(e.x + 9, cy + 2, 1.6, 3, 0, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = "#4f8a3a";
        c.beginPath();
        c.ellipse(e.x + 26, e.y + 5, 8, 3, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
    if (e.flash > 0) {
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = e.flash / 0.15;
      const gl = this.glowSprite("#ffffff");
      c.drawImage(gl, e.x - 6, e.y - 6, e.w + 12, e.h + 12);
    }
    c.restore();
  }

  private drawBoss(c: CanvasRenderingContext2D, b: Boss): void {
    const st = stageAt(this.stageIdx);
    const sp = this.sprite(b.imgKey, b.w, b.h);
    const fx = this.fx;
    let alpha = 1;
    let scale = 1;
    let dy = 0;
    const ik = fx - this.bossIntroAt;
    if (ik < 0.45) {
      const u = clamp(ik / 0.45, 0, 1);
      scale = lerp(0.4, 1, easeOutBack(u));
      alpha = u;
    }
    if (this.phase === "clearing") {
      const u = clamp((fx - this.bossDownAt) / 0.9, 0, 1);
      alpha = 1 - u;
      scale = 1 + u * 0.15;
      dy = u * 30;
    }
    const cx = b.x + b.w / 2;
    c.fillStyle = `rgba(0,0,0,${(0.3 * alpha).toFixed(3)})`;
    c.beginPath();
    c.ellipse(cx, GROUND_Y - 2, 50 * scale, 8, 0, 0, Math.PI * 2);
    c.fill();
    const gl = this.glowSprite(st.accent);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = alpha * (0.45 + 0.15 * Math.sin(fx * 5));
    c.drawImage(gl, cx - b.w * 0.95, b.y + b.h * 0.5 - b.h * 0.95 + dy, b.w * 1.9, b.h * 1.9);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = alpha;
    c.save();
    c.translate(cx, b.y + b.h + dy);
    c.scale(scale, scale);
    if (sp) {
      c.drawImage(sp.img, -sp.w / 2, -sp.h, sp.w, sp.h);
      const flashA = this.phase === "clearing" ? clamp(1 - (fx - this.bossDownAt) * 2, 0, 1) : b.hitFlash > 0 ? 0.85 : 0;
      if (flashA > 0) {
        c.globalAlpha = alpha * flashA;
        c.drawImage(sp.white, -sp.w / 2, -sp.h, sp.w, sp.h);
      }
    } else {
      c.fillStyle = st.accent;
      c.beginPath();
      c.ellipse(0, -b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    c.globalAlpha = 1;
    if (this.phase === "clearing" && Math.random() < 0.5) {
      this.burst(cx + rand(-40, 40), b.y + rand(10, b.h), Math.random() < 0.5 ? st.accent : "#ffe27a", 4, 220, true);
    }
  }

  private drawPlayer(c: CanvasRenderingContext2D): void {
    const p = this.player;
    const fx = this.fx;
    const dying = this.phase === "dying";
    const blink = this.isActionPhase() && p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0;
    const showShadow = p.y + p.h < GROUND_Y + 4 && !this.isOverPit(p.x + p.w / 2);
    if (showShadow) {
      const hgt = clamp((GROUND_Y - (p.y + p.h)) / 200, 0, 1);
      c.fillStyle = `rgba(0,0,0,${(0.28 * (1 - hgt * 0.6)).toFixed(3)})`;
      c.beginPath();
      c.ellipse(p.x + p.w / 2, GROUND_Y - 1, 20 * (1 - hgt * 0.5), 4.5 * (1 - hgt * 0.5), 0, 0, Math.PI * 2);
      c.fill();
    }
    if (p.fairyTimer > 0) {
      const gl = this.glowSprite("#5be095");
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.45 + 0.15 * Math.sin(fx * 8);
      c.drawImage(gl, p.x - 30, p.y - 26, p.w + 60, p.h + 52);
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
    }
    if (!blink) {
      const sp = this.sprite("duckji", p.w, p.h);
      const running = this.phase === "title" || (p.onGround && (this.settings.autoRun || this.keys.left || this.keys.right) && this.phase === "playing");
      const bob = p.onGround && running ? Math.sin(p.runFrame) * 3 : 0;
      let tilt = p.onGround ? (running ? Math.sin(p.runFrame) * 0.06 : 0) : -0.1;
      if (dying) tilt = (fx - this.phaseAt) * 9;
      const sq = this.landSquash;
      const sx = 1 + sq * 0.16;
      const sy = 1 - sq * 0.14;
      c.save();
      c.translate(p.x + p.w / 2, p.y + p.h + bob);
      c.rotate(tilt);
      c.scale(sx, sy);
      if (p.skate) this.drawBoard(c, 0, 2, p.w - 6, p.runFrame * 2);
      if (sp) {
        c.drawImage(sp.img, -sp.w / 2, -sp.h - (p.skate ? 4 : 0), sp.w, sp.h);
        if (p.stumbleTimer > 0) {
          c.globalAlpha = 0.35;
          c.drawImage(sp.white, -sp.w / 2, -sp.h, sp.w, sp.h);
        }
      } else {
        c.fillStyle = C.goldBright;
        c.fillRect(-p.w / 2, -p.h, p.w, p.h);
      }
      c.restore();
      if (p.stumbleTimer > 0) {
        for (let i = 0; i < 3; i += 1) {
          const a = fx * 6 + (i * Math.PI * 2) / 3;
          starPath(c, p.x + p.w / 2 + Math.cos(a) * 16, p.y - 4 + Math.sin(a) * 5, 4, 0.4, a);
          c.fillStyle = C.goldBright;
          c.fill();
        }
      }
    }
    if (p.fairyTimer > 0) {
      const a = fx * 8;
      const fxp = p.x + p.w / 2 + Math.cos(a) * 36;
      const fyp = p.y + 8 + Math.sin(a) * 18;
      const sp = this.sprite("ducksoon", 32, 32);
      if (sp) c.drawImage(sp.img, fxp - sp.w / 2, fyp - sp.h / 2, sp.w, sp.h);
    }
  }

  private drawRings(c: CanvasRenderingContext2D): void {
    for (const r of this.rings) {
      const k = (this.fx - r.t) / r.life;
      if (k < 0) continue;
      c.beginPath();
      c.arc(r.x, r.y, lerp(r.r0, r.r1, easeOutCubic(k)), 0, Math.PI * 2);
      c.strokeStyle = `rgba(${r.color},${(1 - k).toFixed(3)})`;
      c.lineWidth = r.width * (1 - k * 0.7);
      c.stroke();
    }
  }

  private drawParticles(c: CanvasRenderingContext2D, screen: boolean): void {
    const dot = this.glowSprite("#ffffff");
    for (const p of this.particles) {
      if (p.screen !== screen) continue;
      const k = p.life / p.max;
      const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      c.globalAlpha = clamp(a, 0, 1);
      switch (p.shape) {
        case 0: {
          c.globalCompositeOperation = "lighter";
          const s2 = p.size * 4;
          c.drawImage(dot, p.x - s2 / 2, p.y - s2 / 2, s2, s2);
          c.globalCompositeOperation = "source-over";
          c.fillStyle = p.color;
          c.beginPath();
          c.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
          c.fill();
          break;
        }
        case 1: {
          const len = Math.min(16, Math.hypot(p.vx, p.vy) * 0.03);
          const ang = Math.atan2(p.vy, p.vx);
          c.strokeStyle = p.color;
          c.lineWidth = p.size;
          c.lineCap = "round";
          c.beginPath();
          c.moveTo(p.x, p.y);
          c.lineTo(p.x - Math.cos(ang) * len, p.y - Math.sin(ang) * len);
          c.stroke();
          break;
        }
        case 2:
          starPath(c, p.x, p.y, p.size, 0.45, p.rot);
          c.fillStyle = p.color;
          c.fill();
          break;
        case 3:
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.fillStyle = p.color;
          c.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
          c.restore();
          break;
        default:
          c.globalAlpha = clamp(a, 0, 1) * 0.6;
          c.fillStyle = p.color;
          c.beginPath();
          c.arc(p.x, p.y, p.size * (0.6 + k * 0.8), 0, Math.PI * 2);
          c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  private drawScreenParticles(c: CanvasRenderingContext2D): void {
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawParticles(c, true);
  }

  private outlined(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string | CanvasGradient, stroke = "rgba(30,6,18,0.95)"): void {
    c.font = this.font(size);
    c.lineJoin = "round";
    c.miterLimit = 2;
    c.lineWidth = Math.max(2, size * 0.16);
    c.strokeStyle = stroke;
    c.strokeText(text, x, y);
    c.fillStyle = fill;
    c.fillText(text, x, y);
  }

  /** 팝업 글자는 화면 좌표로 — 세로 화면에서도 읽을 수 있는 크기 */
  private drawPopups(c: CanvasRenderingContext2D, L: Layout): void {
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.textAlign = "center";
    c.textBaseline = "middle";
    const base = clamp(16 * L.s * 1.1, 12, 26);
    for (const p of this.popups) {
      const k = (this.fx - p.t) / p.life;
      if (k < 0) continue;
      const sx = L.view.x + (p.x - this.cameraX) * L.s + this.shakeX;
      const sy = L.view.y + (p.y - k * 34) * L.s + this.shakeY;
      if (sx < L.view.x - 40 || sx > L.view.x + L.view.w + 40) continue;
      const pop = k < 0.2 ? easeOutBack(k / 0.2) : 1;
      c.save();
      c.globalAlpha = clamp(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3, 0, 1);
      c.translate(sx, sy);
      c.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
      this.outlined(c, p.text, 0, 0, base * p.size, p.color);
      c.restore();
    }
  }

  private drawLowVit(c: CanvasRenderingContext2D, L: Layout): void {
    if (!this.isActionPhase() || this.vitality > 4) return;
    const a = (0.12 + 0.12 * (0.5 + 0.5 * Math.sin(this.real * 9))) * (5 - this.vitality) * 0.3;
    const v = L.view;
    const g = c.createRadialGradient(v.x + v.w / 2, v.y + v.h / 2, Math.min(v.w, v.h) * 0.35, v.x + v.w / 2, v.y + v.h / 2, Math.max(v.w, v.h) * 0.7);
    g.addColorStop(0, "rgba(255,40,60,0)");
    g.addColorStop(1, `rgba(255,40,60,${clamp(a, 0, 0.5).toFixed(3)})`);
    c.fillStyle = g;
    c.fillRect(v.x, v.y, v.w, v.h);
  }

  /* ---------- HUD ---------- */

  private pill(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, strong = false): void {
    rrect(c, x, y, w, h, h / 2);
    c.fillStyle = strong ? "rgba(52,19,40,0.9)" : "rgba(20,7,15,0.62)";
    c.fill();
    c.strokeStyle = strong ? "rgba(246,196,69,0.7)" : "rgba(246,196,69,0.35)";
    c.lineWidth = 1;
    c.stroke();
  }

  private drawHearts(c: CanvasRenderingContext2D, x: number, y: number, size: number): void {
    const lostK = this.fx - this.heartLostAt;
    for (let i = 0; i < MAX_HEARTS; i += 1) {
      const hx = x + size * 0.55 + i * (size * 1.15);
      const full = i < this.hearts;
      heartPath(c, hx, y, size);
      if (full) {
        const g = c.createLinearGradient(0, y, 0, y + size);
        g.addColorStop(0, "#ff8a95");
        g.addColorStop(1, "#d81e3a");
        c.fillStyle = g;
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.55)";
        c.beginPath();
        c.ellipse(hx - size * 0.22, y + size * 0.28, size * 0.1, size * 0.07, -0.6, 0, Math.PI * 2);
        c.fill();
      } else {
        c.fillStyle = "rgba(40,14,30,0.9)";
        c.fill();
        c.strokeStyle = "rgba(255,140,160,0.45)";
        c.lineWidth = 1.2;
        c.stroke();
      }
      if (!full && i === this.hearts && lostK < 0.6) {
        const u = lostK / 0.6;
        c.save();
        c.globalAlpha = 1 - u;
        c.translate(hx, y + size * 0.5);
        c.scale(1 + u * 0.8, 1 + u * 0.8);
        heartPath(c, 0, -size * 0.5, size);
        c.fillStyle = C.danger;
        c.fill();
        c.restore();
      }
    }
  }

  private drawVit(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const v = Math.ceil(this.vitality);
    const low = v <= 4;
    const segW = (w - (VIT_MAX - 1) * 1.5) / VIT_MAX;
    const pulse = low ? 0.6 + 0.4 * Math.sin(this.real * 10) : 1;
    for (let i = 0; i < VIT_MAX; i += 1) {
      const sx = x + i * (segW + 1.5);
      rrect(c, sx, y, segW, h, Math.min(3, segW / 2));
      if (i < v) {
        c.fillStyle = low ? `rgba(255,93,108,${pulse.toFixed(3)})` : v <= 8 ? "#ffcf5a" : i % 2 ? "#5be095" : "#7cf5ab";
      } else c.fillStyle = "rgba(255,255,255,0.1)";
      c.fill();
    }
  }

  private drawHud(c: CanvasRenderingContext2D, L: Layout): void {
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const showGame = this.phase !== "title" && this.phase !== "loading";
    const h = L.hud;
    const st = stageAt(this.stageIdx);
    c.textBaseline = "middle";

    if (L.mode === "portrait") {
      /* 1줄: 길 이름 (오른쪽은 DOM 버튼) */
      const row1 = 40;
      const nameW = h.w - L.btnReserve - 4;
      if (nameW > 70) {
        const pw = Math.min(nameW, 250);
        this.pill(c, h.x, h.y + 2, pw, 34, true);
        const ic = this.icon(st.bossImg, 28);
        if (ic) c.drawImage(ic, h.x + 5, h.y + 5, ic.width / this.dpr, ic.height / this.dpr);
        c.font = this.font(clamp(pw * 0.07, 12, 16));
        c.fillStyle = C.goldBright;
        c.textAlign = "left";
        let label = showGame ? `${this.stageIdx + 1}/8길 · ${st.bossName}` : "덕지 팡팡";
        if (c.measureText(label).width > pw - 44) label = showGame ? `${this.stageIdx + 1}/8길` : "원더";
        c.fillText(label, h.x + 38, h.y + 19.5);
      }
      /* 2줄: 하트·체력 / 점수 */
      const row3h = 14;
      const y2 = h.y + row1 + 4;
      const row2 = h.y + h.h - row3h - 6 - y2;
      const hs = clamp(row2 * 0.42, 13, 20);
      this.drawHearts(c, h.x + 2, y2, hs);
      c.font = this.uiFont(11, 700);
      c.fillStyle = C.muted;
      c.textAlign = "left";
      c.fillText("체력", h.x + 3, y2 + hs + 8.5);
      this.drawVit(c, h.x + 32, y2 + hs + 4, Math.min(h.w * 0.52, 230) - 30, 9);
      c.textAlign = "right";
      c.font = this.font(clamp(row2 * 0.5, 16, 28));
      c.fillStyle = C.goldBright;
      c.fillText(fmt(this.displayScore), h.x + h.w - 2, y2 + row2 * 0.34);
      c.font = this.uiFont(11, 600);
      c.fillStyle = C.muted;
      c.fillText(`최고 ${fmt(Math.max(this.bestScore, this.score))}`, h.x + h.w - 2, y2 + row2 * 0.84);
      /* 3줄: 진행도 / 보스 체력 */
      this.drawProgress(c, h.x, h.y + h.h - row3h - 1, h.w, row3h);
    } else {
      /* 가로: 왼쪽 묶음 · 가운데 진행도 · 오른쪽은 DOM 버튼. 큰 화면에선 HUD 도 함께 키움 */
      const k = clamp(L.view.w / 1000, 1, 1.4);
      c.save();
      c.translate(h.x, h.y);
      c.scale(k, k);
      const hw = h.w / k;
      const hh = h.h / k;
      const hs = clamp(hh * 0.3, 14, 22);
      const leftW = Math.min(hw * 0.36, 300);
      if (L.hudInside) this.pill(c, -4, -2, leftW + 8, hh + 4);
      this.drawHearts(c, 4, 3, hs);
      c.font = this.font(clamp(hh * 0.3, 14, 24));
      c.fillStyle = C.goldBright;
      c.textAlign = "right";
      c.fillText(fmt(this.displayScore), leftW - 4, hs * 0.6 + 3);
      c.font = this.uiFont(10.5, 700);
      c.fillStyle = C.muted;
      c.textAlign = "left";
      c.fillText("체력", 6, hs + 14);
      this.drawVit(c, 34, hs + 9, leftW - 40, Math.max(8, hh * 0.12));
      c.font = this.uiFont(10.5, 600);
      c.fillStyle = C.muted;
      c.textAlign = "right";
      c.fillText(`최고 ${fmt(Math.max(this.bestScore, this.score))}`, leftW - 4, hh - 6);
      const reserve = L.btnReserve / k;
      const cw = Math.min(hw - leftW - reserve - 20, 340);
      if (cw > 120) {
        const cx = leftW + 14 + (hw - leftW - reserve - 14 - cw) / 2;
        if (L.hudInside) this.pill(c, cx - 6, -2, cw + 12, 40);
        c.font = this.font(clamp(hh * 0.22, 12, 16));
        c.fillStyle = C.goldBright;
        c.textAlign = "center";
        let label = showGame ? `${this.stageIdx + 1}/8길 · ${st.epithet} ${st.bossName}` : "덕지 팡팡 · 여덟 황금알 대모험";
        if (c.measureText(label).width > cw) label = showGame ? `${this.stageIdx + 1}/8길 · ${st.bossName}` : "덕지 팡팡";
        c.fillText(label, cx + cw / 2, 9);
        this.drawProgress(c, cx, 20, cw, 14);
      }
      c.restore();
    }
    this.drawBuffs(c, L);
  }

  private drawProgress(c: CanvasRenderingContext2D, x: number, y: number, w: number, hgt: number): void {
    const st = stageAt(this.stageIdx);
    const boss = this.boss;
    const bossPhase = boss && (this.phase === "boss" || this.phase === "clearing" || this.resumeTo === "boss");
    rrect(c, x, y, w, hgt, hgt / 2);
    c.fillStyle = "rgba(10,3,8,0.7)";
    c.fill();
    c.strokeStyle = "rgba(246,196,69,0.45)";
    c.lineWidth = 1;
    c.stroke();
    if (bossPhase && boss) {
      const n = boss.maxHp;
      const sw = (w - 4 - (n - 1) * 1.5) / n;
      for (let i = 0; i < n; i += 1) {
        rrect(c, x + 2 + i * (sw + 1.5), y + 2, sw, hgt - 4, 2);
        c.fillStyle = i < boss.hp ? (i % 2 ? "#ff4757" : "#ff6b7a") : "rgba(255,255,255,0.08)";
        c.fill();
      }
      c.font = this.uiFont(clamp(hgt * 0.72, 9, 11), 800);
      c.fillStyle = "#fff";
      c.textAlign = "center";
      c.fillText(`${boss.name} ${Math.max(0, boss.hp)}/${boss.maxHp}`, x + w / 2, y + hgt / 2 + 0.5);
      return;
    }
    const pct = clamp(this.distance / STAGE_GOAL, 0, 1);
    if (pct > 0) {
      rrect(c, x + 2, y + 2, Math.max(hgt - 4, (w - 4) * pct), hgt - 4, (hgt - 4) / 2);
      const g = c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, C.goldDim);
      g.addColorStop(1, C.goldBright);
      c.fillStyle = g;
      c.fill();
    }
    const me = this.icon("duckji", hgt + 6);
    if (me) c.drawImage(me, x + (w - hgt) * pct - 2, y - 4, me.width / this.dpr, me.height / this.dpr);
    const bi = this.icon(st.bossImg, hgt + 8);
    if (bi) c.drawImage(bi, x + w - hgt - 4, y - 5, bi.width / this.dpr, bi.height / this.dpr);
    c.font = this.uiFont(clamp(hgt * 0.68, 9, 11), 800);
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.fillText(`보스까지 ${Math.max(0, STAGE_GOAL - this.distance)}m`, x + w / 2, y + hgt / 2 + 0.5);
  }

  private drawBuffs(c: CanvasRenderingContext2D, L: Layout): void {
    const p = this.player;
    if (!(this.isActionPhase() || this.phase === "intro" || this.phase === "paused")) return;
    let x = L.view.x + 8;
    const y = L.hudInside ? L.hud.y + L.hud.h + 8 : L.view.y + 8;
    const hgt = 24;
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.font = this.uiFont(11.5, 800);
    if (p.skate) {
      const w = c.measureText("보드 방어 1회").width + 46;
      this.pill(c, x, y, w, hgt, true);
      this.drawBoard(c, x + 18, y + 11, 22, 0);
      c.fillStyle = C.goldBright;
      c.fillText("보드 방어 1회", x + 36, y + hgt / 2 + 0.5);
      x += w + 6;
    }
    if (p.fairyTimer > 0) {
      const txt = `요정 무적 ${Math.ceil(p.fairyTimer)}초`;
      const w = c.measureText(txt).width + 44;
      this.pill(c, x, y, w, hgt, true);
      const ic = this.icon("ducksoon", 20);
      if (ic) c.drawImage(ic, x + 6, y + 2, ic.width / this.dpr, ic.height / this.dpr);
      c.strokeStyle = C.ok;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x + 16, y + 12, 10.5, -Math.PI / 2, -Math.PI / 2 + (p.fairyTimer / 8) * Math.PI * 2);
      c.stroke();
      c.fillStyle = "#a8ffcf";
      c.fillText(txt, x + 32, y + hgt / 2 + 0.5);
    }
  }

  private drawBanners(c: CanvasRenderingContext2D, L: Layout): void {
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const v = L.view;
    for (const bn of this.banners) {
      const k = (this.fx - bn.t) / bn.life;
      if (k < 0 || k > 1) continue;
      const appear = clamp(k / 0.2, 0, 1);
      const scale = k < 0.2 ? lerp(0.55, 1.06, easeOutBack(appear)) : k < 0.32 ? lerp(1.06, 1, (k - 0.2) / 0.12) : 1;
      const a = k < 0.72 ? 1 : 1 - (k - 0.72) / 0.28;
      const size = bn.big ? clamp(v.w * 0.085, 28, 72) : clamp(v.w * 0.04, 15, 26);
      const y = bn.big ? v.y + v.h * 0.42 : v.y + v.h * 0.3;
      c.save();
      c.globalAlpha = clamp(a, 0, 1);
      c.translate(v.x + v.w / 2, y);
      c.scale(scale, scale);
      if (bn.big) {
        const rh = size * (bn.sub ? 2 : 1.45);
        const rg = c.createLinearGradient(-v.w / 2, 0, v.w / 2, 0);
        rg.addColorStop(0, "rgba(20,6,14,0)");
        rg.addColorStop(0.2, "rgba(20,6,14,0.7)");
        rg.addColorStop(0.8, "rgba(20,6,14,0.7)");
        rg.addColorStop(1, "rgba(20,6,14,0)");
        c.fillStyle = rg;
        c.fillRect(-v.w / 2, -rh / 2 + (bn.sub ? size * 0.25 : 0), v.w, rh);
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      const g = c.createLinearGradient(0, -size / 2, 0, size / 2);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, bn.color);
      g.addColorStop(1, bn.color);
      this.outlined(c, bn.text, 0, 0, size, g);
      if (bn.sub) {
        c.font = this.font(size * 0.42);
        c.lineWidth = Math.max(2, size * 0.08);
        c.strokeStyle = "rgba(30,6,18,0.9)";
        c.strokeText(bn.sub, 0, size * 0.78);
        c.fillStyle = C.cream;
        c.fillText(bn.sub, 0, size * 0.78);
      }
      c.restore();
    }
  }

  private drawIntro(c: CanvasRenderingContext2D, L: Layout): void {
    if (this.phase !== "intro") return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const v = L.view;
    const k = this.fx - this.phaseAt;
    if (this.introKind === "resume") {
      const n = Math.floor(k / RESUME_STEP);
      if (n > 2) return;
      const u = (k - n * RESUME_STEP) / RESUME_STEP;
      const size = clamp(v.h * 0.4, 50, 160);
      c.save();
      c.fillStyle = "rgba(12,4,9,0.3)";
      c.fillRect(v.x, v.y, v.w, v.h);
      c.translate(v.x + v.w / 2, v.y + v.h * 0.45);
      const s2 = lerp(1.5, 0.9, easeOutCubic(u));
      c.scale(s2, s2);
      c.globalAlpha = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25;
      c.textAlign = "center";
      c.textBaseline = "middle";
      const g = c.createLinearGradient(0, -size / 2, 0, size / 2);
      g.addColorStop(0, "#fffbe6");
      g.addColorStop(0.5, C.goldBright);
      g.addColorStop(1, "#e09a1a");
      this.outlined(c, `${3 - n}`, 0, 0, size, g);
      c.restore();
      return;
    }
    if (k > INTRO_TIME * 0.6) {
      const u = (k - INTRO_TIME * 0.6) / (INTRO_TIME * 0.4);
      const size = clamp(v.w * 0.06, 22, 48);
      c.save();
      c.globalAlpha = clamp(1 - Math.abs(u - 0.5) * 1.6, 0, 1);
      c.textAlign = "center";
      c.textBaseline = "middle";
      this.outlined(c, "준비…", v.x + v.w / 2, v.y + v.h * 0.42, size, C.cream);
      c.restore();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 정리 / 디버그                                                        */
  /* ------------------------------------------------------------------ */

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.stopCountAnim();
    this.timeouts.forEach((id) => window.clearTimeout(id));
    this.timeouts.clear();
    for (const fn of this.disposers.splice(0)) {
      try {
        fn();
      } catch {
        /* 무시 */
      }
    }
    this.sound.dispose();
    const d = document as Document & { webkitFullscreenElement?: Element | null };
    if ((document.fullscreenElement ?? d.webkitFullscreenElement ?? null) === this.root && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => undefined);
    }
    this.root.remove();
    this.spriteCache.clear();
    this.iconCache.clear();
    this.images.clear();
  }

  debugApi(): WonderDuckjiDebug {
    return {
      phase: () => this.phase,
      state: () => ({
        stage: this.stageIdx + 1,
        score: this.score,
        hearts: this.hearts,
        vitality: this.vitality,
        distance: this.distance,
        bossHp: this.boss ? this.boss.hp : null,
        playerY: this.player.y,
        onGround: this.player.onGround,
        enemies: this.enemies.map((e) => ({ type: e.type, x: Math.round(e.x - this.cameraX), y: Math.round(e.y) })),
      }),
      jump: () => this.doJump(),
      attack: () => this.doAttack(),
      skipToBoss: () => {
        if (this.phase !== "playing") return;
        this.player.x = STAGE_GOAL * 6.2 + 1;
        this.cameraX = this.player.x - 190;
        this.enemies = [];
        this.pits = [];
        this.bullets = [];
      },
      hitBoss: (n: number) => {
        const b = this.boss;
        if (!b || this.phase !== "boss") return;
        for (let i = 0; i < n; i += 1) {
          this.axes.push({ x: b.x + 10, y: b.y + b.h / 2, vx: 0, vy: 0, rot: 0 });
        }
      },
      setGod: (on: boolean) => {
        this.god = on;
      },
      fps: () => Math.round(this.fpsEma),
      quality: () => ({ dpr: this.dpr, particles: this.particleScale(), hd: this.hd, level: this.autoLevel, drawMs: Math.round(this.drawEma * 100) / 100 }),
      layout: () => {
        const L = this.layout;
        return L ? { mode: L.mode, s: L.s, view: { ...L.view }, controlsOverlay: L.controlsOverlay } : { mode: "none", s: 0, view: { x: 0, y: 0, w: 0, h: 0 }, controlsOverlay: false };
      },
      controls: () =>
        [...this.root.querySelectorAll<HTMLElement>("[data-ctl]")].map((b) => {
          const r = b.getBoundingClientRect();
          return { ctl: b.getAttribute("data-ctl") ?? "", x: r.left, y: r.top, w: r.width, h: r.height, visible: !b.hidden && getComputedStyle(b).display !== "none" };
        }),
    };
  }
}

/* =============================== 마운트 =============================== */

/**
 * 호스트 요소 안에 게임을 만든다. 반환된 handle.destroy() 로 모두 정리.
 * SSR 환경에서는 호출하지 마세요 (React 래퍼는 useEffect 안에서 호출합니다).
 */
export function mountWonderDuckji(host: HTMLElement, options: WonderDuckjiOptions = {}): WonderDuckjiHandle {
  const game = new WonderDuckjiGame(host, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    destroy: () => game.destroy(),
    debug: game.debugApi(),
  };
}
