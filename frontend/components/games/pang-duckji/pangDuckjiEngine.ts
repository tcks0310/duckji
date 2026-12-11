/* =============================================================================
 * 덕지 악당 팡팡 v2 — 30초 콤보 어택 · 게임 엔진
 *
 * 프레임워크에 묶이지 않는 순수 TypeScript 엔진입니다.
 *   · React 컴포넌트(PangDuckjiGame.tsx)와 standalone/index.html 이 이 파일 하나를 같이 씁니다.
 *   · mountPangDuckji(호스트 요소, 옵션) → 핸들(destroy 등)
 *
 * v2 에서 달라진 점 (게임 규칙·점수·확률·타이밍은 v1 원본과 동일)
 *   · HiDPI 캔버스 렌더러 — 기기 픽셀비에 맞춰 선명하게, 저사양은 자동으로 화질 단계를 낮춤
 *   · 세로(폰)·가로(PC/폰 가로) 레이아웃 자동 전환, 노치(safe-area) 대응
 *   · 고해상도(2x AI 업스케일) 캐릭터 + WebP, 필요한 해상도만 내려받음
 *   · 타격 파티클·충격파·망치 스윙·화면 흔들림·피버 연출·카운트다운·결과 화면
 *   · 정밀 스케줄링 8비트 BGM(베이스·드럼·리드) + 레이어드 효과음, 안드로이드 진동
 *   · 마우스 + 멀티터치 + 키보드(QWE/ASD/ZXC, 숫자패드), 탭 전환 시 자동 일시정지
 * ========================================================================== */

/* =============================== 공개 타입 =============================== */

/** 한 판이 끝났을 때 전달되는 결과 (v1 의 score/maxCombo/grade 는 그대로 유지) */
export type PangDuckjiResult = {
  /** 그 판 최종 점수 (0 이상) */
  score: number;
  /** 그 판 최고 연속 콤보 */
  maxCombo: number;
  /** 등급 문구 — 예: "S+ 대길의 전설" */
  grade: string;
  /** 최고 점수를 새로 썼는지 */
  isNewBest: boolean;
  /** 맞힌 악당 수 (보스 포함) */
  hits: number;
  /** 맞힌 보스 수 */
  bossHits: number;
  /** 잘못 때린 덕지·덕순 수 */
  allyHits: number;
  /** 놓친 악당 수 */
  escaped: number;
  /** 휘두른 횟수 (빈 구멍 포함) */
  swings: number;
  /** 명중률 0~1 (악당 명중 ÷ 휘두른 횟수) */
  accuracy: number;
};

export type PangDuckjiOptions = {
  /** 캐릭터 이미지 폴더. 기본값 "/games/pang-duckji/assets" (끝의 "/" 는 있어도 없어도 됨) */
  assetBasePath?: string;
  /** 30초가 끝나 한 판이 종료될 때 1회 호출 */
  onGameEnd?: (result: PangDuckjiResult) => void;
};

export type PangDuckjiDebug = {
  phase: () => string;
  state: () => {
    score: number;
    combo: number;
    timeLeft: number;
    feverLeft: number;
    holes: Array<{ kind: string | null; name: string | null; stage: string }>;
  };
  whack: (index: number) => void;
  fps: () => number;
  quality: () => { dpr: number; particles: number; hd: boolean; level: number; drawMs: number };
  /** 테스트용: 게임 시간을 강제로 줄임 */
  setTimeLeft: (seconds: number) => void;
  /** 테스트용: 칸 위치 (게임 루트 기준 CSS px) */
  cells: () => Array<{ x: number; y: number; w: number; h: number }>;
  layout: () => string;
};

export type PangDuckjiHandle = {
  /** 새 판 시작 (카운트다운부터) */
  start: () => void;
  /** 진행 중이면 일시정지 */
  pause: () => void;
  /** 일시정지 해제 (짧은 카운트다운 후 재개) */
  resume: () => void;
  /** 루프·사운드·이벤트·DOM 을 모두 정리 */
  destroy: () => void;
  /** 자동화 테스트·QA 용 */
  readonly debug: PangDuckjiDebug;
};

/* =============================== 규칙 상수 (v1 원본과 동일) =============================== */

const HOLE_COUNT = 9;
const GAME_SECONDS = 30;
const FEVER_EVERY = 10;
const FEVER_SECONDS = 4;
const FEVER_TIME_BONUS = 2;
const FEVER_SCORE_MULTIPLIER = 2;
const URGENT_SECONDS = 7;
/** 등장 확률 — 일반 58% / 보스 22% / 덕지·덕순 함정 20% */
const SPAWN_RATE_MOB = 0.58;
const SPAWN_RATE_BOSS = 0.8;
/** 맞은 뒤 내려가기까지 (원본 130ms) */
const HIT_HIDE_DELAY = 0.13;

/* 연출 타이밍 */
const RISE_TIME = 0.11;
const SINK_TIME = 0.1;
const COUNTDOWN_STEP = 0.6;
const RESUME_STEP = 0.4;
const ENDING_TIME = 1.45;

const STORAGE_KEYS = {
  best: "pang_duckji_best",
  bestCombo: "pang_duckji_best_combo",
  plays: "pang_duckji_plays",
  settings: "pang_duckji_settings_v2",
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
  good: "#7cf5ab",
  plum: "#150710",
  plumCard: "#341328",
  plumBorder: "#63274c",
} as const;

/* =============================== 캐릭터 =============================== */

type Kind = "mob" | "boss" | "ally";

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
  | "clow"
  | "dark_dewar";

type MobDef = {
  kind: Kind;
  name: string;
  key: ImageKey;
  pts: number;
  /** 파티클 강조색 */
  color: string;
};

const MOBS: readonly MobDef[] = [
  { kind: "mob", name: "블레이즈", key: "blaze", pts: 100, color: "#ff8a3d" },
  { kind: "mob", name: "사이렌", key: "siren", pts: 100, color: "#5ac8ff" },
  { kind: "mob", name: "크라켄", key: "kraken", pts: 100, color: "#38d6c8" },
  { kind: "mob", name: "피터", key: "peter", pts: 100, color: "#8fe07a" },
  { kind: "mob", name: "아크", key: "arc", pts: 100, color: "#ff5a5a" },
  { kind: "mob", name: "녹스", key: "nox", pts: 100, color: "#4aa8ff" },
  { kind: "boss", name: "그리모", key: "grimo", pts: 300, color: "#f0c060" },
  { kind: "boss", name: "클로우", key: "clow", pts: 300, color: "#a678ff" },
  { kind: "boss", name: "디워르", key: "dark_dewar", pts: 350, color: "#c06cff" },
  { kind: "ally", name: "덕지", key: "duckji", pts: -200, color: "#ffd23f" },
  { kind: "ally", name: "덕순", key: "ducksoon", pts: -200, color: "#ff7aa8" },
];

const MOB_POOL = MOBS.filter((m) => m.kind === "mob");
const BOSS_POOL = MOBS.filter((m) => m.kind === "boss");
const ALLY_POOL = MOBS.filter((m) => m.kind === "ally");
const ALL_KEYS: readonly ImageKey[] = MOBS.map((m) => m.key);

/* =============================== 공용 함수 =============================== */

/** 점수 → 등급 (v1 기준 그대로) */
export function pangDuckjiGrade(score: number): string {
  if (score >= 12000) return "S+ 대길의 전설";
  if (score >= 7500) return "S 천상 수호자";
  if (score >= 4000) return "A 백발백중";
  return "B 수련생";
}

const comboMultiplier = (combo: number): number => {
  if (combo >= 15) return 3;
  if (combo >= 10) return 2;
  if (combo >= 5) return 1.5;
  return 1;
};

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
const easeOutQuad = (t: number): number => 1 - (1 - t) * (1 - t);
const easeInQuad = (t: number): number => t * t;

function pick<T>(arr: readonly T[]): T {
  const v = arr[Math.floor(Math.random() * arr.length)];
  if (v === undefined) throw new Error("empty pool");
  return v;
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
    /* 사파리 프라이빗 모드 등 저장이 막힌 환경은 조용히 무시 */
  }
}

type GraphicsMode = "auto" | "high" | "low";

type Settings = {
  bgm: boolean;
  sfx: boolean;
  vibration: boolean;
  shake: boolean;
  graphics: GraphicsMode;
};

const DEFAULT_SETTINGS: Settings = {
  bgm: true,
  sfx: true,
  vibration: true,
  shake: true,
  graphics: "auto",
};

function readSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const v = JSON.parse(raw) as Partial<Settings>;
    return {
      bgm: typeof v.bgm === "boolean" ? v.bgm : DEFAULT_SETTINGS.bgm,
      sfx: typeof v.sfx === "boolean" ? v.sfx : DEFAULT_SETTINGS.sfx,
      vibration: typeof v.vibration === "boolean" ? v.vibration : DEFAULT_SETTINGS.vibration,
      shake: typeof v.shake === "boolean" ? v.shake : DEFAULT_SETTINGS.shake,
      graphics:
        v.graphics === "high" || v.graphics === "low" || v.graphics === "auto"
          ? v.graphics
          : DEFAULT_SETTINGS.graphics,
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

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, inner: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** 고품질 축소 — 2배 이상 줄일 때는 절반씩 단계적으로 (파이어폭스 등에서 계단 현상 방지) */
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

/* 4마디(C - Am - F - G) 리드 멜로디 — 1·2마디는 v1 BGM 모티프 그대로 */
const LEAD: readonly (readonly number[])[] = [
  [72, 76, 79, 84, 81, 79, 76, 74],
  [72, 76, 79, 81, 83, 81, 79, 76],
  [77, 81, 84, 81, 79, 77, 76, 77],
  [79, 83, 86, 83, 81, 79, 77, 74],
];
const BASS_ROOT: readonly number[] = [48, 45, 41, 43];
const CHORD: readonly (readonly number[])[] = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
];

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
  fever = false;
  urgent = false;

  constructor() {
    this.Ctor =
      typeof window === "undefined"
        ? undefined
        : (window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  }

  /** 사용자 제스처 안에서 호출 — iOS 자동재생 정책 대응 */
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
      bgm.gain.value = 0.42;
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
    for (let i = 1; i < n; i += 1) {
      real[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
    }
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

  private tone(
    bus: "bgm" | "sfx",
    at: number,
    freq: number,
    dur: number,
    voice: Voice,
    gain: number,
    slideTo?: number,
    attack = 0.004,
  ): void {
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

  private hiss(
    bus: "bgm" | "sfx",
    at: number,
    dur: number,
    gain: number,
    type: BiquadFilterType,
    freq: number,
    q = 0.8,
    sweepTo?: number,
  ): void {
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

  /* ---------- BGM (룩어헤드 스케줄러: 타이머 흔들림과 무관하게 박자가 정확) ---------- */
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
    return this.fever ? 0.1 : this.urgent ? 0.108 : 0.1172;
  }

  private schedule(): void {
    const ac = this.ctx;
    if (!ac || this.disposed || !this.bgmOn) return;
    if (ac.state !== "running") return;
    if (this.nextStep < ac.currentTime - 0.1) this.nextStep = ac.currentTime + 0.03;
    while (this.nextStep < ac.currentTime + 0.14) {
      this.playStep(this.step, this.nextStep);
      this.nextStep += this.stepDur();
      this.step += 1;
    }
  }

  private playStep(step: number, t: number): void {
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const tr = this.fever ? 2 : 0;
    const d = this.stepDur();
    const lead = LEAD[bar];
    const chord = CHORD[bar];
    const root = BASS_ROOT[bar];
    if (!lead || !chord || root === undefined) return;

    /* 드럼 */
    if (s === 0 || s === 8 || (bar % 2 === 1 && s === 11)) {
      this.tone("bgm", t, 150, 0.13, "sine", 0.55, 42, 0.002);
    }
    if (s === 4 || s === 12) {
      this.hiss("bgm", t, 0.11, 0.2, "bandpass", 1900, 0.7);
      this.tone("bgm", t, 190, 0.06, "triangle", 0.12, 120);
    }
    if (s % 2 === 0 || this.fever || this.urgent) {
      this.hiss("bgm", t, s === 14 ? 0.09 : 0.03, s % 2 === 0 ? 0.06 : 0.035, "highpass", 7000, 0.6);
    }

    /* 베이스 */
    if (s % 2 === 0) {
      const n = root + tr + (s % 4 === 2 ? 12 : 0);
      this.tone("bgm", t, midi(n), d * 2.1, "triangle", 0.32, undefined, 0.003);
    }

    /* 리드 (8분음표) */
    if (s % 2 === 0) {
      const note = lead[s / 2];
      if (note !== undefined) {
        this.tone("bgm", t, midi(note + tr), d * 1.9, "pulse25", 0.08, undefined, 0.003);
        if (Math.floor(step / 64) % 2 === 1) {
          this.tone("bgm", t, midi(note + tr - 12), d * 1.2, "triangle", 0.05);
        }
      }
    }

    /* 피버 아르페지오 */
    if (this.fever && s % 2 === 1) {
      const n = chord[(s >> 1) % chord.length];
      if (n !== undefined) this.tone("bgm", t, midi(n + 12 + tr), d * 0.9, "pulse12", 0.05);
    }
  }

  /* ---------- 효과음 ---------- */
  hit(combo: number): void {
    const t = this.now();
    const f = 380 + Math.min(400, combo * 22);
    this.tone("sfx", t, f, 0.09, "square", 0.075, 680);
    this.tone("sfx", t, 170, 0.1, "sine", 0.32, 55, 0.002);
    this.hiss("sfx", t, 0.045, 0.16, "highpass", 2600, 0.7);
  }

  boss(): void {
    const t = this.now();
    this.tone("sfx", t, 130, 0.22, "sine", 0.45, 38, 0.002);
    this.hiss("sfx", t, 0.16, 0.22, "bandpass", 900, 0.9);
    this.tone("sfx", t, 523, 0.08, "triangle", 0.13);
    this.tone("sfx", t + 0.05, 880, 0.13, "triangle", 0.13);
    this.tone("sfx", t + 0.09, 1568, 0.12, "sine", 0.05);
    this.tone("sfx", t + 0.12, 2093, 0.14, "sine", 0.04);
  }

  bad(): void {
    const t = this.now();
    this.tone("sfx", t, 170, 0.26, "sawtooth", 0.1, 70);
    this.tone("sfx", t + 0.02, 330, 0.18, "square", 0.05, 150);
    this.hiss("sfx", t, 0.14, 0.14, "lowpass", 900, 0.8);
  }

  swing(): void {
    this.hiss("sfx", this.now(), 0.08, 0.06, "bandpass", 700, 1.2, 2600);
  }

  spawn(kind: Kind): void {
    const t = this.now();
    if (kind === "boss") {
      this.tone("sfx", t, 95, 0.2, "sawtooth", 0.035, 60);
      this.tone("sfx", t, 330, 0.07, "triangle", 0.03, 520);
    } else if (kind === "ally") {
      this.tone("sfx", t, 1046, 0.05, "pulse25", 0.022);
      this.tone("sfx", t + 0.06, 1318, 0.06, "pulse25", 0.022);
    } else {
      this.tone("sfx", t, 520, 0.05, "sine", 0.03, 820);
    }
  }

  fever_(): void {
    const t = this.now();
    [523, 659, 784, 1046].forEach((f, i) => this.tone("sfx", t + i * 0.055, f, 0.11, "square", 0.08));
    this.hiss("sfx", t, 0.35, 0.08, "bandpass", 500, 1, 5000);
    this.tone("sfx", t + 0.22, 2093, 0.3, "sine", 0.05);
    this.tone("sfx", t + 0.26, 2637, 0.3, "sine", 0.04);
  }

  milestone(): void {
    const t = this.now();
    this.tone("sfx", t, 784, 0.09, "triangle", 0.1);
    this.tone("sfx", t + 0.07, 1175, 0.14, "triangle", 0.1);
  }

  count(go: boolean): void {
    const t = this.now();
    if (go) {
      this.tone("sfx", t, 880, 0.28, "pulse25", 0.09);
      this.tone("sfx", t, 1320, 0.28, "square", 0.04);
    } else {
      this.tone("sfx", t, 440, 0.12, "pulse25", 0.08);
    }
  }

  tick(): void {
    this.tone("sfx", this.now(), 1250, 0.035, "sine", 0.07);
  }

  end(): void {
    const t = this.now();
    [784, 659, 523, 1046].forEach((f, i) => this.tone("sfx", t + i * 0.095, f, 0.16, "triangle", 0.11));
    this.tone("sfx", t + 0.38, 110, 0.7, "sine", 0.25, 90);
  }

  newBest(): void {
    const t = this.now() + 0.05;
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone("sfx", t + i * 0.08, f, 0.16, "pulse25", 0.08));
    this.tone("sfx", t + 0.42, 2093, 0.4, "sine", 0.05);
  }

  click(): void {
    this.tone("sfx", this.now(), 900, 0.035, "sine", 0.05, 1200);
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === "running") void this.ctx.suspend().catch(() => undefined);
  }

  resume(): void {
    if (this.ctx && this.ctx.state === "suspended" && (this.bgmOn || this.sfxOn)) {
      void this.ctx.resume().catch(() => undefined);
    }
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

type Phase = "loading" | "title" | "countdown" | "playing" | "paused" | "ending" | "result";

type Rect = { x: number; y: number; w: number; h: number };

type Geom = {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  spriteH: number;
  spriteW: number;
  plateH: number;
  tileR: number;
};

type Layout = {
  W: number;
  H: number;
  mode: "portrait" | "landscape";
  board: Rect;
  boardPad: number;
  gap: number;
  cells: Rect[];
  geom: Geom;
  brand: Rect;
  score: Rect;
  time: Rect;
  best: Rect;
  combo: Rect;
  keys: Rect | null;
  /** 알림 배너 세로 위치 */
  bannerY: number;
  bannerSize: number;
};

type BoardFit = { w: number; h: number; pad: number; gap: number; cw: number; ch: number };

type HoleStage = "empty" | "rising" | "up" | "hit" | "sinking";

type Hole = {
  index: number;
  stage: HoleStage;
  stageT: number;
  mob: MobDef | null;
  hideAt: number;
  seed: number;
  sinkFrom: number;
  sinkSx: number;
  sinkSy: number;
  hitBad: boolean;
  wasHit: boolean;
  flashT: number;
  flashBad: boolean;
  /** 타이틀 화면 장식용(점수 없음) */
  decor: boolean;
};

type SpriteCache = {
  img: HTMLCanvasElement;
  white: HTMLCanvasElement;
  red: HTMLCanvasElement;
  w: number;
  h: number;
};

/** 0 점 · 1 불꽃선 · 2 별 · 3 코인 · 4 조각 */
type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  life: number;
  max: number;
  size: number;
  color: string;
  shape: 0 | 1 | 2 | 3 | 4;
  rot: number;
  vr: number;
};

type FloatText = {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  t: number;
  life: number;
  rise: number;
  rot: number;
};

type Ring = { x: number; y: number; r0: number; r1: number; t: number; life: number; color: string; width: number };
type Swing = { x: number; y: number; t: number };
/** center: 판 중앙 큰 글씨(시작/타임업) · top: 판 위쪽 알림(피버·콤보) — 플레이를 가리지 않게 */
type Banner = { text: string; sub: string; color: string; t: number; life: number; pos: "center" | "top"; ribbon: boolean };
type Mote = { x: number; y: number; r: number; vy: number; ph: number; sp: number };

/* =============================== 아이콘 (SVG) =============================== */

const ICON = {
  pause:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
  soundOn:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="s" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  soundOff:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="s" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  gear:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"/><path class="s" d="M19.4 13.5l1.6 1.2-1.8 3.1-1.9-.6a7.6 7.6 0 0 1-1.8 1l-.4 2h-3.6l-.4-2a7.6 7.6 0 0 1-1.8-1l-1.9.6L5.6 14.7l1.6-1.2a7 7 0 0 1 0-2.9L5.6 9.3l1.8-3.1 1.9.6a7.6 7.6 0 0 1 1.8-1l.4-2h3.6l.4 2a7.6 7.6 0 0 1 1.8 1l1.9-.6 1.8 3.1-1.6 1.2a7 7 0 0 1 0 2.9z"/></svg>',
  full:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
};

/* =============================== DOM 템플릿 =============================== */

const GUIDE_HTML = `
<div class="pdg-roster">
  <div class="pdg-roster-group">
    <h3>일반 악당 <em>+100</em></h3>
    <div class="pdg-roster-row">
      <figure><img data-sprite="blaze" alt=""><figcaption>블레이즈</figcaption></figure>
      <figure><img data-sprite="siren" alt=""><figcaption>사이렌</figcaption></figure>
      <figure><img data-sprite="kraken" alt=""><figcaption>크라켄</figcaption></figure>
      <figure><img data-sprite="peter" alt=""><figcaption>피터</figcaption></figure>
      <figure><img data-sprite="arc" alt=""><figcaption>아크</figcaption></figure>
      <figure><img data-sprite="nox" alt=""><figcaption>녹스</figcaption></figure>
    </div>
  </div>
  <div class="pdg-roster-group pdg-roster-boss">
    <h3>보스 <em>+300 / +350</em></h3>
    <div class="pdg-roster-row">
      <figure><img data-sprite="grimo" alt=""><figcaption>그리모 +300</figcaption></figure>
      <figure><img data-sprite="clow" alt=""><figcaption>클로우 +300</figcaption></figure>
      <figure><img data-sprite="dark_dewar" alt=""><figcaption>디워르 +350</figcaption></figure>
    </div>
  </div>
  <div class="pdg-roster-group pdg-roster-ally">
    <h3>덕지 · 덕순 — 때리면 안 돼요! <em>-200</em></h3>
    <div class="pdg-roster-row">
      <figure><img data-sprite="duckji" alt=""><figcaption>덕지</figcaption></figure>
      <figure><img data-sprite="ducksoon" alt=""><figcaption>덕순</figcaption></figure>
    </div>
  </div>
</div>
<div class="pdg-guide-item"><div class="pdg-guide-ico" aria-hidden="true">🔥</div><div><strong>콤보 &amp; 피버 타임</strong>연속으로 맞히면 배율이 올라가요 (5콤보 ×1.5 · 10콤보 ×2.0 · 15콤보 ×3.0). 10콤보마다 4초 동안 <b>피버 타임</b> — 점수 2배에 남은 시간 +2초!</div></div>
<div class="pdg-guide-item"><div class="pdg-guide-ico" aria-hidden="true">⚠️</div><div><strong>덕지 · 덕순은 절대 금물</strong>잘못 때리면 -200점, 콤보와 피버가 끊겨요. 빨간 이름표를 꼭 확인하세요.</div></div>
<div class="pdg-guide-item"><div class="pdg-guide-ico" aria-hidden="true">🎮</div><div><strong>조작</strong>폰: 화면을 탭 (여러 손가락 동시에 OK) · PC: 마우스 클릭, 또는 키보드 <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> / <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>Z</kbd><kbd>X</kbd><kbd>C</kbd> · 숫자패드 <kbd>7</kbd><kbd>8</kbd><kbd>9</kbd> / <kbd>4</kbd><kbd>5</kbd><kbd>6</kbd> / <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd>. <kbd>Esc</kbd> 일시정지.</div></div>
<div class="pdg-guide-item"><div class="pdg-guide-ico" aria-hidden="true">🏅</div><div><strong>등급</strong>12,000점 이상 S+ 대길의 전설 · 7,500점 이상 S 천상 수호자 · 4,000점 이상 A 백발백중 · 그 아래 B 수련생</div></div>
`;

const ROOT_HTML = `
<canvas class="pdg-canvas" aria-label="덕지 악당 팡팡 게임판. 마우스·터치 또는 키보드 Q W E, A S D, Z X C 로 칠 수 있습니다." role="img"></canvas>
<div class="pdg-probe" aria-hidden="true"></div>
<div class="pdg-topbtns">
  <button type="button" class="pdg-iconbtn pdg-only-play" data-act="pause" aria-label="일시정지" title="일시정지 (Esc)">${ICON.pause}</button>
  <button type="button" class="pdg-iconbtn" data-act="sound" aria-label="소리 끄기" title="소리 켜기/끄기">${ICON.soundOn}</button>
  <button type="button" class="pdg-iconbtn" data-act="fullscreen" aria-label="전체화면" title="전체화면" hidden>${ICON.full}</button>
  <button type="button" class="pdg-iconbtn" data-act="settings" aria-label="설정" title="설정">${ICON.gear}</button>
</div>

<div class="pdg-screen pdg-loading" data-screen="loading">
  <div class="pdg-loader">
    <div class="pdg-logo">덕지 악당 팡팡!</div>
    <div class="pdg-loadbar"><i data-bind="loadbar"></i></div>
    <small data-bind="loadtext">캐릭터 불러오는 중…</small>
  </div>
</div>

<div class="pdg-screen pdg-title" data-screen="title" hidden>
  <div class="pdg-panel pdg-panel-title" role="dialog" aria-modal="false" aria-label="덕지 악당 팡팡 시작 화면">
    <div class="pdg-heroes">
      <img data-sprite="blaze" alt="블레이즈" class="pdg-hero pdg-hero-l">
      <img data-sprite="dark_dewar" alt="다크 디워르" class="pdg-hero pdg-hero-m">
      <img data-sprite="clow" alt="클로우" class="pdg-hero pdg-hero-r">
    </div>
    <div class="pdg-title-text">
      <h1 class="pdg-logo">덕지 악당 팡팡!</h1>
      <p class="pdg-tagline">30초 순발력 콤보 어택</p>
      <div class="pdg-rules">
        <div class="pdg-rule pdg-rule-good"><span class="pdg-rule-ico">🔨</span><span>악당 팡팡! <b>+100 ~ +350</b></span></div>
        <div class="pdg-rule pdg-rule-bad"><img data-sprite="duckji" alt=""><img data-sprite="ducksoon" alt=""><span>덕지·덕순은 금지 <b>-200</b></span></div>
      </div>
      <div class="pdg-stats">
        <div class="pdg-stat"><small>최고 점수</small><strong data-bind="best">0</strong></div>
        <div class="pdg-stat"><small>최고 콤보</small><strong data-bind="bestCombo">0</strong></div>
        <div class="pdg-stat"><small>도전 횟수</small><strong data-bind="plays">0</strong></div>
      </div>
      <div class="pdg-btnrow">
        <button type="button" class="pdg-btn pdg-btn-sub" data-act="guide">게임방법</button>
        <button type="button" class="pdg-btn pdg-btn-main" data-act="start">30초 시작! 🔨</button>
      </div>
      <p class="pdg-keyhint">키보드 <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> <kbd>Z</kbd><kbd>X</kbd><kbd>C</kbd> · 숫자패드로도 칠 수 있어요 · <kbd>Space</kbd> 시작</p>
    </div>
  </div>
</div>

<div class="pdg-screen pdg-pause" data-screen="pause" hidden>
  <div class="pdg-panel pdg-panel-small" role="dialog" aria-modal="true" aria-label="일시정지">
    <h2 class="pdg-logo">일시정지</h2>
    <p>준비되면 계속하기를 누르세요. 짧은 카운트다운 뒤에 이어집니다.</p>
    <div class="pdg-btncol">
      <button type="button" class="pdg-btn pdg-btn-main" data-act="resume">계속하기 ▶</button>
      <button type="button" class="pdg-btn pdg-btn-sub" data-act="restart">처음부터 다시</button>
      <div class="pdg-btnrow">
        <button type="button" class="pdg-btn pdg-btn-sub" data-act="guide">게임방법</button>
        <button type="button" class="pdg-btn pdg-btn-sub" data-act="title">타이틀로</button>
      </div>
    </div>
  </div>
</div>

<div class="pdg-screen pdg-result" data-screen="result" hidden>
  <div class="pdg-panel pdg-panel-result" role="dialog" aria-modal="false" aria-labelledby="pdg-result-title">
    <div class="pdg-result-head" id="pdg-result-title">타임 업!</div>
    <div class="pdg-grade" data-bind="gradeWrap">
      <span class="pdg-grade-letter" data-bind="gradeLetter">B</span>
      <span class="pdg-grade-name" data-bind="gradeName">수련생</span>
    </div>
    <div class="pdg-final"><small>최종 점수</small><strong data-bind="finalScore">0</strong></div>
    <div class="pdg-newbest" data-bind="newBest" hidden>🏆 신기록 달성!</div>
    <div class="pdg-stats pdg-stats-4">
      <div class="pdg-stat"><small>최고 콤보</small><strong data-bind="rCombo">0</strong></div>
      <div class="pdg-stat"><small>처치</small><strong data-bind="rHits">0</strong></div>
      <div class="pdg-stat"><small>명중률</small><strong data-bind="rAcc">0%</strong></div>
      <div class="pdg-stat"><small>실수</small><strong data-bind="rMiss">0</strong></div>
    </div>
    <p class="pdg-records">최고 점수 <b data-bind="best">0</b> · 최고 콤보 <b data-bind="bestCombo">0</b> · 도전 <b data-bind="plays">0</b>회</p>
    <div class="pdg-btnrow">
      <button type="button" class="pdg-btn pdg-btn-sub" data-act="title">타이틀</button>
      <button type="button" class="pdg-btn pdg-btn-main" data-act="start">다시 하기! 🔨</button>
    </div>
  </div>
</div>

<div class="pdg-modal" data-modal="guide" hidden>
  <div class="pdg-modal-card" role="dialog" aria-modal="true" aria-labelledby="pdg-guide-title">
    <div class="pdg-modal-head">
      <h2 id="pdg-guide-title">📖 게임 방법</h2>
      <button type="button" class="pdg-chip" data-act="closeModal">닫기 ✕</button>
    </div>
    <div class="pdg-modal-body">${GUIDE_HTML}</div>
  </div>
</div>

<div class="pdg-modal" data-modal="settings" hidden>
  <div class="pdg-modal-card pdg-modal-narrow" role="dialog" aria-modal="true" aria-labelledby="pdg-settings-title">
    <div class="pdg-modal-head">
      <h2 id="pdg-settings-title">⚙️ 설정</h2>
      <button type="button" class="pdg-chip" data-act="closeModal">닫기 ✕</button>
    </div>
    <div class="pdg-modal-body">
      <div class="pdg-setrow"><span>배경음악</span><button type="button" class="pdg-toggle" role="switch" aria-checked="true" aria-label="배경음악" data-setting="bgm"><i></i></button></div>
      <div class="pdg-setrow"><span>효과음</span><button type="button" class="pdg-toggle" role="switch" aria-checked="true" aria-label="효과음" data-setting="sfx"><i></i></button></div>
      <div class="pdg-setrow" data-row="vibration"><span>진동 <small>(안드로이드)</small></span><button type="button" class="pdg-toggle" role="switch" aria-checked="true" aria-label="진동" data-setting="vibration"><i></i></button></div>
      <div class="pdg-setrow"><span>화면 흔들림</span><button type="button" class="pdg-toggle" role="switch" aria-checked="true" aria-label="화면 흔들림" data-setting="shake"><i></i></button></div>
      <div class="pdg-setrow pdg-setrow-col">
        <span>그래픽</span>
        <div class="pdg-seg" role="radiogroup" aria-label="그래픽 품질">
          <button type="button" role="radio" data-setting="graphics" data-value="auto">자동</button>
          <button type="button" role="radio" data-setting="graphics" data-value="high">고화질</button>
          <button type="button" role="radio" data-setting="graphics" data-value="low">절전</button>
        </div>
        <small class="pdg-setnote">자동: 기기 성능에 맞춰 해상도·이펙트를 조절해요.</small>
      </div>
    </div>
  </div>
</div>
<div class="pdg-sr" aria-live="polite" data-bind="live"></div>
`;

/* =============================== 엔진 =============================== */

class PangDuckjiGame {
  private readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly probe: HTMLDivElement;
  private readonly base: string;
  private readonly onGameEnd: ((r: PangDuckjiResult) => void) | undefined;
  private readonly sound = new SoundEngine();
  private settings: Settings;

  private phase: Phase = "loading";
  private pausedFrom: Phase | null = null;
  private countdownKind: "start" | "resume" = "start";
  private countdownShown = -1;
  private phaseAt = 0;
  private modal: "guide" | "settings" | null = null;
  private modalPausedGame = false;

  /* 기록 */
  private best = 0;
  private bestCombo = 0;
  private plays = 0;

  /* 판 상태 */
  private score = 0;
  private combo = 0;
  private maxRunCombo = 0;
  private timeLeft = GAME_SECONDS;
  private feverLeft = 0;
  private spawnCooldown = 0;
  private stats = { hits: 0, bossHits: 0, allyHits: 0, escaped: 0, swings: 0 };
  private lastResult: PangDuckjiResult | null = null;
  private holes: Hole[] = [];
  private lastTick = -1;

  /* 시간 */
  private rafId: number | null = null;
  private lastTs = 0;
  private real = 0;
  private fx = 0;

  /* 레이아웃·렌더 */
  private layout: Layout | null = null;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private needsLayout = true;
  private layoutKey = "";
  private spriteKey = "";
  private lastLayoutAt = -1;
  private imagesVersion = 0;
  private fontsVersion = 0;
  private bgLayer: Layer | null = null;
  private boardLayer: Layer | null = null;
  private boardLayerOrigin = { x: 0, y: 0 };
  private rimLayer: Layer | null = null;
  private rimOrigin = { x: 0, y: 0 };
  private hammer: { canvas: HTMLCanvasElement; px: number; py: number; L: number; headH: number } | null = null;
  private glowDot: HTMLCanvasElement | null = null;
  private images = new Map<ImageKey, HTMLImageElement>();
  private imageUrl = new Map<ImageKey, string>();
  private spriteCache = new Map<ImageKey, SpriteCache>();
  private hd = false;
  private hdLoading = false;
  private fontWeight = 800;
  private plateWidth = new Map<string, number>();

  /* 이펙트 */
  private particles: Particle[] = [];
  private texts: FloatText[] = [];
  private rings: Ring[] = [];
  private swings: Swing[] = [];
  private banners: Banner[] = [];
  private motes: Mote[] = [];
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private flashColor = "255,93,108";
  private flashA = 0;
  private displayScore = 0;
  private scoreBump = 0;
  private comboBump = 0;
  private cursor = { x: 0, y: 0, on: false };
  private attractNext = 0;
  private confettiUntil = 0;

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
  private resultAnim: number | null = null;

  constructor(host: HTMLElement, options: PangDuckjiOptions) {
    this.base = (options.assetBasePath ?? "/games/pang-duckji/assets").replace(/\/+$/, "");
    this.onGameEnd = options.onGameEnd;
    this.settings = readSettings();
    this.sound.bgmOn = this.settings.bgm;
    this.sound.sfxOn = this.settings.sfx;
    this.best = readStoredInt(STORAGE_KEYS.best, 0);
    this.bestCombo = readStoredInt(STORAGE_KEYS.bestCombo, 0);
    this.plays = readStoredInt(STORAGE_KEYS.plays, 0);
    this.reducedMotion =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const root = document.createElement("div");
    root.className = "pdg-root";
    root.tabIndex = -1;
    root.setAttribute("data-phase", "loading");
    root.innerHTML = ROOT_HTML;
    host.appendChild(root);
    this.root = root;

    const canvas = root.querySelector<HTMLCanvasElement>(".pdg-canvas");
    const probe = root.querySelector<HTMLDivElement>(".pdg-probe");
    if (!canvas || !probe) throw new Error("pang-duckji: DOM build failed");
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("pang-duckji: 2D canvas is not available");
    this.canvas = canvas;
    this.ctx = ctx;
    this.probe = probe;

    for (let i = 0; i < HOLE_COUNT; i += 1) {
      this.holes.push({
        index: i,
        stage: "empty",
        stageT: 0,
        mob: null,
        hideAt: Number.POSITIVE_INFINITY,
        seed: Math.random() * 10,
        sinkFrom: 0,
        sinkSx: 1,
        sinkSy: 1,
        hitBad: false,
        wasHit: false,
        flashT: -10,
        flashBad: false,
        decor: false,
      });
    }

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

  private on<K extends keyof WindowEventMap>(
    target: Window,
    type: K,
    fn: (e: WindowEventMap[K]) => void,
    opts?: AddEventListenerOptions,
  ): void;
  private on<K extends keyof DocumentEventMap>(
    target: Document,
    type: K,
    fn: (e: DocumentEventMap[K]) => void,
    opts?: AddEventListenerOptions,
  ): void;
  private on<K extends keyof HTMLElementEventMap>(
    target: HTMLElement,
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void,
    opts?: AddEventListenerOptions,
  ): void;
  private on(target: EventTarget, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions): void {
    const listener = fn as unknown as EventListener;
    target.addEventListener(type, listener, opts);
    this.disposers.push(() => target.removeEventListener(type, listener, opts));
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
    this.on(c, "pointerdown", (e) => this.onPointerDown(e));
    this.on(c, "pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const p = this.toLocal(e.clientX, e.clientY);
      this.cursor.x = p.x;
      this.cursor.y = p.y;
      this.cursor.on = true;
    });
    this.on(c, "pointerleave", () => {
      this.cursor.on = false;
    });
    this.on(c, "contextmenu", (e) => e.preventDefault());
    this.on(c, "touchstart", (e) => e.preventDefault(), { passive: false });
    this.on(c, "dblclick", (e) => e.preventDefault());
    this.on(this.root, "gesturestart" as keyof HTMLElementEventMap, (e) => e.preventDefault());

    this.on(this.root, "click", (e) => this.onUiClick(e));
    this.on(this.root, "pointerdown", () => this.sound.unlock(), { capture: true });
    this.on(window, "keydown", (e) => this.onKey(e));
    this.on(document, "visibilitychange", () => {
      if (document.hidden) {
        this.autoPause();
        this.sound.suspend();
      } else if (this.phase !== "paused") {
        this.sound.resume();
      }
    });
    this.on(window, "blur", () => this.autoPause());
    this.on(window, "pagehide", () => this.autoPause());
    this.on(document, "fullscreenchange", () => this.syncFullscreenUi());
    this.on(document, "webkitfullscreenchange" as keyof DocumentEventMap, () => this.syncFullscreenUi());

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

    const fsBtn = this.root.querySelector<HTMLButtonElement>('[data-act="fullscreen"]');
    const d = document as Document & { webkitFullscreenEnabled?: boolean };
    if (fsBtn && (document.fullscreenEnabled || d.webkitFullscreenEnabled)) fsBtn.hidden = false;
    const vib = this.root.querySelector<HTMLElement>('[data-row="vibration"]');
    if (vib && typeof navigator.vibrate !== "function") vib.hidden = true;
  }

  private toLocal(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    const sx = r.width > 0 ? this.W / r.width : 1;
    const sy = r.height > 0 ? this.H / r.height : 1;
    return { x: (clientX - r.left) * sx, y: (clientY - r.top) * sy };
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.button !== undefined && e.button > 0) return;
    e.preventDefault();
    this.sound.unlock();
    try {
      this.root.focus({ preventScroll: true });
    } catch {
      /* 무시 */
    }
    const p = this.toLocal(e.clientX, e.clientY);
    if (e.pointerType === "mouse") {
      this.cursor.x = p.x;
      this.cursor.y = p.y;
      this.cursor.on = true;
    }
    if (this.phase !== "playing") return;
    const idx = this.cellAt(p.x, p.y);
    this.swing(p.x, p.y);
    if (idx >= 0) this.whack(idx, p.x, p.y);
    else this.sound.swing();
  }

  private cellAt(x: number, y: number): number {
    const L = this.layout;
    if (!L) return -1;
    const half = L.gap / 2 + 2;
    for (let i = 0; i < L.cells.length; i += 1) {
      const r = L.cells[i];
      if (!r) continue;
      if (x >= r.x - half && x <= r.x + r.w + half && y >= r.y - half && y <= r.y + r.h + half) return i;
    }
    return -1;
  }

  private static readonly KEYMAP: Readonly<Record<string, number>> = {
    KeyQ: 0, KeyW: 1, KeyE: 2,
    KeyA: 3, KeyS: 4, KeyD: 5,
    KeyZ: 6, KeyX: 7, KeyC: 8,
    Numpad7: 0, Numpad8: 1, Numpad9: 2,
    Numpad4: 3, Numpad5: 4, Numpad6: 5,
    Numpad1: 6, Numpad2: 7, Numpad3: 8,
    Digit1: 0, Digit2: 1, Digit3: 2,
    Digit4: 3, Digit5: 4, Digit6: 5,
    Digit7: 6, Digit8: 7, Digit9: 8,
  };

  private onKey(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && t !== document.body && t !== this.root && !this.root.contains(t)) {
      const tag = t.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable) return;
      if (t !== document.documentElement) return;
    }
    if (this.root.getClientRects().length === 0) return;

    if (e.key === "Escape") {
      if (this.modal) {
        e.preventDefault();
        this.closeModal();
      } else if (this.phase === "playing" || this.phase === "countdown") {
        e.preventDefault();
        this.pause();
      } else if (this.phase === "paused") {
        e.preventDefault();
        this.resume();
      }
      return;
    }
    if (this.modal) return;
    if (e.code === "KeyP" && (this.phase === "playing" || this.phase === "countdown")) {
      e.preventDefault();
      this.pause();
      return;
    }

    if (this.phase === "playing") {
      const idx = PangDuckjiGame.KEYMAP[e.code];
      if (idx !== undefined) {
        e.preventDefault();
        if (e.repeat) return;
        this.sound.unlock();
        const L = this.layout;
        const r = L?.cells[idx];
        if (L && r) {
          const x = r.x + L.geom.cx;
          const y = r.y + L.geom.cy - L.geom.spriteH * 0.42;
          this.swing(x, y);
          this.whack(idx, x, y);
        }
      }
      return;
    }

    const isActivate = e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter";
    if (!isActivate) return;
    const focusedButton = t instanceof HTMLButtonElement && this.root.contains(t);
    if (focusedButton) return; /* 버튼 기본 동작에 맡김 */
    if (this.phase === "title" || this.phase === "result") {
      e.preventDefault();
      this.sound.unlock();
      this.start();
    } else if (this.phase === "paused") {
      e.preventDefault();
      this.resume();
    }
  }

  private onUiClick(e: MouseEvent): void {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const modalBackdrop = target.classList.contains("pdg-modal") ? target : null;
    if (modalBackdrop) {
      this.closeModal();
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
    const act = btn.getAttribute("data-act");
    switch (act) {
      case "start":
        this.start();
        break;
      case "restart":
        this.start();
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
        this.toggleFullscreen();
        break;
      default:
        break;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 설정 / UI 동기화                                                     */
  /* ------------------------------------------------------------------ */

  private changeSetting(key: string, value: string | null): void {
    const s = this.settings;
    if (key === "bgm") s.bgm = !s.bgm;
    else if (key === "sfx") s.sfx = !s.sfx;
    else if (key === "vibration") {
      s.vibration = !s.vibration;
      if (s.vibration) this.vibrate(20);
    } else if (key === "shake") s.shake = !s.shake;
    else if (key === "graphics" && (value === "auto" || value === "high" || value === "low")) {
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
    else if (this.phase === "playing" && !this.sound.bgmRunning) this.sound.startBgm();
  }

  private saveSettings(): void {
    writeStored(STORAGE_KEYS.settings, JSON.stringify(this.settings));
  }

  private syncSettingsUi(): void {
    const s = this.settings;
    this.root.querySelectorAll<HTMLElement>(".pdg-toggle[data-setting]").forEach((el) => {
      const k = el.getAttribute("data-setting") as keyof Settings | null;
      if (!k) return;
      const v = s[k];
      el.setAttribute("aria-checked", v === true ? "true" : "false");
    });
    this.root.querySelectorAll<HTMLElement>('[data-setting="graphics"]').forEach((el) => {
      el.setAttribute("aria-checked", el.getAttribute("data-value") === s.graphics ? "true" : "false");
    });
    const snd = this.root.querySelector<HTMLButtonElement>('[data-act="sound"]');
    if (snd) {
      const on = s.bgm || s.sfx;
      snd.innerHTML = on ? ICON.soundOn : ICON.soundOff;
      snd.setAttribute("aria-label", on ? "소리 끄기" : "소리 켜기");
      snd.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  private bind(name: string, text: string): void {
    this.root.querySelectorAll<HTMLElement>(`[data-bind="${name}"]`).forEach((el) => {
      el.textContent = text;
    });
  }

  private syncRecordsUi(): void {
    this.bind("best", fmt(this.best));
    this.bind("bestCombo", fmt(this.bestCombo));
    this.bind("plays", fmt(this.plays));
  }

  private announce(text: string): void {
    this.bind("live", text);
  }

  private showScreen(name: "loading" | "title" | "pause" | "result" | null): void {
    this.root.querySelectorAll<HTMLElement>("[data-screen]").forEach((el) => {
      const on = el.getAttribute("data-screen") === name;
      if (on && el.hidden) {
        el.hidden = false;
        el.classList.remove("pdg-enter");
        void el.offsetWidth;
        el.classList.add("pdg-enter");
      } else if (!on) {
        el.hidden = true;
      }
    });
    if (name === "title" || name === "result" || name === "pause") {
      const main = this.root.querySelector<HTMLButtonElement>(`[data-screen="${name}"] .pdg-btn-main`);
      if (main && matchMedia("(hover: hover) and (pointer: fine)").matches) {
        try {
          main.focus({ preventScroll: true });
        } catch {
          /* 무시 */
        }
      }
    }
  }

  private setPhase(p: Phase): void {
    this.phase = p;
    this.phaseAt = this.fx;
    this.root.setAttribute("data-phase", p);
  }

  private openModal(which: "guide" | "settings"): void {
    if (this.phase === "playing" || this.phase === "countdown") {
      this.pause(false);
      this.modalPausedGame = true;
    }
    this.modal = which;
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

  private toggleFullscreen(): void {
    const d = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => void;
    };
    const el = this.root as HTMLDivElement & { webkitRequestFullscreen?: () => void };
    const current = document.fullscreenElement ?? d.webkitFullscreenElement ?? null;
    try {
      if (current) {
        if (document.exitFullscreen) void document.exitFullscreen().catch(() => undefined);
        else d.webkitExitFullscreen?.();
      } else if (el.requestFullscreen) {
        void el.requestFullscreen({ navigationUI: "hide" }).catch(() => undefined);
      } else {
        el.webkitRequestFullscreen?.();
      }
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
    const dpr = this.targetDpr();
    if (!L) return (window.devicePixelRatio || 1) >= 2 && Math.min(window.innerWidth, window.innerHeight) > 700;
    return L.geom.spriteH * 1.06 * dpr > 300;
  }

  private async loadAssets(): Promise<void> {
    this.showScreen("loading");
    const hd = this.wantHd();
    let done = 0;
    const total = ALL_KEYS.length;
    const bar = this.root.querySelector<HTMLElement>('[data-bind="loadbar"]');
    const tasks = ALL_KEYS.map(async (key) => {
      const urls = hd
        ? [`${this.base}/hd/${key}.webp`, `${this.base}/${key}.webp`, `${this.base}/${key}.png`]
        : [`${this.base}/${key}.webp`, `${this.base}/${key}.png`];
      try {
        const { img, url } = await this.loadImage(urls);
        this.images.set(key, img);
        this.imageUrl.set(key, url);
      } catch {
        /* 이미지가 없어도 게임은 진행 (이름표만 보임) */
      }
      done += 1;
      if (bar) bar.style.width = `${Math.round((done / total) * 100)}%`;
    });
    const fontWait = this.waitFont();
    await Promise.all(tasks);
    await fontWait;
    if (this.destroyed) return;
    this.hd = hd && ALL_KEYS.every((k) => (this.imageUrl.get(k) ?? "").includes("/hd/"));
    this.applyDomSprites();
    this.imagesVersion += 1;
    this.needsLayout = true;
    this.later(() => {
      this.toTitle();
    }, 120);
  }

  private async upgradeHd(): Promise<void> {
    if (this.hd || this.hdLoading) return;
    this.hdLoading = true;
    const loaded = await Promise.all(
      ALL_KEYS.map(async (key) => {
        try {
          const r = await this.loadImage([`${this.base}/hd/${key}.webp`]);
          return { key, ...r };
        } catch {
          return null;
        }
      }),
    );
    this.hdLoading = false;
    if (this.destroyed) return;
    if (loaded.every((x) => x !== null)) {
      for (const x of loaded) {
        if (!x) continue;
        this.images.set(x.key, x.img);
        this.imageUrl.set(x.key, x.url);
      }
      this.hd = true;
      this.applyDomSprites();
      this.imagesVersion += 1;
      this.needsLayout = true;
    } else {
      this.hd = true; /* 없으면 다시 시도하지 않음 */
    }
  }

  private async waitFont(): Promise<void> {
    if (typeof document.fonts === "undefined") return;
    try {
      await Promise.race([
        Promise.all([document.fonts.load('40px "Jua"', "덕지팡0123"), document.fonts.ready]),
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
      if (!key) return;
      const url = this.imageUrl.get(key);
      if (url && img.getAttribute("src") !== url) {
        img.src = url;
        img.draggable = false;
      }
    });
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
    /* 초대형 화면 픽셀 수 제한 (4K 모니터 등) */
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

  private measure(): void {
    const r = this.root.getBoundingClientRect();
    this.W = Math.max(280, Math.round(r.width));
    this.H = Math.max(320, Math.round(r.height));
  }

  private safeInsets(): { t: number; r: number; b: number; l: number } {
    const cs = getComputedStyle(this.probe);
    const t = parseFloat(cs.paddingTop) || 0;
    const rgt = parseFloat(cs.paddingRight) || 0;
    const b = parseFloat(cs.paddingBottom) || 0;
    const l = parseFloat(cs.paddingLeft) || 0;
    const rect = this.root.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    return {
      t: Math.max(0, t - Math.max(0, rect.top)),
      r: Math.max(0, rgt - Math.max(0, vw - rect.right)),
      b: Math.max(0, b - Math.max(0, vh - rect.bottom)),
      l: Math.max(0, l - Math.max(0, rect.left)),
    };
  }

  private fitBoard(maxW: number, maxH: number, tall = 1.16): BoardFit {
    const m = Math.min(maxW, maxH);
    const pad = clamp(m * 0.035, 8, 22);
    const gap = clamp(m * 0.024, 6, 16);
    let cw = (maxW - 2 * pad - 2 * gap) / 3;
    let ch = (maxH - 2 * pad - 2 * gap) / 3;
    if (cw > ch * 1.12) cw = ch * 1.12;
    if (ch > cw * tall) ch = cw * tall;
    return { w: cw * 3 + gap * 2 + pad * 2, h: ch * 3 + gap * 2 + pad * 2, pad, gap, cw, ch };
  }

  private computeLayout(s: { t: number; r: number; b: number; l: number }): Layout {
    const W = this.W;
    const H = this.H;
    const pad = clamp(Math.min(W, H) * 0.025, 8, 18);
    const L = s.l + pad;
    const R = W - s.r - pad;
    const T = s.t + pad;
    const B = H - s.b - pad;
    const aw = R - L;
    const ah = B - T;
    const gap = clamp(Math.min(W, H) * 0.018, 6, 14);

    const makeCells = (bx: number, by: number, fb: BoardFit): Rect[] => {
      const out: Rect[] = [];
      for (let i = 0; i < 9; i += 1) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        out.push({
          x: bx + fb.pad + col * (fb.cw + fb.gap),
          y: by + fb.pad + row * (fb.ch + fb.gap),
          w: fb.cw,
          h: fb.ch,
        });
      }
      return out;
    };
    const makeGeom = (cw: number, ch: number): Geom => {
      const rx = cw * 0.43;
      const ry = Math.min(rx * 0.3, ch * 0.12);
      const plateH = clamp(ch * 0.135, 13, 26);
      return {
        cx: cw / 2,
        cy: ch * 0.77,
        rx,
        ry,
        spriteH: ch * 0.84,
        spriteW: cw * 0.98,
        plateH,
        tileR: Math.min(cw, ch) * 0.14,
      };
    };

    /* ---- 가로 ---- */
    if (aw / ah > 1.28) {
      const fb = this.fitBoard(Math.min(aw * 0.62, ah * 1.12), ah);
      const sideTwo = (aw - fb.w - gap * 2) / 2;
      const sideOne = aw - fb.w - gap;
      if (sideTwo >= 150 || sideOne >= 175) {
        const two = sideTwo >= 150;
        const bx = two ? L + (aw - fb.w) / 2 : L;
        const by = T + (ah - fb.h) / 2;
        const board = { x: bx, y: by, w: fb.w, h: fb.h };
        const cardH = clamp(ah * 0.16, 62, 118);
        const comboH = clamp(ah * 0.3, 104, 170);
        const btnH = 46;
        let brand: Rect;
        let score: Rect;
        let combo: Rect;
        let time: Rect;
        let best: Rect;
        let keys: Rect | null = null;
        const fine = typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches;
        if (two) {
          const cw = Math.min(sideTwo, 300);
          const lx = bx - gap - cw;
          const rx2 = bx + fb.w + gap;
          brand = { x: lx, y: T, w: cw, h: 48 };
          score = { x: lx, y: T + 48 + gap, w: cw, h: cardH };
          combo = { x: lx, y: score.y + cardH + gap, w: cw, h: comboH };
          time = { x: rx2, y: T + btnH + gap, w: cw, h: cardH };
          best = { x: rx2, y: time.y + cardH + gap, w: cw, h: cardH * 0.82 };
          const ky = best.y + best.h + gap * 2;
          const kh = Math.min(cw * 0.62, B - ky);
          if (fine && kh > 80) keys = { x: rx2, y: ky, w: cw, h: kh };
        } else {
          const cw = Math.min(sideOne, 320);
          const lx = bx + fb.w + gap;
          const avail = ah - 40 - btnH;
          const ch2 = clamp((avail - gap * 5) / 4.2, 46, 110);
          brand = { x: lx, y: T + btnH, w: cw, h: 40 };
          score = { x: lx, y: brand.y + 40 + gap, w: cw, h: ch2 };
          time = { x: lx, y: score.y + ch2 + gap, w: cw, h: ch2 };
          combo = { x: lx, y: time.y + ch2 + gap, w: cw, h: ch2 * 1.4 };
          best = { x: lx, y: combo.y + combo.h + gap, w: cw, h: ch2 * 0.8 };
        }
        return {
          W,
          H,
          mode: "landscape",
          board,
          boardPad: fb.pad,
          gap: fb.gap,
          cells: makeCells(bx, by, fb),
          geom: makeGeom(fb.cw, fb.ch),
          brand,
          score,
          time,
          best,
          combo,
          keys,
          bannerY: by + fb.h * 0.1,
          bannerSize: clamp(fb.w * 0.07, 18, 40),
        };
      }
    }

    /* ---- 세로 ---- */
    const topH = clamp(ah * 0.055, 36, 46);
    const hudH = clamp(ah * 0.085, 50, 78);
    const comboH = clamp(ah * 0.062, 40, 58);
    const by0 = T + topH + gap + hudH + gap + comboH + gap;
    const maxBW = Math.min(aw, 720);
    const fb = this.fitBoard(maxBW, B - by0, 1.24);
    const bx = L + (aw - fb.w) / 2;
    const spare = Math.max(0, B - by0 - fb.h);
    const by = by0 + spare * 0.55;
    const comboBottom = T + topH + gap + hudH + gap + comboH;
    const slot = by - comboBottom;
    const pSize = clamp(fb.w * 0.075, 18, 38);
    const hudW = Math.min(aw, Math.max(fb.w, Math.min(aw, 560)));
    const hx = L + (aw - hudW) / 2;
    const third = (hudW - gap * 2) / 3;
    return {
      W,
      H,
      mode: "portrait",
      board: { x: bx, y: by, w: fb.w, h: fb.h },
      boardPad: fb.pad,
      gap: fb.gap,
      cells: makeCells(bx, by, fb),
      geom: makeGeom(fb.cw, fb.ch),
      brand: { x: L, y: T, w: aw, h: topH },
      score: { x: hx, y: T + topH + gap, w: third, h: hudH },
      time: { x: hx + third + gap, y: T + topH + gap, w: third, h: hudH },
      best: { x: hx + (third + gap) * 2, y: T + topH + gap, w: third, h: hudH },
      combo: { x: hx, y: T + topH + gap + hudH + gap, w: hudW, h: comboH },
      keys: null,
      bannerY: slot >= pSize * 1.9 ? comboBottom + slot * 0.5 : by + fb.h * 0.12,
      bannerSize: slot >= pSize * 1.9 ? Math.min(pSize, slot * 0.42) : pSize,
    };
  }

  private relayout(): void {
    this.needsLayout = false;
    this.lastLayoutAt = this.real;
    this.measure();
    const dpr = this.targetDpr();
    const ins = this.safeInsets();
    const key = [this.W, this.H, dpr.toFixed(3), ins.t, ins.r, ins.b, ins.l, this.fontWeight, this.fontsVersion, this.imagesVersion].join("|");
    if (key === this.layoutKey && this.layout) return;
    this.layoutKey = key;
    this.dpr = dpr;
    const cw = Math.round(this.W * this.dpr);
    const ch = Math.round(this.H * this.dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    this.layout = this.computeLayout(ins);
    this.root.setAttribute("data-layout", this.layout.mode);
    const st = this.root.style;
    st.setProperty("--pdg-it", `${ins.t}px`);
    st.setProperty("--pdg-ir", `${ins.r}px`);
    st.setProperty("--pdg-ib", `${ins.b}px`);
    st.setProperty("--pdg-il", `${ins.l}px`);
    st.setProperty("--pdg-pad", `${clamp(Math.min(this.W, this.H) * 0.025, 8, 18).toFixed(1)}px`);
    const sKey = `${this.layout.geom.spriteH.toFixed(2)}|${this.layout.geom.spriteW.toFixed(2)}|${dpr}|${this.imagesVersion}`;
    if (sKey !== this.spriteKey) {
      this.spriteKey = sKey;
      this.buildSprites();
    }
    this.buildBackground();
    this.buildBoard();
    this.buildRim();
    this.buildHammer();
    this.buildGlowDot();
    this.plateWidth.clear();
    if (this.motes.length === 0) this.seedMotes();
    if (!this.hd && this.phase !== "loading" && this.wantHd()) void this.upgradeHd();
  }

  private seedMotes(): void {
    this.motes = [];
    for (let i = 0; i < 46; i += 1) {
      this.motes.push({
        x: Math.random(),
        y: Math.random(),
        r: rand(0.6, 2.2),
        vy: rand(0.008, 0.03),
        ph: Math.random() * Math.PI * 2,
        sp: rand(0.6, 1.8),
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* 정적 레이어 (레이아웃이 바뀔 때만 다시 그림)                          */
  /* ------------------------------------------------------------------ */

  /** 게임 타이틀·숫자용 (Jua) */
  private font(size: number): string {
    return `${this.fontWeight} ${Math.max(6, size).toFixed(1)}px ${FONT_STACK}`;
  }

  /** 작은 라벨용 (본문 글꼴) */
  private uiFont(size: number, weight = 700): string {
    return `${weight} ${Math.max(6, size).toFixed(1)}px ${UI_STACK}`;
  }

  private buildSprites(): void {
    const L = this.layout;
    if (!L) return;
    this.spriteCache.clear();
    const g = L.geom;
    for (const m of MOBS) {
      const img = this.images.get(m.key);
      if (!img || !img.naturalWidth) continue;
      const scale = m.kind === "boss" ? 1.06 : 1;
      const aspect = img.naturalWidth / img.naturalHeight;
      let h = g.spriteH * scale;
      let w = h * aspect;
      const maxW = g.spriteW * scale;
      if (w > maxW) {
        w = maxW;
        h = w / aspect;
      }
      const dw = Math.max(1, Math.round(w * this.dpr));
      const dh = Math.max(1, Math.round(h * this.dpr));
      const scaled = scaleImage(img, dw, dh);
      this.spriteCache.set(m.key, {
        img: scaled,
        white: tintSilhouette(scaled, "#ffffff"),
        red: tintSilhouette(scaled, "#ff3d55"),
        w,
        h,
      });
    }
  }

  private buildGlowDot(): void {
    const s = 64;
    const l = makeLayer(s, s);
    const gr = l.ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.25, "rgba(255,255,255,0.65)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    l.ctx.fillStyle = gr;
    l.ctx.fillRect(0, 0, s, s);
    this.glowDot = l.canvas;
  }

  private buildBackground(): void {
    const L = this.layout;
    if (!L) return;
    const d = this.dpr;
    const l = makeLayer(this.W * d, this.H * d);
    const c = l.ctx;
    c.scale(d, d);
    const W = this.W;
    const H = this.H;

    const g1 = c.createRadialGradient(W / 2, -H * 0.1, 0, W / 2, -H * 0.1, Math.max(W, H) * 1.1);
    g1.addColorStop(0, "#4a1838");
    g1.addColorStop(0.45, "#2a0c1f");
    g1.addColorStop(1, C.plum);
    c.fillStyle = g1;
    c.fillRect(0, 0, W, H);

    const b = L.board;
    const g2 = c.createRadialGradient(b.x + b.w / 2, b.y + b.h / 2, 0, b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h) * 0.9);
    g2.addColorStop(0, "rgba(160,60,130,0.28)");
    g2.addColorStop(1, "rgba(160,60,130,0)");
    c.fillStyle = g2;
    c.fillRect(0, 0, W, H);

    /* 황금 마름모 패턴 */
    c.fillStyle = "rgba(246,196,69,0.05)";
    const step = clamp(Math.min(W, H) * 0.06, 26, 54);
    for (let y = 0, row = 0; y < H + step; y += step * 0.5, row += 1) {
      for (let x = row % 2 ? step / 2 : 0; x < W + step; x += step) {
        c.beginPath();
        c.moveTo(x, y - 2.2);
        c.lineTo(x + 2.2, y);
        c.lineTo(x, y + 2.2);
        c.lineTo(x - 2.2, y);
        c.closePath();
        c.fill();
      }
    }

    const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.5)");
    c.fillStyle = vg;
    c.fillRect(0, 0, W, H);

    /* HUD 카드 프레임 */
    for (const r of [L.score, L.time, L.best, L.combo]) this.drawCardFrame(c, r);

    /* 브랜드 */
    this.drawBrand(c, L);

    /* 키 안내 */
    if (L.keys) this.drawKeyHint(c, L.keys);

    this.bgLayer = l;
  }

  private drawCardFrame(c: CanvasRenderingContext2D, r: Rect): void {
    const rad = Math.min(14, r.h * 0.24);
    c.save();
    c.shadowColor = "rgba(0,0,0,0.35)";
    c.shadowBlur = 10;
    c.shadowOffsetY = 3;
    rrect(c, r.x, r.y, r.w, r.h, rad);
    const g = c.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, "rgba(58,20,44,0.96)");
    g.addColorStop(1, "rgba(24,8,18,0.96)");
    c.fillStyle = g;
    c.fill();
    c.restore();
    rrect(c, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, rad);
    c.strokeStyle = C.plumBorder;
    c.lineWidth = 1;
    c.stroke();
    const hl = c.createLinearGradient(r.x, 0, r.x + r.w, 0);
    hl.addColorStop(0, "rgba(255,226,122,0)");
    hl.addColorStop(0.5, "rgba(255,226,122,0.28)");
    hl.addColorStop(1, "rgba(255,226,122,0)");
    c.strokeStyle = hl;
    c.beginPath();
    c.moveTo(r.x + rad, r.y + 1.5);
    c.lineTo(r.x + r.w - rad, r.y + 1.5);
    c.stroke();
  }

  private drawBrand(c: CanvasRenderingContext2D, L: Layout): void {
    const r = L.brand;
    const btnSpace = L.mode === "portrait" ? 190 : 0;
    const maxW = Math.max(80, r.w - btnSpace);
    const icon = this.spriteCache.get("duckji");
    const ih = Math.min(r.h * 0.95, 44);
    let x = r.x;
    if (icon) {
      const iw = (icon.w / icon.h) * ih;
      c.save();
      c.shadowColor = "rgba(0,0,0,0.5)";
      c.shadowBlur = 6;
      c.shadowOffsetY = 2;
      c.drawImage(icon.img, x, r.y + (r.h - ih) / 2, iw, ih);
      c.restore();
      x += iw + 8;
    }
    const avail = maxW - (x - r.x);
    let ts = clamp(r.h * 0.46, 14, 22);
    c.font = this.font(ts);
    const title = "덕지 악당 팡팡!";
    const tw = c.measureText(title).width;
    if (tw > avail) {
      ts *= avail / tw;
      c.font = this.font(ts);
    }
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    c.fillStyle = C.goldBright;
    c.shadowColor = "rgba(0,0,0,0.6)";
    c.shadowBlur = 4;
    c.fillText(title, x, r.y + r.h * 0.52);
    c.shadowBlur = 0;
    c.font = this.uiFont(ts * 0.6, 600);
    c.fillStyle = C.muted;
    c.fillText("30초 순발력 콤보 어택", x + 1, r.y + r.h * 0.52 + ts * 0.78);
  }

  private drawKeyHint(c: CanvasRenderingContext2D, r: Rect): void {
    const keys = ["Q", "W", "E", "A", "S", "D", "Z", "X", "C"];
    c.font = this.uiFont(12, 600);
    c.fillStyle = C.muted;
    c.textAlign = "left";
    c.textBaseline = "top";
    c.fillText("키보드로도 칠 수 있어요", r.x + 2, r.y);
    const top = r.y + 22;
    const size = Math.min((r.w - 16) / 3, (r.h - 26) / 3, 46);
    const gx = r.x + 2;
    for (let i = 0; i < 9; i += 1) {
      const x = gx + (i % 3) * (size + 6);
      const y = top + Math.floor(i / 3) * (size + 6);
      rrect(c, x, y, size, size, 8);
      c.fillStyle = "rgba(255,255,255,0.06)";
      c.fill();
      c.strokeStyle = "rgba(246,196,69,0.35)";
      c.lineWidth = 1;
      c.stroke();
      rrect(c, x, y + size - 4, size, 4, 2);
      c.fillStyle = "rgba(0,0,0,0.25)";
      c.fill();
      c.fillStyle = C.goldBright;
      c.font = this.font(size * 0.42);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(keys[i] ?? "", x + size / 2, y + size / 2);
    }
  }

  private buildBoard(): void {
    const L = this.layout;
    if (!L) return;
    const d = this.dpr;
    const b = L.board;
    const m = 24;
    const l = makeLayer((b.w + m * 2) * d, (b.h + m * 2) * d);
    const c = l.ctx;
    c.scale(d, d);
    c.translate(m - b.x, m - b.y);
    this.boardLayerOrigin = { x: b.x - m, y: b.y - m };
    const rad = clamp(b.w * 0.045, 14, 30);

    /* 그림자 */
    c.save();
    c.shadowColor = "rgba(0,0,0,0.55)";
    c.shadowBlur = 22;
    c.shadowOffsetY = 10;
    rrect(c, b.x, b.y, b.w, b.h, rad);
    c.fillStyle = "#1a0713";
    c.fill();
    c.restore();

    /* 황금 테두리 */
    const fg = c.createLinearGradient(b.x, b.y, b.x + b.w * 0.3, b.y + b.h);
    fg.addColorStop(0, "#fff0b0");
    fg.addColorStop(0.18, "#f6c445");
    fg.addColorStop(0.5, "#a86f16");
    fg.addColorStop(0.78, "#f2c14e");
    fg.addColorStop(1, "#7a4c0c");
    rrect(c, b.x, b.y, b.w, b.h, rad);
    c.fillStyle = fg;
    c.fill();
    const bw = clamp(b.w * 0.012, 3, 7);
    rrect(c, b.x + bw, b.y + bw, b.w - bw * 2, b.h - bw * 2, rad - bw * 0.6);
    const ig = c.createLinearGradient(0, b.y, 0, b.y + b.h);
    ig.addColorStop(0, "#33112a");
    ig.addColorStop(1, "#150610");
    c.fillStyle = ig;
    c.fill();
    c.save();
    rrect(c, b.x + bw, b.y + bw, b.w - bw * 2, b.h - bw * 2, rad - bw * 0.6);
    c.clip();
    c.strokeStyle = "rgba(0,0,0,0.55)";
    c.lineWidth = 14;
    rrect(c, b.x + bw - 6, b.y + bw - 6, b.w - bw * 2 + 12, b.h - bw * 2 + 12, rad);
    c.stroke();
    c.restore();

    /* 모서리 리벳 */
    for (const [px, py] of [
      [b.x + bw * 2.2, b.y + bw * 2.2],
      [b.x + b.w - bw * 2.2, b.y + bw * 2.2],
      [b.x + bw * 2.2, b.y + b.h - bw * 2.2],
      [b.x + b.w - bw * 2.2, b.y + b.h - bw * 2.2],
    ] as const) {
      const rg = c.createRadialGradient(px - 1, py - 1, 0, px, py, bw * 1.2);
      rg.addColorStop(0, "#fff6cf");
      rg.addColorStop(0.5, "#e0a933");
      rg.addColorStop(1, "#6b430a");
      c.fillStyle = rg;
      c.beginPath();
      c.arc(px, py, bw * 1.1, 0, Math.PI * 2);
      c.fill();
    }

    /* 칸 + 구멍 안쪽 */
    const g = L.geom;
    for (const r of L.cells) {
      rrect(c, r.x, r.y, r.w, r.h, g.tileR);
      const tg = c.createLinearGradient(0, r.y, 0, r.y + r.h);
      tg.addColorStop(0, "#3a1530");
      tg.addColorStop(1, "#200a18");
      c.fillStyle = tg;
      c.fill();
      c.strokeStyle = "rgba(255,210,140,0.10)";
      c.lineWidth = 1.2;
      c.stroke();
      c.save();
      rrect(c, r.x, r.y, r.w, r.h, g.tileR);
      c.clip();
      const sh = c.createLinearGradient(0, r.y, 0, r.y + r.h * 0.3);
      sh.addColorStop(0, "rgba(255,255,255,0.06)");
      sh.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = sh;
      c.fillRect(r.x, r.y, r.w, r.h * 0.3);
      c.restore();

      const cx = r.x + g.cx;
      const cy = r.y + g.cy;
      /* 위쪽 테(뒤) */
      c.save();
      c.beginPath();
      c.ellipse(cx, cy, g.rx * 1.1, g.ry * 1.32, 0, 0, Math.PI * 2);
      const back = c.createLinearGradient(0, cy - g.ry * 1.3, 0, cy);
      back.addColorStop(0, "#8a5a12");
      back.addColorStop(1, "#4a2c06");
      c.fillStyle = back;
      c.fill();
      c.restore();
      /* 구멍 안쪽 */
      c.beginPath();
      c.ellipse(cx, cy, g.rx, g.ry, 0, 0, Math.PI * 2);
      const hg = c.createRadialGradient(cx, cy + g.ry * 0.35, g.ry * 0.2, cx, cy, g.rx);
      hg.addColorStop(0, "#000000");
      hg.addColorStop(0.6, "#0b0207");
      hg.addColorStop(1, "#2b1020");
      c.fillStyle = hg;
      c.fill();
    }
    this.boardLayer = l;
  }

  /** 구멍 앞쪽 테 — 캐릭터 위에 덮어 그려 "구멍에서 튀어나오는" 깊이감을 만든다 */
  private buildRim(): void {
    const L = this.layout;
    if (!L) return;
    const g = L.geom;
    const d = this.dpr;
    const w = g.rx * 2.4;
    const h = g.ry * 3.2;
    const l = makeLayer(w * d, h * d);
    const c = l.ctx;
    c.scale(d, d);
    const cx = w / 2;
    const cy = h * 0.36;
    this.rimOrigin = { x: g.cx - cx, y: g.cy - cy };
    c.save();
    c.beginPath();
    c.rect(0, cy, w, h);
    c.clip();
    c.beginPath();
    c.ellipse(cx, cy, g.rx * 1.1, g.ry * 1.32, 0, 0, Math.PI * 2);
    c.moveTo(cx + g.rx, cy);
    c.ellipse(cx, cy, g.rx, g.ry, 0, 0, Math.PI * 2, true);
    const rg = c.createLinearGradient(0, cy, 0, cy + g.ry * 1.35);
    rg.addColorStop(0, "#fff1b8");
    rg.addColorStop(0.35, "#f6c445");
    rg.addColorStop(0.75, "#b07818");
    rg.addColorStop(1, "#5d3a07");
    c.fillStyle = rg;
    c.fill("evenodd");
    c.strokeStyle = "rgba(40,16,0,0.55)";
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(cx, cy, g.rx * 1.1, g.ry * 1.32, 0, 0, Math.PI);
    c.stroke();
    c.strokeStyle = "rgba(255,250,220,0.75)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(cx, cy, g.rx * 1.02, g.ry * 1.06, 0, Math.PI * 0.15, Math.PI * 0.55);
    c.stroke();
    c.restore();
    this.rimLayer = l;
  }

  private buildHammer(): void {
    const L = this.layout;
    if (!L) return;
    const base = Math.min(L.geom.spriteH, L.cells[0]?.w ?? 100);
    const len = clamp(base * 0.62, 46, 150);
    const headW = len * 0.36;
    const headH = len * 0.66;
    const m = 6;
    const d = this.dpr;
    const cw = len + headW / 2 + m * 2;
    const ch = headH + m * 2;
    const l = makeLayer(cw * d, ch * d);
    const c = l.ctx;
    c.scale(d, d);
    const px = cw - m;
    const py = ch / 2;
    c.translate(px, py);
    /* 손잡이 */
    const hw = len * 0.11;
    const hg = c.createLinearGradient(0, -hw / 2, 0, hw / 2);
    hg.addColorStop(0, "#c48a4a");
    hg.addColorStop(0.5, "#8b5527");
    hg.addColorStop(1, "#4d2a10");
    rrect(c, -len, -hw / 2, len, hw, hw / 2);
    c.fillStyle = hg;
    c.fill();
    for (let i = 0; i < 4; i += 1) {
      c.fillStyle = i % 2 ? "#a3172f" : "#d33a4f";
      c.fillRect(-len * 0.28 + i * len * 0.06, -hw / 2, len * 0.045, hw);
    }
    c.beginPath();
    c.arc(-hw * 0.2, 0, hw * 0.62, 0, Math.PI * 2);
    c.fillStyle = "#f6c445";
    c.fill();
    /* 머리 (황금 원통) */
    const hx = -len - headW / 2;
    const gg = c.createLinearGradient(hx, 0, hx + headW, 0);
    gg.addColorStop(0, "#7a4c0c");
    gg.addColorStop(0.3, "#f6c445");
    gg.addColorStop(0.5, "#fff3c0");
    gg.addColorStop(0.75, "#e0a52c");
    gg.addColorStop(1, "#6b420a");
    rrect(c, hx, -headH / 2, headW, headH, headW * 0.22);
    c.fillStyle = gg;
    c.fill();
    c.strokeStyle = "rgba(60,30,0,0.6)";
    c.lineWidth = 1;
    c.stroke();
    for (const by of [-headH * 0.3, headH * 0.3 - headH * 0.09]) {
      rrect(c, hx - 1, by, headW + 2, headH * 0.09, 2);
      c.fillStyle = "#5e1b3b";
      c.fill();
    }
    starPath(c, hx + headW / 2, -headH * 0.02, headW * 0.22, 0.45, 0);
    c.fillStyle = "#fff7e6";
    c.fill();
    for (const fy of [-headH / 2, headH / 2 - headH * 0.06]) {
      rrect(c, hx + 1, fy, headW - 2, headH * 0.06, 2);
      c.fillStyle = "rgba(90,50,0,0.55)";
      c.fill();
    }
    this.hammer = { canvas: l.canvas, px, py, L: len, headH };
  }

  /* ------------------------------------------------------------------ */
  /* 게임 흐름                                                           */
  /* ------------------------------------------------------------------ */

  start(): void {
    if (this.destroyed || this.phase === "loading") return;
    this.closeModalSilently();
    this.plays += 1;
    writeStored(STORAGE_KEYS.plays, String(this.plays));
    this.syncRecordsUi();
    this.score = 0;
    this.combo = 0;
    this.maxRunCombo = 0;
    this.timeLeft = GAME_SECONDS;
    this.feverLeft = 0;
    this.spawnCooldown = 0;
    this.displayScore = 0;
    this.stats = { hits: 0, bossHits: 0, allyHits: 0, escaped: 0, swings: 0 };
    this.lastTick = -1;
    this.sound.fever = false;
    this.sound.urgent = false;
    this.particles.length = 0;
    this.texts.length = 0;
    this.rings.length = 0;
    this.banners.length = 0;
    this.confettiUntil = 0;
    for (const h of this.holes) this.clearHole(h);
    this.sound.stopBgm();
    this.stopResultAnim();
    this.pausedFrom = null;
    this.countdownKind = "start";
    this.countdownShown = -1;
    this.showScreen(null);
    this.setPhase("countdown");
    this.announce("3초 뒤 시작합니다");
  }

  private closeModalSilently(): void {
    this.modal = null;
    this.modalPausedGame = false;
    this.root.querySelectorAll<HTMLElement>("[data-modal]").forEach((el) => {
      el.hidden = true;
    });
  }

  private beginPlay(): void {
    this.setPhase("playing");
    if (this.countdownKind === "start") {
      this.pushBanner("시작!", "", C.goldBright, 0.55, "center");
      this.sound.startBgm();
    } else if (!this.sound.bgmRunning) {
      this.sound.startBgm();
    }
  }

  private autoPause(): void {
    if (this.phase === "playing" || this.phase === "countdown") this.pause();
  }

  pause(showMenu = true): void {
    if (this.phase !== "playing" && this.phase !== "countdown") return;
    this.pausedFrom = this.phase;
    this.setPhase("paused");
    this.sound.stopBgm();
    this.sound.suspend();
    if (showMenu) this.showScreen("pause");
    this.announce("일시정지");
  }

  resume(): void {
    if (this.phase !== "paused") return;
    this.sound.resume();
    this.showScreen(null);
    const from = this.pausedFrom;
    this.pausedFrom = null;
    if (from === "countdown" && this.countdownKind === "start") {
      this.countdownShown = -1;
      this.setPhase("countdown");
    } else {
      this.countdownKind = "resume";
      this.countdownShown = -1;
      const shift = RESUME_STEP * 3;
      for (const h of this.holes) {
        if ((h.stage === "rising" || h.stage === "up" || h.stage === "hit") && Number.isFinite(h.hideAt)) h.hideAt += shift;
      }
      this.setPhase("countdown");
    }
  }

  private endGame(): void {
    this.timeLeft = 0;
    this.setPhase("ending");
    this.sound.stopBgm();
    this.sound.fever = false;
    this.sound.urgent = false;
    this.feverLeft = 0;
    for (const h of this.holes) {
      if (h.stage === "rising" || h.stage === "up" || h.stage === "hit") this.sinkHole(h, false);
    }
    const isNewBest = this.score > this.best && this.score > 0;
    if (this.score > this.best) {
      this.best = this.score;
      writeStored(STORAGE_KEYS.best, String(this.best));
    }
    if (this.maxRunCombo > this.bestCombo) {
      this.bestCombo = this.maxRunCombo;
      writeStored(STORAGE_KEYS.bestCombo, String(this.bestCombo));
    }
    this.syncRecordsUi();
    this.sound.end();
    this.vibrate([30, 60, 30]);
    this.pushBanner("타임 업!", "", C.goldBright, ENDING_TIME, "center", true);
    const grade = pangDuckjiGrade(this.score);
    const st = this.stats;
    const result: PangDuckjiResult = {
      score: this.score,
      maxCombo: this.maxRunCombo,
      grade,
      isNewBest,
      hits: st.hits,
      bossHits: st.bossHits,
      allyHits: st.allyHits,
      escaped: st.escaped,
      swings: st.swings,
      accuracy: st.swings > 0 ? st.hits / st.swings : 0,
    };
    this.lastResult = result;
    this.announce(`타임 업! ${grade}, ${fmt(this.score)}점`);
    try {
      this.onGameEnd?.(result);
    } catch {
      /* 연동 콜백 오류가 게임을 멈추지 않도록 */
    }
  }

  private showResult(): void {
    const r = this.lastResult;
    this.setPhase("result");
    this.showScreen("result");
    if (!r) return;
    const [letter = "B", ...rest] = r.grade.split(" ");
    this.bind("gradeLetter", letter);
    this.bind("gradeName", rest.join(" "));
    const wrap = this.root.querySelector<HTMLElement>('[data-bind="gradeWrap"]');
    if (wrap) wrap.setAttribute("data-grade", letter.replace("+", "p"));
    this.bind("rCombo", fmt(r.maxCombo));
    this.bind("rHits", fmt(r.hits));
    this.bind("rAcc", `${Math.round(r.accuracy * 100)}%`);
    this.bind("rMiss", fmt(r.allyHits));
    const nb = this.root.querySelector<HTMLElement>('[data-bind="newBest"]');
    if (nb) nb.hidden = !r.isNewBest;
    /* 점수 카운트업 */
    const el = this.root.querySelector<HTMLElement>('[data-bind="finalScore"]');
    const t0 = performance.now();
    const dur = 900;
    this.stopResultAnim();
    const step = (): void => {
      if (this.destroyed || !el) return;
      const k = clamp((performance.now() - t0) / dur, 0, 1);
      el.textContent = fmt(r.score * easeOutCubic(k));
      if (k < 1) this.resultAnim = window.requestAnimationFrame(step);
      else this.resultAnim = null;
    };
    this.resultAnim = window.requestAnimationFrame(step);
    if (r.isNewBest) {
      this.later(() => {
        if (this.phase !== "result") return;
        this.sound.newBest();
        this.confettiUntil = this.fx + 1.6;
        this.vibrate([20, 40, 20, 40, 60]);
      }, 650);
    }
  }

  private stopResultAnim(): void {
    if (this.resultAnim !== null) {
      window.cancelAnimationFrame(this.resultAnim);
      this.resultAnim = null;
    }
  }

  private toTitle(): void {
    this.stopResultAnim();
    this.sound.stopBgm();
    this.closeModalSilently();
    for (const h of this.holes) this.clearHole(h);
    this.timeLeft = GAME_SECONDS;
    this.score = 0;
    this.displayScore = 0;
    this.combo = 0;
    this.feverLeft = 0;
    this.banners.length = 0;
    this.setPhase("title");
    this.syncRecordsUi();
    this.showScreen("title");
    this.attractNext = this.fx + 0.6;
  }

  /* ------------------------------------------------------------------ */
  /* 구멍                                                                */
  /* ------------------------------------------------------------------ */

  private clearHole(h: Hole): void {
    h.stage = "empty";
    h.mob = null;
    h.hideAt = Number.POSITIVE_INFINITY;
    h.wasHit = false;
    h.hitBad = false;
    h.decor = false;
  }

  private sinkHole(h: Hole, hit: boolean): void {
    const k = this.fx - h.stageT;
    let p = 1;
    let sx = 1;
    let sy = 1;
    if (h.stage === "rising") p = easeOutBack(clamp(k / RISE_TIME, 0, 1));
    if (h.stage === "hit") {
      p = 0.72;
      sx = 1.22;
      sy = 0.7;
    }
    h.sinkFrom = Math.max(0, p);
    h.sinkSx = sx;
    h.sinkSy = sy;
    h.wasHit = hit;
    h.stage = "sinking";
    h.stageT = this.fx;
    h.hideAt = Number.POSITIVE_INFINITY;
  }

  private occupy(h: Hole, mob: MobDef, stayMs: number, decor: boolean): void {
    h.mob = mob;
    h.stage = "rising";
    h.stageT = this.fx;
    h.hideAt = this.fx + stayMs / 1000;
    h.wasHit = false;
    h.hitBad = false;
    h.decor = decor;
    h.seed = Math.random() * 10;
    const L = this.layout;
    const r = L?.cells[h.index];
    if (L && r && !decor) {
      const cx = r.x + L.geom.cx;
      const cy = r.y + L.geom.cy;
      const n = Math.round(5 * this.particleScale());
      for (let i = 0; i < n; i += 1) {
        this.addParticle({
          x: cx + rand(-L.geom.rx, L.geom.rx) * 0.8,
          y: cy - L.geom.ry * 0.3,
          vx: rand(-40, 40),
          vy: rand(-90, -30),
          g: 180,
          drag: 2.5,
          life: 0,
          max: rand(0.25, 0.45),
          size: rand(2, 4.5),
          color: mob.kind === "boss" ? "#ffd56a" : mob.kind === "ally" ? "#ff9ab0" : "#b98ab0",
          shape: 0,
          rot: 0,
          vr: 0,
        });
      }
    }
  }

  private spawnOne(): void {
    const avail = this.holes.filter((h) => h.stage === "empty");
    if (!avail.length) return;
    const h = pick(avail);
    const roll = Math.random();
    const pool = roll < SPAWN_RATE_MOB ? MOB_POOL : roll < SPAWN_RATE_BOSS ? BOSS_POOL : ALLY_POOL;
    const mob = pick(pool);
    /* 시간이 지날수록 더 빨리 내려간다 (피버 중엔 680ms 고정) — v1 과 동일 */
    const elapsed = GAME_SECONDS - this.timeLeft;
    const stayMs = this.feverLeft > 0 ? 680 : Math.max(540, 1050 - elapsed * 14);
    this.occupy(h, mob, stayMs, false);
    this.sound.spawn(mob.kind);
  }

  private whack(index: number, px: number, py: number): void {
    if (this.phase !== "playing") return;
    const h = this.holes[index];
    if (!h) return;
    this.stats.swings += 1;
    if (!(h.stage === "rising" || h.stage === "up") || !h.mob || h.decor) {
      this.sound.swing();
      this.dust(px, py);
      return;
    }
    const mob = h.mob;
    const L = this.layout;
    const r = L?.cells[index];
    const cx = r && L ? r.x + L.geom.cx : px;
    const cy = r && L ? r.y + L.geom.cy - L.geom.spriteH * 0.45 : py;

    h.stage = "hit";
    h.stageT = this.fx;
    h.hideAt = this.fx + HIT_HIDE_DELAY;
    h.flashT = this.fx;

    if (mob.kind === "ally") {
      /* 덕지·덕순 함정 — 감점 + 콤보·피버 초기화 + 화면 흔들림 */
      this.score = Math.max(0, this.score + mob.pts);
      const hadCombo = this.combo;
      this.combo = 0;
      this.feverLeft = 0;
      this.sound.fever = false;
      this.stats.allyHits += 1;
      h.hitBad = true;
      h.flashBad = true;
      this.sound.bad();
      this.vibrate([35, 40, 35]);
      this.shake(14);
      this.flash("255,60,80", 0.28);
      this.burstBad(cx, cy, mob);
      this.pushText(cx, cy - 10, `앗! ${mob.name} (${mob.pts})`, C.danger, 1.05);
      if (hadCombo >= 5) this.pushBanner("콤보 끊김…", `${hadCombo} COMBO`, C.danger, 0.85, "top");
    } else {
      this.combo += 1;
      if (this.combo > this.maxRunCombo) this.maxRunCombo = this.combo;
      const feverMul = this.feverLeft > 0 ? FEVER_SCORE_MULTIPLIER : 1;
      const mul = comboMultiplier(this.combo);
      const gained = Math.round(mob.pts * mul * feverMul);
      this.score += gained;
      this.stats.hits += 1;
      h.flashBad = false;
      this.scoreBump = 1;
      this.comboBump = 1;
      if (mob.kind === "boss") {
        this.stats.bossHits += 1;
        this.sound.boss();
        this.vibrate(22);
        this.shake(6);
        this.burstGood(cx, cy, mob, true);
      } else {
        this.sound.hit(this.combo);
        this.vibrate(10);
        this.burstGood(cx, cy, mob, false);
      }
      const col =
        feverMul > 1 ? "#ffb347" : mob.kind === "boss" ? C.good : mul >= 3 ? "#ff8fd8" : mul >= 2 ? "#ffcf5a" : C.goldBright;
      this.pushText(cx, cy - 6, `+${fmt(gained)}`, col, mob.kind === "boss" ? 1.25 : 1 + (mul - 1) * 0.12);

      if (this.combo % FEVER_EVERY === 0) {
        this.feverLeft = FEVER_SECONDS;
        this.timeLeft += FEVER_TIME_BONUS;
        this.sound.fever = true;
        this.sound.fever_();
        this.vibrate([15, 30, 15, 30, 40]);
        this.flash("255,190,70", 0.25);
        this.pushBanner("FEVER TIME!", "점수 2배 · 시간 +2초", "#ffb347", 1.15, "top");
        this.feverBurst();
        this.announce("피버 타임! 점수 두 배, 시간 2초 추가");
      } else if (this.combo === 5 || this.combo === 15) {
        this.sound.milestone();
        this.pushBanner(`${this.combo} COMBO!`, this.combo === 5 ? "점수 ×1.5" : "점수 ×3.0 MAX", "#ffcf5a", 0.85, "top");
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* 이펙트                                                              */
  /* ------------------------------------------------------------------ */

  private addParticle(p: Particle): void {
    const max = Math.round(420 * this.particleScale());
    if (this.particles.length >= max) this.particles.shift();
    this.particles.push(p);
  }

  private shake(mag: number): void {
    if (!this.settings.shake || this.reducedMotion) return;
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  private flash(rgb: string, a: number): void {
    this.flashColor = rgb;
    this.flashA = Math.max(this.flashA, a);
  }

  private swing(x: number, y: number): void {
    this.swings.push({ x, y, t: this.fx });
    if (this.swings.length > 8) this.swings.shift();
  }

  private dust(x: number, y: number): void {
    const n = Math.round(4 * this.particleScale());
    for (let i = 0; i < n; i += 1) {
      this.addParticle({
        x,
        y,
        vx: rand(-70, 70),
        vy: rand(-60, 10),
        g: 120,
        drag: 3,
        life: 0,
        max: rand(0.2, 0.35),
        size: rand(2, 4),
        color: "#9b7a8e",
        shape: 0,
        rot: 0,
        vr: 0,
      });
    }
  }

  private burstGood(x: number, y: number, mob: MobDef, boss: boolean): void {
    const ps = this.particleScale();
    const unit = this.layout ? this.layout.geom.spriteH / 100 : 1;
    this.rings.push({ x, y, r0: 6 * unit, r1: (boss ? 78 : 52) * unit, t: this.fx, life: boss ? 0.42 : 0.3, color: boss ? "255,226,122" : "255,245,210", width: boss ? 6 : 4 });
    if (boss) this.rings.push({ x, y, r0: 2, r1: 110 * unit, t: this.fx + 0.06, life: 0.5, color: mob.color === "#f0c060" ? "255,200,90" : "200,140,255", width: 3 });
    const sparks = Math.round((boss ? 22 : 12) * ps);
    for (let i = 0; i < sparks; i += 1) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(220, boss ? 620 : 460) * unit;
      this.addParticle({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: 300,
        drag: 3.2,
        life: 0,
        max: rand(0.25, 0.5),
        size: rand(1.6, 3.2) * unit,
        color: i % 3 === 0 ? mob.color : i % 3 === 1 ? "#fff3c4" : C.goldBright,
        shape: 1,
        rot: 0,
        vr: 0,
      });
    }
    const coins = Math.round((boss ? 7 : 3) * ps) + 1;
    for (let i = 0; i < coins; i += 1) {
      this.addParticle({
        x: x + rand(-8, 8),
        y,
        vx: rand(-160, 160) * unit,
        vy: rand(-520, -300) * unit,
        g: 1300 * unit,
        drag: 0.4,
        life: 0,
        max: rand(0.6, 0.85),
        size: rand(5, 7.5) * unit,
        color: C.gold,
        shape: 3,
        rot: rand(0, 6),
        vr: rand(8, 16),
      });
    }
    const stars = Math.round((boss ? 6 : 3) * ps);
    for (let i = 0; i < stars; i += 1) {
      const a = rand(-Math.PI, 0);
      const sp = rand(140, 320) * unit;
      this.addParticle({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: 200,
        drag: 2.2,
        life: 0,
        max: rand(0.45, 0.7),
        size: rand(5, 9) * unit,
        color: i % 2 ? "#ffffff" : mob.color,
        shape: 2,
        rot: rand(0, 6),
        vr: rand(-8, 8),
      });
    }
    const words = boss ? ["쾅!!", "콰앙!", "크리티컬!"] : ["팡!", "퍽!", "뻥!", "팡팡!"];
    this.texts.push({
      x: x + rand(14, 30) * unit,
      y: y - rand(16, 30) * unit,
      text: pick(words),
      color: "#ffffff",
      size: boss ? 1.05 : 0.8,
      t: this.fx,
      life: 0.42,
      rise: 18,
      rot: rand(-0.35, 0.1),
    });
  }

  private burstBad(x: number, y: number, mob: MobDef): void {
    const ps = this.particleScale();
    const unit = this.layout ? this.layout.geom.spriteH / 100 : 1;
    this.rings.push({ x, y, r0: 4, r1: 70 * unit, t: this.fx, life: 0.36, color: "255,93,108", width: 6 });
    const n = Math.round(16 * ps);
    for (let i = 0; i < n; i += 1) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(160, 420) * unit;
      this.addParticle({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 80,
        g: 500,
        drag: 2.6,
        life: 0,
        max: rand(0.35, 0.65),
        size: rand(3, 6) * unit,
        color: i % 2 ? C.danger : mob.color,
        shape: 4,
        rot: rand(0, 6),
        vr: rand(-12, 12),
      });
    }
  }

  private feverBurst(): void {
    const L = this.layout;
    if (!L) return;
    const b = L.board;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    this.rings.push({ x: cx, y: cy, r0: 10, r1: Math.max(b.w, b.h) * 0.75, t: this.fx, life: 0.55, color: "255,190,70", width: 10 });
    const n = Math.round(40 * this.particleScale());
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const sp = rand(300, 700);
      this.addParticle({
        x: cx,
        y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: 0,
        drag: 2.4,
        life: 0,
        max: rand(0.5, 0.8),
        size: rand(2, 3.5),
        color: i % 2 ? "#ffb347" : "#fff3c4",
        shape: 1,
        rot: 0,
        vr: 0,
      });
    }
  }

  private pushText(x: number, y: number, text: string, color: string, size: number): void {
    this.texts.push({ x, y, text, color, size, t: this.fx, life: 0.62, rise: 46, rot: 0 });
    if (this.texts.length > 24) this.texts.shift();
  }

  private pushBanner(text: string, sub: string, color: string, life: number, pos: "center" | "top", ribbon = false): void {
    this.banners = this.banners.filter((b) => b.pos !== pos && this.fx - b.t < b.life);
    this.banners.push({ text, sub, color, t: this.fx, life, pos, ribbon });
  }

  /* ------------------------------------------------------------------ */
  /* 루프                                                                */
  /* ------------------------------------------------------------------ */

  private readonly frame = (ts: number): void => {
    if (this.destroyed) return;
    this.rafId = window.requestAnimationFrame(this.frame);
    if (!this.lastTs) this.lastTs = ts;
    const rawDt = Math.max(0, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    const dt = Math.min(0.05, rawDt);
    this.real += dt;
    if (rawDt > 0 && rawDt < 0.5) {
      this.frameEma = this.frameEma * 0.95 + rawDt * 1000 * 0.05;
      this.fpsEma = 1000 / this.frameEma;
    }
    if (this.root.getClientRects().length === 0) {
      /* 화면에 안 보이는 동안(display:none 등)은 그리지 않음 */
      return;
    }
    if (this.needsLayout && (!this.layout || this.real - this.lastLayoutAt > 0.1)) this.relayout();
    if (this.phase !== "paused") this.update(dt);
    const t0 = performance.now();
    this.render();
    const drawMs = performance.now() - t0;
    this.drawEma = this.drawEma * 0.94 + drawMs * 0.06;
    this.adaptQuality();
  };

  private adaptQuality(): void {
    if (this.settings.graphics !== "auto" || this.phase !== "playing") return;
    if (this.autoLevel >= 2 || this.real - this.lastDowngrade < 3) return;
    const slow = (this.frameEma > 26 && this.drawEma > 6) || this.drawEma > 12;
    if (slow && this.fx - this.phaseAt > 2) {
      this.autoLevel += 1;
      this.lastDowngrade = this.real;
      this.needsLayout = true;
    }
  }

  private update(dt: number): void {
    this.fx += dt;
    const fx = this.fx;

    /* 카운트다운 */
    if (this.phase === "countdown") {
      const stepLen = this.countdownKind === "start" ? COUNTDOWN_STEP : RESUME_STEP;
      const k = fx - this.phaseAt;
      const n = Math.floor(k / stepLen);
      if (n !== this.countdownShown && n < 3) {
        this.countdownShown = n;
        this.sound.count(false);
      }
      if (k >= stepLen * 3) {
        this.sound.count(true);
        this.beginPlay();
      }
    }

    /* 플레이 */
    if (this.phase === "playing") {
      this.timeLeft -= dt;
      if (this.feverLeft > 0) {
        this.feverLeft = Math.max(0, this.feverLeft - dt);
        if (this.feverLeft === 0) this.sound.fever = false;
      }
      this.sound.urgent = this.timeLeft <= URGENT_SECONDS;
      this.spawnCooldown -= dt;
      if (this.spawnCooldown <= 0) {
        this.spawnOne();
        if (this.timeLeft < 15 || this.feverLeft > 0) {
          if (Math.random() < 0.55) this.spawnOne();
        }
        const elapsed = GAME_SECONDS - this.timeLeft;
        this.spawnCooldown = this.feverLeft > 0 ? 0.34 : Math.max(0.36, 0.68 - elapsed * 0.01);
      }
      const sec = Math.ceil(this.timeLeft);
      if (this.timeLeft <= 5 && sec !== this.lastTick && sec > 0) {
        this.lastTick = sec;
        this.sound.tick();
      }
      if (this.timeLeft <= 0) this.endGame();
    } else if (this.phase === "ending") {
      if (fx - this.phaseAt >= ENDING_TIME) this.showResult();
    } else if (this.phase === "title" || this.phase === "result") {
      if (fx >= this.attractNext) {
        this.attractNext = fx + rand(0.7, 1.3);
        const empty = this.holes.filter((h) => h.stage === "empty");
        if (empty.length > 6) this.occupy(pick(empty), pick(MOBS), rand(900, 1500), true);
      }
    }

    /* 구멍 상태 */
    for (const h of this.holes) {
      if (h.stage === "rising" && fx - h.stageT >= RISE_TIME) {
        h.stage = "up";
        h.stageT = fx;
      }
      if ((h.stage === "rising" || h.stage === "up") && fx >= h.hideAt) {
        if (!h.decor && h.mob && h.mob.kind !== "ally" && this.phase === "playing") this.stats.escaped += 1;
        this.sinkHole(h, false);
      } else if (h.stage === "hit" && fx >= h.hideAt) {
        this.sinkHole(h, true);
      } else if (h.stage === "sinking" && fx - h.stageT >= SINK_TIME) {
        this.clearHole(h);
      }
    }

    /* 점수 표시 보간 */
    this.displayScore += (this.score - this.displayScore) * Math.min(1, dt * 14);
    if (Math.abs(this.score - this.displayScore) < 0.5) this.displayScore = this.score;
    this.scoreBump = Math.max(0, this.scoreBump - dt * 5);
    this.comboBump = Math.max(0, this.comboBump - dt * 5);

    /* 파티클 */
    const parts = this.particles;
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i];
      if (!p) continue;
      p.life += dt;
      if (p.life >= p.max) {
        parts.splice(i, 1);
        continue;
      }
      const dr = Math.exp(-p.drag * dt);
      p.vx *= dr;
      p.vy = p.vy * dr + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.texts = this.texts.filter((t) => fx - t.t < t.life);
    this.rings = this.rings.filter((r) => fx - r.t < r.life);
    this.swings = this.swings.filter((s) => fx - s.t < 0.24);
    this.banners = this.banners.filter((b) => fx - b.t < b.life);

    /* 피버 불씨 · 축하 꽃가루 */
    const L = this.layout;
    if (L && this.feverLeft > 0 && Math.random() < dt * 40 * this.particleScale()) {
      const b = L.board;
      this.addParticle({
        x: rand(b.x, b.x + b.w),
        y: b.y + b.h + 4,
        vx: rand(-20, 20),
        vy: rand(-220, -120),
        g: -40,
        drag: 0.5,
        life: 0,
        max: rand(0.8, 1.4),
        size: rand(1.5, 3.2),
        color: Math.random() < 0.5 ? "#ffb347" : "#ff7a2f",
        shape: 0,
        rot: 0,
        vr: 0,
      });
    }
    if (L && fx < this.confettiUntil && Math.random() < dt * 60 * this.particleScale()) {
      const cols = ["#ffe27a", "#ff7aa8", "#7cf5ab", "#5ac8ff", "#ffffff", "#ff8a3d"];
      this.addParticle({
        x: rand(0, this.W),
        y: -10,
        vx: rand(-40, 40),
        vy: rand(80, 200),
        g: 120,
        drag: 0.6,
        life: 0,
        max: rand(1.6, 2.6),
        size: rand(4, 8),
        color: pick(cols),
        shape: 4,
        rot: rand(0, 6),
        vr: rand(-10, 10),
      });
    }

    /* 흔들림 */
    if (this.shakeMag > 0.2) {
      this.shakeX = rand(-1, 1) * this.shakeMag;
      this.shakeY = rand(-1, 1) * this.shakeMag * 0.7;
      this.shakeMag *= Math.exp(-dt * 14);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
    this.flashA = Math.max(0, this.flashA - dt * 1.6);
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
    if (this.bgLayer) c.drawImage(this.bgLayer.canvas, 0, 0);
    else {
      c.fillStyle = C.plum;
      c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    c.setTransform(d, 0, 0, d, 0, 0);
    if (!L) return;

    this.drawAmbient(c, L);

    c.save();
    c.translate(this.shakeX, this.shakeY);
    if (this.boardLayer) {
      c.drawImage(
        this.boardLayer.canvas,
        this.boardLayerOrigin.x,
        this.boardLayerOrigin.y,
        this.boardLayer.canvas.width / d,
        this.boardLayer.canvas.height / d,
      );
    }
    this.drawFeverFrame(c, L);
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        const h = this.holes[row * 3 + col];
        if (h) this.drawHole(c, L, h);
      }
    }
    this.drawRings(c);
    this.drawParticles(c);
    this.drawTexts(c);
    this.drawSwings(c);
    c.restore();

    this.drawHud(c, L);
    this.drawBanners(c, L);
    this.drawCountdown(c, L);
    this.drawUrgent(c);

    if (this.flashA > 0.01) {
      c.fillStyle = `rgba(${this.flashColor},${this.flashA.toFixed(3)})`;
      c.fillRect(0, 0, this.W, this.H);
    }
    if (this.phase === "paused") {
      c.fillStyle = "rgba(12,4,9,0.55)";
      c.fillRect(0, 0, this.W, this.H);
    }
    this.drawCursor(c);
  }

  private drawAmbient(c: CanvasRenderingContext2D, L: Layout): void {
    const low = this.settings.graphics === "low" || this.autoLevel >= 2;
    const b = L.board;
    const fever = this.feverLeft > 0;
    if (!low) {
      /* 회전하는 빛줄기 */
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h * 0.45;
      const R = Math.max(this.W, this.H) * 0.85;
      c.save();
      c.translate(cx, cy);
      c.rotate(this.real * 0.06);
      c.globalCompositeOperation = "lighter";
      const n = 10;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2;
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, R, a, a + 0.12);
        c.closePath();
        c.fillStyle = fever ? "rgba(255,140,40,0.05)" : "rgba(246,196,69,0.022)";
        c.fill();
      }
      c.restore();
    }
    if (fever) {
      const pulse = 0.5 + 0.5 * Math.sin(this.real * 10);
      const g = c.createLinearGradient(0, this.H, 0, this.H * 0.3);
      g.addColorStop(0, `rgba(255,120,30,${(0.22 + pulse * 0.08).toFixed(3)})`);
      g.addColorStop(1, "rgba(255,120,30,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, this.W, this.H);
    }
    /* 떠다니는 금빛 먼지 */
    const dot = this.glowDot;
    if (dot) {
      const count = low ? 14 : this.motes.length;
      c.save();
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < count; i += 1) {
        const m = this.motes[i];
        if (!m) continue;
        const y = ((m.y - this.real * m.vy) % 1 + 1) % 1;
        const x = m.x + Math.sin(this.real * 0.4 * m.sp + m.ph) * 0.01;
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.real * m.sp * 2 + m.ph));
        const s = m.r * 6;
        c.globalAlpha = tw * (fever ? 0.55 : 0.32);
        c.drawImage(dot, x * this.W - s / 2, y * this.H - s / 2, s, s);
      }
      c.restore();
    }
  }

  private drawFeverFrame(c: CanvasRenderingContext2D, L: Layout): void {
    const b = L.board;
    const rad = clamp(b.w * 0.045, 14, 30);
    if (this.feverLeft > 0) {
      const t = this.real;
      const pulse = 0.5 + 0.5 * Math.sin(t * 12);
      c.save();
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 4; i += 1) {
        rrect(c, b.x - i * 3, b.y - i * 3, b.w + i * 6, b.h + i * 6, rad + i * 3);
        c.strokeStyle = `rgba(255,${150 + i * 20},40,${((0.45 - i * 0.1) * (0.7 + pulse * 0.3)).toFixed(3)})`;
        c.lineWidth = 3 + i * 2;
        c.stroke();
      }
      c.restore();
    } else if (this.phase === "playing" && this.combo >= 5) {
      /* 콤보 중엔 은은한 금빛 테 */
      const a = Math.min(0.35, 0.08 + this.combo * 0.012);
      rrect(c, b.x - 2, b.y - 2, b.w + 4, b.h + 4, rad + 2);
      c.strokeStyle = `rgba(255,226,122,${a.toFixed(3)})`;
      c.lineWidth = 3;
      c.stroke();
    }
  }

  private drawHole(c: CanvasRenderingContext2D, L: Layout, h: Hole): void {
    const r = L.cells[h.index];
    if (!r) return;
    const g = L.geom;
    const cx = r.x + g.cx;
    const cy = r.y + g.cy;
    const fx = this.fx;

    /* 칸 반짝임 (명중 금빛 / 함정 빨강) */
    const fk = fx - h.flashT;
    if (fk >= 0 && fk < 0.25) {
      const a = 1 - fk / 0.25;
      rrect(c, r.x, r.y, r.w, r.h, g.tileR);
      c.strokeStyle = h.flashBad ? `rgba(255,93,108,${a.toFixed(3)})` : `rgba(255,226,122,${a.toFixed(3)})`;
      c.lineWidth = 3;
      c.stroke();
      c.save();
      c.globalAlpha = a * 0.35;
      c.fillStyle = h.flashBad ? "#ff5d6c" : "#ffe27a";
      rrect(c, r.x, r.y, r.w, r.h, g.tileR);
      c.fill();
      c.restore();
    }

    const mob = h.mob;
    if (mob && h.stage !== "empty" && mob.kind === "ally" && (h.stage === "rising" || h.stage === "up")) {
      /* 함정 경고 테두리 */
      const pulse = 0.5 + 0.5 * Math.sin(fx * 14);
      rrect(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, g.tileR);
      c.strokeStyle = `rgba(255,93,108,${(0.35 + pulse * 0.35).toFixed(3)})`;
      c.lineWidth = 2;
      c.stroke();
    }

    if (mob && h.stage !== "empty") {
      const sc = this.spriteCache.get(mob.key);
      const k = fx - h.stageT;
      let p = 0;
      let sx = 1;
      let sy = 1;
      let flash = 0;
      if (h.stage === "rising") {
        const u = clamp(k / RISE_TIME, 0, 1);
        p = easeOutBack(u);
        sx = 1 - 0.07 * (1 - u);
        sy = 1 + 0.09 * (1 - u);
      } else if (h.stage === "up") {
        p = 1;
        const u = k / 0.18;
        if (u < 1) {
          const s = Math.sin(u * Math.PI) * (1 - u);
          sy = 1 - 0.07 * s;
          sx = 1 + 0.05 * s;
        }
        sy += Math.sin(k * 5.5 + h.seed) * 0.012;
        sx -= Math.sin(k * 5.5 + h.seed) * 0.006;
      } else if (h.stage === "hit") {
        const u = clamp(k / HIT_HIDE_DELAY, 0, 1);
        const q = Math.min(1, u * 4);
        p = 1 - 0.28 * easeOutQuad(u);
        sx = 1 + 0.22 * q;
        sy = 1 - 0.3 * q;
        flash = 1 - u * 0.5;
      } else if (h.stage === "sinking") {
        const u = clamp(k / SINK_TIME, 0, 1);
        p = h.sinkFrom * (1 - easeInQuad(u));
        sx = h.sinkSx;
        sy = h.sinkSy;
        flash = h.wasHit ? 0.45 * (1 - u) : 0;
      }
      const sh = sc ? sc.h : g.spriteH;
      const sw = sc ? sc.w : g.spriteW * 0.7;
      const upBottom = cy + g.ry * 0.35;
      const hiddenBottom = upBottom + sh * 1.02 + g.ry;
      const yb = lerp(hiddenBottom, upBottom, p);

      c.save();
      c.beginPath();
      const ext = r.w * 0.25;
      const top = r.y - r.h * 0.7;
      c.moveTo(r.x - ext, top);
      c.lineTo(r.x + r.w + ext, top);
      c.lineTo(r.x + r.w + ext, cy);
      c.lineTo(cx + g.rx, cy);
      c.ellipse(cx, cy, g.rx, g.ry, 0, 0, Math.PI, false);
      c.lineTo(r.x - ext, cy);
      c.closePath();
      c.clip();

      /* 뒤쪽 오라 */
      const visible = clamp(p, 0, 1);
      if (visible > 0.05) {
        const gy = yb - sh * 0.5;
        const pulse = 0.5 + 0.5 * Math.sin(fx * 7 + h.seed);
        let col = "";
        let a = 0;
        if (mob.kind === "boss") {
          col = "255,190,80";
          a = 0.42 + pulse * 0.2;
        } else if (mob.kind === "ally") {
          col = "255,90,120";
          a = 0.3 + pulse * 0.15;
        } else if (!(this.settings.graphics === "low" || this.autoLevel >= 2)) {
          col = "255,226,160";
          a = 0.13;
        }
        if (a > 0) {
          const rr = sh * 0.62;
          const gg = c.createRadialGradient(cx, gy, 0, cx, gy, rr);
          gg.addColorStop(0, `rgba(${col},${(a * visible).toFixed(3)})`);
          gg.addColorStop(1, `rgba(${col},0)`);
          c.fillStyle = gg;
          c.fillRect(cx - rr, gy - rr, rr * 2, rr * 2);
        }
      }

      c.translate(cx, yb);
      c.scale(sx, sy);
      if (sc) {
        c.drawImage(sc.img, -sw / 2, -sh, sw, sh);
        if (flash > 0.01) {
          c.globalAlpha = clamp(flash, 0, 1) * (h.hitBad ? 0.75 : 0.85);
          c.drawImage(h.hitBad ? sc.red : sc.white, -sw / 2, -sh, sw, sh);
          c.globalAlpha = 1;
        }
      } else {
        c.fillStyle = mob.color;
        c.beginPath();
        c.ellipse(0, -sh / 2, sw / 2, sh / 2, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    /* 앞쪽 테 */
    if (this.rimLayer) {
      const d = this.dpr;
      c.drawImage(this.rimLayer.canvas, r.x + this.rimOrigin.x, r.y + this.rimOrigin.y, this.rimLayer.canvas.width / d, this.rimLayer.canvas.height / d);
    }

    /* 이름표 */
    if (mob && (h.stage === "rising" || h.stage === "up" || h.stage === "hit")) {
      const k = fx - h.stageT;
      const a = h.stage === "rising" ? clamp(k / RISE_TIME, 0, 1) : 1;
      this.drawPlate(c, L, cx, cy + g.ry * 1.05, mob, a);
    }
  }

  private drawPlate(c: CanvasRenderingContext2D, L: Layout, x: number, y: number, mob: MobDef, alpha: number): void {
    const ph = L.geom.plateH;
    const fs = ph * 0.68;
    const text = mob.kind === "ally" ? `${mob.name} ✕` : mob.kind === "boss" ? `★ ${mob.name}` : mob.name;
    c.font = this.font(fs);
    const key = `${text}|${fs.toFixed(1)}|${this.fontWeight}`;
    let tw = this.plateWidth.get(key);
    if (tw === undefined) {
      tw = c.measureText(text).width;
      this.plateWidth.set(key, tw);
    }
    const w = tw + ph * 0.9;
    const px = x - w / 2;
    const py = y - ph / 2;
    c.save();
    c.globalAlpha = alpha;
    rrect(c, px, py, w, ph, ph / 2);
    if (mob.kind === "boss") {
      const g = c.createLinearGradient(px, 0, px + w, 0);
      g.addColorStop(0, "#b5203f");
      g.addColorStop(1, "#6e1026");
      c.fillStyle = g;
    } else if (mob.kind === "ally") {
      c.fillStyle = "#4a0a18";
    } else {
      c.fillStyle = "rgba(15,5,11,0.92)";
    }
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = mob.kind === "ally" ? C.danger : mob.kind === "boss" ? C.goldBright : C.gold;
    c.stroke();
    c.fillStyle = mob.kind === "ally" ? "#ffc2c8" : mob.kind === "boss" ? "#ffffff" : C.goldBright;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, x, y + ph * 0.04);
    c.restore();
  }

  private drawRings(c: CanvasRenderingContext2D): void {
    for (const r of this.rings) {
      const k = (this.fx - r.t) / r.life;
      if (k < 0) continue;
      const e = easeOutCubic(k);
      c.beginPath();
      c.arc(r.x, r.y, lerp(r.r0, r.r1, e), 0, Math.PI * 2);
      c.strokeStyle = `rgba(${r.color},${(1 - k).toFixed(3)})`;
      c.lineWidth = r.width * (1 - k * 0.7);
      c.stroke();
    }
  }

  private drawParticles(c: CanvasRenderingContext2D): void {
    const dot = this.glowDot;
    for (const p of this.particles) {
      const k = p.life / p.max;
      const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      c.globalAlpha = clamp(a, 0, 1);
      switch (p.shape) {
        case 0: {
          if (dot) {
            const s = p.size * 4;
            c.globalCompositeOperation = "lighter";
            c.drawImage(dot, p.x - s / 2, p.y - s / 2, s, s);
            c.globalCompositeOperation = "source-over";
          }
          c.fillStyle = p.color;
          c.beginPath();
          c.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
          c.fill();
          break;
        }
        case 1: {
          const len = Math.min(26, Math.hypot(p.vx, p.vy) * 0.035);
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
        case 2: {
          starPath(c, p.x, p.y, p.size, 0.45, p.rot);
          c.fillStyle = p.color;
          c.fill();
          break;
        }
        case 3: {
          const w = Math.abs(Math.cos(p.rot)) * p.size;
          c.fillStyle = "#b07818";
          c.beginPath();
          c.ellipse(p.x, p.y, Math.max(0.8, w), p.size, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = C.goldBright;
          c.beginPath();
          c.ellipse(p.x - 0.6, p.y - 0.6, Math.max(0.5, w * 0.7), p.size * 0.72, 0, 0, Math.PI * 2);
          c.fill();
          break;
        }
        default: {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.fillStyle = p.color;
          c.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
          c.restore();
        }
      }
    }
    c.globalAlpha = 1;
  }

  private outlinedText(
    c: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    size: number,
    fill: string | CanvasGradient,
    stroke = "rgba(30,6,18,0.95)",
  ): void {
    c.font = this.font(size);
    c.lineJoin = "round";
    c.miterLimit = 2;
    c.lineWidth = Math.max(2, size * 0.16);
    c.strokeStyle = stroke;
    c.strokeText(text, x, y);
    c.fillStyle = fill;
    c.fillText(text, x, y);
  }

  private drawTexts(c: CanvasRenderingContext2D): void {
    const L = this.layout;
    if (!L) return;
    const base = clamp(L.geom.spriteH * 0.2, 14, 34);
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const t of this.texts) {
      const k = (this.fx - t.t) / t.life;
      if (k < 0) continue;
      const pop = k < 0.25 ? easeOutBack(k / 0.25) : 1;
      const a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      c.save();
      c.globalAlpha = clamp(a, 0, 1);
      c.translate(t.x, t.y - easeOutCubic(k) * t.rise);
      c.rotate(t.rot);
      c.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
      this.outlinedText(c, t.text, 0, 0, base * t.size, t.color);
      c.restore();
    }
  }

  private drawSwings(c: CanvasRenderingContext2D): void {
    const hm = this.hammer;
    if (!hm) return;
    for (const s of this.swings) {
      const k = this.fx - s.t;
      let ang: number;
      let a = 1;
      if (k < 0.055) ang = lerp(1.15, -0.08, easeInQuad(k / 0.055));
      else if (k < 0.11) ang = -0.08 + Math.sin(((k - 0.055) / 0.055) * Math.PI) * 0.06;
      else {
        const u = (k - 0.11) / 0.13;
        ang = lerp(-0.08, 0.55, easeOutQuad(clamp(u, 0, 1)));
        a = 1 - clamp(u, 0, 1);
      }
      this.drawHammerAt(c, s.x, s.y, ang, a);
      if (k > 0.05 && k < 0.13) {
        /* 충돌 섬광 */
        const u = (k - 0.05) / 0.08;
        c.save();
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = (1 - u) * 0.8;
        const s2 = hm.headH * (0.6 + u * 0.7);
        if (this.glowDot) c.drawImage(this.glowDot, s.x - s2 / 2, s.y - s2 / 2, s2, s2);
        c.restore();
      }
    }
  }

  private drawHammerAt(c: CanvasRenderingContext2D, x: number, y: number, ang: number, alpha: number): void {
    const hm = this.hammer;
    if (!hm) return;
    /* 망치 머리 아래면 중심이 (x, y) 에 오도록 손잡이 끝(피벗)을 계산 */
    const lx = -hm.L;
    const ly = hm.headH / 2;
    const ia = -0.08;
    const pvx = x - (lx * Math.cos(ia) - ly * Math.sin(ia));
    const pvy = y - (lx * Math.sin(ia) + ly * Math.cos(ia));
    const d = this.dpr;
    c.save();
    c.globalAlpha = alpha;
    c.translate(pvx, pvy);
    c.rotate(ang);
    c.drawImage(hm.canvas, -hm.px, -hm.py, hm.canvas.width / d, hm.canvas.height / d);
    c.restore();
  }

  private drawCursor(c: CanvasRenderingContext2D): void {
    if (!this.cursor.on || this.phase !== "playing") return;
    const recent = this.swings[this.swings.length - 1];
    if (recent && this.fx - recent.t < 0.24) return;
    this.drawHammerAt(c, this.cursor.x, this.cursor.y, 0.72, 0.95);
  }

  private drawHud(c: CanvasRenderingContext2D, L: Layout): void {
    const playing = this.phase === "playing" || this.phase === "countdown" || this.phase === "paused" || this.phase === "ending";
    /* 점수 */
    const sr = L.score;
    const bump = this.scoreBump;
    this.cardText(c, sr, "점수", fmt(this.displayScore), C.goldBright, 1 + bump * 0.12);

    /* 시간 */
    const tr = L.time;
    const tl = Math.max(0, this.timeLeft);
    const urgent = playing && tl <= URGENT_SECONDS && this.phase !== "ending";
    const pulse = urgent ? 1 + 0.07 * (0.5 + 0.5 * Math.sin(this.real * 12.5)) : 1;
    this.cardText(c, tr, "남은 시간", `${tl.toFixed(1)}s`, urgent ? C.danger : C.ok, pulse);
    const barH = clamp(tr.h * 0.07, 3, 6);
    const bx = tr.x + tr.w * 0.12;
    const bw = tr.w * 0.76;
    const by = tr.y + tr.h - barH - clamp(tr.h * 0.09, 4, 9);
    rrect(c, bx, by, bw, barH, barH / 2);
    c.fillStyle = "rgba(255,255,255,0.1)";
    c.fill();
    const frac = clamp(tl / GAME_SECONDS, 0, 1);
    if (frac > 0) {
      rrect(c, bx, by, bw * frac, barH, barH / 2);
      const g = c.createLinearGradient(bx, 0, bx + bw, 0);
      if (urgent) {
        g.addColorStop(0, "#ff5d6c");
        g.addColorStop(1, "#ff9a5a");
      } else {
        g.addColorStop(0, "#3fd38a");
        g.addColorStop(1, "#b7f56a");
      }
      c.fillStyle = g;
      c.fill();
    }
    if (urgent) {
      rrect(c, tr.x + 0.5, tr.y + 0.5, tr.w - 1, tr.h - 1, Math.min(14, tr.h * 0.24));
      c.strokeStyle = `rgba(255,93,108,${(0.4 + 0.4 * Math.sin(this.real * 12.5)).toFixed(3)})`;
      c.lineWidth = 2;
      c.stroke();
    }

    /* 최고 점수 */
    const br = L.best;
    const newBest = playing && this.score > this.best && this.score > 0;
    this.cardText(c, br, newBest ? "최고 점수 · NEW!" : "최고 점수", fmt(newBest ? this.score : this.best), newBest ? "#ff9ad5" : C.goldBright, 1);

    /* 콤보 */
    this.drawCombo(c, L);
  }

  private cardText(c: CanvasRenderingContext2D, r: Rect, label: string, value: string, color: string, scale: number): void {
    const ls = clamp(Math.min(r.h * 0.2, r.w * 0.11), 10, 15);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = this.uiFont(ls, 700);
    c.fillStyle = C.muted;
    c.fillText(label, r.x + r.w / 2, r.y + r.h * 0.26);
    let vs = clamp(Math.min(r.h * 0.42, r.w * 0.2), 14, 46);
    c.font = this.font(vs);
    const tw = c.measureText(value).width;
    if (tw > r.w * 0.88) vs *= (r.w * 0.88) / tw;
    c.save();
    c.translate(r.x + r.w / 2, r.y + r.h * 0.6);
    c.scale(scale, scale);
    c.font = this.font(vs);
    c.fillStyle = color;
    c.fillText(value, 0, 0);
    c.restore();
  }

  private drawCombo(c: CanvasRenderingContext2D, L: Layout): void {
    const r = L.combo;
    const fever = this.feverLeft > 0;
    if (fever) {
      c.save();
      rrect(c, r.x, r.y, r.w, r.h, Math.min(14, r.h * 0.24));
      c.clip();
      const shift = (this.real * 160) % (r.w * 2);
      const g = c.createLinearGradient(r.x - r.w + shift, 0, r.x + shift, 0);
      g.addColorStop(0, "rgba(94,27,59,0.95)");
      g.addColorStop(0.5, "rgba(170,100,20,0.95)");
      g.addColorStop(1, "rgba(94,27,59,0.95)");
      c.fillStyle = g;
      c.fillRect(r.x, r.y, r.w, r.h);
      c.restore();
      rrect(c, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, Math.min(14, r.h * 0.24));
      c.strokeStyle = C.goldBright;
      c.lineWidth = 1.5;
      c.stroke();
    }
    const mul = comboMultiplier(this.combo);
    const wide = r.w / r.h > 3;
    const bump = 1 + this.comboBump * 0.18;
    const gaugeFrac = fever ? this.feverLeft / FEVER_SECONDS : (this.combo % FEVER_EVERY) / FEVER_EVERY;
    const gaugeLabel = fever ? `피버 ${this.feverLeft.toFixed(1)}s` : `피버까지 ${FEVER_EVERY - (this.combo % FEVER_EVERY)}`;
    const mulColor = mul >= 3 ? "#ff8fd8" : mul >= 2 ? "#ffb347" : mul >= 1.5 ? C.goldBright : C.cream;

    if (wide) {
      const fs = clamp(r.h * 0.46, 15, 26);
      const padX = clamp(r.h * 0.3, 10, 16);
      const lx = r.x + padX;
      const my = r.y + r.h / 2;
      const num = `${this.combo}`;
      c.font = this.font(fs);
      const nw = c.measureText(num).width;
      c.font = this.font(fs * 0.58);
      const cw = c.measureText("COMBO").width;
      c.save();
      c.translate(lx, my);
      c.scale(bump, bump);
      c.textAlign = "left";
      c.textBaseline = "middle";
      c.font = this.font(fs);
      c.fillStyle = C.goldBright;
      c.fillText(num, 0, 0);
      c.font = this.font(fs * 0.58);
      c.fillStyle = C.cream;
      c.fillText("COMBO", nw + 5, fs * 0.05);
      c.restore();
      const chipFs = fs * 0.62;
      const chipText = `×${mul.toFixed(1)}`;
      c.font = this.font(chipFs);
      const chipW = c.measureText(chipText).width + chipFs * 0.9;
      this.mulChip(c, lx + nw + 5 + cw + 10 + chipW / 2, my, chipFs, chipText, mulColor);
      const gw = Math.min(r.w * 0.36, 220);
      const gx = r.x + r.w - gw - padX;
      this.gauge(c, gx, r.y + r.h * 0.6, gw, clamp(r.h * 0.14, 5, 9), gaugeFrac, fever, gaugeLabel, r.y + r.h * 0.3, clamp(r.h * 0.24, 10, 13));
    } else {
      const ls = clamp(r.h * 0.12, 10, 15);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = this.uiFont(ls, 700);
      c.fillStyle = fever ? C.cream : C.muted;
      c.fillText(fever ? "FEVER TIME!" : "콤보", r.x + r.w / 2, r.y + r.h * 0.16);
      const fs = clamp(Math.min(r.h * 0.3, r.w * 0.2), 18, 52);
      const chipFs = clamp(fs * 0.34, 10, 16);
      const chipText = `×${mul.toFixed(1)}`;
      c.font = this.font(chipFs);
      const chipW = c.measureText(chipText).width + chipFs * 0.9;
      const num = `${this.combo}`;
      c.font = this.font(fs);
      const nw = c.measureText(num).width;
      const groupW = nw + 10 + chipW;
      const gx0 = r.x + (r.w - groupW) / 2;
      const my = r.y + r.h * 0.45;
      c.save();
      c.translate(gx0 + nw / 2, my);
      c.scale(bump, bump);
      c.fillStyle = C.goldBright;
      c.fillText(num, 0, 0);
      c.restore();
      this.mulChip(c, gx0 + nw + 10 + chipW / 2, my, chipFs, chipText, mulColor);
      const gw = r.w * 0.8;
      const lsz = clamp(r.h * 0.09, 9, 12);
      this.gauge(c, r.x + (r.w - gw) / 2, r.y + r.h * 0.82, gw, clamp(r.h * 0.055, 5, 8), gaugeFrac, fever, gaugeLabel, -1, lsz);
    }
  }

  private mulChip(c: CanvasRenderingContext2D, x: number, y: number, fs: number, text: string, color: string): void {
    c.font = this.font(fs);
    const tw = c.measureText(text).width;
    const w = tw + fs * 0.9;
    const h = fs * 1.45;
    const left = x - w / 2;
    rrect(c, left, y - h / 2, w, h, h / 2);
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = color;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, x, y + fs * 0.04);
  }

  private gauge(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    frac: number,
    fever: boolean,
    label: string,
    labelY: number,
    labelSize: number,
  ): void {
    rrect(c, x, y, w, h, h / 2);
    c.fillStyle = "rgba(255,255,255,0.1)";
    c.fill();
    if (frac > 0.001) {
      rrect(c, x, y, Math.max(h, w * frac), h, h / 2);
      const g = c.createLinearGradient(x, 0, x + w, 0);
      if (fever) {
        g.addColorStop(0, "#ff7a2f");
        g.addColorStop(1, "#ffe27a");
      } else {
        g.addColorStop(0, "#b68421");
        g.addColorStop(1, "#ffe27a");
      }
      c.fillStyle = g;
      c.fill();
    }
    c.font = this.uiFont(labelSize, 700);
    c.fillStyle = fever ? C.cream : C.muted;
    c.textBaseline = "middle";
    if (labelY >= 0) {
      c.textAlign = "right";
      c.fillText(label, x + w, labelY);
    } else {
      c.textAlign = "center";
      c.fillText(label, x + w / 2, y - labelSize * 1.05);
    }
  }

  private drawBanners(c: CanvasRenderingContext2D, L: Layout): void {
    const b = L.board;
    for (const bn of this.banners) {
      const k = (this.fx - bn.t) / bn.life;
      if (k < 0 || k > 1) continue;
      const center = bn.pos === "center";
      const appear = clamp(k / 0.18, 0, 1);
      const scale = k < 0.18 ? lerp(0.55, 1.06, easeOutBack(appear)) : k < 0.3 ? lerp(1.06, 1, (k - 0.18) / 0.12) : 1;
      const fadeFrom = center ? 0.75 : 0.6;
      const a = k < fadeFrom ? 1 : 1 - (k - fadeFrom) / (1 - fadeFrom);
      const size = center ? clamp(b.w * 0.13, 30, 84) : L.bannerSize;
      const y = center ? b.y + b.h * 0.45 : L.bannerY - (bn.sub ? size * 0.2 : 0) - easeOutCubic(k) * size * 0.25;
      c.save();
      c.globalAlpha = clamp(a, 0, 1);
      c.translate(b.x + b.w / 2, y);
      c.scale(scale, scale);
      if (bn.ribbon) {
        const rh = size * (bn.sub ? 1.9 : 1.45);
        const rg = c.createLinearGradient(-b.w / 2, 0, b.w / 2, 0);
        rg.addColorStop(0, "rgba(20,6,14,0)");
        rg.addColorStop(0.2, "rgba(20,6,14,0.72)");
        rg.addColorStop(0.8, "rgba(20,6,14,0.72)");
        rg.addColorStop(1, "rgba(20,6,14,0)");
        c.fillStyle = rg;
        c.fillRect(-b.w / 2, -rh / 2, b.w, rh);
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      const g = c.createLinearGradient(0, -size / 2, 0, size / 2);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, bn.color);
      g.addColorStop(1, bn.color);
      this.outlinedText(c, bn.text, 0, 0, size, g);
      if (bn.sub) {
        c.font = this.font(size * 0.42);
        c.lineWidth = Math.max(2, size * 0.08);
        c.strokeStyle = "rgba(30,6,18,0.9)";
        c.strokeText(bn.sub, 0, size * 0.72);
        c.fillStyle = C.cream;
        c.fillText(bn.sub, 0, size * 0.72);
      }
      c.restore();
    }
  }

  private drawCountdown(c: CanvasRenderingContext2D, L: Layout): void {
    if (this.phase !== "countdown") return;
    const stepLen = this.countdownKind === "start" ? COUNTDOWN_STEP : RESUME_STEP;
    const k = this.fx - this.phaseAt;
    const n = Math.floor(k / stepLen);
    if (n > 2) return;
    const u = (k - n * stepLen) / stepLen;
    const b = L.board;
    const size = clamp(b.w * 0.32, 60, 200);
    c.save();
    c.fillStyle = "rgba(12,4,9,0.35)";
    rrect(c, b.x, b.y, b.w, b.h, clamp(b.w * 0.045, 14, 30));
    c.fill();
    c.translate(b.x + b.w / 2, b.y + b.h / 2);
    const s = lerp(1.5, 0.9, easeOutCubic(u));
    c.scale(s, s);
    c.globalAlpha = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const g = c.createLinearGradient(0, -size / 2, 0, size / 2);
    g.addColorStop(0, "#fffbe6");
    g.addColorStop(0.5, C.goldBright);
    g.addColorStop(1, "#e09a1a");
    this.outlinedText(c, `${3 - n}`, 0, 0, size, g);
    if (this.countdownKind === "resume") {
      c.font = this.font(size * 0.16);
      c.fillStyle = C.cream;
      c.fillText("다시 시작!", 0, size * 0.62);
    }
    c.restore();
  }

  private drawUrgent(c: CanvasRenderingContext2D): void {
    if (this.phase !== "playing" || this.timeLeft > 5) return;
    const a = 0.1 + 0.1 * (0.5 + 0.5 * Math.sin(this.real * 12.5));
    const g = c.createRadialGradient(this.W / 2, this.H / 2, Math.min(this.W, this.H) * 0.4, this.W / 2, this.H / 2, Math.max(this.W, this.H) * 0.75);
    g.addColorStop(0, "rgba(255,40,60,0)");
    g.addColorStop(1, `rgba(255,40,60,${a.toFixed(3)})`);
    c.fillStyle = g;
    c.fillRect(0, 0, this.W, this.H);
  }

  /* ------------------------------------------------------------------ */
  /* 정리                                                                */
  /* ------------------------------------------------------------------ */

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.stopResultAnim();
    this.timeouts.forEach((id) => window.clearTimeout(id));
    this.timeouts.clear();
    for (const d of this.disposers.splice(0)) {
      try {
        d();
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
    this.images.clear();
  }

  debugApi(): PangDuckjiDebug {
    return {
      phase: () => this.phase,
      state: () => ({
        score: this.score,
        combo: this.combo,
        timeLeft: this.timeLeft,
        feverLeft: this.feverLeft,
        holes: this.holes.map((h) => ({ kind: h.mob ? h.mob.kind : null, name: h.mob ? h.mob.name : null, stage: h.stage })),
      }),
      whack: (i: number) => {
        const L = this.layout;
        const r = L?.cells[i];
        if (!L || !r) return;
        const x = r.x + L.geom.cx;
        const y = r.y + L.geom.cy - L.geom.spriteH * 0.42;
        this.swing(x, y);
        this.whack(i, x, y);
      },
      fps: () => Math.round(this.fpsEma),
      quality: () => ({
        dpr: this.dpr,
        particles: this.particleScale(),
        hd: this.hd,
        level: this.autoLevel,
        drawMs: Math.round(this.drawEma * 100) / 100,
      }),
      setTimeLeft: (s: number) => {
        this.timeLeft = s;
      },
      cells: () => (this.layout ? this.layout.cells.map((r) => ({ ...r })) : []),
      layout: () => (this.layout ? this.layout.mode : "none"),
    };
  }
}

/* =============================== 마운트 =============================== */

/**
 * 호스트 요소 안에 게임을 만든다. 반환된 handle.destroy() 로 모두 정리.
 * SSR 환경에서는 호출하지 마세요 (React 래퍼는 useEffect 안에서 호출합니다).
 */
export function mountPangDuckji(host: HTMLElement, options: PangDuckjiOptions = {}): PangDuckjiHandle {
  const game = new PangDuckjiGame(host, options);
  return {
    start: () => game.start(),
    pause: () => game.pause(),
    resume: () => game.resume(),
    destroy: () => game.destroy(),
    debug: game.debugApi(),
  };
}
