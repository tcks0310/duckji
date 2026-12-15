/**
 * 덕구리(DUCKGURI) v2 — 게임 엔진
 *
 * React/Next 와 분리된 순수 TypeScript. `mountDuckguri(host, options)` 로 붙이면
 * 캔버스 · HUD · 타이틀/메뉴 · 터치 버튼까지 host(.duckguri-root) 안에 모두 만든다.
 *
 * ▸ 게임 규칙(이동 · 사다리 · 점프 · 충돌 · 점수 · 콤보 · 복주머니 · 시간 · 목숨 · 스테이지 순회)은
 *   v1 engine.ts 의 코드를 그대로 옮겼다. 스테이지 · 점수는 v1 과 같고,
 *   v2.1 에서 물리(점프 · 판정)와 적/함정 수치만 gameData.ts 의 PW · PH · JUMPV · BALANCE 로 조정했다.
 * ▸ v2 에서 바뀐 것은 화면(반응형 레이아웃 · HiDPI 그래픽 · HUD · 메뉴)과 입력 편의
 *   (점프 선입력 6프레임, 일시정지 후 3·2·1 카운트다운, 자동 일시정지, 슬라이드 십자키)뿐이다.
 * ▸ v2.2 — 다른 고전 게임과 겹치던 요소를 덕구리만의 규칙으로 바꿨다.
 *   · 복주머니: 뱀이 나오던 "꽝" 을 없애고 보너스 점수 · 멈춤 방울(클로우 5초 잠듦) · 과일 자석 중 하나
 *   · 압정 → 사원 화로: 일정한 박자로 꺼짐 → 깜빡 경고 → 활활 타오름 (타오를 때만 위험)
 * ▸ window / document / localStorage / AudioContext 는 mount 이후(클라이언트)에서만 만진다.
 */

import {
  BALANCE,
  CH,
  CLIMB,
  CW,
  DEFAULT_ASSET_BASE_PATH,
  DUCK_IMAGES,
  FRUIT_VALUE,
  GRAV,
  HISCORE_KEY,
  JUMPV,
  PH,
  POUCH_BONUS_VALUES,
  PW,
  ROWY,
  STAGES,
  T,
  WALK,
} from './gameData';
import {
  LANTERNS,
  TAU,
  buildScene,
  clamp,
  drawClowFallback,
  drawDuckFallback,
  drawFruitArt,
  drawLantern,
  drawBellArt,
  drawBrazierFlame,
  drawMagnetArt,
  drawPouchArt,
  iconDataUrl,
  lerp,
  lighten,
  makeGlow,
  makeLayer,
  paletteFor,
  rgba,
  rrect,
  scaleImage,
  starPath,
  tintSilhouette,
  type IconKind,
} from './render';
import { createSoundEngine, type SoundEngine } from './sound';
import type {
  DuckguriCharacter,
  DuckguriDebugApi,
  DuckguriDebugState,
  DuckguriGameApi,
  DuckguriHud,
  DuckguriMountOptions,
  DuckguriSettings,
  FruitKind,
  GameMode,
  GameOverPayload,
  InputKey,
  Ladder,
  Particle,
  PlayerState,
  RuntimeStage,
  ScorePopup,
  StageChangePayload,
  StageClearPayload,
} from './types';
import { ICON, ROOT_HTML } from './ui';

/* =============================== 상수 =============================== */

const KEYMAP: Record<string, InputKey | undefined> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  Space: 'jump',
};

const STEP_MS = 1000 / 60;
/** v2: 착지 직전 점프 선입력 허용 프레임 */
const JUMP_BUFFER = 6;
/** v2: 일시정지 해제 카운트다운 (3·2·1, 프레임) */
const RESUME_FRAMES = 72;
const START_X = 48;
const START_Y = ROWY[14] ?? 448;
/** 그림 크기 (논리 px) — 충돌 판정(PW×PH, 적 26×26)은 v1 그대로 */
const DUCK_DRAW_H = 36;
const CLOW_DRAW_H = 30;

const SETTINGS_KEY = 'duckji_duckguri_settings_v2';
const DEFAULT_SETTINGS: DuckguriSettings = { bgm: true, sfx: true, vibration: true, shake: true, graphics: 'auto', swap: false, crt: false };

const FONT_PIXEL = '"Press Start 2P", "Galmuri11", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const FONT_DISPLAY = '"Jua", "Do Hyeon", "Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

const C = {
  gold: '#f6c445',
  goldHi: '#ffe9a3',
  goldDim: '#b68421',
  cream: '#fff6e0',
  muted: '#c7a9d6',
  plum: '#1b0a26',
  danger: '#ff5d6c',
  ok: '#5be095',
};

const CHAR_ORDER: DuckguriCharacter[] = ['duckji', 'ducksoon'];

type Rect = { x: number; y: number; w: number; h: number };
type Insets = { t: number; r: number; b: number; l: number };
type HudBlock = 'score' | 'hi' | 'stage' | 'lives' | 'time' | 'collect' | 'combo' | 'char' | 'legend' | 'route';
type ScreenName = 'loading' | 'title' | 'pause' | 'over' | null;
type ModalName = 'howto' | 'settings';

interface Layout {
  W: number;
  H: number;
  mode: 'portrait' | 'landscape' | 'desktop' | 'compact';
  s: number;
  field: Rect;
  pad: number;
  ins: Insets;
  panels: Rect[];
  blocks: Partial<Record<HudBlock, Rect>>;
  hint: Rect | null;
  hintText: string;
  btn: { top: number; right: number; size: number };
  ctl: { pad: Rect; jump: Rect } | null;
  /** 위쪽 가로 HUD (세로 화면) — 블록을 한 줄짜리 모양으로 그린다 */
  inline: boolean;
}

interface GameState {
  mode: GameMode;
  char: DuckguriCharacter;
  stageIdx: number;
  score: number;
  hi: number;
  lives: number;
  timeLeft: number;
  timeMax: number;
  combo: number;
  comboT: number;
  introT: number;
  clearT: number;
  dieT: number;
  shake: number;
  lastTickSec: number;
  frames: number;
  newHighScore: boolean;
  clearedStages: number;
  muted: boolean;
  bannerMain: string;
  bannerSub: string;
  bannerVisible: boolean;
  bannerTimer: number;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  max: number;
  life: number;
  color: string;
}

/** pad: 외곽선 때문에 늘어난 여백 (기기 px) */
type SpriteSet = { img: HTMLCanvasElement; white: HTMLCanvasElement; pad: number };

const overlap = (
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const fmt = (n: number): string => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const pad2 = (n: number): string => String(n).padStart(2, '0');
const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function readSettings(): DuckguriSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const v = JSON.parse(raw) as Partial<DuckguriSettings>;
    const b = (x: unknown, d: boolean): boolean => (typeof x === 'boolean' ? x : d);
    return {
      bgm: b(v.bgm, true),
      sfx: b(v.sfx, true),
      vibration: b(v.vibration, true),
      shake: b(v.shake, true),
      swap: b(v.swap, false),
      crt: b(v.crt, false),
      graphics: v.graphics === 'high' || v.graphics === 'low' || v.graphics === 'auto' ? v.graphics : 'auto',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/* =============================== 엔진 =============================== */

export class DuckguriEngine implements DuckguriGameApi {
  private readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly probe: HTMLElement;
  private readonly sound: SoundEngine;
  private readonly opts: DuckguriMountOptions;
  private readonly base: string;
  private readonly addedClasses: string[] = [];
  private cb: Pick<DuckguriMountOptions, 'onHud' | 'onScoreChange' | 'onStageClear' | 'onGameOver' | 'onStageChange'>;
  private settings: DuckguriSettings;

  /* ---- v1 게임 상태 ---- */
  private G: GameState;
  private player: PlayerState;
  private cur: RuntimeStage | null = null;
  private particles: Particle[] = [];
  private popups: ScorePopup[] = [];
  private keys: Record<InputKey, boolean> = { up: false, down: false, left: false, right: false, jump: false };
  private jumpEdge = false;

  /* ---- v2 입력 ---- */
  private jumpBuf = 0;
  private padPointer: number | null = null;
  private padDir: InputKey | null = null;
  private jumpPointers = new Set<number>();
  private touchSeen = false;

  /* ---- 루프 ---- */
  private raf = 0;
  private prev = 0;
  private acc = 0;
  private real = 0;
  private running = false;
  private destroyed = false;
  private ready = false;

  /* ---- HUD 스냅샷 (getHud / onHud) ---- */
  private hudKey = '';
  private hudTimePct = -1;
  private hudEmitFrame = -99;

  /* ---- 흐름 (v2) ---- */
  private introKind: 'stage' | 'resume' = 'stage';
  private modal: ModalName | null = null;
  private modalPausedGame = false;
  private screen: ScreenName = 'loading';
  private uiMode = '';
  private overAt = -1;
  private overShown = false;
  private goT = 0;
  private stats = { fruits: 0, pouches: 0 };
  /** v2.2: 스테이지 안에서만 흐르는 프레임 (화로 박자) · 멈춤 방울 / 과일 자석 남은 프레임 */
  private stageFrames = 0;
  private bellT = 0;
  private magnetT = 0;
  private forcePouch: 'bell' | 'magnet' | 'bonus' | null = null;

  /* ---- 레이아웃 / 렌더 ---- */
  private layout: Layout | null = null;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private needsLayout = true;
  private layoutKey = '';
  private lastLayoutAt = -1;
  private chrome: HTMLCanvasElement | null = null;
  private chromeKey = '';
  /** 정적 배경을 캔버스에 통째로 그렸는지 (그 뒤로는 게임 화면 + HUD 칸만 다시 그린다) */
  private chromeDrawn = false;
  private scene: HTMLCanvasElement | null = null;
  private sceneKey = '';
  private sprites = new Map<string, SpriteSet>();
  /** HUD 칸별 캐시 — 값이 바뀔 때만 다시 그린다 (캔버스 글꼴 전환 비용 절약) */
  private hudCache = new Map<HudBlock, { key: string; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }>();
  private iconCache = new Map<string, HTMLCanvasElement>();
  private glows = new Map<string, HTMLCanvasElement>();
  private images = new Map<string, HTMLImageElement>();
  private imageUrl = new Map<string, string>();
  private webpOk = true;
  private imagesVersion = 0;
  private fontsVersion = 0;
  private pixelFontOk = false;
  private displayFontOk = false;
  /** 캔버스 글꼴 — CSS 변수 --dg-font-pixel / --dg-font-display 를 따른다 (next/font 로 이름이 바뀌어도 동작) */
  private fontPixel = FONT_PIXEL;
  private fontDisplay = FONT_DISPLAY;

  /* ---- 이펙트 (그림 전용) ---- */
  private rings: Ring[] = [];
  private displayScore = 0;
  private flashA = 0;
  private flashColor = '255,80,90';
  private landFx = 0;
  private deathFx: { x: number; y: number; t: number; face: number } | null = null;
  private respawnT = 0;
  private koFx: { x: number; y: number; t: number; face: number } | null = null;
  private livesLostAt = -99;
  private lastLives = 3;
  private shakeX = 0;
  private shakeY = 0;

  /* ---- 품질 ---- */
  private autoLevel = 0;
  private drawEma = 4;
  private frameEma = 16.7;
  private lastDowngrade = 0;
  private reducedMotion = false;

  /* ---- 정리 ---- */
  private disposers: Array<() => void> = [];
  private timeouts = new Set<number>();
  private debugInstalled = false;

  constructor(host: HTMLElement, options: DuckguriMountOptions = {}) {
    this.opts = options;
    this.root = host;
    this.base = (options.assetBasePath || DEFAULT_ASSET_BASE_PATH).replace(/\/+$/, '');
    this.cb = {
      onHud: options.onHud,
      onScoreChange: options.onScoreChange,
      onStageClear: options.onStageClear,
      onGameOver: options.onGameOver,
      onStageChange: options.onStageChange,
    };
    this.settings = readSettings();
    this.sound = createSoundEngine();
    this.applySound();

    const hi = Math.max(options.initialHighScore ?? 0, this.readHi());
    this.G = {
      mode: 'attract',
      char: options.initialCharacter === 'ducksoon' ? 'ducksoon' : 'duckji',
      stageIdx: 0,
      score: 0,
      hi,
      lives: 3,
      timeLeft: 0,
      timeMax: 0,
      combo: 0,
      comboT: 0,
      introT: 0,
      clearT: 0,
      dieT: 0,
      shake: 0,
      lastTickSec: -1,
      frames: 0,
      newHighScore: false,
      clearedStages: 0,
      muted: !(this.settings.bgm || this.settings.sfx),
      bannerMain: '',
      bannerSub: '',
      bannerVisible: false,
      bannerTimer: 0,
    };
    this.player = {
      x: START_X,
      y: START_Y,
      vx: 0,
      vy: 0,
      climbing: false,
      ladder: null,
      onGround: true,
      facing: 1,
      invT: 0,
      animT: 0,
      coyote: 0,
      jumpHeld: false,
      dead: false,
    };

    /* DOM */
    for (const cls of ['duckguri-root', options.overlayMode === 'container' ? 'dg-overlay-container' : 'dg-overlay-viewport']) {
      if (!host.classList.contains(cls)) {
        host.classList.add(cls);
        this.addedClasses.push(cls);
      }
    }
    host.innerHTML = ROOT_HTML;
    if (!host.hasAttribute('tabindex')) host.tabIndex = -1;
    const canvas = host.querySelector<HTMLCanvasElement>('.dg-canvas');
    const probe = host.querySelector<HTMLElement>('.dg-probe');
    if (!canvas || !probe) throw new Error('duckguri: DOM build failed');
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('duckguri: 2D canvas is not available');
    this.canvas = canvas;
    this.ctx = ctx;
    this.probe = probe;

    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.touchSeen = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

    this.loadStage(0);
    this.G.mode = 'attract';
    this.lastLives = this.G.lives;

    this.bindEvents();
    this.syncSettingsUi();
    this.syncCharUi();
    this.bind('hi', fmt(this.G.hi));
    if (options.debug) this.installDebug();
    this.running = true;
    this.prev = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    void this.loadAssets();
  }

  /* ================================================================ *
   * 공개 API (v1 과 동일)
   * ================================================================ */

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.running = false;
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    for (const d of this.disposers) d();
    this.disposers = [];
    for (const id of this.timeouts) window.clearTimeout(id);
    this.timeouts.clear();
    this.sound.stopMusic();
    this.sound.dispose();
    this.removeDebug();
    this.root.innerHTML = '';
    for (const cls of this.addedClasses) this.root.classList.remove(cls);
    for (const a of ['data-mode', 'data-layout', 'data-touch', 'data-ui-screen', 'data-swap']) this.root.removeAttribute(a);
    for (const v of ['--dg-it', '--dg-ir', '--dg-ib', '--dg-il', '--dg-pad', '--dg-btn-top', '--dg-btn-right', '--dg-btn-size']) this.root.style.removeProperty(v);
    this.sprites.clear();
    this.iconCache.clear();
    this.glows.clear();
    this.chrome = null;
    this.scene = null;
  }

  /** 콜백 교체 (React 래퍼가 최신 props 를 넘길 때) */
  updateCallbacks(cb: Partial<DuckguriEngine['cb']>): void {
    this.cb = { ...this.cb, ...cb };
  }

  setCharacter(character: DuckguriCharacter): void {
    if (character !== 'duckji' && character !== 'ducksoon') return;
    if (this.G.char === character) return;
    this.G.char = character;
    this.sound.unlock();
    this.sound.fruit();
    this.syncCharUi();
    this.chromeKey = '';
    this.emitHud(true);
  }

  start(): void {
    this.startGame();
  }

  restart(): void {
    this.startGame();
  }

  toAttract(): void {
    this.G.mode = 'attract';
    this.sound.stopMusic();
    this.G.hi = Math.max(this.G.hi, this.readHi());
    this.loadStage(0);
    this.G.mode = 'attract';
    this.clearBanner();
    this.koFx = null;
    this.deathFx = null;
    this.closeModalSilently();
    this.releaseInputs();
    this.bind('hi', fmt(this.G.hi));
    this.emitHud(true);
    this.syncUi();
  }

  pause(): void {
    if (this.G.mode !== 'play' && this.G.mode !== 'intro') return;
    this.G.mode = 'pause';
    this.introKind = 'stage';
    this.sound.stopMusic();
    this.releaseInputs();
    this.bind('pauseStage', this.stageLabel());
    this.bind('pauseScore', fmt(this.G.score));
    this.bind('pauseLives', String(this.G.lives));
    this.emitHud(true);
    this.syncUi();
  }

  resume(): void {
    if (this.G.mode !== 'pause') return;
    this.closeModalSilently();
    /* v2: 바로 시작하지 않고 3·2·1 카운트다운 후 재개 */
    this.G.mode = 'intro';
    this.introKind = 'resume';
    this.G.introT = this.reducedMotion ? 30 : RESUME_FRAMES;
    this.sound.startMusic();
    this.sound.count(false);
    this.emitHud(true);
    this.syncUi();
  }

  togglePause(): void {
    if (this.G.mode === 'play' || this.G.mode === 'intro') this.pause();
    else if (this.G.mode === 'pause') this.resume();
  }

  setMuted(muted: boolean): void {
    this.settings.bgm = !muted;
    this.settings.sfx = !muted;
    this.applySound();
    this.saveSettings();
    this.syncSettingsUi();
    if (!muted) this.sound.unlock();
    this.emitHud(true);
  }

  toggleMute(): void {
    this.setMuted(!this.G.muted);
  }

  syncHighScore(highScore?: number): void {
    if (highScore === undefined) return;
    if (highScore > this.G.hi) {
      this.G.hi = highScore;
      this.bind('hi', fmt(this.G.hi));
      this.emitHud(true);
    }
  }

  setKey(key: InputKey, down: boolean): void {
    if (key === 'jump') {
      if (down && !this.keys.jump) this.jumpEdge = true;
      this.keys.jump = down;
    } else {
      this.keys[key] = down;
    }
    if (down) this.sound.unlock();
  }

  unlockAudio(): void {
    this.sound.unlock();
  }

  getHud(): DuckguriHud {
    return this.buildHud();
  }

  get character(): DuckguriCharacter {
    return this.G.char;
  }

  get mode(): GameMode {
    return this.G.mode;
  }

  /* ================================================================ *
   * HUD 스냅샷 (v1)
   * ================================================================ */

  private buildHud(): DuckguriHud {
    const cur = this.cur;
    let fruitsLeft = 0;
    let potsLeft = 0;
    if (cur) {
      for (const it of cur.items) if (!it.taken) fruitsLeft++;
      for (const p of cur.pots) if (!p.broken) potsLeft++;
    }
    const timePct = this.G.timeMax > 0 ? Math.max(0, Math.min(100, (this.G.timeLeft / this.G.timeMax) * 100)) : 100;
    return {
      mode: this.G.mode,
      character: this.G.char,
      score: this.G.score,
      highScore: this.G.hi,
      stage: this.G.stageIdx + 1,
      stageName: cur ? cur.name : (STAGES[0]?.name ?? ''),
      loop: Math.floor(this.G.stageIdx / STAGES.length) + 1,
      lives: this.G.lives,
      timeSec: Math.max(0, Math.ceil(this.G.timeLeft / 60)),
      timePct,
      fruitsLeft,
      potsLeft,
      muted: this.G.muted,
      newHighScore: this.G.newHighScore,
      banner: { main: this.G.bannerMain, sub: this.G.bannerSub, visible: this.G.bannerVisible },
    };
  }

  private emitHud(force = false): void {
    const hud = this.buildHud();
    const key = [
      hud.mode, hud.character, hud.score, hud.highScore, hud.stage, hud.stageName, hud.loop,
      hud.lives, hud.timeSec, hud.fruitsLeft, hud.potsLeft, hud.muted, hud.newHighScore,
      hud.banner.main, hud.banner.sub, hud.banner.visible,
    ].join('|');
    const timeMoved = Math.abs(hud.timePct - this.hudTimePct) >= 0.8;
    const due = this.G.frames - this.hudEmitFrame >= 6;
    if (!force && key === this.hudKey && !(timeMoved && due)) return;
    this.hudKey = key;
    this.hudTimePct = hud.timePct;
    this.hudEmitFrame = this.G.frames;
    this.cb.onHud?.(hud);
  }

  private showBanner(main: string, sub: string): void {
    this.G.bannerMain = main;
    this.G.bannerSub = sub;
    this.G.bannerVisible = true;
    this.G.bannerTimer = 110;
    this.announce(sub ? `${main} ${sub}` : main);
    this.emitHud(true);
  }

  private clearBanner(): void {
    this.G.bannerVisible = false;
    this.G.bannerTimer = 0;
    this.emitHud(true);
  }

  /* ================================================================ *
   * 스테이지 (v1)
   * ================================================================ */

  private buildStage(idx: number): RuntimeStage {
    const data = STAGES[idx % STAGES.length] ?? STAGES[0];
    if (!data) throw new Error('duckguri: no stage data');
    const loop = Math.floor(idx / STAGES.length);
    const st: RuntimeStage = {
      name: data.name,
      time: data.time,
      loop,
      plats: [],
      ladders: [],
      items: [],
      pots: [],
      braziers: [],
      clows: [],
      seed: 1000 + idx * 7,
    };
    const rowY = (r: number): number => ROWY[r] ?? 0;
    for (const [row, segs] of data.floors) {
      for (const [a, b] of segs) {
        st.plats.push({ x: a * T, y: rowY(row), w: (b - a + 1) * T, h: 12, row });
      }
    }
    for (const [c, rt, rb] of data.ladders) {
      st.ladders.push({ x: c * T + T / 2, c, top: rowY(rt), bot: rowY(rb), rt, rb });
    }
    for (const f of data.fruits) {
      st.items.push({ kind: f.kind, x: f.c * T + T / 2, row: f.r, y: rowY(f.r), taken: false, phase: Math.random() * 6.28 });
    }
    for (const p of data.pots) {
      st.pots.push({ x: p.c * T + T / 2, row: p.r, y: rowY(p.r), broken: false, phase: Math.random() * 6.28 });
    }
    data.braziers.forEach((s, i) => {
      st.braziers.push({ x: s.c * T + T / 2, row: s.r, y: rowY(s.r), offset: i * 61 + idx * 17 });
    });
    const cs = BALANCE.clowSpeed;
    const spd = cs.base + loop * cs.perLoop + this.G.stageIdx * cs.perStage;
    for (const c of data.clows) {
      st.clows.push({
        x: c.c * T + T / 2,
        row: c.r,
        y: rowY(c.r),
        dir: Math.random() < 0.5 ? -1 : 1,
        a: c.a * T + T / 2,
        b: c.b * T + T / 2,
        speed: spd,
        phase: Math.random() * 6.28,
      });
    }
    return st;
  }

  private loadStage(idx: number): void {
    const st = this.buildStage(idx);
    this.cur = st;
    this.stageFrames = 0;
    this.bellT = 0;
    this.magnetT = 0;
    this.G.stageIdx = idx;
    this.G.timeMax = st.time * 60;
    this.G.timeLeft = this.G.timeMax;
    this.G.lastTickSec = -1;
    this.player.x = START_X;
    this.player.y = START_Y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.climbing = false;
    this.player.ladder = null;
    this.player.onGround = true;
    this.player.invT = 0;
    this.player.facing = 1;
    this.player.dead = false;
    this.particles = [];
    this.popups = [];
    /* v2: 그림 캐시만 다시 */
    this.player.prevX = START_X;
    this.player.prevY = START_Y;
    this.rings = [];
    this.jumpBuf = 0;
    this.sceneKey = '';
    this.chromeKey = '';
    this.emitHud(true);
  }

  /** v2: 메뉴에 쓰는 'STAGE 02 · 금빛 회랑' (순회 중이면 LOOP 표시) */
  private stageLabel(): string {
    const loop = Math.floor(this.G.stageIdx / STAGES.length) + 1;
    return `STAGE ${pad2(this.localStage())}${loop > 1 ? ` (LOOP ${loop})` : ''} · ${this.cur ? this.cur.name : ''}`;
  }

  /** 1~4 스테이지 번호 (순회해도 1부터 다시) */
  private localStage(idx: number = this.G.stageIdx): number {
    return (idx % STAGES.length) + 1;
  }

  /** 1부터 시작하는 총 진행 스테이지 (순회 포함) */
  private totalStage(idx: number = this.G.stageIdx): number {
    return idx + 1;
  }

  private itemsLeft(): number {
    const cur = this.cur;
    if (!cur) return 0;
    let n = 0;
    for (const it of cur.items) if (!it.taken) n++;
    for (const p of cur.pots) if (!p.broken) n++;
    return n;
  }

  /* ================================================================ *
   * 플레이어 (v1)
   * ================================================================ */

  private playerBox(): { x: number; y: number; w: number; h: number } {
    return { x: this.player.x - PW / 2, y: this.player.y - PH, w: PW, h: PH };
  }

  private laddersAt(x: number): Ladder[] {
    const cur = this.cur;
    if (!cur) return [];
    const out: Ladder[] = [];
    for (const L of cur.ladders) if (Math.abs(x - L.x) <= 13) out.push(L);
    return out;
  }

  private tryGrabLadder(): void {
    const p = this.player;
    if (p.climbing) return;
    const ls = this.laddersAt(p.x);
    if (!ls.length) return;
    if (this.keys.up) {
      const L = ls.find((l) => p.y > l.top + 2 && p.y <= l.bot + 2);
      if (L) {
        p.climbing = true;
        p.ladder = L;
        p.vy = 0;
        p.x = L.x;
        p.onGround = false;
        this.sound.tick();
      }
    } else if (this.keys.down) {
      const L = ls.find((l) => Math.abs(p.y - l.top) < 4);
      if (L) {
        p.climbing = true;
        p.ladder = L;
        p.vy = 0;
        p.x = L.x;
        p.onGround = false;
        this.sound.tick();
      }
    }
  }

  private moveX(dx: number): void {
    const p = this.player;
    const cur = this.cur;
    if (!cur) return;
    p.x += dx;
    const b = this.playerBox();
    for (const pl of cur.plats) {
      if (!overlap(b, pl)) continue;
      if (dx > 0) p.x = pl.x - PW / 2;
      else if (dx < 0) p.x = pl.x + pl.w + PW / 2;
      b.x = p.x - PW / 2;
    }
    p.x = clamp(p.x, PW / 2, CW - PW / 2);
  }

  private moveY(dy: number): void {
    const p = this.player;
    const cur = this.cur;
    if (!cur) return;
    p.y += dy;
    const b = this.playerBox();
    let grounded = false;
    for (const pl of cur.plats) {
      if (!overlap(b, pl)) continue;
      if (dy > 0) {
        p.y = pl.y;
        p.vy = 0;
        grounded = true;
        b.y = p.y - PH;
      } else if (dy < 0) {
        p.y = pl.y + pl.h + PH;
        p.vy = 0;
        b.y = p.y - PH;
      }
    }
    if (grounded) {
      if (!p.onGround && dy > 0.6) {
        this.sound.land();
        this.landFx = clamp(dy / 9, 0.35, 1); // v2: 착지 찌그러짐(그림)
      }
      p.onGround = true;
    } else {
      p.onGround = false;
    }
  }

  private updatePlayer(): void {
    const p = this.player;
    const cur = this.cur;
    if (!cur) return;
    if (p.invT > 0) p.invT--;
    p.animT++;

    /* v2: 점프 선입력 — 누른 순간부터 JUMP_BUFFER 프레임 안에 뛸 수 있게 되면 뛴다 */
    if (this.jumpEdge) this.jumpBuf = JUMP_BUFFER;
    this.jumpEdge = false;
    if (this.jumpBuf > 0) {
      if (p.climbing) {
        p.climbing = false;
        p.ladder = null;
        p.vy = JUMPV * 0.86;
        p.onGround = false;
        this.sound.jump();
        this.jumpBuf = 0;
      } else if (p.onGround || p.coyote > 0) {
        p.vy = JUMPV;
        p.onGround = false;
        p.coyote = 0;
        this.sound.jump();
        this.jumpBuf = 0;
        this.dust(p.x, p.y, 5);
      } else {
        this.jumpBuf--;
      }
    }

    if (!p.climbing) this.tryGrabLadder();

    if (p.climbing && p.ladder) {
      const L = p.ladder;
      p.vx = 0;
      p.vy = 0;
      if (this.keys.up) p.y -= CLIMB;
      if (this.keys.down) p.y += CLIMB;
      p.x += (L.x - p.x) * 0.35;
      if (this.keys.left || this.keys.right) {
        p.climbing = false;
        p.ladder = null;
        p.vx = (this.keys.left ? -1 : 1) * WALK * 0.6;
      }
      if (p.climbing && p.y <= L.top) {
        p.y = L.top;
        p.climbing = false;
        p.ladder = null;
        p.onGround = true;
      }
      if (p.climbing && p.y >= L.bot) {
        p.y = L.bot;
        p.climbing = false;
        p.ladder = null;
        p.onGround = true;
      }
      if (!p.climbing) {
        const b = this.playerBox();
        for (const pl of cur.plats) {
          if (overlap(b, pl) && Math.abs(p.y - pl.y) < 2) {
            p.y = pl.y;
            p.onGround = true;
          }
        }
      }
    } else {
      let vx = 0;
      if (this.keys.left) vx -= WALK;
      if (this.keys.right) vx += WALK;
      p.vx = vx;
      if (vx !== 0) p.facing = vx > 0 ? 1 : -1;
      p.vy = Math.min(p.vy + GRAV, 12);
      if (p.onGround) p.coyote = 6;
      else if (p.coyote > 0) p.coyote--;
      this.moveX(p.vx);
      this.moveY(p.vy);
    }

    if (p.y > CH + 30) {
      this.loseLife('fall');
      return;
    }

    const b = this.playerBox();
    for (const it of cur.items) {
      if (it.taken) continue;
      if (overlap(b, { x: it.x - 10, y: it.y - 20, w: 20, h: 20 })) {
        it.taken = true;
        this.collectFruit(it.kind, it.x, it.y);
      }
    }
    for (const pt of cur.pots) {
      if (pt.broken) continue;
      if (overlap(b, { x: pt.x - 11, y: pt.y - 26, w: 22, h: 26 })) {
        this.breakPouch(pt);
      }
    }
    if (p.invT <= 0) {
      const fb = BALANCE.flameBox;
      for (const br of cur.braziers) {
        if (this.brazierState(br) !== 'burn') continue;
        if (overlap(b, { x: br.x - fb.w / 2, y: br.y - fb.h, w: fb.w, h: fb.h })) {
          this.loseLife('fire');
          return;
        }
      }
    }
    /* v2.2: 멈춤 방울로 잠든 클로우는 닿아도 안전 */
    if (p.invT <= 0 && this.bellT <= 0) {
      const eb = BALANCE.clowBox;
      for (const e of cur.clows) {
        if (overlap(b, { x: e.x - eb.w / 2, y: e.y - eb.h, w: eb.w, h: eb.h })) {
          this.loseLife('enemy');
          return;
        }
      }
    }

    if (this.itemsLeft() === 0) this.stageClear();
  }

  /* ================================================================ *
   * 점수 / 아이템 (v1 + 그림 효과)
   * ================================================================ */

  private addScore(v: number): void {
    this.G.score += v;
    if (this.G.score > this.G.hi) this.G.hi = this.G.score;
    this.cb.onScoreChange?.(this.G.score, this.localStage());
    this.emitHud();
  }

  private collectFruit(kind: keyof typeof FRUIT_VALUE, x: number, y: number): void {
    this.G.comboT = 100;
    this.G.combo = Math.min(this.G.combo + 1, 9);
    const base = FRUIT_VALUE[kind] || 100;
    const bonus = (this.G.combo - 1) * 25;
    const gain = base + bonus;
    this.addScore(gain);
    this.popups.push({
      x,
      y: y - 18,
      text: '+' + gain + (this.G.combo > 1 ? '  x' + this.G.combo : ''),
      life: 52,
      max: 52,
      color: kind === 'egg' ? '#fffbe8' : '#ffe9a3',
    });
    this.burst(x, y - 14, kind === 'egg' ? 14 : 8, kind === 'egg' ? '#f8c944' : '#ff8a5c');
    this.sound.fruit(this.G.combo);
    if (this.G.combo >= 5) this.sound.coin();
    /* v2 */
    this.stats.fruits++;
    this.ring(x, y - 11, kind === 'egg' ? 30 : 20, kind === 'egg' ? '#ffe27a' : '#ffd0a0');
  }

  private breakPouch(pt: { x: number; y: number; row: number; broken: boolean }): void {
    const cur = this.cur;
    if (!cur) return;
    pt.broken = true;
    /* v2.2: 복주머니는 언제나 좋은 것 — 멈춤 방울 / 과일 자석 / 보너스 점수 */
    const PB = BALANCE.pouch;
    const roll = Math.random();
    const fruitsLeft = cur.items.some((it) => !it.taken);
    let kind: 'bell' | 'magnet' | 'bonus' = roll < PB.bell ? 'bell' : roll < PB.bell + PB.magnet ? 'magnet' : 'bonus';
    if (kind === 'bell' && cur.clows.length === 0) kind = 'bonus';
    if (kind === 'magnet' && !fruitsLeft) kind = 'bonus';
    if (this.forcePouch) {
      kind = this.forcePouch;
      this.forcePouch = null;
    }
    if (kind === 'bell') {
      this.bellT = PB.bellFrames;
      this.popups.push({ x: pt.x, y: pt.y - 30, text: '멈춤 방울! 쿨쿨', life: 64, max: 64, color: '#bfe8ff' });
      this.burst(pt.x, pt.y - 14, 16, '#9fdcff');
      this.sound.bell();
      this.flash('170,220,255', 0.22);
      this.ring(pt.x, pt.y - 13, 60, '#bfe8ff');
    } else if (kind === 'magnet') {
      this.magnetT = PB.magnetFrames;
      this.popups.push({ x: pt.x, y: pt.y - 30, text: '과일 자석!', life: 64, max: 64, color: '#ffb3c8' });
      this.burst(pt.x, pt.y - 14, 16, '#ff7aa0');
      this.sound.magnet();
      this.ring(pt.x, pt.y - 13, PB.magnetRadius * 0.6, '#ff9ab8');
    } else {
      const v = POUCH_BONUS_VALUES[Math.floor(Math.random() * POUCH_BONUS_VALUES.length)] ?? 300;
      this.addScore(v);
      this.popups.push({ x: pt.x, y: pt.y - 30, text: '+' + v, life: 56, max: 56, color: '#ffe9a3' });
      this.burst(pt.x, pt.y - 14, 16, '#f8c944');
      this.sound.pot();
      this.ring(pt.x, pt.y - 13, 30, '#ffe27a');
    }
    this.G.comboT = 100;
    this.G.combo = Math.min(this.G.combo + 1, 9);
    this.addScore(50);
    this.stats.pouches++;
  }

  private burst(x: number, y: number, n: number, color: string): void {
    const q = this.particleScale();
    const count = Math.max(2, Math.round(n * q));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.2832;
      const sp = 1 + Math.random() * 3;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1,
        life: 26 + Math.random() * 16,
        max: 42,
        color,
        size: 2 + Math.random() * 2,
      });
    }
  }

  /** v2: 발밑 먼지 (그림 전용) */
  private dust(x: number, y: number, n: number): void {
    const count = Math.round(n * this.particleScale());
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - 1,
        vx: (Math.random() - 0.5) * 1.6,
        vy: -Math.random() * 0.9,
        life: 14 + Math.random() * 10,
        max: 24,
        color: '#e8d6ff',
        size: 1.6 + Math.random() * 1.6,
      });
    }
  }

  private ring(x: number, y: number, max: number, color: string): void {
    if (this.settings.graphics === 'low') return;
    this.rings.push({ x, y, r: 3, max, life: 1, color });
  }

  /** v2.2: 화로 박자 — 꺼짐(idle) → 깜빡 경고(warn) → 활활(burn) */
  private brazierState(br: { offset: number }): 'idle' | 'warn' | 'burn' {
    const B = BALANCE.brazier;
    const loop = this.cur ? this.cur.loop : 0;
    const idle = Math.max(B.idleMin, B.idle + loop * B.idlePerLoop);
    const cyc = idle + B.warn + B.burn;
    const f = (this.stageFrames + br.offset) % cyc;
    return f < idle ? 'idle' : f < idle + B.warn ? 'warn' : 'burn';
  }

  /** v2.2: 불꽃이 오른 지 몇 프레임째인지 (그림용, 0~1) */
  private brazierBurn(br: { offset: number }): number {
    const B = BALANCE.brazier;
    const loop = this.cur ? this.cur.loop : 0;
    const idle = Math.max(B.idleMin, B.idle + loop * B.idlePerLoop);
    const cyc = idle + B.warn + B.burn;
    const f = (this.stageFrames + br.offset) % cyc;
    if (f < idle) return 0;
    if (f < idle + B.warn) return (f - idle) / B.warn;
    return (f - idle - B.warn) / B.burn;
  }

  /** v2.2: 멈춤 방울 · 과일 자석 */
  private updatePowerups(): void {
    const cur = this.cur;
    if (!cur) return;
    this.stageFrames++;
    if (this.bellT > 0) this.bellT--;
    if (this.magnetT > 0) {
      this.magnetT--;
      const px = this.player.x;
      const py = this.player.y - PH / 2;
      const R = BALANCE.pouch.magnetRadius;
      for (const it of cur.items) {
        if (it.taken) continue;
        const dx = px - it.x;
        const dy = py + 10 - it.y;
        const d = Math.hypot(dx, dy);
        if (d > R || d < 0.5) continue;
        const sp = Math.min(d, 2.5 + (1 - d / R) * 5);
        it.x += (dx / d) * sp;
        it.y += (dy / d) * sp;
        if (this.G.frames % 3 === 0) this.particles.push({ x: it.x, y: it.y - 11, vx: 0, vy: -0.3, life: 14, max: 14, color: '#ff9ab8', size: 1.6 });
      }
    }
    /* 화로가 타오르기 시작할 때 소리 (화면 안 · 효과음) */
    for (const br of cur.braziers) {
      if (this.brazierState(br) === 'burn' && this.brazierBurn(br) === 0) {
        this.sound.flare();
        this.burst(br.x, br.y - 12, 6, '#ffb347');
      }
    }
  }

  private updateEnemies(): void {
    const cur = this.cur;
    if (!cur) return;
    /* v2.2: 멈춤 방울이 울리는 동안 클로우는 그 자리에서 잠든다 */
    if (this.bellT > 0) return;
    for (const cw of cur.clows) {
      cw.x += cw.dir * cw.speed;
      if (cw.x < cw.a) {
        cw.x = cw.a;
        cw.dir = 1;
      }
      if (cw.x > cw.b) {
        cw.x = cw.b;
        cw.dir = -1;
      }
    }
  }

  private updateParticles(): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (!p) continue;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.18;
      p.vx *= 0.99;
      p.life--;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      if (!p) continue;
      p.y -= 0.45;
      p.life--;
      if (p.life <= 0) this.popups.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      if (!r) continue;
      r.life -= 0.06;
      r.r += (r.max - r.r) * 0.2;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
  }

  /* ================================================================ *
   * 생명 / 클리어 / 게임오버 (v1 + 그림 효과)
   * ================================================================ */

  private loseLife(reason: 'fall' | 'time' | 'fire' | 'enemy'): void {
    if (this.G.mode !== 'play') return;
    if (this.player.invT > 0 && reason !== 'fall') return;
    /* v2: 맞은 자리 기록 (그림) */
    const hitX = this.player.x;
    const hitY = Math.min(this.player.y, CH + 10);
    this.G.lives--;
    this.G.shake = 14;
    this.sound.hurt();
    this.vibrate(this.G.lives <= 0 ? [60, 40, 120] : 70);
    this.flash('255,70,90', 0.36);
    this.emitHud(true);
    if (this.G.lives <= 0) {
      this.koFx = { x: hitX, y: hitY, t: 0, face: this.player.facing };
      this.gameOver();
      return;
    }
    this.deathFx = { x: hitX, y: hitY, t: 0, face: this.player.facing };
    this.player.x = START_X;
    this.player.y = START_Y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.climbing = false;
    this.player.ladder = null;
    this.player.onGround = true;
    this.player.invT = BALANCE.invulnFrames;
    this.G.combo = 0;
    this.G.comboT = 0;
    this.showBanner(
      reason === 'fall' ? '추락!' : reason === 'time' ? 'TIME OVER!' : reason === 'fire' ? '앗 뜨거!' : 'MISS!',
      (reason === 'time' ? '남은 목숨 ' : '목숨 ') + this.G.lives + '개',
    );
    if (reason === 'time') this.G.timeLeft = this.G.timeMax * 0.75;
    this.burst(this.player.x, this.player.y - 20, 16, '#ff5a5a');
    /* v2 */
    this.player.prevX = this.player.x;
    this.player.prevY = this.player.y;
    this.respawnT = 1;
    this.jumpBuf = 0;
  }

  private stageClear(): void {
    if (this.G.mode !== 'play') return;
    this.G.mode = 'clear';
    this.G.clearT = 170;
    const sec = Math.ceil(this.G.timeLeft / 60);
    const bonus = sec * 10;
    this.addScore(bonus);
    this.G.clearedStages++;
    this.sound.clear();
    this.showBanner('STAGE CLEAR!', '남은 시간 ' + sec + '초 × 10 = +' + bonus);
    this.burst(CW / 2, CH / 2, 30, '#f8c944');
    for (let i = 0; i < 20; i++) {
      this.later(() => {
        if (!this.destroyed) this.burst(80 + Math.random() * (CW - 160), 120 + Math.random() * (CH - 220), 8, '#ffe9a3');
      }, i * 40);
    }
    const payload: StageClearPayload = {
      stage: this.localStage(),
      score: this.G.score,
      timeBonus: bonus,
      loop: Math.floor(this.G.stageIdx / STAGES.length) + 1,
      stageName: this.cur ? this.cur.name : (STAGES[0]?.name ?? ''),
      playFrames: this.G.frames,
    };
    this.cb.onStageClear?.(payload);
    this.emitHud(true);
    /* v2 */
    this.vibrate([30, 50, 30]);
    this.releaseInputs();
  }

  private gameOver(): void {
    this.G.mode = 'over';
    this.sound.stopMusic();
    this.sound.over();
    if (this.G.score > this.G.hi) this.G.hi = this.G.score;
    this.G.hi = Math.max(this.G.hi, this.readHi());
    this.G.newHighScore = this.G.score >= this.G.hi && this.G.score > 0;
    this.writeHi(this.G.hi);
    this.emitHud(true);
    const payload: GameOverPayload = {
      score: this.G.score,
      highScore: this.G.hi,
      stage: this.localStage(),
      loop: Math.floor(this.G.stageIdx / STAGES.length) + 1,
      stageTotal: this.totalStage(),
      character: this.G.char,
      isNewHighScore: this.G.newHighScore,
      clearedStages: this.G.clearedStages,
    };
    this.cb.onGameOver?.(payload);
    /* v2: KO 연출 뒤에 결과 패널 */
    this.overAt = this.real;
    this.overShown = false;
    this.releaseInputs();
    this.bind('overStage', this.stageLabel());
    this.bind('overScore', fmt(this.G.score));
    this.bind('rStage', String(this.totalStage()));
    this.bind('rCleared', String(this.G.clearedStages));
    this.bind('rFruits', String(this.stats.fruits));
    this.bind('rPouches', String(this.stats.pouches));
    this.bind('hi', fmt(this.G.hi));
    const nb = this.root.querySelector<HTMLElement>('[data-bind="overNew"]');
    if (nb) nb.hidden = !this.G.newHighScore;
    this.announce(`게임 오버. ${fmt(this.G.score)}점`);
  }

  private nextStage(): void {
    const idx = this.G.stageIdx + 1;
    this.G.mode = 'intro';
    this.introKind = 'stage';
    this.loadStage(idx);
    this.G.introT = 80;
    const loop = Math.floor(idx / STAGES.length) + 1;
    const num = (idx % STAGES.length) + 1;
    this.showBanner('STAGE ' + num + (loop > 1 ? ' · LOOP ' + loop : ''), this.cur ? this.cur.name : '');
    this.sound.startMusic();
    this.emitHud(true);
    const change: StageChangePayload = {
      stage: num,
      loop,
      name: this.cur ? this.cur.name : '',
    };
    this.cb.onStageChange?.(change);
  }

  private startGame(): void {
    if (!this.ready) return;
    this.sound.unlock();
    this.sound.start();
    this.G.score = 0;
    this.G.lives = 3;
    this.G.combo = 0;
    this.G.comboT = 0;
    this.G.newHighScore = false;
    this.G.clearedStages = 0;
    this.G.hi = Math.max(this.G.hi, this.readHi());
    this.loadStage(0);
    this.G.mode = 'intro';
    this.introKind = 'stage';
    this.G.introT = 80;
    this.showBanner('STAGE 1', this.cur ? this.cur.name : '');
    this.emitHud(true);
    this.sound.startMusic();
    this.cb.onStageChange?.({ stage: 1, loop: 1, name: this.cur ? this.cur.name : '' });
    /* v2 */
    this.stats = { fruits: 0, pouches: 0 };
    this.displayScore = 0;
    this.lastLives = 3;
    this.koFx = null;
    this.deathFx = null;
    this.overShown = false;
    this.closeModalSilently();
    this.releaseInputs();
    this.syncUi();
    try {
      this.root.focus({ preventScroll: true });
    } catch {
      /* 무시 */
    }
  }

  /* ================================================================ *
   * 최고점수 저장 (v1 과 같은 키)
   * ================================================================ */

  private get hiKey(): string {
    if (this.opts.persistHighScore === false) return '';
    return this.opts.userId ? `${HISCORE_KEY}::${this.opts.userId}` : HISCORE_KEY;
  }

  private readHi(): number {
    if (typeof window === 'undefined') return 0;
    const key = this.hiKey;
    if (!key) return 0;
    try {
      const v = window.localStorage.getItem(key);
      return v ? parseInt(v, 10) || 0 : 0;
    } catch {
      return 0;
    }
  }

  private writeHi(v: number): void {
    if (typeof window === 'undefined') return;
    const key = this.hiKey;
    if (!key) return;
    try {
      window.localStorage.setItem(key, String(v));
    } catch {
      /* 저장 불가(사생활 보호 모드 등) — 무시 */
    }
  }

  /* ================================================================ *
   * 입력
   * ================================================================ */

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
    const root = this.root;
    this.on(window, 'keydown', (e) => this.onKeyDown(e as KeyboardEvent), { passive: false });
    this.on(window, 'keyup', (e) => this.onKeyUp(e as KeyboardEvent), { passive: false });
    this.on(root, 'click', (e) => this.onUiClick(e as MouseEvent));
    this.on(root, 'pointerdown', (e) => {
      this.sound.unlock();
      if ((e as PointerEvent).pointerType === 'touch' && !this.touchSeen) {
        this.touchSeen = true;
        this.needsLayout = true;
        this.layoutKey = '';
      }
    }, { capture: true });
    this.on(this.canvas, 'contextmenu', (e) => e.preventDefault());
    this.on(root, 'gesturestart', (e) => e.preventDefault());

    const padEl = root.querySelector<HTMLElement>('[data-ctl="pad"]');
    if (padEl) {
      this.on(padEl, 'pointerdown', (e) => this.onPadDown(e as PointerEvent, padEl));
      this.on(padEl, 'pointermove', (e) => this.onPadMove(e as PointerEvent, padEl));
      this.on(padEl, 'pointerup', (e) => this.onPadUp(e as PointerEvent));
      this.on(padEl, 'pointercancel', (e) => this.onPadUp(e as PointerEvent));
      this.on(padEl, 'lostpointercapture', (e) => this.onPadUp(e as PointerEvent));
      this.on(padEl, 'contextmenu', (e) => e.preventDefault());
      this.on(padEl, 'touchstart', (e) => e.preventDefault(), { passive: false });
    }
    const jumpEl = root.querySelector<HTMLElement>('[data-ctl="jump"]');
    if (jumpEl) {
      this.on(jumpEl, 'pointerdown', (e) => this.onJumpDown(e as PointerEvent, jumpEl));
      this.on(jumpEl, 'pointerup', (e) => this.onJumpUp(e as PointerEvent, jumpEl));
      this.on(jumpEl, 'pointercancel', (e) => this.onJumpUp(e as PointerEvent, jumpEl));
      this.on(jumpEl, 'lostpointercapture', (e) => this.onJumpUp(e as PointerEvent, jumpEl));
      this.on(jumpEl, 'contextmenu', (e) => e.preventDefault());
      this.on(jumpEl, 'touchstart', (e) => e.preventDefault(), { passive: false });
    }

    this.on(document, 'visibilitychange', () => {
      if (document.hidden) {
        this.autoPause();
        this.sound.suspend();
      } else this.sound.resume();
    });
    this.on(window, 'blur', () => {
      this.releaseInputs();
      this.autoPause();
    });
    this.on(window, 'pagehide', () => this.autoPause());
    this.on(document, 'fullscreenchange', () => this.syncFullscreenUi());
    this.on(document, 'webkitfullscreenchange', () => this.syncFullscreenUi());
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        this.needsLayout = true;
      });
      ro.observe(root);
      this.disposers.push(() => ro.disconnect());
    }
    this.on(window, 'resize', () => {
      this.needsLayout = true;
    });
    this.on(window, 'orientationchange', () => {
      this.needsLayout = true;
    });
    if (typeof document.fonts !== 'undefined') {
      const onFonts = (): void => {
        this.detectFonts();
        this.fontsVersion++;
        this.needsLayout = true;
        this.layoutKey = '';
      };
      document.fonts.addEventListener('loadingdone', onFonts);
      this.disposers.push(() => document.fonts.removeEventListener('loadingdone', onFonts));
    }

    const d = document as Document & { webkitFullscreenEnabled?: boolean };
    const fsOk = Boolean(document.fullscreenEnabled || d.webkitFullscreenEnabled);
    const fsBtn = root.querySelector<HTMLButtonElement>('[data-act="fullscreen"]');
    if (fsBtn && fsOk) fsBtn.hidden = false;
    const vib = root.querySelector<HTMLElement>('[data-row="vibration"]');
    if (vib && typeof navigator.vibrate !== 'function') vib.hidden = true;
  }

  private isFormTarget(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable === true;
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.isFormTarget(e.target)) return;
    if (this.root.getClientRects().length === 0) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    const onOwnButton = !!t && t.tagName === 'BUTTON' && this.root.contains(t);
    const m = this.G.mode;

    if (e.code === 'Escape') {
      if (this.modal) {
        e.preventDefault();
        this.closeModal();
      } else if (m === 'play' || m === 'intro') {
        e.preventDefault();
        this.pause();
      } else if (m === 'pause') {
        e.preventDefault();
        this.resume();
      }
      return;
    }
    if (this.modal || !this.ready) return;
    if (m === 'attract' && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) {
      if (onOwnButton || e.repeat) return;
      e.preventDefault();
      this.sound.unlock();
      this.startGame();
      return;
    }
    if (m === 'over' && (e.code === 'Enter' || e.code === 'NumpadEnter')) {
      if (onOwnButton || !this.overShown || e.repeat) return;
      e.preventDefault();
      this.startGame();
      return;
    }
    if (e.code === 'KeyP') {
      this.togglePause();
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyM') {
      this.toggleMute();
      e.preventDefault();
      return;
    }
    const k = KEYMAP[e.code];
    if (!k) return;
    // 타이틀에서는 방향키/스페이스로 페이지 스크롤을 가로채지 않는다
    if (m === 'attract') return;
    if (onOwnButton && (m === 'pause' || m === 'over') && k === 'jump') return;
    e.preventDefault();
    if (k === 'jump' && !this.keys.jump) this.jumpEdge = true;
    this.keys[k] = true;
    this.sound.unlock();
  }

  private onKeyUp(e: KeyboardEvent): void {
    const k = KEYMAP[e.code];
    if (!k) return;
    if (this.G.mode !== 'attract') e.preventDefault();
    this.keys[k] = false;
    if (k === this.padDir && this.padPointer !== null) this.keys[k] = true;
  }

  private onPadDown(e: PointerEvent, el: HTMLElement): void {
    e.preventDefault();
    e.stopPropagation();
    this.sound.unlock();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* 무시 */
    }
    this.padPointer = e.pointerId;
    this.updatePadDir(e, el);
  }

  private onPadMove(e: PointerEvent, el: HTMLElement): void {
    if (this.padPointer !== e.pointerId) return;
    e.preventDefault();
    this.updatePadDir(e, el);
  }

  private onPadUp(e: PointerEvent): void {
    if (this.padPointer !== e.pointerId) return;
    this.padPointer = null;
    this.setPadDir(null);
  }

  /** 4방향 중 가장 가까운 쪽 (가운데 작은 원은 무입력) */
  private updatePadDir(e: PointerEvent, el: HTMLElement): void {
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const dead = r.width * 0.09;
    if (dx * dx + dy * dy < dead * dead) {
      this.setPadDir(null);
      return;
    }
    let dir: InputKey;
    if (Math.abs(dx) >= Math.abs(dy) * 0.92) dir = dx < 0 ? 'left' : 'right';
    else dir = dy < 0 ? 'up' : 'down';
    this.setPadDir(dir);
  }

  private setPadDir(dir: InputKey | null): void {
    if (dir === this.padDir) return;
    if (this.padDir) this.keys[this.padDir] = false;
    this.padDir = dir;
    if (dir) {
      this.keys[dir] = true;
      this.vibrate(8);
    }
    const pad = this.root.querySelector<HTMLElement>('.dg-pad');
    if (pad) {
      if (dir) pad.setAttribute('data-dir', dir);
      else pad.removeAttribute('data-dir');
    }
  }

  private onJumpDown(e: PointerEvent, el: HTMLElement): void {
    e.preventDefault();
    e.stopPropagation();
    this.sound.unlock();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* 무시 */
    }
    this.jumpPointers.add(e.pointerId);
    el.classList.add('dg-pressed');
    this.setKey('jump', true);
  }

  private onJumpUp(e: PointerEvent, el: HTMLElement): void {
    if (!this.jumpPointers.delete(e.pointerId)) return;
    if (this.jumpPointers.size === 0) {
      el.classList.remove('dg-pressed');
      this.setKey('jump', false);
    }
  }

  private releaseInputs(): void {
    this.keys = { up: false, down: false, left: false, right: false, jump: false };
    this.jumpEdge = false;
    this.jumpBuf = 0;
    this.padPointer = null;
    this.padDir = null;
    this.jumpPointers.clear();
    this.root.querySelector('.dg-pad')?.removeAttribute('data-dir');
    this.root.querySelectorAll('.dg-pressed').forEach((el) => el.classList.remove('dg-pressed'));
  }

  private autoPause(): void {
    if (this.G.mode === 'play' || this.G.mode === 'intro') this.pause();
  }

  /* ================================================================ *
   * DOM UI
   * ================================================================ */

  private onUiClick(e: MouseEvent): void {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.classList.contains('dg-modal')) {
      this.closeModal();
      return;
    }
    const tab = target.closest<HTMLElement>('[data-tab]');
    if (tab && this.root.contains(tab)) {
      this.showTab(Number(tab.getAttribute('data-tab')) || 0);
      this.sound.click();
      return;
    }
    const charBtn = target.closest<HTMLElement>('[data-char]');
    if (charBtn && this.root.contains(charBtn)) {
      const ch = charBtn.getAttribute('data-char');
      if (ch === 'duckji' || ch === 'ducksoon') this.setCharacter(ch);
      return;
    }
    const btn = target.closest<HTMLElement>('[data-act],[data-setting]');
    if (!btn || !this.root.contains(btn)) return;
    this.sound.unlock();
    const setting = btn.getAttribute('data-setting');
    if (setting) {
      this.changeSetting(setting, btn.getAttribute('data-value'));
      this.sound.click();
      return;
    }
    switch (btn.getAttribute('data-act')) {
      case 'start':
      case 'restart':
        this.startGame();
        break;
      case 'resume':
        this.resume();
        break;
      case 'pause':
        this.pause();
        break;
      case 'title':
        this.sound.click();
        this.toAttract();
        break;
      case 'howto':
        this.sound.click();
        this.openModal('howto');
        break;
      case 'settings':
        this.sound.click();
        this.openModal('settings');
        break;
      case 'closeModal':
        this.sound.click();
        this.closeModal();
        break;
      case 'sound':
        this.toggleMute();
        if (!this.G.muted) this.sound.click();
        break;
      case 'fullscreen':
        this.toggleFullscreen();
        break;
      default:
        break;
    }
  }

  private changeSetting(key: string, value: string | null): void {
    const s = this.settings;
    if (key === 'bgm') s.bgm = !s.bgm;
    else if (key === 'sfx') s.sfx = !s.sfx;
    else if (key === 'vibration') {
      s.vibration = !s.vibration;
      if (s.vibration) this.vibrate(20);
    } else if (key === 'shake') s.shake = !s.shake;
    else if (key === 'crt') s.crt = !s.crt;
    else if (key === 'swap') {
      s.swap = !s.swap;
      this.layoutKey = '';
      this.needsLayout = true;
    } else if (key === 'graphics' && (value === 'auto' || value === 'high' || value === 'low')) {
      s.graphics = value;
      this.autoLevel = 0;
      this.layoutKey = '';
      this.needsLayout = true;
    }
    this.applySound();
    this.saveSettings();
    this.syncSettingsUi();
    this.emitHud(true);
  }

  private applySound(): void {
    this.sound.setBgm(this.settings.bgm);
    this.sound.setSfx(this.settings.sfx);
    if (this.G) this.G.muted = !(this.settings.bgm || this.settings.sfx);
    const m = this.G ? this.G.mode : 'attract';
    if (this.settings.bgm && (m === 'play' || m === 'intro' || m === 'clear')) this.sound.startMusic();
  }

  private saveSettings(): void {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      /* 무시 */
    }
  }

  private syncSettingsUi(): void {
    const s = this.settings;
    this.root.querySelectorAll<HTMLElement>('.dg-toggle[data-setting]').forEach((el) => {
      const k = el.getAttribute('data-setting') as keyof DuckguriSettings | null;
      if (k) el.setAttribute('aria-checked', s[k] === true ? 'true' : 'false');
    });
    this.root.querySelectorAll<HTMLElement>('[data-setting="graphics"]').forEach((el) => {
      el.setAttribute('aria-checked', el.getAttribute('data-value') === s.graphics ? 'true' : 'false');
    });
    const snd = this.root.querySelector<HTMLButtonElement>('[data-act="sound"]');
    if (snd) {
      const on = s.bgm || s.sfx;
      snd.innerHTML = on ? ICON.soundOn : ICON.soundOff;
      snd.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
      snd.classList.toggle('dg-off', !on);
    }
    if (s.swap) this.root.setAttribute('data-swap', '');
    else this.root.removeAttribute('data-swap');
  }

  private syncCharUi(): void {
    this.root.querySelectorAll<HTMLElement>('[data-char]').forEach((el) => {
      el.setAttribute('aria-checked', el.getAttribute('data-char') === this.G.char ? 'true' : 'false');
    });
    this.applyDomImages();
  }

  private bind(name: string, text: string): void {
    this.root.querySelectorAll<HTMLElement>(`[data-bind="${name}"]`).forEach((el) => {
      if (el.textContent !== text) el.textContent = text;
    });
  }

  private announce(text: string): void {
    this.bind('live', text);
  }

  private showScreen(name: ScreenName): void {
    if (this.screen === name) return;
    this.screen = name;
    this.root.setAttribute('data-ui-screen', name ?? 'none');
    this.root.querySelectorAll<HTMLElement>('[data-screen]').forEach((el) => {
      const on = el.getAttribute('data-screen') === name;
      if (on && el.hidden) {
        el.hidden = false;
        el.classList.remove('dg-enter');
        void el.offsetWidth;
        el.classList.add('dg-enter');
      } else if (!on) el.hidden = true;
    });
    if (name && name !== 'loading' && typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const main = this.root.querySelector<HTMLButtonElement>(`[data-screen="${name}"] .dg-btn-main`);
      try {
        main?.focus({ preventScroll: true });
      } catch {
        /* 무시 */
      }
    }
  }

  /** 모드에 맞는 화면 표시 */
  private syncUi(): void {
    const m = this.G.mode;
    let sc: ScreenName = null;
    if (!this.ready) sc = 'loading';
    else if (m === 'attract') sc = 'title';
    else if (m === 'pause') sc = 'pause';
    else if (m === 'over' && this.overShown) sc = 'over';
    this.showScreen(sc);
    const tag = m === 'play' || m === 'intro' || m === 'clear' ? 'play' : m;
    if (this.uiMode !== tag) {
      this.uiMode = tag;
      this.root.setAttribute('data-mode', tag);
      this.needsLayout = true;
      this.layoutKey = '';
    }
  }

  private showTab(i: number): void {
    this.root.querySelectorAll<HTMLElement>('[data-tab]').forEach((el) => {
      el.setAttribute('aria-selected', el.getAttribute('data-tab') === String(i) ? 'true' : 'false');
    });
    this.root.querySelectorAll<HTMLElement>('[data-tabpanel]').forEach((el) => {
      el.hidden = el.getAttribute('data-tabpanel') !== String(i);
    });
  }

  private openModal(which: ModalName): void {
    if (this.G.mode === 'play' || this.G.mode === 'intro') {
      this.pause();
      this.modalPausedGame = true;
    }
    this.modal = which;
    this.releaseInputs();
    this.root.querySelectorAll<HTMLElement>('[data-modal]').forEach((el) => {
      el.hidden = el.getAttribute('data-modal') !== which;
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
    this.root.querySelectorAll<HTMLElement>('[data-modal]').forEach((el) => {
      el.hidden = true;
    });
    if (this.modalPausedGame) {
      this.modalPausedGame = false;
      this.resume();
    } else {
      const main = this.root.querySelector<HTMLButtonElement>(`[data-screen="${this.screen ?? 'none'}"] .dg-btn-main`);
      try {
        main?.focus({ preventScroll: true });
      } catch {
        /* 무시 */
      }
    }
  }

  private closeModalSilently(): void {
    this.modal = null;
    this.modalPausedGame = false;
    this.root.querySelectorAll<HTMLElement>('[data-modal]').forEach((el) => {
      el.hidden = true;
    });
  }

  private toggleFullscreen(): void {
    const d = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
    const el = this.root as HTMLElement & { webkitRequestFullscreen?: () => void };
    const current = document.fullscreenElement ?? d.webkitFullscreenElement ?? null;
    try {
      if (current) {
        if (document.exitFullscreen) void document.exitFullscreen().catch(() => undefined);
        else d.webkitExitFullscreen?.();
      } else if (el.requestFullscreen) void el.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined);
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
      b.setAttribute('aria-label', on ? '전체화면 끝내기' : '전체화면');
    }
    this.needsLayout = true;
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.settings.vibration || !this.touchSeen) return;
    try {
      if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    } catch {
      /* 무시 */
    }
  }

  private flash(rgb: string, a: number): void {
    this.flashColor = rgb;
    this.flashA = Math.max(this.flashA, this.reducedMotion ? a * 0.5 : a);
  }

  /* ================================================================ *
   * 에셋
   * ================================================================ */

  private loadImage(urls: string[]): Promise<{ img: HTMLImageElement; url: string }> {
    return new Promise((resolve, reject) => {
      const tryAt = (i: number): void => {
        const url = urls[i];
        if (url === undefined) {
          reject(new Error('image load failed'));
          return;
        }
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          const done = (): void => resolve({ img, url });
          if (typeof img.decode === 'function') img.decode().then(done, done);
          else done();
        };
        img.onerror = () => tryAt(i + 1);
        img.src = url;
      };
      tryAt(0);
    });
  }

  private async loadAssets(): Promise<void> {
    this.syncUi();
    const bar = this.root.querySelector<HTMLElement>('[data-bind="loadbar"]');
    const keys: Array<{ key: string; urls: string[] }> = [
      ...(['duckji', 'ducksoon', 'clow'] as const).map((k) => ({ key: k, urls: [`${this.base}/${k}.webp`, `${this.base}/${k}.png`] })),
      ...CHAR_ORDER.map((k) => ({ key: `${k}_face`, urls: [`${this.base}/${DUCK_IMAGES[k].face}`] })),
    ];
    let done = 0;
    await Promise.all([
      ...keys.map(async ({ key, urls }) => {
        try {
          const { img, url } = await this.loadImage(urls);
          this.images.set(key, img);
          this.imageUrl.set(key, url);
        } catch {
          /* 이미지가 없으면 도형으로 대체 */
        }
        done++;
        if (bar) bar.style.width = `${Math.round((done / keys.length) * 100)}%`;
      }),
      this.waitFonts(),
    ]);
    if (this.destroyed) return;
    const duckUrl = this.imageUrl.get('duckji') ?? '';
    this.webpOk = duckUrl === '' || duckUrl.endsWith('.webp');
    this.imagesVersion++;
    this.sprites.clear();
    this.applyDomIcons();
    this.applyDomImages();
    this.needsLayout = true;
    this.layoutKey = '';
    this.later(() => {
      this.ready = true;
      this.syncUi();
    }, 150);
  }

  private async waitFonts(): Promise<void> {
    if (typeof document.fonts === 'undefined') return;
    try {
      this.detectFonts();
      await Promise.race([
        Promise.all([
          document.fonts.load(`20px ${this.fontPixel}`, 'SCORE0123'),
          document.fonts.load(`30px ${this.fontDisplay}`, '덕구리스테이지'),
          document.fonts.ready,
        ]),
        new Promise((r) => window.setTimeout(r, 2200)),
      ]);
    } catch {
      /* 무시 */
    }
    this.detectFonts();
  }

  private detectFonts(): void {
    try {
      const cs = getComputedStyle(this.root);
      const px = cs.getPropertyValue('--dg-font-pixel').trim();
      const dp = cs.getPropertyValue('--dg-font-display').trim();
      if (px) this.fontPixel = px;
      if (dp) this.fontDisplay = dp;
    } catch {
      /* 무시 */
    }
    this.pixelFontOk = this.fontLoaded(this.fontPixel);
    this.displayFontOk = this.fontLoaded(this.fontDisplay);
  }

  /** 글꼴 목록의 첫 번째 글꼴이 실제로 내려받아졌는지 */
  private fontLoaded(stack: string): boolean {
    if (typeof document.fonts === 'undefined') return false;
    const unq = (v: string): string => v.trim().replace(/^["']|["']$/g, '');
    const first = unq(stack.split(',')[0] ?? '');
    let ok = false;
    try {
      document.fonts.forEach((f) => {
        if (!ok && unq(f.family) === first && f.status === 'loaded') ok = true;
      });
    } catch {
      return false;
    }
    return ok;
  }

  private artSrc(key: 'duckji' | 'ducksoon' | 'clow'): { src: string; srcset: string } {
    if (this.webpOk) return { src: `${this.base}/${key}.webp`, srcset: `${this.base}/${key}.webp 1x, ${this.base}/hd/${key}.webp 2x` };
    return { src: `${this.base}/${key}.png`, srcset: '' };
  }

  /** 타이틀/결과 화면의 캐릭터 그림 (고해상도 화면은 HD) */
  private applyDomImages(): void {
    this.root.querySelectorAll<HTMLImageElement>('img[data-art]').forEach((img) => {
      const art = img.getAttribute('data-art') ?? '';
      let src = '';
      let srcset = '';
      if (art === 'hero' || art === 'duckji' || art === 'ducksoon' || art === 'clow') {
        const key = art === 'hero' ? this.G.char : art;
        const r = this.artSrc(key);
        src = r.src;
        srcset = r.srcset;
      } else if (art === 'face') {
        src = `${this.base}/${DUCK_IMAGES[this.G.char].face}`;
      } else if (art === 'clowface') {
        src = this.clowFaceUrl();
      }
      if (!src) return;
      if (img.getAttribute('src') === src && (img.getAttribute('srcset') ?? '') === srcset) return;
      if (srcset) img.setAttribute('srcset', srcset);
      else img.removeAttribute('srcset');
      img.src = src;
      img.draggable = false;
      img.onerror = () => {
        img.onerror = null;
        img.removeAttribute('srcset');
        if (art !== 'face' && art !== 'clowface') img.src = `${this.base}/${art === 'hero' ? this.G.char : art}.png`;
      };
    });
  }

  private clowFaceUrl(): string {
    const img = this.images.get('clow');
    if (!img) return '';
    try {
      const L = makeLayer(96, 96);
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      L.ctx.drawImage(img, w * 0.24, h * 0.02, w * 0.6, h * 0.6, 0, 0, 96, 96);
      return L.canvas.toDataURL('image/png');
    } catch {
      return '';
    }
  }

  private applyDomIcons(): void {
    const font = `700 13px ${this.fontDisplay}`;
    const cache = new Map<string, string>();
    this.root.querySelectorAll<HTMLImageElement>('img[data-icon]').forEach((img) => {
      const kind = img.getAttribute('data-icon') as IconKind | null;
      if (!kind) return;
      let url = cache.get(kind);
      if (url === undefined) {
        url = iconDataUrl(kind, 64, font);
        cache.set(kind, url);
      }
      if (url) img.src = url;
      img.draggable = false;
    });
  }

  /* ================================================================ *
   * 레이아웃
   * ================================================================ */

  private targetDpr(): number {
    const dev = window.devicePixelRatio || 1;
    const g = this.settings.graphics;
    let d: number;
    if (g === 'high') d = Math.min(dev, 3);
    else if (g === 'low') d = Math.min(dev, 1);
    else d = Math.min(dev, [2.5, 1.75, 1.25][this.autoLevel] ?? 1);
    const cap = g === 'high' ? 9e6 : g === 'low' ? 2e6 : 4.6e6;
    const px = Math.max(1, this.W * this.H);
    if (px * d * d > cap) d = Math.max(1, Math.sqrt(cap / px));
    return d;
  }

  private particleScale(): number {
    const g = this.settings.graphics;
    let s = g === 'high' ? 1.2 : g === 'low' ? 0.5 : ([1, 0.8, 0.55][this.autoLevel] ?? 0.55);
    if (this.reducedMotion) s *= 0.6;
    return s;
  }

  private lowFx(): boolean {
    return this.settings.graphics === 'low' || (this.settings.graphics === 'auto' && this.autoLevel >= 2);
  }

  private safeInsets(): Insets {
    const cs = getComputedStyle(this.probe);
    const rect = this.root.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    return {
      t: Math.round(Math.max(0, (parseFloat(cs.paddingTop) || 0) - Math.max(0, rect.top))),
      r: Math.round(Math.max(0, (parseFloat(cs.paddingRight) || 0) - Math.max(0, vw - rect.right))),
      b: Math.round(Math.max(0, (parseFloat(cs.paddingBottom) || 0) - Math.max(0, vh - rect.bottom))),
      l: Math.round(Math.max(0, (parseFloat(cs.paddingLeft) || 0) - Math.max(0, rect.left))),
    };
  }

  private btnCount(): number {
    let n = 0;
    this.root.querySelectorAll<HTMLElement>('.dg-topbtns > button').forEach((b) => {
      if (!b.hidden && getComputedStyle(b).display !== 'none') n++;
    });
    return Math.max(3, n);
  }

  private computeLayout(ins: Insets): Layout {
    const W = this.W;
    const H = this.H;
    const L0 = ins.l;
    const R0 = W - ins.r;
    const T0 = ins.t;
    const B0 = H - ins.b;
    const aw = R0 - L0;
    const ah = B0 - T0;
    const pad = clamp(Math.min(aw, ah) * 0.022, 6, 14);
    const touch = this.touchSeen;
    const nBtn = this.btnCount();

    /* ---------- 가로 + 터치: 가운데 게임 화면, 양옆에 HUD 와 버튼 ---------- */
    if (touch && aw > ah * 1.15) {
      const colMin = clamp(ah * 0.4, 136, 210);
      let fh = ah - pad * 1.2;
      let fw = (fh * CW) / CH;
      if (fw > aw - colMin * 2) {
        fw = aw - colMin * 2;
        fh = (fw * CH) / CW;
      }
      const s = fw / CW;
      const fx = L0 + (aw - fw) / 2;
      const fy = T0 + (ah - fh) / 2;
      const lc: Rect = { x: L0 + pad * 0.6, y: T0 + pad * 0.6, w: fx - L0 - pad * 1.3, h: ah - pad * 1.2 };
      const rc: Rect = { x: fx + fw + pad * 0.7, y: T0 + pad * 0.6, w: R0 - (fx + fw) - pad * 1.3, h: ah - pad * 1.2 };
      const bs = clamp(Math.min(rc.w / (nBtn + (nBtn - 1) * 0.15), 40), 30, 40);
      const padSize = Math.min((this.settings.swap ? rc.w : lc.w) - 4, ah * 0.5, 196);
      const jumpSize = Math.min((this.settings.swap ? lc.w : rc.w) * 0.8, ah * 0.36, 128);
      const padCol = this.settings.swap ? rc : lc;
      const jumpCol = this.settings.swap ? lc : rc;
      const padRect: Rect = { x: padCol.x + (padCol.w - padSize) / 2, y: B0 - pad * 0.8 - padSize, w: padSize, h: padSize };
      const jumpRect: Rect = { x: jumpCol.x + (jumpCol.w - jumpSize) / 2, y: B0 - pad * 0.8 - jumpSize - padSize * 0.12, w: jumpSize, h: jumpSize };
      const u = clamp(Math.min(lc.w, rc.w) / 170, 0.8, 1.15);
      const blocks: Layout['blocks'] = {};
      const stack = (col: Rect, startY: number, list: Array<[HudBlock, number]>, limitY: number): number => {
        let y = startY;
        for (const [name, h] of list) {
          if (y + h > limitY) break;
          blocks[name] = { x: col.x + 8, y, w: col.w - 16, h };
          y += h + 6 * u;
        }
        return y;
      };
      const lTop = lc.y + 8;
      const lLimit = (this.settings.swap ? jumpRect.y : padRect.y) - 8;
      const lEnd = stack(lc, lTop, [['score', 46 * u], ['hi', 34 * u], ['combo', 30 * u]], lLimit);
      const rTop = rc.y + bs + 10;
      const rLimit = (this.settings.swap ? padRect.y : jumpRect.y) - 8;
      const rEnd = stack(rc, rTop, [['stage', 42 * u], ['time', 24 * u], ['lives', 28 * u], ['collect', 26 * u]], rLimit);
      return {
        W,
        H,
        mode: 'landscape',
        s,
        field: { x: fx, y: fy, w: fw, h: fh },
        pad,
        ins,
        panels: [
          { x: lc.x, y: lc.y, w: lc.w, h: Math.max(40, lEnd - lc.y) },
          { x: rc.x, y: rTop - 6, w: rc.w, h: Math.max(40, rEnd - rTop + 6) },
        ],
        blocks,
        hint: null,
        hintText: '',
        btn: { top: rc.y, right: W - (rc.x + rc.w), size: bs },
        ctl: { pad: padRect, jump: jumpRect },
        inline: false,
      };
    }

    /* ---------- PC 가로: 큰 게임 화면 + 양옆 패널 ---------- */
    const hintH = touch ? 0 : 26;
    if (!touch && aw >= 760 && aw > ah * 1.05) {
      const side = clamp(aw * 0.15, 196, 300);
      const fhS = Math.min(ah - pad * 2 - hintH, ((aw - side * 2 - pad * 2) * CH) / CW);
      const sSide = fhS / CH;
      const u0 = clamp(aw / 720, 0.9, 1.3);
      const hudTopH = (44 + 28 + 16 + 22) * u0 + pad;
      const fwT = Math.min(aw - pad * 2, ((ah - hudTopH - 30 * u0 - hintH - pad * 2) * CW) / CH);
      const sTop = fwT / CW;
      if (sSide >= sTop * 0.88) {
        const fh = fhS;
        const fw = (fh * CW) / CH;
        const s = fh / CH;
        const fx = L0 + (aw - fw) / 2;
        const fy = T0 + Math.max(pad, (ah - hintH - fh) / 2);
        const pw = Math.min((aw - fw) / 2 - pad * 1.6, 300);
        const lp: Rect = { x: fx - pad - pw, y: fy, w: pw, h: fh };
        const rp: Rect = { x: fx + fw + pad, y: fy, w: pw, h: fh };
        const u = clamp(pw / 220, 0.85, 1.4);
        const bs = clamp((rp.w - 20) / (nBtn + (nBtn - 1) * 0.15), 32, 42);
        const blocks: Layout['blocks'] = {};
        const ix = 14 * u;
        let y = lp.y + 16 * u;
        for (const [name, h] of [['score', 64 * u], ['hi', 46 * u], ['combo', 44 * u], ['legend', 104 * u]] as Array<[HudBlock, number]>) {
          if (y + h > lp.y + lp.h - 10) break;
          blocks[name] = { x: lp.x + ix, y, w: lp.w - ix * 2, h };
          y += h + 16 * u;
        }
        const charH = Math.min(lp.y + lp.h - y - 10 * u, lp.w * 1.15);
        if (charH > 110) blocks.char = { x: lp.x + ix, y: lp.y + lp.h - charH - 12 * u, w: lp.w - ix * 2, h: charH };
        y = rp.y + 14 * u + bs + 16 * u;
        for (const [name, h] of [['stage', 64 * u], ['time', 40 * u], ['lives', 46 * u], ['collect', 46 * u], ['route', 62 * u]] as Array<[HudBlock, number]>) {
          if (y + h > rp.y + rp.h - 10) break;
          blocks[name] = { x: rp.x + ix, y, w: rp.w - ix * 2, h };
          y += h + 16 * u;
        }
        return {
          W,
          H,
          mode: 'desktop',
          s,
          field: { x: fx, y: fy, w: fw, h: fh },
          pad,
          ins,
          panels: [lp, rp],
          blocks,
          hint: { x: fx, y: fy + fh + 6, w: fw, h: hintH - 6 },
          hintText: '← → 이동   ·   ↑ ↓ 사다리   ·   SPACE 점프   ·   ESC 일시정지   ·   M 소리',
          btn: { top: rp.y + 12 * u, right: W - (rp.x + rp.w) + 12 * u, size: bs },
          ctl: null,
          inline: false,
        };
      }
    }

    /* ---------- 세로(휴대폰) / 좁은 화면: 위 HUD · 게임 화면 · 아래 정보줄 · (터치 버튼) ---------- */
    let u = clamp(aw / 400, 0.82, 1.3);
    const bs = aw < 360 ? 36 : 40;
    const rowsFor = (uu: number): { rowA: number; rowB: number; rowC: number; hudH: number; stripH: number } => {
      const rowA = Math.round(42 * uu);
      const rowB = Math.round(28 * uu);
      const rowC = Math.round(15 * uu);
      return { rowA, rowB, rowC, hudH: pad * 0.6 + rowA + 4 + rowB + 6 + rowC + pad * 0.9, stripH: Math.round(30 * uu) };
    };
    let R = rowsFor(u);
    const minCtl = touch ? clamp(ah * 0.25, 150, 240) : 0;
    let fw = aw - (touch ? 8 : pad * 2);
    let s = fw / CW;
    const availH = ah - R.hudH - R.stripH - pad - minCtl - hintH;
    if (CH * s > availH) {
      s = Math.max(0.28, availH / CH);
      fw = CW * s;
    } else if (touch) {
      /* 세로로 긴 휴대폰: 남는 높이만큼 HUD 를 키운다 */
      const spare = availH - CH * s;
      if (spare > 30) {
        u = Math.min(u * Math.min(1.28, 1 + spare / 520), 1.45);
        R = rowsFor(u);
      }
    }
    const { rowA, rowB, rowC, hudH, stripH } = R;
    const fh = CH * s;
    const hw = Math.min(aw - (touch ? 8 : pad * 2), Math.max(fw, Math.min(aw - pad * 2, 380)));
    const hx = L0 + (aw - hw) / 2;
    const fx = L0 + (aw - fw) / 2;
    let top = T0;
    if (!touch) top = T0 + Math.max(0, (ah - (hudH + fh + stripH + pad + hintH)) / 2);
    const hudTop = top + pad * 0.6;
    const fy = top + hudH;
    const blocks: Layout['blocks'] = {};
    const btnW = nBtn * bs + (nBtn - 1) * 6;
    const aW = hw - 20 - btnW - 6;
    blocks.score = { x: hx + 10, y: hudTop + 2, w: aW * 0.54, h: rowA - 4 };
    blocks.hi = { x: hx + 10 + aW * 0.56, y: hudTop + 2, w: aW * 0.44, h: rowA - 4 };
    const yB = hudTop + rowA + 4;
    blocks.stage = { x: hx + 10, y: yB, w: (hw - 20) * 0.64, h: rowB };
    blocks.lives = { x: hx + 10 + (hw - 20) * 0.66, y: yB, w: (hw - 20) * 0.34, h: rowB };
    blocks.time = { x: hx + 10, y: yB + rowB + 6, w: hw - 20, h: rowC };
    const sy = fy + fh + 5;
    blocks.collect = { x: fx + 10, y: sy + 3, w: fw * 0.52, h: stripH - 6 };
    blocks.combo = { x: fx + fw * 0.56, y: sy + 3, w: fw * 0.44 - 10, h: stripH - 6 };
    const panels: Rect[] = [
      { x: hx, y: hudTop - pad * 0.35, w: hw, h: hudH - pad * 0.5 },
      { x: fx, y: sy, w: fw, h: stripH },
    ];
    let ctl: Layout['ctl'] = null;
    let hint: Rect | null = null;
    let hintText = '';
    if (touch) {
      const areaTop = sy + stripH + pad;
      const areaH = B0 - areaTop - pad * 0.6;
      const padSize = clamp(Math.min(areaH - 4, aw * 0.47, 214), 110, 214);
      const jumpSize = clamp(Math.min(padSize * 0.7, aw * 0.32), 84, 138);
      const cy = B0 - pad - padSize / 2 - Math.min(18, Math.max(0, areaH - padSize - 10) * 0.25);
      const left = { x: L0 + pad + 4, y: cy - padSize / 2, w: padSize, h: padSize };
      const rightJ = { x: R0 - pad - 8 - jumpSize, y: cy - jumpSize / 2 - padSize * 0.06, w: jumpSize, h: jumpSize };
      if (this.settings.swap) {
        ctl = {
          pad: { x: R0 - pad - 4 - padSize, y: left.y, w: padSize, h: padSize },
          jump: { x: L0 + pad + 8, y: rightJ.y, w: jumpSize, h: jumpSize },
        };
      } else ctl = { pad: left, jump: rightJ };
      const gapTop = areaTop;
      const gapBottom = Math.min(ctl.pad.y, ctl.jump.y) - 8;
      if (gapBottom - gapTop >= 34) {
        const hh = Math.min(28, gapBottom - gapTop);
        hint = { x: L0 + pad, y: gapTop + (gapBottom - gapTop - hh) * 0.45, w: aw - pad * 2, h: hh };
        hintText = '십자키 ◀ ▶ 이동 · ▲ ▼ 사다리   |   JUMP 점프';
      }
    } else {
      hint = { x: fx, y: sy + stripH + 4, w: fw, h: hintH - 4 };
      hintText = '← → 이동 · ↑ ↓ 사다리 · SPACE 점프 · ESC 일시정지';
    }
    return {
      W,
      H,
      mode: touch ? 'portrait' : 'compact',
      s,
      field: { x: fx, y: fy, w: fw, h: fh },
      pad,
      ins,
      panels,
      blocks,
      hint,
      hintText,
      btn: { top: hudTop + (rowA - bs) / 2, right: W - (hx + hw) + 8, size: bs },
      ctl,
      inline: true,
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
    const key = [this.W, this.H, dpr.toFixed(3), ins.t, ins.r, ins.b, ins.l, this.touchSeen, this.settings.swap, this.uiMode, this.fontsVersion, this.imagesVersion].join('|');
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
    this.root.setAttribute('data-layout', L.mode);
    if (this.touchSeen) this.root.setAttribute('data-touch', '');
    const st = this.root.style;
    st.setProperty('--dg-it', `${ins.t}px`);
    st.setProperty('--dg-ir', `${ins.r}px`);
    st.setProperty('--dg-ib', `${ins.b}px`);
    st.setProperty('--dg-il', `${ins.l}px`);
    st.setProperty('--dg-pad', `${L.pad.toFixed(1)}px`);
    st.setProperty('--dg-btn-top', `${L.btn.top.toFixed(1)}px`);
    st.setProperty('--dg-btn-right', `${L.btn.right.toFixed(1)}px`);
    st.setProperty('--dg-btn-size', `${L.btn.size.toFixed(1)}px`);
    this.placeControls(L);
    this.chromeKey = '';
    this.sceneKey = '';
    this.sprites.clear();
    this.iconCache.clear();
    this.hudCache.clear();
  }

  private placeControls(L: Layout): void {
    const wrap = this.root.querySelector<HTMLElement>('.dg-controls');
    if (!wrap) return;
    wrap.hidden = !L.ctl;
    if (!L.ctl) return;
    const set = (sel: string, r: Rect): void => {
      const el = wrap.querySelector<HTMLElement>(sel);
      if (!el) return;
      el.style.left = `${r.x.toFixed(1)}px`;
      el.style.top = `${r.y.toFixed(1)}px`;
      el.style.width = `${r.w.toFixed(1)}px`;
      el.style.height = `${r.h.toFixed(1)}px`;
    };
    set('.dg-pad', L.ctl.pad);
    set('.dg-jump', L.ctl.jump);
  }

  /* ================================================================ *
   * 루프
   * ================================================================ */

  private loop = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    let dt = now - this.prev;
    this.prev = now;
    if (dt > 120) dt = 120;
    if (dt < 0) dt = 0;
    this.real += dt / 1000;
    this.frameEma = this.frameEma * 0.95 + dt * 0.05;
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP_MS && steps < 4) {
      this.tickLogic();
      this.acc -= STEP_MS;
      steps++;
    }
    if (steps === 4 && this.acc > STEP_MS) this.acc = STEP_MS * 0.5;
    this.tickUi(dt / 1000);
    const t0 = performance.now();
    this.render();
    this.drawEma = this.drawEma * 0.94 + (performance.now() - t0) * 0.06;
    this.adaptQuality();
  };

  private snapshotPrev(): void {
    const p = this.player;
    p.prevX = p.x;
    p.prevY = p.y;
    const cur = this.cur;
    if (!cur) return;
    for (const c of cur.clows) c.prevX = c.x;
  }

  private tickLogic(): void {
    this.snapshotPrev();
    this.G.frames++;
    if (this.G.bannerTimer > 0) {
      this.G.bannerTimer--;
      if (this.G.bannerTimer === 0) {
        this.G.bannerVisible = false;
        this.emitHud(true);
      }
    }
    if (this.G.shake > 0) this.G.shake *= 0.86;

    if (this.G.mode === 'attract') {
      /* v2: 타이틀 뒤 배경에서 클로우가 돌아다닌다 (시작하면 스테이지를 새로 불러오므로 게임에는 영향 없음) */
      this.updateEnemies();
      this.updateParticles();
      return;
    }
    if (this.G.mode === 'intro') {
      const before = this.G.introT;
      this.G.introT--;
      this.updateParticles();
      if (this.introKind === 'resume' && this.G.introT > 0) {
        const beat = Math.ceil(this.G.introT / 24);
        if (beat !== Math.ceil(before / 24)) this.sound.count(false);
      }
      if (this.G.introT <= 0) {
        this.G.mode = 'play';
        if (this.introKind === 'stage') {
          this.goT = 36;
          /* 'GO!' 와 겹치지 않게 스테이지 배너를 빨리 접는다 */
          if (this.G.bannerVisible) this.G.bannerTimer = Math.min(this.G.bannerTimer, 12);
        } else this.sound.count(true);
        this.introKind = 'stage';
        this.emitHud(true);
      }
      return;
    }
    if (this.G.mode === 'clear') {
      this.G.clearT--;
      this.updateParticles();
      if (this.G.clearT <= 0) {
        this.G.bannerVisible = false;
        this.nextStage();
      }
      return;
    }
    if (this.G.mode !== 'play') {
      this.updateParticles();
      return;
    }

    this.updatePlayer();
    if (this.G.mode !== 'play') {
      this.updateParticles();
      return;
    }
    this.updatePowerups();
    this.updateEnemies();
    this.updateParticles();

    if (this.G.comboT > 0) {
      this.G.comboT--;
      if (this.G.comboT === 0) this.G.combo = 0;
    }

    this.G.timeLeft--;
    if (this.G.timeLeft <= 600) {
      const sec = Math.ceil(this.G.timeLeft / 60);
      if (sec !== this.G.lastTickSec) {
        this.G.lastTickSec = sec;
        if (sec > 0) this.sound.tick();
      }
    }
    this.sound.setHurry(this.G.timeLeft <= 600);
    if (this.G.timeLeft <= 0) {
      this.G.timeLeft = this.G.timeMax * 0.75;
      this.G.lastTickSec = -1;
      this.loseLife('time');
    }
    this.emitHud();
  }

  /** 그림 전용 타이머 (실시간) */
  private tickUi(dt: number): void {
    if (this.needsLayout && (this.real - this.lastLayoutAt > 0.1 || !this.layout)) this.relayout();
    const m = this.G.mode;
    if (m === 'over' && !this.overShown && this.overAt >= 0 && this.real - this.overAt > 1.0) {
      this.overShown = true;
      if (this.G.newHighScore) this.sound.newBest();
    }
    const tag = m === 'play' || m === 'intro' || m === 'clear' ? 'play' : m;
    const want: ScreenName = !this.ready ? 'loading' : m === 'attract' ? 'title' : m === 'pause' ? 'pause' : m === 'over' && this.overShown ? 'over' : null;
    if (tag !== this.uiMode || want !== this.screen) this.syncUi();

    const k = Math.min(1, dt * 60);
    this.flashA = Math.max(0, this.flashA - dt * 1.6);
    this.landFx = Math.max(0, this.landFx - dt * 5);
    if (this.goT > 0 && m === 'play') this.goT = Math.max(0, this.goT - k);
    if (this.respawnT > 0) this.respawnT = Math.max(0, this.respawnT - dt * 1.6);
    if (this.deathFx) {
      this.deathFx.t += dt;
      if (this.deathFx.t > 1.1) this.deathFx = null;
    }
    if (this.koFx) this.koFx.t += dt;
    if (this.G.lives < this.lastLives) this.livesLostAt = this.real;
    this.lastLives = this.G.lives;
    const ds = this.G.score - this.displayScore;
    if (ds !== 0) this.displayScore += Math.abs(ds) < 2 ? ds : ds * Math.min(1, dt * 12);
    if (this.G.mode === 'attract') this.displayScore = this.G.score;
  }

  private adaptQuality(): void {
    if (this.settings.graphics !== 'auto' || this.autoLevel >= 2) return;
    if (this.G.mode !== 'play') return;
    if (this.real - this.lastDowngrade < 3) return;
    if (this.drawEma > 9 || this.frameEma > 24) {
      this.autoLevel++;
      this.lastDowngrade = this.real;
      this.drawEma = 4;
      this.frameEma = 16.7;
      this.layoutKey = '';
      this.needsLayout = true;
    }
  }

  /* ================================================================ *
   * 그리기
   * ================================================================ */

  private glow(color: string): HTMLCanvasElement {
    let g = this.glows.get(color);
    if (!g) {
      g = makeGlow(color, 64);
      this.glows.set(color, g);
    }
    return g;
  }

  /** 캐릭터 / 클로우 스프라이트 (기기 픽셀 크기로 미리 축소) */
  private sprite(key: 'duckji' | 'ducksoon' | 'clow', hPx: number): SpriteSet {
    const h = Math.max(8, Math.round(hPx));
    const id = `${key}:${h}`;
    const got = this.sprites.get(id);
    if (got) return got;
    const img = this.images.get(key);
    let canvas: HTMLCanvasElement;
    if (key === 'clow') {
      if (img) {
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        const sx = iw * 0.2;
        const sw = iw * 0.72;
        const sh = ih * 0.6;
        const w = Math.round((h * sw) / sh);
        canvas = scaleImage(img, w, h, sx, 0, sw, sh);
        const c = canvas.getContext('2d');
        if (c) {
          c.globalCompositeOperation = 'destination-in';
          const fade = c.createLinearGradient(0, 0, 0, h);
          fade.addColorStop(0, 'rgba(0,0,0,1)');
          fade.addColorStop(0.7, 'rgba(0,0,0,1)');
          fade.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = fade;
          c.fillRect(0, 0, w, h);
        }
      } else {
        const l = makeLayer(h, h);
        drawClowFallback(l.ctx, h, h);
        canvas = l.canvas;
      }
    } else if (img) {
      const w = Math.round((h * img.naturalWidth) / img.naturalHeight);
      canvas = scaleImage(img, w, h);
    } else {
      const l = makeLayer(h * 0.75, h);
      drawDuckFallback(l.ctx, h * 0.75, h, key === 'ducksoon');
      canvas = l.canvas;
    }
    let pad = 0;
    if (key === 'clow') {
      /* 어두운 배경에서도 보이도록 보랏빛 외곽선 */
      const t = Math.max(1.4, h * 0.03);
      pad = Math.ceil(t) + 1;
      const out = makeLayer(canvas.width + pad * 2, canvas.height + pad * 2);
      const sil = tintSilhouette(canvas, '#dcb8ff');
      out.ctx.globalAlpha = 0.9;
      for (let i = 0; i < 8; i++) {
        const an = (i / 8) * TAU;
        out.ctx.drawImage(sil, pad + Math.cos(an) * t, pad + Math.sin(an) * t);
      }
      out.ctx.globalAlpha = 1;
      out.ctx.drawImage(canvas, pad, pad);
      canvas = out.canvas;
    }
    const set: SpriteSet = { img: canvas, white: tintSilhouette(canvas, '#ffffff'), pad };
    this.sprites.set(id, set);
    return set;
  }

  /** 과일 · 복주머니 아이콘 캐시 (k = 논리 1px 당 기기 px) */
  private itemIcon(kind: FruitKind | 'pouch', k: number): HTMLCanvasElement {
    const box = kind === 'pouch' ? 30 : 26;
    const px = Math.max(8, Math.ceil(box * k));
    const id = `${kind}:${px}`;
    let c = this.iconCache.get(id);
    if (c) return c;
    const l = makeLayer(px, px);
    l.ctx.setTransform(px / box, 0, 0, px / box, px / 2, px / 2);
    if (kind === 'pouch') drawPouchArt(l.ctx, `700 13px ${this.fontDisplay}`);
    else drawFruitArt(l.ctx, kind);
    c = l.canvas;
    this.iconCache.set(id, c);
    return c;
  }

  private faceIcon(char: DuckguriCharacter, px: number, gray: boolean): HTMLCanvasElement | null {
    const size = Math.max(8, Math.round(px));
    const id = `face:${char}:${size}:${gray ? 1 : 0}`;
    let c = this.iconCache.get(id);
    if (c) return c;
    const img = this.images.get(`${char}_face`);
    if (!img) return null;
    c = scaleImage(img, size, size);
    if (gray) {
      const g = c.getContext('2d');
      if (g) {
        g.globalCompositeOperation = 'saturation';
        g.fillStyle = '#808080';
        g.fillRect(0, 0, size, size);
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(scaleImage(img, size, size), 0, 0);
      }
    }
    this.iconCache.set(id, c);
    return c;
  }

  private pixelFont(size: number): string {
    return `${this.pixelFontOk ? 400 : 800} ${Math.max(5, size).toFixed(1)}px ${this.fontPixel}`;
  }

  private displayFont(size: number): string {
    return `${this.displayFontOk ? 400 : 800} ${Math.max(6, size).toFixed(1)}px ${this.fontDisplay}`;
  }

  private render(): void {
    const L = this.layout;
    if (!L) return;
    const c = this.ctx;
    const dpr = this.dpr;
    this.ensureChrome(L);
    this.ensureScene(L);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    if (!this.chrome) {
      c.fillStyle = C.plum;
      c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    } else if (!this.chromeDrawn) {
      c.drawImage(this.chrome, 0, 0);
      this.chromeDrawn = true;
    } else {
      /* HUD 칸만 배경을 되살린다 (전체를 다시 칠하는 것보다 훨씬 가볍다) */
      const cw = this.canvas.width;
      const ch = this.canvas.height;
      for (const r of Object.values(L.blocks)) {
        if (!r) continue;
        const x0 = Math.max(0, Math.floor((r.x - 10) * dpr));
        const y0 = Math.max(0, Math.floor((r.y - 10) * dpr));
        const x1 = Math.min(cw, Math.ceil((r.x + r.w + 10) * dpr));
        const y1 = Math.min(ch, Math.ceil((r.y + r.h + 10) * dpr));
        if (x1 > x0 && y1 > y0) c.drawImage(this.chrome, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
      }
    }

    const f = L.field;
    const k = L.s * dpr;
    const fx = f.x * dpr;
    const fy = f.y * dpr;
    const fw = f.w * dpr;
    const fh = f.h * dpr;

    /* 흔들림 */
    if (this.settings.shake && this.G.shake > 0.4 && !this.reducedMotion) {
      const s = this.G.shake;
      this.shakeX = (Math.random() - 0.5) * s;
      this.shakeY = (Math.random() - 0.5) * s;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    c.save();
    c.beginPath();
    c.rect(fx, fy, fw, fh);
    c.clip();
    if (this.shakeX !== 0 || this.shakeY !== 0 || !this.scene) {
      c.fillStyle = '#07030d';
      c.fillRect(fx, fy, fw, fh);
    }
    if (this.scene) c.drawImage(this.scene, fx + this.shakeX * k, fy + this.shakeY * k, fw, fh);
    c.setTransform(k, 0, 0, k, fx + this.shakeX * k, fy + this.shakeY * k);
    this.drawWorld(c, k);
    c.setTransform(k, 0, 0, k, fx, fy);
    this.drawFieldOverlay(c, k, L);
    c.restore();

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawHud(c, L);
  }

  /* ---------------- 정적 배경 (패널 · 틀) ---------------- */

  private ensureChrome(L: Layout): void {
    const key = `${this.layoutKey}|${this.G.stageIdx % STAGES.length}|${this.G.char}|${this.imagesVersion}`;
    if (this.chrome && key === this.chromeKey) return;
    this.chromeKey = key;
    this.chromeDrawn = false;
    const dpr = this.dpr;
    const layer = makeLayer(this.canvas.width, this.canvas.height);
    const c = layer.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = this.W;
    const H = this.H;
    const pal = paletteFor(this.G.stageIdx);

    // 배경
    const bg = c.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.85);
    bg.addColorStop(0, '#311144');
    bg.addColorStop(0.5, '#1a0826');
    bg.addColorStop(1, '#07030b');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    const tint = c.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.max(W, H) * 0.7);
    tint.addColorStop(0, rgba(pal.sky1, 0.5));
    tint.addColorStop(1, rgba(pal.sky1, 0));
    c.fillStyle = tint;
    c.fillRect(0, 0, W, H);

    // 꽃살 무늬
    c.save();
    c.strokeStyle = 'rgba(246,196,69,.045)';
    c.lineWidth = 1;
    const step = 34;
    c.beginPath();
    for (let x = -H; x < W + H; x += step) {
      c.moveTo(x, 0);
      c.lineTo(x + H, H);
      c.moveTo(x + H, 0);
      c.lineTo(x, H);
    }
    c.stroke();
    c.fillStyle = 'rgba(246,196,69,.07)';
    for (let y = 0; y < H + step; y += step) {
      for (let x = (y / step) % 2 ? step / 2 : 0; x < W + step; x += step) {
        c.beginPath();
        c.arc(x, y + step / 2, 1.2, 0, TAU);
        c.fill();
      }
    }
    c.restore();

    // 위·아래 비네트
    const vg = c.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(0,0,0,.35)');
    vg.addColorStop(0.15, 'rgba(0,0,0,0)');
    vg.addColorStop(0.85, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.45)');
    c.fillStyle = vg;
    c.fillRect(0, 0, W, H);

    // 패널
    for (const p of L.panels) this.drawPanel(c, p, dpr);

    // 게임 화면 틀
    const f = L.field;
    const fr = clamp(f.w * 0.009, 3, 8);
    c.save();
    c.shadowColor = 'rgba(0,0,0,.6)';
    c.shadowBlur = 26 * dpr;
    c.shadowOffsetY = 6 * dpr;
    c.fillStyle = '#000';
    rrect(c, f.x - fr, f.y - fr, f.w + fr * 2, f.h + fr * 2, fr * 1.6);
    c.fill();
    c.restore();
    c.save();
    c.shadowColor = 'rgba(246,196,69,.28)';
    c.shadowBlur = 22 * dpr;
    const fg = c.createLinearGradient(f.x, f.y - fr, f.x + f.w * 0.3, f.y + f.h + fr);
    fg.addColorStop(0, '#fff1b8');
    fg.addColorStop(0.25, '#e8b23c');
    fg.addColorStop(0.5, '#8a5a10');
    fg.addColorStop(0.75, '#f6c445');
    fg.addColorStop(1, '#a8741a');
    c.fillStyle = fg;
    rrect(c, f.x - fr, f.y - fr, f.w + fr * 2, f.h + fr * 2, fr * 1.6);
    c.fill();
    c.restore();
    c.fillStyle = '#12051a';
    rrect(c, f.x - 1, f.y - 1, f.w + 2, f.h + 2, 2);
    c.fill();
    // 모서리 보석
    const gem = clamp(fr * 1.5, 4.5, 10);
    for (const [gx, gy] of [[f.x - fr / 2, f.y - fr / 2], [f.x + f.w + fr / 2, f.y - fr / 2], [f.x - fr / 2, f.y + f.h + fr / 2], [f.x + f.w + fr / 2, f.y + f.h + fr / 2]] as const) {
      c.fillStyle = '#ffe9a3';
      c.beginPath();
      c.moveTo(gx, gy - gem);
      c.lineTo(gx + gem, gy);
      c.lineTo(gx, gy + gem);
      c.lineTo(gx - gem, gy);
      c.closePath();
      c.fill();
      const gg = c.createRadialGradient(gx - gem * 0.2, gy - gem * 0.2, 0.5, gx, gy, gem * 0.6);
      gg.addColorStop(0, '#f1d0ff');
      gg.addColorStop(1, '#7a2fc0');
      c.fillStyle = gg;
      c.beginPath();
      c.moveTo(gx, gy - gem * 0.55);
      c.lineTo(gx + gem * 0.55, gy);
      c.lineTo(gx, gy + gem * 0.55);
      c.lineTo(gx - gem * 0.55, gy);
      c.closePath();
      c.fill();
    }

    // 조작 안내
    if (L.hint && L.hintText) {
      c.font = `600 ${clamp(L.hint.h * 0.5, 10, 13).toFixed(1)}px "Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = 'rgba(215,185,220,.62)';
      c.fillText(L.hintText, L.hint.x + L.hint.w / 2, L.hint.y + L.hint.h / 2, L.hint.w);
    }
    this.chrome = layer.canvas;
  }

  private drawPanel(c: CanvasRenderingContext2D, r: Rect, dpr: number): void {
    const rad = clamp(Math.min(r.w, r.h) * 0.14, 8, 16);
    c.save();
    c.shadowColor = 'rgba(0,0,0,.5)';
    c.shadowBlur = 16 * dpr;
    c.shadowOffsetY = 4 * dpr;
    const g = c.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, 'rgba(58,22,74,.92)');
    g.addColorStop(1, 'rgba(24,8,34,.94)');
    c.fillStyle = g;
    rrect(c, r.x, r.y, r.w, r.h, rad);
    c.fill();
    c.restore();
    c.strokeStyle = 'rgba(246,196,69,.42)';
    c.lineWidth = 1.2;
    rrect(c, r.x + 0.6, r.y + 0.6, r.w - 1.2, r.h - 1.2, rad);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.07)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(r.x + rad, r.y + 2.2);
    c.lineTo(r.x + r.w - rad, r.y + 2.2);
    c.stroke();
  }

  private ensureScene(L: Layout): void {
    const cur = this.cur;
    if (!cur) return;
    const k = L.s * this.dpr;
    const key = `${this.G.stageIdx}|${k.toFixed(3)}|${this.lowFx()}`;
    if (this.scene && key === this.sceneKey) return;
    this.sceneKey = key;
    this.scene = buildScene(cur, this.G.stageIdx, k, this.lowFx());
  }

  /* ---------------- 게임 화면 (논리 좌표) ---------------- */

  private drawWorld(c: CanvasRenderingContext2D, k: number): void {
    const cur = this.cur;
    if (!cur) return;
    const t = this.real;
    const fr = this.G.frames;
    const pal = paletteFor(this.G.stageIdx);
    const low = this.lowFx();
    const a = this.G.mode === 'play' || this.G.mode === 'attract' ? clamp(this.acc / STEP_MS, 0, 1) : 1;

    /* 초롱 + 불빛 */
    for (let i = 0; i < LANTERNS.length; i++) {
      const ln = LANTERNS[i];
      if (!ln) continue;
      const [lx, drop] = ln;
      if (!low) {
        const flick = 0.75 + Math.sin(t * 7.3 + i * 2.1) * 0.08 + Math.sin(t * 13 + i) * 0.05;
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.5 * flick;
        const gsz = 92;
        c.drawImage(this.glow(pal.lantern), lx - gsz / 2, drop + 20 - gsz / 2, gsz, gsz);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      }
      drawLantern(c, lx, drop, pal.lantern, t, i);
    }

    /* 금가루 */
    if (!low) {
      c.globalCompositeOperation = 'lighter';
      const n = Math.round(22 * this.particleScale());
      for (let i = 0; i < n; i++) {
        const x = ((i * 97 + t * 14) % (CW + 40)) - 20;
        const y = ((i * 67 + Math.sin(t * 0.7 + i) * 22) % (CH * 0.8)) + 20;
        const al = 0.25 + 0.2 * Math.sin(t * 2.4 + i * 1.3);
        c.globalAlpha = al;
        const sz = 7 + (i % 3) * 2;
        c.drawImage(this.glow('#ffe9a3'), x - sz / 2, y - sz / 2, sz, sz);
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }

    /* v2.2 사원 화로 — 꺼짐(불씨) · 깜빡 경고 · 활활 */
    for (const br of cur.braziers) {
      const stt = this.brazierState(br);
      const u = this.brazierBurn(br);
      if (!low) {
        c.globalCompositeOperation = 'lighter';
        const ga = stt === 'burn' ? 0.6 + 0.15 * Math.sin(t * 20) : stt === 'warn' ? 0.25 + 0.25 * Math.abs(Math.sin(t * 14)) : 0.12;
        c.globalAlpha = ga;
        const gs = stt === 'burn' ? 70 : 40;
        c.drawImage(this.glow('#ff8a3a'), br.x - gs / 2, br.y - (stt === 'burn' ? 52 : 26), gs, stt === 'burn' ? 64 : 34);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      }
      drawBrazierFlame(c, br.x, br.y - 7, stt, u, t + br.offset * 0.1);
    }

    /* 과일 */
    for (const it of cur.items) {
      if (it.taken) continue;
      const bob = Math.sin(fr / 18 + it.phase) * 2;
      const cy = it.y - 11 + bob;
      c.fillStyle = 'rgba(0,0,0,.32)';
      c.beginPath();
      c.ellipse(it.x, it.y - 0.8, 7 - bob * 0.5, 2.2, 0, 0, TAU);
      c.fill();
      if (it.kind === 'egg' && !low) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.55 + 0.2 * Math.sin(t * 3 + it.phase);
        c.drawImage(this.glow('#ffd75e'), it.x - 22, cy - 22, 44, 44);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      }
      const icon = this.itemIcon(it.kind, k);
      const sc = 1 + Math.sin(fr / 18 + it.phase + 1.2) * 0.03;
      const sz = 26 * sc;
      c.drawImage(icon, it.x - sz / 2, cy - sz / 2, sz, sz);
      // 반짝임
      const tw = (t * 0.55 + it.phase * 0.31) % 1;
      if (tw < 0.12 && !low) {
        const sa = Math.sin((tw / 0.12) * Math.PI);
        c.globalAlpha = sa;
        c.fillStyle = '#fff';
        starPath(c, it.x + 5, cy - 6, 3.4 * sa + 0.5, 0.2, 4, 0);
        c.fill();
        c.globalAlpha = 1;
      }
    }

    /* 복주머니 */
    for (const p of cur.pots) {
      if (p.broken) continue;
      const bob = Math.sin(fr / 22 + p.phase) * 1.5;
      const wob = Math.sin(t * 2.2 + p.phase) * 0.06 + (Math.sin(t * 9 + p.phase) * 0.08) * Math.max(0, Math.sin(t * 0.9 + p.phase) - 0.8) * 5;
      c.fillStyle = 'rgba(0,0,0,.34)';
      c.beginPath();
      c.ellipse(p.x, p.y - 0.8, 9, 2.4, 0, 0, TAU);
      c.fill();
      if (!low) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.28 + 0.12 * Math.sin(t * 2.6 + p.phase);
        c.drawImage(this.glow('#ff8a50'), p.x - 20, p.y - 34, 40, 40);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      }
      const icon = this.itemIcon('pouch', k);
      c.save();
      c.translate(p.x, p.y + bob * 0.3);
      c.rotate(wob);
      c.drawImage(icon, -15, -28, 30, 30);
      c.restore();
    }

    /* 클로우 */
    const clowH = CLOW_DRAW_H;
    const clow = this.sprite('clow', clowH * k);
    const csc = clowH / Math.max(1, clow.img.height - clow.pad * 2);
    const cw = clow.img.width * csc;
    const chFull = clow.img.height * csc;
    const asleep = this.bellT > 0;
    for (const e of cur.clows) {
      const x = lerp(e.prevX ?? e.x, e.x, a);
      const bob = asleep ? Math.sin(t * 1.4 + e.phase) * 0.8 : Math.sin(t * 3.2 + e.phase) * 1.6;
      const by = e.y - 3 + bob;
      c.fillStyle = 'rgba(0,0,0,.36)';
      c.beginPath();
      c.ellipse(x, e.y - 0.8, 11 - bob * 0.6, 2.4, 0, 0, TAU);
      c.fill();
      if (!low) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.42 + 0.12 * Math.sin(t * 4 + e.phase);
        c.drawImage(this.glow('#a65bff'), x - 30, by - clowH * 0.82, 60, 54);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        // 연기 꼬리
        c.fillStyle = 'rgba(120,60,200,.28)';
        for (let i = 0; i < 3; i++) {
          const ph = (t * 1.6 + i / 3 + e.phase) % 1;
          c.globalAlpha = (1 - ph) * 0.6;
          c.beginPath();
          c.arc(x - e.dir * (4 + ph * 10) + Math.sin(ph * 9 + i) * 2, by - 4 + ph * 2, 3.6 * (1 - ph * 0.5), 0, TAU);
          c.fill();
        }
        c.globalAlpha = 1;
      }
      c.save();
      c.translate(x, by);
      c.scale(e.dir >= 0 ? 1 : -1, 1);
      c.rotate(asleep ? 0.12 : Math.sin(t * 3.2 + e.phase) * 0.04);
      c.drawImage(clow.img, -cw / 2, -clowH - clow.pad * csc, cw, chFull);
      c.restore();
      /* v2.2: 멈춤 방울 — 잠든 클로우 위로 Z 가 피어오른다 (깨기 1초 전엔 깜빡) */
      if (asleep && (this.bellT > 60 || Math.sin(t * 20) > -0.2)) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.35;
        c.drawImage(this.glow('#9fdcff'), x - 24, by - clowH - 4, 48, 40);
        c.restore();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        for (let i = 0; i < 3; i++) {
          const ph = (t * 0.7 + i / 3 + e.phase * 0.1) % 1;
          c.globalAlpha = Math.sin(ph * Math.PI);
          c.font = this.pixelFont(6 + ph * 5);
          c.lineWidth = 2.4;
          c.strokeStyle = 'rgba(20,24,60,.85)';
          const zx = x + 8 + ph * 10 + Math.sin(ph * 6) * 2;
          const zy = by - clowH - ph * 18;
          c.strokeText('Z', zx, zy);
          c.fillStyle = '#d8f1ff';
          c.fillText('Z', zx, zy);
        }
        c.globalAlpha = 1;
      }
    }

    /* 리스폰 링 */
    if (this.respawnT > 0) {
      const r = 26 * (1 - this.respawnT) + 6;
      c.strokeStyle = `rgba(255,233,163,${(this.respawnT * 0.9).toFixed(3)})`;
      c.lineWidth = 2.2;
      c.beginPath();
      c.ellipse(START_X, START_Y - 20, r, r * 1.1, 0, 0, TAU);
      c.stroke();
    }

    /* 맞은 자리 잔상 */
    if (this.deathFx) {
      const d = this.deathFx;
      const p = d.t / 1.1;
      const spr = this.sprite(this.G.char, DUCK_DRAW_H * k);
      const dh = DUCK_DRAW_H;
      const dw = (spr.img.width / spr.img.height) * dh;
      c.save();
      c.globalAlpha = (1 - p) * 0.7;
      c.translate(d.x, d.y - p * 26);
      c.scale(d.face, 1);
      c.drawImage(spr.white, -dw / 2, -dh, dw, dh);
      c.restore();
    }

    /* 플레이어 */
    if (this.koFx) this.drawKo(c, k);
    else this.drawPlayer(c, k, a);
    if (!this.koFx && (this.bellT > 0 || this.magnetT > 0)) this.drawPowerups(c, a, t);

    /* 파티클 */
    const glowOk = !low;
    for (const p of this.particles) {
      const al = Math.max(0, p.life / p.max);
      if (glowOk) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = al * 0.7;
        const gs = p.size * 5;
        c.drawImage(this.glow(p.color), p.x - gs / 2, p.y - gs / 2, gs, gs);
        c.globalCompositeOperation = 'source-over';
      }
      c.globalAlpha = al;
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.size * 0.55, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;

    /* 링 */
    for (const r of this.rings) {
      c.strokeStyle = r.color;
      c.globalAlpha = Math.max(0, r.life) * 0.9;
      c.lineWidth = 2.4 * r.life + 0.4;
      c.beginPath();
      c.arc(r.x, r.y, r.r, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;

    /* 점수 팝업 — 화면 크기와 무관하게 읽을 수 있는 크기로 */
    const L = this.layout;
    const s = L ? L.s : 1;
    const popCss = clamp(10 + s * 8, 12, 22);
    const size = popCss / s;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    for (const p of this.popups) {
      const life = p.max - p.life;
      const al = Math.min(1, p.life / 18);
      const pop = life < 8 ? easeOutBack(life / 8) : 1;
      const korean = /[가-힣]/.test(p.text);
      c.font = korean ? this.displayFont(size * 1.15 * pop) : this.pixelFont(size * 0.78 * pop);
      c.globalAlpha = al;
      c.lineWidth = size * 0.28;
      c.strokeStyle = 'rgba(30,6,24,.92)';
      const px = clamp(p.x, 40, CW - 40);
      c.strokeText(p.text, px, p.y);
      c.fillStyle = p.color || '#ffe9a3';
      c.fillText(p.text, px, p.y);
    }
    c.globalAlpha = 1;
  }

  /** v2.2: 켜져 있는 멈춤 방울 · 과일 자석 — 머리 위 아이콘 + 남은 시간 고리, 자석 반경 */
  private drawPowerups(c: CanvasRenderingContext2D, a: number, t: number): void {
    const p = this.player;
    const px = lerp(p.prevX ?? p.x, p.x, a);
    const py = lerp(p.prevY ?? p.y, p.y, a);
    const PB = BALANCE.pouch;
    const list: Array<['bell' | 'magnet', number]> = [];
    if (this.bellT > 0) list.push(['bell', this.bellT / PB.bellFrames]);
    if (this.magnetT > 0) list.push(['magnet', this.magnetT / PB.magnetFrames]);
    if (this.magnetT > 0) {
      c.save();
      c.strokeStyle = `rgba(255,154,184,${(0.25 + 0.15 * Math.sin(t * 6)).toFixed(3)})`;
      c.setLineDash([5, 7]);
      c.lineDashOffset = -t * 30;
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(px, py - PH / 2, PB.magnetRadius, 0, TAU);
      c.stroke();
      c.restore();
    }
    list.forEach(([kind, left], i) => {
      const cx = px + (i - (list.length - 1) / 2) * 22;
      const cy = py - PH - 30 + Math.sin(t * 4 + i) * 1.5;
      if (left < 0.2 && Math.sin(t * 18) < 0) return;
      c.fillStyle = 'rgba(20,10,40,.72)';
      c.beginPath();
      c.arc(cx, cy, 10, 0, TAU);
      c.fill();
      c.strokeStyle = kind === 'bell' ? '#bfe8ff' : '#ff9ab8';
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(cx, cy, 10, -Math.PI / 2, -Math.PI / 2 + TAU * left);
      c.stroke();
      c.save();
      c.translate(cx, cy);
      c.scale(0.62, 0.62);
      if (kind === 'bell') drawBellArt(c);
      else drawMagnetArt(c);
      c.restore();
    });
  }

  private drawPlayer(c: CanvasRenderingContext2D, k: number, a: number): void {
    const p = this.player;
    if (p.dead) return;
    const x = lerp(p.prevX ?? p.x, p.x, a);
    const y = lerp(p.prevY ?? p.y, p.y, a);
    const spr = this.sprite(this.G.char, DUCK_DRAW_H * k);
    const dh = DUCK_DRAW_H;
    const dw = (spr.img.width / spr.img.height) * dh;
    const t = this.real;
    const moving = Math.abs(p.vx) > 0.2 && !p.climbing && p.onGround;
    let sx = 1;
    let sy = 1;
    let rot = 0;
    let lift = 0;
    let ox = 0;
    if (p.climbing) {
      const ph = p.y * 0.42;
      rot = Math.sin(ph) * 0.07;
      ox = Math.sin(ph) * 1.2;
      lift = Math.abs(Math.cos(ph)) * 1.2;
    } else if (!p.onGround) {
      if (p.vy < -1) {
        sy = 1.07;
        sx = 0.94;
      } else if (p.vy > 2) {
        sy = 1.03;
        sx = 0.97;
      }
      rot = clamp(p.vx * 0.012, -0.05, 0.05) * p.facing;
    } else if (moving) {
      const ph = p.animT * 0.36;
      lift = Math.abs(Math.sin(ph)) * 2.4;
      rot = Math.sin(ph) * 0.06;
    } else {
      sy = 1 + Math.sin(t * 3) * 0.015;
    }
    if (this.landFx > 0 && p.onGround) {
      sy *= 1 - this.landFx * 0.14;
      sx *= 1 + this.landFx * 0.1;
    }

    // 그림자
    if (p.onGround || p.climbing) {
      c.fillStyle = 'rgba(0,0,0,.36)';
      c.beginPath();
      c.ellipse(x, y - 0.6, 11 - lift * 0.8, 2.6, 0, 0, TAU);
      c.fill();
    }

    const inv = p.invT > 0;
    const blinkHide = inv && Math.floor(p.invT / 4) % 2 === 0;
    c.save();
    c.translate(x + ox, y - lift);
    c.rotate(rot);
    c.scale(sx * (p.facing < 0 ? -1 : 1), sy);
    c.globalAlpha = blinkHide ? 0.32 : 1;
    c.drawImage(spr.img, -dw / 2, -dh, dw, dh);
    if (inv && p.invT > BALANCE.invulnFrames - 12) {
      c.globalAlpha = (p.invT - (BALANCE.invulnFrames - 12)) / 12;
      c.drawImage(spr.white, -dw / 2, -dh, dw, dh);
    }
    c.restore();
    c.globalAlpha = 1;
  }

  private drawKo(c: CanvasRenderingContext2D, k: number): void {
    const ko = this.koFx;
    if (!ko) return;
    const spr = this.sprite(this.G.char, DUCK_DRAW_H * k);
    const dh = DUCK_DRAW_H;
    const dw = (spr.img.width / spr.img.height) * dh;
    const tt = ko.t;
    const hop = tt < 0.25 ? 0 : (tt - 0.25) * 1.0;
    const y = ko.y - 200 * hop + 333 * hop * hop;
    if (y - dh > CH + 40) return;
    c.save();
    c.translate(ko.x, Math.min(y, CH + dh + 40));
    c.rotate(tt < 0.25 ? 0 : (tt - 0.25) * 7 * ko.face);
    c.scale(ko.face, 1);
    c.drawImage(spr.img, -dw / 2, -dh * 0.6, dw, dh);
    if (tt < 0.25) {
      c.globalAlpha = 1 - tt / 0.25;
      c.drawImage(spr.white, -dw / 2, -dh * 0.6, dw, dh);
    }
    c.restore();
    c.globalAlpha = 1;
  }

  /* ---------------- 게임 화면 위 오버레이 ---------------- */

  private drawFieldOverlay(c: CanvasRenderingContext2D, _k: number, L: Layout): void {
    const s = L.s;
    const m = this.G.mode;
    const t = this.real;

    // 시간 촉박 → 붉은 테두리
    if ((m === 'play' || m === 'intro') && this.G.timeLeft <= 600 && this.G.timeMax > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 7);
      const vg = c.createRadialGradient(CW / 2, CH / 2, CH * 0.42, CW / 2, CH / 2, CW * 0.68);
      vg.addColorStop(0, 'rgba(255,40,60,0)');
      vg.addColorStop(1, `rgba(255,40,60,${(0.16 + pulse * 0.16).toFixed(3)})`);
      c.fillStyle = vg;
      c.fillRect(0, 0, CW, CH);
    }

    // 피격 섬광
    if (this.flashA > 0.01) {
      c.fillStyle = `rgba(${this.flashColor},${this.flashA.toFixed(3)})`;
      c.fillRect(0, 0, CW, CH);
    }

    // 클리어: 화면을 살짝 어둡게
    if (m === 'clear') {
      const p = clamp((170 - this.G.clearT) / 20, 0, 1);
      c.fillStyle = `rgba(10,3,18,${(p * 0.35).toFixed(3)})`;
      c.fillRect(0, 0, CW, CH);
    }
    if (m === 'pause' || (m === 'intro' && this.introKind === 'resume')) {
      c.fillStyle = 'rgba(10,3,18,.45)';
      c.fillRect(0, 0, CW, CH);
    }
    if (m === 'over') {
      const p = clamp((t - this.overAt) / 0.8, 0, 1);
      c.fillStyle = `rgba(10,3,18,${(p * 0.55).toFixed(3)})`;
      c.fillRect(0, 0, CW, CH);
    }

    // 배너
    if (this.G.bannerVisible && this.G.bannerTimer > 0 && m !== 'attract') this.drawBanner(c, s);

    // 카운트다운
    if (m === 'intro' && this.introKind === 'resume') {
      const n = Math.max(1, Math.ceil(this.G.introT / 24));
      const ph = 1 - ((this.G.introT - 1) % 24) / 24;
      const sc = 1.5 - easeOutBack(Math.min(1, ph * 2.2)) * 0.5;
      const sizeCss = clamp(L.field.h * 0.28, 48, 140);
      this.outlined(c, String(n), CW / 2, CH / 2, (sizeCss / s) * sc, this.pixelFont.bind(this), 1 - Math.max(0, ph - 0.75) * 3);
    }
    // 스테이지 시작 READY / GO
    if (m === 'intro' && this.introKind === 'stage' && this.G.introT < 34) {
      const sizeCss = clamp(L.field.h * 0.075, 14, 34);
      const blink = Math.floor(t * 6) % 2 === 0 ? 1 : 0.55;
      this.outlined(c, 'READY', CW / 2, CH * 0.69, sizeCss / s, this.pixelFont.bind(this), blink, '#ffe9a3');
    }
    if (m === 'play' && this.goT > 0) {
      const p = 1 - this.goT / 36;
      const sizeCss = clamp(L.field.h * 0.16, 30, 86);
      this.outlined(c, 'GO!', CW / 2, CH / 2, (sizeCss / s) * (0.8 + easeOutBack(Math.min(1, p * 3)) * 0.3), this.pixelFont.bind(this), 1 - Math.max(0, p - 0.6) / 0.4, '#ffe27a');
    }

    // CRT
    if (this.settings.crt) {
      c.fillStyle = 'rgba(0,0,0,.16)';
      const step = Math.max(2, 2.2 / s);
      for (let y = 0; y < CH; y += step * 1.5) c.fillRect(0, y, CW, step * 0.5);
      const cg = c.createRadialGradient(CW / 2, CH / 2, CH * 0.3, CW / 2, CH / 2, CW * 0.7);
      cg.addColorStop(0, 'rgba(0,0,0,0)');
      cg.addColorStop(1, 'rgba(0,0,0,.3)');
      c.fillStyle = cg;
      c.fillRect(0, 0, CW, CH);
    }
  }

  private outlined(
    c: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    size: number,
    font: (n: number) => string,
    alpha = 1,
    fill?: string,
    maxW = CW * 0.92,
  ): void {
    if (alpha <= 0) return;
    c.save();
    c.globalAlpha = clamp(alpha, 0, 1);
    c.font = font(size);
    const mw = c.measureText(text).width;
    if (mw > maxW) {
      size *= maxW / mw;
      c.font = font(size);
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = size * 0.22;
    c.strokeStyle = 'rgba(28,6,22,.95)';
    c.strokeText(text, x, y);
    if (fill) c.fillStyle = fill;
    else {
      const g = c.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
      g.addColorStop(0, '#fffbe0');
      g.addColorStop(0.45, '#ffd75e');
      g.addColorStop(1, '#e08a1a');
      c.fillStyle = g;
    }
    c.fillText(text, x, y);
    c.restore();
  }

  private drawBanner(c: CanvasRenderingContext2D, s: number): void {
    const timer = this.G.bannerTimer;
    const life = 110 - timer;
    const inP = clamp(life / 12, 0, 1);
    const outP = clamp(timer / 14, 0, 1);
    const al = Math.min(inP, outP);
    const main = this.G.bannerMain;
    const sub = this.G.bannerSub;
    const bad = main === '추락!' || main === 'MISS!' || main === 'TIME OVER!';
    const clear = main === 'STAGE CLEAR!';
    const fieldCssW = CW * s;
    const mainCss = clamp(fieldCssW * (clear ? 0.072 : 0.068), 20, 54);
    const subCss = clamp(fieldCssW * 0.03, 11, 20);
    const ms = mainCss / s;
    const ss = subCss / s;
    const cy = CH * 0.45;
    const bandH = ms * 1.25 + (sub ? ss * 1.9 : 0) + 22 / s;
    // 띠
    c.save();
    c.globalAlpha = al;
    const bw = CW * (0.4 + 0.6 * easeOutBack(inP));
    const bx = (CW - bw) / 2;
    const bg = c.createLinearGradient(bx, 0, bx + bw, 0);
    const col = bad ? '120,10,30' : '30,8,44';
    bg.addColorStop(0, `rgba(${col},0)`);
    bg.addColorStop(0.18, `rgba(${col},.86)`);
    bg.addColorStop(0.82, `rgba(${col},.86)`);
    bg.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = bg;
    c.fillRect(bx, cy - bandH / 2, bw, bandH);
    const lg = c.createLinearGradient(bx, 0, bx + bw, 0);
    const lc = bad ? '255,120,130' : '246,196,69';
    lg.addColorStop(0, `rgba(${lc},0)`);
    lg.addColorStop(0.5, `rgba(${lc},.95)`);
    lg.addColorStop(1, `rgba(${lc},0)`);
    c.fillStyle = lg;
    const lw = Math.max(1.2 / s, 1);
    c.fillRect(bx, cy - bandH / 2, bw, lw);
    c.fillRect(bx, cy + bandH / 2 - lw, bw, lw);
    c.restore();

    const korean = /[가-힣]/.test(main);
    const mainY = sub ? cy - ss * 0.75 : cy;
    const scale = 0.7 + 0.3 * easeOutBack(inP);
    this.outlined(c, main, CW / 2, mainY, ms * scale * (korean ? 1.25 : 1), korean ? this.displayFont.bind(this) : this.pixelFont.bind(this), al, bad ? '#ffd0d4' : undefined);
    if (sub) {
      c.save();
      c.globalAlpha = al;
      c.font = this.displayFont(ss);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = ss * 0.25;
      c.strokeStyle = 'rgba(20,4,16,.9)';
      const sy = mainY + ms * 0.62 + ss * 0.85;
      c.strokeText(sub, CW / 2, sy, CW * 0.9);
      c.fillStyle = '#fff3d6';
      c.fillText(sub, CW / 2, sy, CW * 0.9);
      c.restore();
    }
  }

  /* ---------------- HUD (CSS px 좌표) ---------------- */

  private drawHud(c: CanvasRenderingContext2D, L: Layout): void {
    if (this.G.mode === 'attract') return;
    const b = L.blocks;
    const t = this.real;
    const fv = `${this.fontsVersion}|${this.imagesVersion}|${this.G.char}`;
    const sec = Math.max(0, Math.ceil(this.G.timeLeft / 60));
    const pct = this.G.timeMax > 0 ? Math.round((this.G.timeLeft / this.G.timeMax) * 300) : 300;
    const low = sec <= 10 && (this.G.mode === 'play' || this.G.mode === 'intro' || this.G.mode === 'pause');
    const q = (v: number, n: number): number => Math.round(v * n);
    const lostAgo = t - this.livesLostAt;
    const combo = this.G.combo > 1 && this.G.comboT > 0;
    const loopN = Math.floor(this.G.stageIdx / STAGES.length);
    let fruits = 0;
    let pots = 0;
    if (this.cur) {
      for (const it of this.cur.items) if (!it.taken) fruits++;
      for (const p of this.cur.pots) if (!p.broken) pots++;
    }
    const hi = Math.max(this.G.hi, this.G.score);
    if (b.score) this.hudBlock(c, 'score', b.score, `${Math.round(this.displayScore)}|${fv}`, (g) => this.hudScore(g, b.score as Rect, 'SCORE', this.displayScore, true));
    if (b.hi) this.hudBlock(c, 'hi', b.hi, `${hi}|${fv}`, (g) => this.hudScore(g, b.hi as Rect, 'HI-SCORE', hi, false));
    if (b.stage) this.hudBlock(c, 'stage', b.stage, `${this.G.stageIdx}|${fv}`, (g) => this.hudStage(g, b.stage as Rect));
    if (b.lives) this.hudBlock(c, 'lives', b.lives, `${this.G.lives}|${lostAgo < 0.6 ? q(lostAgo, 30) : -1}|${fv}`, (g) => this.hudLives(g, b.lives as Rect));
    if (b.time) this.hudBlock(c, 'time', b.time, `${sec}|${pct}|${low ? q(Math.sin(t * 8), 3) : 'n'}|${fv}`, (g) => this.hudTime(g, b.time as Rect));
    if (b.collect) this.hudBlock(c, 'collect', b.collect, `${fruits}|${pots}|${fv}`, (g) => this.hudCollect(g, b.collect as Rect));
    if (b.combo) this.hudBlock(c, 'combo', b.combo, combo ? `${this.G.combo}|${q(this.G.comboT, 0.5)}|${q(Math.max(0, Math.sin(t * 10)), 3)}|${fv}` : `off|${fv}`, (g) => this.hudCombo(g, b.combo as Rect));
    if (b.char) this.hudBlock(c, 'char', b.char, `${q(Math.sin(t * 2.2), 4)}|${fv}`, (g) => this.hudChar(g, b.char as Rect));
    if (b.legend) this.hudBlock(c, 'legend', b.legend, fv, (g) => this.hudLegend(g, b.legend as Rect));
    if (b.route) this.hudBlock(c, 'route', b.route, `${this.G.stageIdx % STAGES.length}|${loopN}|${q(Math.sin(t * 4), 4)}|${fv}`, (g) => this.hudRoute(g, b.route as Rect));
  }

  private hudBlock(c: CanvasRenderingContext2D, name: HudBlock, r: Rect, key: string, draw: (g: CanvasRenderingContext2D) => void): void {
    const dpr = this.dpr;
    const pad = 10;
    const w = Math.max(1, Math.ceil((r.w + pad * 2) * dpr));
    const h = Math.max(1, Math.ceil((r.h + pad * 2) * dpr));
    let e = this.hudCache.get(name);
    if (!e || e.canvas.width !== w || e.canvas.height !== h) {
      const l = makeLayer(w, h);
      e = { key: '', canvas: l.canvas, ctx: l.ctx };
      this.hudCache.set(name, e);
    }
    if (e.key !== key) {
      e.key = key;
      const g = e.ctx;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      g.setTransform(dpr, 0, 0, dpr, (pad - r.x) * dpr, (pad - r.y) * dpr);
      g.globalAlpha = 1;
      draw(g);
    }
    c.drawImage(e.canvas, r.x - pad, r.y - pad, w / dpr, h / dpr);
  }

  private label(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left', color = C.muted): void {
    c.font = this.pixelFont(size);
    c.textAlign = align;
    c.textBaseline = 'top';
    c.fillStyle = color;
    c.fillText(text, x, y);
  }

  private hudScore(c: CanvasRenderingContext2D, r: Rect, label: string, value: number, big: boolean): void {
    const ls = clamp(r.h * (big ? 0.2 : 0.24), 6.5, 12);
    this.label(c, label, r.x, r.y, ls, 'left', big ? C.muted : 'rgba(199,169,214,.8)');
    const digits = String(Math.max(0, Math.round(value))).padStart(6, '0');
    const avail = r.h - ls - 6;
    const vs = Math.max(6, Math.min(avail * (big ? 0.95 : 0.85), r.w / (digits.length * 1.02)));
    const y = r.y + ls + 4 + (avail - vs) / 2 + vs / 2;
    c.font = this.pixelFont(vs);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    // 앞자리 0 은 흐리게
    const lead = digits.length - String(Math.max(0, Math.round(value))).length;
    let x = r.x;
    const cw = c.measureText('0').width;
    for (let i = 0; i < digits.length; i++) {
      const ch = digits[i] ?? '0';
      if (i < lead) {
        c.fillStyle = 'rgba(246,196,69,.2)';
        c.fillText(ch, x, y);
      } else {
        c.lineWidth = Math.max(2, vs * 0.2);
        c.lineJoin = 'round';
        c.strokeStyle = 'rgba(20,4,16,.9)';
        c.strokeText(ch, x, y);
        if (big) {
          const g = c.createLinearGradient(0, y - vs / 2, 0, y + vs / 2);
          g.addColorStop(0, '#fffbe0');
          g.addColorStop(0.5, '#ffd75e');
          g.addColorStop(1, '#e8961c');
          c.fillStyle = g;
        } else c.fillStyle = C.cream;
        c.fillText(ch, x, y);
      }
      x += cw;
    }
  }

  private hudStage(c: CanvasRenderingContext2D, r: Rect): void {
    const loop = Math.floor(this.G.stageIdx / STAGES.length) + 1;
    const tall = r.h > 36 && !this.layout?.inline;
    const name = this.cur ? this.cur.name : '';
    if (tall) {
      const ls = clamp(r.h * 0.18, 6.5, 11);
      this.label(c, loop > 1 ? `STAGE · LOOP ${loop}` : 'STAGE', r.x, r.y, ls, 'left', loop > 1 ? '#ff9ec0' : C.muted);
      const ns = Math.min(r.h * 0.36, r.w * 0.2);
      c.font = this.pixelFont(ns);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const ny = r.y + ls + 5 + ns / 2;
      c.lineWidth = Math.max(2, ns * 0.2);
      c.strokeStyle = 'rgba(20,4,16,.9)';
      const num = pad2(this.localStage());
      c.strokeText(num, r.x, ny);
      c.fillStyle = C.gold;
      c.fillText(num, r.x, ny);
      const nw = c.measureText(num).width;
      const ts = clamp(r.h * 0.3, 11, 22);
      c.font = this.displayFont(ts);
      c.fillStyle = C.cream;
      c.fillText(name, r.x + nw + ts * 0.5, ny + 1, r.w - nw - ts * 0.5);
    } else {
      const ns = clamp(r.h * 0.42, 8, 19);
      const chipW = ns * 4.9;
      c.fillStyle = 'rgba(246,196,69,.16)';
      rrect(c, r.x, r.y + r.h * 0.12, chipW, r.h * 0.76, r.h * 0.38);
      c.fill();
      c.strokeStyle = 'rgba(246,196,69,.5)';
      c.lineWidth = 1;
      c.stroke();
      c.font = this.pixelFont(ns * 0.78);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = C.gold;
      c.fillText(`ST ${pad2(this.localStage())}`, r.x + chipW / 2, r.y + r.h / 2 + 0.5);
      const ts = clamp(r.h * 0.56, 11, 26);
      c.font = this.displayFont(ts);
      c.textAlign = 'left';
      c.fillStyle = C.cream;
      const label = loop > 1 ? `${name} · LOOP ${loop}` : name;
      c.fillText(label, r.x + chipW + 7, r.y + r.h / 2 + 1, r.w - chipW - 8);
    }
  }

  private hudLives(c: CanvasRenderingContext2D, r: Rect): void {
    const tall = r.h > 36 && !this.layout?.inline;
    let y = r.y;
    let h = r.h;
    if (tall) {
      const ls = clamp(r.h * 0.2, 6.5, 11);
      this.label(c, 'LIFE', r.x, r.y, ls);
      y = r.y + ls + 4;
      h = r.h - ls - 4;
    }
    const n = 3;
    const size = Math.min(h, (r.w - (n - 1) * 4) / n);
    const gap = Math.min(6, size * 0.18);
    const total = n * size + (n - 1) * gap;
    let x = tall ? r.x : r.x + r.w - total;
    const lostAgo = this.real - this.livesLostAt;
    for (let i = 0; i < n; i++) {
      const alive = i < this.G.lives;
      const justLost = !alive && i === this.G.lives && lostAgo < 0.6;
      const icon = this.faceIcon(this.G.char, size * this.dpr, !alive);
      const cx = x + size / 2;
      const cy = y + h / 2;
      c.save();
      c.translate(cx, cy);
      if (justLost) {
        const p = lostAgo / 0.6;
        c.rotate(Math.sin(p * 20) * 0.3 * (1 - p));
        c.scale(1 + (1 - p) * 0.35, 1 + (1 - p) * 0.35);
      }
      c.globalAlpha = alive ? 1 : 0.35;
      if (icon) c.drawImage(icon, -size / 2, -size / 2, size, size);
      else {
        c.fillStyle = alive ? C.gold : '#555';
        c.beginPath();
        c.arc(0, 0, size * 0.42, 0, TAU);
        c.fill();
      }
      c.restore();
      x += size + gap;
    }
    c.globalAlpha = 1;
  }

  private hudTime(c: CanvasRenderingContext2D, r: Rect): void {
    const pct = this.G.timeMax > 0 ? clamp(this.G.timeLeft / this.G.timeMax, 0, 1) : 1;
    const sec = Math.max(0, Math.ceil(this.G.timeLeft / 60));
    const low = sec <= 10 && (this.G.mode === 'play' || this.G.mode === 'intro' || this.G.mode === 'pause');
    const tall = r.h > 30 && !this.layout?.inline;
    let barY = r.y;
    let barH = r.h;
    if (tall) {
      const ls = clamp(r.h * 0.24, 6.5, 11);
      this.label(c, 'TIME', r.x, r.y, ls, 'left', low ? '#ff9aa4' : C.muted);
      barY = r.y + ls + 5;
      barH = r.h - ls - 5;
    }
    const numS = tall ? clamp(barH * 0.72, 7, 16) : clamp(barH * 0.62, 7, 18);
    c.font = this.pixelFont(numS);
    const numW = c.measureText('000').width + 6;
    const icon = barH;
    const bx = r.x + (tall ? 0 : icon + 4);
    const bw = r.w - numW - (tall ? 0 : icon + 4);
    // 시계
    if (!tall) {
      const cx = r.x + icon / 2;
      const cy = barY + barH / 2;
      c.strokeStyle = low ? '#ff8a96' : C.gold;
      c.lineWidth = Math.max(1.2, icon * 0.12);
      c.beginPath();
      c.arc(cx, cy, icon * 0.4, 0, TAU);
      c.stroke();
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx, cy - icon * 0.26);
      c.moveTo(cx, cy);
      c.lineTo(cx + icon * 0.18, cy);
      c.stroke();
    }
    const th = Math.min(barH, tall ? 14 : barH);
    const ty = barY + (barH - th) / 2;
    c.fillStyle = 'rgba(0,0,0,.45)';
    rrect(c, bx, ty, bw, th, th / 2);
    c.fill();
    if (pct > 0) {
      const g = c.createLinearGradient(bx, 0, bx + bw, 0);
      if (low) {
        const pulse = 0.5 + 0.5 * Math.sin(this.real * 8);
        g.addColorStop(0, '#ff3a4e');
        g.addColorStop(1, lighten('#ff5d6c', pulse * 0.3));
      } else if (pct < 0.35) {
        g.addColorStop(0, '#ff8a3a');
        g.addColorStop(1, '#ffc24c');
      } else {
        g.addColorStop(0, '#f6c445');
        g.addColorStop(1, '#ffe9a3');
      }
      c.fillStyle = g;
      rrect(c, bx + 1, ty + 1, Math.max(th - 2, (bw - 2) * pct), th - 2, (th - 2) / 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)';
      rrect(c, bx + 2, ty + 1.5, Math.max(0, (bw - 4) * pct), Math.max(1, (th - 2) * 0.32), (th - 2) / 4);
      c.fill();
    }
    c.font = this.pixelFont(numS);
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.lineWidth = Math.max(2, numS * 0.22);
    c.strokeStyle = 'rgba(20,4,16,.9)';
    const sy = ty + th / 2 + 0.5;
    c.strokeText(String(sec), r.x + r.w, sy);
    c.fillStyle = low ? '#ff8a96' : C.cream;
    c.fillText(String(sec), r.x + r.w, sy);
  }

  private hudCollect(c: CanvasRenderingContext2D, r: Rect): void {
    const cur = this.cur;
    let fruits = 0;
    let pots = 0;
    if (cur) {
      for (const it of cur.items) if (!it.taken) fruits++;
      for (const p of cur.pots) if (!p.broken) pots++;
    }
    const tall = r.h > 36 && !this.layout?.inline;
    let y = r.y;
    let h = r.h;
    if (tall) {
      const ls = clamp(r.h * 0.2, 6.5, 11);
      this.label(c, 'LEFT', r.x, r.y, ls);
      y = r.y + ls + 4;
      h = r.h - ls - 4;
    }
    const is = Math.min(h * 1.05, r.w * 0.2);
    const ts = clamp(h * 0.62, 9, 24);
    let x = r.x;
    const kdev = (is / 26) * this.dpr;
    const draw = (kind: FruitKind | 'pouch', n: number): void => {
      const icon = this.itemIcon(kind, kdev);
      const box = kind === 'pouch' ? 30 : 26;
      const sz = (is * box) / 26;
      c.drawImage(icon, x - (sz - is) / 2, y + h / 2 - sz / 2, sz, sz);
      x += is + 3;
      c.font = this.pixelFont(ts * 0.8);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = n === 0 ? C.ok : C.cream;
      const txt = n === 0 ? 'OK' : `×${n}`;
      c.fillText(txt, x, y + h / 2 + 0.5);
      x += c.measureText(txt).width + ts * 0.9;
    };
    draw('apple', fruits);
    draw('pouch', pots);
  }

  private hudCombo(c: CanvasRenderingContext2D, r: Rect): void {
    const combo = this.G.combo;
    const active = combo > 1 && this.G.comboT > 0;
    const tall = r.h > 34 && !this.layout?.inline;
    const ls = tall ? clamp(r.h * 0.22, 6.5, 12) : clamp(r.h * 0.36, 6.5, 14);
    const pulse = active ? 1 + Math.max(0, Math.sin(this.real * 10)) * 0.04 : 1;
    if (tall) {
      this.label(c, 'COMBO', r.x, r.y, ls, 'left', active ? '#ffb070' : C.muted);
      const vs = Math.min((r.h - ls - 10) * 0.9, r.w * 0.22) * pulse;
      c.font = this.pixelFont(vs);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const vy = r.y + ls + 4 + vs / 2;
      c.lineWidth = Math.max(2, vs * 0.2);
      c.strokeStyle = 'rgba(20,4,16,.9)';
      const txt = active ? `×${combo}` : '—';
      c.strokeText(txt, r.x, vy);
      c.fillStyle = active ? '#ffb070' : 'rgba(255,246,224,.3)';
      c.fillText(txt, r.x, vy);
      const bx = r.x + vs * 3.1;
      const bw = r.w - (bx - r.x);
      const bh = Math.max(5, vs * 0.36);
      if (bw > 20) {
        c.fillStyle = 'rgba(0,0,0,.45)';
        rrect(c, bx, vy - bh / 2, bw, bh, bh / 2);
        c.fill();
        if (active) {
          c.fillStyle = '#ff9d4a';
          rrect(c, bx, vy - bh / 2, Math.max(bh, bw * (this.G.comboT / 100)), bh, bh / 2);
          c.fill();
        }
      }
    } else {
      const cy = r.y + r.h / 2;
      c.font = this.pixelFont(ls);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = active ? '#ffb070' : 'rgba(199,169,214,.7)';
      c.fillText('COMBO', r.x, cy);
      const lw = c.measureText('COMBO ').width;
      const vs = clamp(r.h * 0.6, 9, 22) * pulse;
      c.font = this.pixelFont(vs);
      const txt = active ? `×${combo}` : '—';
      c.fillStyle = active ? '#ffcf8a' : 'rgba(255,246,224,.3)';
      c.fillText(txt, r.x + lw, cy + 0.5);
      const bx = r.x + lw + vs * 2.4;
      const bw = r.w - (bx - r.x);
      const bh = Math.max(4, r.h * 0.22);
      if (bw > 14) {
        c.fillStyle = 'rgba(0,0,0,.45)';
        rrect(c, bx, cy - bh / 2, bw, bh, bh / 2);
        c.fill();
        if (active) {
          c.fillStyle = '#ff9d4a';
          rrect(c, bx, cy - bh / 2, Math.max(bh, bw * (this.G.comboT / 100)), bh, bh / 2);
          c.fill();
        }
      }
    }
  }

  private hudChar(c: CanvasRenderingContext2D, r: Rect): void {
    const ls = clamp(r.w * 0.045, 7, 11);
    this.label(c, 'PLAYER 1', r.x, r.y, ls);
    const areaY = r.y + ls + 6;
    const areaH = r.h - ls - 6 - 30;
    // 받침 빛
    const cx = r.x + r.w / 2;
    const gy = areaY + areaH * 0.98;
    const g = c.createRadialGradient(cx, gy, 2, cx, gy, r.w * 0.5);
    g.addColorStop(0, 'rgba(246,196,69,.35)');
    g.addColorStop(1, 'rgba(246,196,69,0)');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(cx, gy, r.w * 0.48, r.w * 0.11, 0, 0, TAU);
    c.fill();
    const spr = this.sprite(this.G.char, Math.min(areaH, r.w * 1.1) * this.dpr);
    const h = Math.min(areaH, r.w * 1.1);
    const w = (spr.img.width / spr.img.height) * h;
    const bob = Math.sin(this.real * 2.2) * 2;
    c.drawImage(spr.img, cx - w / 2, areaY + areaH - h + bob, w, h);
    const ns = clamp(r.w * 0.11, 14, 24);
    c.font = this.displayFont(ns);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = ns * 0.2;
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(20,4,16,.9)';
    const nm = DUCK_IMAGES[this.G.char].label;
    c.strokeText(nm, cx, r.y + r.h - 13);
    c.fillStyle = C.goldHi;
    c.fillText(nm, cx, r.y + r.h - 13);
  }

  private hudLegend(c: CanvasRenderingContext2D, r: Rect): void {
    const ls = clamp(r.w * 0.045, 7, 11);
    this.label(c, 'POINTS', r.x, r.y, ls);
    const items: Array<[FruitKind | 'pouch', string]> = [
      ['apple', '100'],
      ['banana', '500'],
      ['cherry', '200'],
      ['egg', '1000'],
      ['strawberry', '300'],
      ['pouch', '300+'],
    ];
    const top = r.y + ls + 8;
    const rowH = (r.h - ls - 8) / 3;
    const colW = r.w / 2;
    const is = Math.min(rowH * 0.86, 30);
    const kdev = (is / 26) * this.dpr;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it) continue;
      const [kind, pts] = it;
      const cx = r.x + (i % 2) * colW;
      const cy = top + Math.floor(i / 2) * rowH + rowH / 2;
      const icon = this.itemIcon(kind, kdev);
      const box = kind === 'pouch' ? 30 : 26;
      const sz = (is * box) / 26;
      c.drawImage(icon, cx + (is - sz) / 2, cy - sz / 2, sz, sz);
      c.font = this.pixelFont(clamp(is * 0.36, 7, 11));
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = C.goldHi;
      c.fillText(pts, cx + is + 5, cy + 0.5, colW - is - 8);
    }
  }

  private hudRoute(c: CanvasRenderingContext2D, r: Rect): void {
    const ls = clamp(r.w * 0.045, 7, 11);
    const loop = Math.floor(this.G.stageIdx / STAGES.length) + 1;
    this.label(c, loop > 1 ? `ROUTE · LOOP ${loop}` : 'ROUTE', r.x, r.y, ls, 'left', loop > 1 ? '#ff9ec0' : C.muted);
    const n = STAGES.length;
    const cur = this.G.stageIdx % n;
    const top = r.y + ls + 8;
    const h = r.h - ls - 8;
    const d = Math.min(h * 0.86, (r.w - (n - 1) * 10) / n);
    const gap = (r.w - d * n) / (n - 1);
    const cy = top + h / 2;
    for (let i = 0; i < n; i++) {
      const cx = r.x + d / 2 + i * (d + gap);
      if (i < n - 1) {
        c.strokeStyle = i < cur ? 'rgba(246,196,69,.75)' : 'rgba(205,179,217,.25)';
        c.lineWidth = 2;
        c.setLineDash(i < cur ? [] : [3, 3]);
        c.beginPath();
        c.moveTo(cx + d / 2 + 2, cy);
        c.lineTo(cx + d / 2 + gap - 2, cy);
        c.stroke();
        c.setLineDash([]);
      }
      const done = i < cur;
      const now = i === cur;
      if (now) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.5 + 0.2 * Math.sin(this.real * 4);
        c.drawImage(this.glow('#f6c445'), cx - d, cy - d, d * 2, d * 2);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      }
      c.beginPath();
      c.arc(cx, cy, d / 2, 0, TAU);
      if (now) {
        const g = c.createLinearGradient(0, cy - d / 2, 0, cy + d / 2);
        g.addColorStop(0, '#ffe9a3');
        g.addColorStop(1, '#d9921c');
        c.fillStyle = g;
      } else c.fillStyle = done ? 'rgba(246,196,69,.32)' : 'rgba(0,0,0,.35)';
      c.fill();
      c.strokeStyle = now || done ? '#f6c445' : 'rgba(205,179,217,.35)';
      c.lineWidth = 1.4;
      c.stroke();
      c.font = this.pixelFont(d * 0.36);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = now ? '#3a1206' : done ? C.goldHi : 'rgba(205,179,217,.7)';
      c.fillText(done ? '✓' : String(i + 1), cx, cy + 1);
    }
  }

  /* ================================================================ *
   * 디버그 훅 (v1 과 같은 window.__DUCKGURI__)
   * ================================================================ */

  private installDebug(): void {
    if (typeof window === 'undefined') return;
    const api: DuckguriDebugApi = {
      getState: (): DuckguriDebugState => ({
        mode: this.G.mode,
        score: this.G.score,
        highScore: this.G.hi,
        stage: this.localStage(),
        stageTotal: this.totalStage(),
        stageName: this.cur ? this.cur.name : (STAGES[0]?.name ?? ''),
        loop: Math.floor(this.G.stageIdx / STAGES.length) + 1,
        lives: this.G.lives,
        character: this.G.char,
        fruitsLeft: this.cur ? this.cur.items.filter((i) => !i.taken).length : 0,
        potsLeft: this.cur ? this.cur.pots.filter((p) => !p.broken).length : 0,
        timeSec: Math.max(0, Math.ceil(this.G.timeLeft / 60)),
        playerX: this.player.x,
        playerY: this.player.y,
        playerRow: Number(Object.keys(ROWY).find((r) => ROWY[Number(r)] === this.player.y) ?? 0),
      }),
      teleport: (col: number, row: number): void => {
        this.player.x = col * T + T / 2;
        this.player.y = ROWY[row] ?? this.player.y;
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.climbing = false;
        this.player.ladder = null;
        this.player.onGround = true;
        this.player.prevX = this.player.x;
        this.player.prevY = this.player.y;
      },
      forceGameOver: (): void => {
        this.G.lives = 1;
        this.player.invT = 0;
        this.G.mode = 'play';
        this.loseLife('enemy');
      },
      forceStageClear: (): void => {
        const cur = this.cur;
        if (!cur) return;
        for (const it of cur.items) it.taken = true;
        for (const p of cur.pots) p.broken = true;
        this.G.mode = 'play';
        this.stageClear();
      },
      setKey: (key: InputKey, down: boolean): void => {
        this.setKey(key, down);
      },
      setTimeLeft: (frames: number): void => {
        this.G.timeLeft = frames;
        this.emitHud(true);
      },
      nextPouch: (kind: 'bell' | 'magnet' | 'bonus'): void => {
        this.forcePouch = kind;
      },
      api: this,
    };
    (window as unknown as { __DUCKGURI__?: DuckguriDebugApi }).__DUCKGURI__ = api;
    this.debugInstalled = true;
  }

  private removeDebug(): void {
    if (typeof window === 'undefined' || !this.debugInstalled) return;
    const w = window as unknown as { __DUCKGURI__?: DuckguriDebugApi };
    if (w.__DUCKGURI__ && w.__DUCKGURI__.api === this) delete w.__DUCKGURI__;
    this.debugInstalled = false;
  }
}

/**
 * 프레임워크 없이 붙이기: host 요소 안에 게임을 만들고 명령형 API(엔진)를 돌려준다.
 * host 에는 `duckguri-root` 클래스가 붙고, destroy() 하면 원래대로 비워진다.
 */
export function mountDuckguri(host: HTMLElement, options: DuckguriMountOptions = {}): DuckguriEngine {
  return new DuckguriEngine(host, options);
}
