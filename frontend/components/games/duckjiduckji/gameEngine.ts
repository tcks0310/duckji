/**
 * 덕지덕지(DUCKJI DUCKJI) v2 — 게임 엔진 (화면 · 입력 · HUD · 메뉴)
 *
 * React/Next 와 분리된 순수 TypeScript. `mountDuckjiduckji(host, options)` 로 붙이면
 * 캔버스 · HUD · 타이틀/메뉴 · 터치 버튼까지 host(.duckjiduckji-root) 안에 모두 만든다.
 *
 * ▸ 게임 규칙은 gameLogic.ts(DuckjiduckjiCore — v1 엔진 코드 그대로)에 있고, 이 클래스가 상속한다.
 * ▸ 여기서 하는 일: 반응형 레이아웃(휴대폰 세로 · 가로 · PC), HiDPI 그래픽, 캔버스 HUD, DOM 메뉴,
 *   키보드 · 터치 입력, 자동 일시정지, 설정 저장, 디버그 훅(window.__DUCKJIDUCKJI__).
 * ▸ window / document / localStorage / AudioContext 는 mount 이후(클라이언트)에서만 만진다.
 */

import { CH, CW, DEFAULT_ASSET_BASE_PATH, DUCK_IMAGES, FINAL, ITEM_VALUE, MAX_STAGE, STORAGE_KEYS, T, ZONES, ZONE_STRIP } from './gameData';
import { DuckjiduckjiCore, STEP, TIDE_TOP, WHIRL_RADIUS, clamp, emptyStats, fmt, pad, writeStorage, type FxKind } from './gameLogic';
import {
  TAU,
  buildScene,
  drawBossFallback,
  drawBubbleArt,
  drawDuckFallback,
  drawItemArt,
  drawMonster,
  drawProjectileArt,
  drawSnowflake,
  drawSpecialArt,
  iconDataUrl,
  lerp,
  lighten,
  makeGlow,
  makeLayer,
  rgba,
  rrect,
  scaleImage,
  starPath,
  tintSilhouette,
  type IconKind,
} from './render';
import type {
  BossKind,
  DuckjiduckjiCharacter,
  DuckjiduckjiDebugApi,
  DuckjiduckjiDebugState,
  DuckjiduckjiGameApi,
  DuckjiduckjiHud,
  DuckjiduckjiMountOptions,
  DuckjiduckjiSettings,
  EnemyType,
  InputKey,
  ItemKind,
  ZonePalette,
} from './types';
import { ICON, ROOT_HTML } from './ui';

/* =============================== 상수 =============================== */

const KEYMAP: Record<string, InputKey | undefined> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  Space: 'jump',
  KeyW: 'jump',
  KeyZ: 'fire',
  KeyX: 'fire',
  ControlLeft: 'fire',
  ControlRight: 'fire',
  Enter: 'fire',
  NumpadEnter: 'fire',
};

const STEP_MS = 1000 / 60;
/** 그림 크기 (논리 px) — 충돌 판정(플레이어 20×26, 졸개 18×19, 보스 68×72)은 v1 그대로 */
const DUCK_DRAW_H = 34;
const BOSS_DRAW_H = 82;
const DEWAR_DRAW_H = 100;

const SETTINGS_KEY = 'duckji_duckjiduckji_settings_v2';
const DEFAULT_SETTINGS: DuckjiduckjiSettings = { bgm: true, sfx: true, vibration: true, shake: true, graphics: 'auto', swap: false, crt: false };

const FONT_PIXEL = '"Press Start 2P", "Galmuri11", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const FONT_DISPLAY = '"Jua", "Do Hyeon", "Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const FONT_UI = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

const C = {
  gold: '#ffd75e',
  goldHi: '#fff1b8',
  cyan: '#6ee7ff',
  pink: '#ff8fcf',
  cream: '#fff6e8',
  muted: '#b7b0e8',
  ink: '#0b0620',
  danger: '#ff5d6c',
  ok: '#5be095',
};

const BOSS_IMG: Record<BossKind, string> = {
  blaze: 'blaze',
  siren: 'siren',
  kraken: 'kraken',
  peter: 'peter',
  arc: 'arc',
  nox: 'nox',
  grimo: 'grimo',
  clow: 'clow',
  dewar: 'dark_dewar',
};
const ART_KEYS = ['duckji', 'ducksoon', 'blaze', 'siren', 'kraken', 'peter', 'arc', 'nox', 'grimo', 'clow', 'dark_dewar'] as const;
type ArtKey = (typeof ART_KEYS)[number];

type Rect = { x: number; y: number; w: number; h: number };
type Insets = { t: number; r: number; b: number; l: number };
type HudBlock = 'score' | 'hi' | 'stage' | 'lives' | 'time' | 'enemies' | 'chain' | 'route' | 'char' | 'legend';
type ScreenName = 'loading' | 'title' | 'pause' | 'over' | 'ending' | null;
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
  ctl: { pad: Rect; fire: Rect; jump: Rect } | null;
  /** 위쪽 가로 HUD (세로 화면) — 블록을 한 줄짜리 모양으로 그린다 */
  inline: boolean;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  max: number;
  life: number;
  t: number;
  color: string;
  w: number;
}

interface Vfx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  size: number;
  color: string;
  kind: 'dust' | 'spark' | 'confetti' | 'star';
  rot: number;
  vr: number;
}

/** pad: 외곽선 때문에 늘어난 여백 (기기 px) */
type SpriteSet = { img: HTMLCanvasElement; white: HTMLCanvasElement; pad: number };

const pad2 = pad;
const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function readSettings(): DuckjiduckjiSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const v = JSON.parse(raw) as Partial<DuckjiduckjiSettings>;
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

export class DuckjiduckjiEngine extends DuckjiduckjiCore implements DuckjiduckjiGameApi {
  private readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly probe: HTMLElement;
  private readonly opts: DuckjiduckjiMountOptions;
  private readonly base: string;
  private readonly addedClasses: string[] = [];
  private settings: DuckjiduckjiSettings;

  /* ---- 입력 ---- */
  private padPointer: number | null = null;
  private padDir: 'left' | 'right' | null = null;
  private firePointers = new Set<number>();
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

  /* ---- 흐름 ---- */
  private modal: ModalName | null = null;
  private modalPausedGame = false;
  private screen: ScreenName = 'loading';
  private uiMode = '';
  private overAt = -1;
  private overShown = false;
  private goT = 0;
  private autoPauseArmed = false;
  private toastTimer = 0;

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
  /** 캔버스 글꼴 — CSS 변수 --dd-font-pixel / --dd-font-display 를 따른다 (next/font 로 이름이 바뀌어도 동작) */
  private fontPixel = FONT_PIXEL;
  private fontDisplay = FONT_DISPLAY;

  /* ---- 이펙트 (그림 전용) ---- */
  private rings: Ring[] = [];
  private vfx: Vfx[] = [];
  private displayScore = 0;
  private flashA = 0;
  private flashColor = '255,80,90';
  private landFx = 0;
  private deathFx: { x: number; y: number; t: number; face: number } | null = null;
  private livesLostAt = -99;
  private lastLives = 3;
  private shakeX = 0;
  private shakeY = 0;
  private fireworkT = 0;
  private bossHitAt = -99;
  /** v2.1: 회오리 거품이 터진 자리 (소용돌이 효과) */
  private whirlFx: { x: number; y: number; t: number } | null = null;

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

  constructor(host: HTMLElement, options: DuckjiduckjiMountOptions = {}) {
    super({
      userId: options.userId,
      initialHighScore: options.initialHighScore,
      initialBestStage: options.initialBestStage,
      initialCharacter: options.initialCharacter,
      persistProgress: options.persistProgress,
    });
    this.opts = options;
    this.root = host;
    this.base = (options.assetBasePath || DEFAULT_ASSET_BASE_PATH).replace(/\/+$/, '');
    this.cb = {
      onHud: options.onHud,
      onScoreChange: options.onScoreChange,
      onStageClear: options.onStageClear,
      onGameComplete: options.onGameComplete,
      onGameOver: options.onGameOver,
      onStageChange: options.onStageChange,
    };
    this.settings = readSettings();
    this.applySound();

    /* DOM */
    for (const cls of ['duckjiduckji-root', options.overlayMode === 'container' ? 'dd-overlay-container' : 'dd-overlay-viewport']) {
      if (!host.classList.contains(cls)) {
        host.classList.add(cls);
        this.addedClasses.push(cls);
      }
    }
    host.innerHTML = ROOT_HTML;
    if (!host.hasAttribute('tabindex')) host.tabIndex = -1;
    const canvas = host.querySelector<HTMLCanvasElement>('.dd-canvas');
    const probe = host.querySelector<HTMLElement>('.dd-probe');
    if (!canvas || !probe) throw new Error('duckjiduckji: DOM build failed');
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('duckjiduckji: 2D canvas is not available');
    this.canvas = canvas;
    this.ctx = ctx;
    this.probe = probe;

    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.touchSeen = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

    this.mode = 'title';
    this.previewStage(this.stage);
    this.lastLives = this.lives;

    this.bindEvents();
    this.syncSettingsUi();
    this.syncCharUi();
    this.bindRecords();
    if (options.debug) this.installDebug();
    this.running = true;
    this.prev = performance.now();
    this.raf = requestAnimationFrame(this.frameLoop);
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
    this.sound.destroy();
    this.removeDebug();
    this.root.innerHTML = '';
    for (const cls of this.addedClasses) this.root.classList.remove(cls);
    for (const a of ['data-mode', 'data-layout', 'data-touch', 'data-ui-screen', 'data-swap']) this.root.removeAttribute(a);
    for (const v of ['--dd-it', '--dd-ir', '--dd-ib', '--dd-il', '--dd-pad', '--dd-btn-top', '--dd-btn-right', '--dd-btn-size', '--dd-zone']) this.root.style.removeProperty(v);
    this.sprites.clear();
    this.iconCache.clear();
    this.glows.clear();
    this.hudCache.clear();
    this.chrome = null;
    this.scene = null;
  }

  /** 콜백 교체 (React 래퍼가 최신 props 를 넘길 때) */
  updateCallbacks(cb: Partial<DuckjiduckjiEngine['cb']>): void {
    this.cb = { ...this.cb, ...cb };
  }

  start(stage?: number, charName?: DuckjiduckjiCharacter): void {
    this.beforeNewRun();
    super.start(stage, charName);
    this.afterNewRun();
  }

  startSecondLoop(): void {
    this.beforeNewRun();
    super.startSecondLoop();
    this.afterNewRun();
  }

  private beforeNewRun(): void {
    this.closeModalSilently();
    this.releaseInputs();
    this.deathFx = null;
    this.rings = [];
    this.vfx = [];
    this.overShown = false;
    this.overAt = -1;
    this.goT = 0;
    this.autoPauseArmed = false;
  }

  private afterNewRun(): void {
    this.displayScore = this.score;
    this.lastLives = this.lives;
    this.livesLostAt = -99;
    this.syncCharUi();
    this.syncUi();
  }

  toTitle(): void {
    this.mode = 'title';
    this.resumeT = 0;
    this.sound.stopMusic();
    this.sound.setHurry(false);
    this.clearKeys();
    this.releaseInputs();
    this.closeModalSilently();
    this.deathFx = null;
    this.rings = [];
    this.vfx = [];
    this.overShown = false;
    this.endOverlayVisible = false;
    this.previewStage(this.stage);
    this.bindRecords();
    this.emitHud(true);
    this.syncUi();
  }

  pause(): void {
    super.pause();
    if (this.mode === 'pause') {
      this.releaseInputs();
      this.bindPause();
    }
    this.syncUi();
  }

  resume(): void {
    if (this.mode !== 'pause') return;
    this.closeModalSilently();
    super.resume();
    this.syncUi();
  }

  /** 서버 기록이 늦게 와도 타이틀의 HI-SCORE · BEST · 이어하기 버튼을 바로 갱신 */
  syncProgress(highScore?: number, bestStage?: number): void {
    super.syncProgress(highScore, bestStage);
    this.bindRecords();
  }

  setCharacter(character: DuckjiduckjiCharacter): void {
    if (character !== 'duckji' && character !== 'ducksoon') return;
    if (this.char === character) return;
    this.char = character;
    this.persist();
    this.sound.unlock();
    this.sound.item();
    this.syncCharUi();
    this.chromeKey = '';
    this.emitHud(true);
  }

  setMuted(muted: boolean): void {
    this.sound.setMuted(muted);
    if (!muted && !this.settings.bgm && !this.settings.sfx) {
      this.settings.bgm = true;
      this.settings.sfx = true;
      this.saveSettings();
    }
    if (this.persistProgress) writeStorage(STORAGE_KEYS.muted + this.storeSuffix, muted ? '1' : '0');
    this.applySound();
    if (!muted) this.sound.unlock();
    this.syncSettingsUi();
    this.toast(muted ? '🔇 소리 꺼짐' : '🔊 소리 켜짐');
    this.emitHud(true);
  }

  toggleMute(): void {
    this.setMuted(!this.sound.muted());
  }

  /** 게임 방법 모달 열기/닫기 (열면 자동 일시정지) */
  openHelp(): void {
    this.sound.unlock();
    if (this.modal === 'howto') this.closeModal();
    else this.openModal('howto');
  }

  get character(): DuckjiduckjiCharacter {
    return this.char;
  }

  get gameMode(): string {
    return this.mode;
  }

  /* ================================================================ *
   * HUD 스냅샷 · 연출 이벤트
   * ================================================================ */

  protected emitHud(force = false): void {
    if (!this.cb.onHud) return;
    const hud = this.getHud();
    const key = [
      hud.mode, hud.character, hud.score, hud.highScore, hud.stage, hud.bestStage, hud.loop, hud.lives, hud.timeSec,
      hud.zoneName, hud.isBossStage, hud.enemiesLeft, hud.chain, hud.muted, hud.newHighScore,
      hud.banner.main, hud.banner.sub, hud.banner.visible, hud.endOverlayVisible,
    ].join('|');
    const timeMoved = Math.abs(hud.timePct - this.hudTimePct) >= 0.8;
    const due = this.frames - this.hudEmitFrame >= 6;
    if (!force && key === this.hudKey && !(timeMoved && due)) return;
    this.hudKey = key;
    this.hudTimePct = hud.timePct;
    this.hudEmitFrame = this.frames;
    this.cb.onHud(hud);
  }

  protected onFx(kind: FxKind, x: number, y: number, n = 0): void {
    const ps = this.particleScale();
    switch (kind) {
      case 'jump':
        this.dust(x, y, Math.round(5 * ps));
        break;
      case 'land':
        this.landFx = 1;
        this.dust(x, y, Math.round(clamp(n, 3, 9) * ps));
        break;
      case 'shoot':
        this.ring(x, y, 14, '#bff6ff', 0.25, 1.4);
        break;
      case 'trap':
        this.ring(x, y, 26, C.cyan, 0.35, 2);
        this.sparks(x, y, Math.round(6 * ps), '#bff6ff');
        this.vibrate(10);
        break;
      case 'pop':
        this.ring(x, y, 18, '#dffaff', 0.25, 1.4);
        break;
      case 'popTrapped':
        this.ring(x, y, 30 + Math.min(4, n) * 6, n > 1 ? C.cyan : C.gold, 0.45, 2.4);
        this.sparks(x, y, Math.round((10 + Math.min(4, n) * 3) * ps), n > 1 ? '#9ff3ff' : '#ffe9a3');
        this.vibrate(n > 1 ? [12, 30, 18] : 14);
        break;
      case 'ride':
        this.ring(x, y, 22, '#ffe9a3', 0.3, 2);
        break;
      case 'escape':
        this.ring(x, y, 30, '#ff7a8a', 0.4, 2.4);
        break;
      case 'item':
        this.stars(x, y, Math.round(5 * ps), '#fff2c0');
        break;
      case 'egg':
        this.ring(x, y, 24, C.gold, 0.35, 2);
        this.stars(x, y, Math.round(7 * ps), C.gold);
        this.vibrate(10);
        break;
      case 'hurt':
        this.deathFx = { x, y, t: 0, face: n || 1 };
        this.flashFx('255,60,80', 0.38);
        this.vibrate([40, 30, 70]);
        break;
      case 'bossHit':
        this.bossHitAt = this.real;
        this.ring(x, y, 46, C.pink, 0.4, 3);
        this.vibrate(18);
        break;
      case 'bossDown':
        this.ring(x, y, 120, C.gold, 0.8, 5);
        this.ring(x, y, 80, '#ffffff', 0.6, 3);
        this.confetti(x, y, Math.round(60 * ps));
        this.flashFx('255,255,255', 0.6);
        this.vibrate([60, 40, 90]);
        break;
      case 'phase':
        this.flashFx('176,107,255', 0.45);
        this.ring(x, y, 140, '#b06bff', 0.8, 4);
        break;
      case 'freeze':
        this.flashFx('170,236,255', 0.42);
        this.ring(x, y, 160, '#bff6ff', 0.6, 4);
        this.ring(x, y, 90, '#ffffff', 0.45, 2);
        this.sparks(x, y, Math.round(18 * ps), '#dff8ff');
        this.vibrate(30);
        break;
      case 'whirl':
        this.flashFx('185,164,255', 0.25);
        this.ring(x, y, WHIRL_RADIUS, '#b9a4ff', 0.55, 4);
        this.ring(x, y, WHIRL_RADIUS * 0.6, '#ffffff', 0.4, 2);
        this.whirlFx = { x, y, t: this.real };
        this.vibrate(n > 0 ? [24, 30, 24] : 24);
        break;
      case 'tide':
        this.flashFx('90,40,160', 0.3);
        this.vibrate([30, 50, 30]);
        break;
      case 'clear':
        this.confetti(CW / 2, CH * 0.35, Math.round(70 * ps));
        break;
      case 'hurry':
        this.flashFx('255,60,80', 0.22);
        this.vibrate([20, 60, 20]);
        break;
      case 'over':
        this.overAt = this.real;
        this.overShown = false;
        break;
      case 'ending':
        this.fireworkT = 0;
        this.confetti(CW / 2, CH * 0.4, Math.round(90 * ps));
        break;
      default:
        break;
    }
  }

  private ring(x: number, y: number, max: number, color: string, life: number, w: number): void {
    if (this.rings.length > 24) this.rings.shift();
    this.rings.push({ x, y, r: 2, max, life, t: 0, color, w });
  }

  private pushVfx(v: Vfx): void {
    if (this.vfx.length > 320) this.vfx.splice(0, this.vfx.length - 320);
    this.vfx.push(v);
  }

  private dust(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const s = (i % 2 ? 1 : -1) * (0.6 + Math.random() * 1.4);
      this.pushVfx({ x: x + s * 3, y: y - 1, vx: s, vy: -0.2 - Math.random() * 0.6, t: 0, life: 0.35 + Math.random() * 0.25, size: 2.5 + Math.random() * 2.5, color: 'rgba(235,225,255,.75)', kind: 'dust', rot: 0, vr: 0 });
    }
  }

  private sparks(x: number, y: number, n: number, color: string): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = 1.4 + Math.random() * 3.2;
      this.pushVfx({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8, t: 0, life: 0.35 + Math.random() * 0.35, size: 1.6 + Math.random() * 2, color, kind: 'spark', rot: 0, vr: 0 });
    }
  }

  private stars(x: number, y: number, n: number, color: string): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.5;
      const sp = 1 + Math.random() * 1.6;
      this.pushVfx({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, t: 0, life: 0.5 + Math.random() * 0.3, size: 3 + Math.random() * 2, color, kind: 'star', rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 0.3 });
    }
  }

  private confetti(x: number, y: number, n: number): void {
    const cols = ['#ffd75e', '#6ee7ff', '#ff8fcf', '#8dffb0', '#ffffff', '#b98bff'];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const sp = 2 + Math.random() * 5;
      this.pushVfx({ x: x + (Math.random() - 0.5) * 40, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 1.4 + Math.random() * 1.1, size: 2.4 + Math.random() * 2.6, color: cols[i % cols.length] ?? '#fff', kind: 'confetti', rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 0.4 });
    }
  }

  /* ================================================================ *
   * 입력
   * ================================================================ */

  private on(target: EventTarget, type: string, fn: (e: Event) => void, opts?: AddEventListenerOptions): void {
    target.addEventListener(type, fn, opts);
    this.disposers.push(() => target.removeEventListener(type, fn, opts));
  }

  private later(fn: () => void, ms: number): number {
    const id = window.setTimeout(() => {
      this.timeouts.delete(id);
      if (!this.destroyed) fn();
    }, ms);
    this.timeouts.add(id);
    return id;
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
    for (const which of ['fire', 'jump'] as const) {
      const el = root.querySelector<HTMLElement>(`[data-ctl="${which}"]`);
      if (!el) continue;
      const set = which === 'fire' ? this.firePointers : this.jumpPointers;
      this.on(el, 'pointerdown', (e) => this.onBtnDown(e as PointerEvent, el, which, set));
      this.on(el, 'pointerup', (e) => this.onBtnUp(e as PointerEvent, el, which, set));
      this.on(el, 'pointercancel', (e) => this.onBtnUp(e as PointerEvent, el, which, set));
      this.on(el, 'lostpointercapture', (e) => this.onBtnUp(e as PointerEvent, el, which, set));
      this.on(el, 'contextmenu', (e) => e.preventDefault());
      this.on(el, 'touchstart', (e) => e.preventDefault(), { passive: false });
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
    this.on(window, 'focus', () => {
      this.autoPauseArmed = false;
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
    /* 타이틀의 수문장 카드 줄: 마우스 휠로도 옆으로 넘긴다 */
    const strip = root.querySelector<HTMLElement>('.dd-strip');
    if (strip) {
      this.on(strip, 'wheel', (e) => {
        const we = e as WheelEvent;
        if (Math.abs(we.deltaY) > Math.abs(we.deltaX) && strip.scrollWidth > strip.clientWidth) {
          strip.scrollLeft += we.deltaY;
          we.preventDefault();
        }
      }, { passive: false });
    }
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
    if (e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    const onOwnButton = !!t && t.tagName === 'BUTTON' && this.root.contains(t);
    const m = this.mode;

    if (e.code === 'Escape') {
      if (this.modal) {
        e.preventDefault();
        this.closeModal();
      } else if (m === 'play' || m === 'intro') {
        e.preventDefault();
        this.pause();
      } else if (m === 'pause') {
        e.preventDefault();
        if (this.resumeT > 0) this.pause();
        else this.resume();
      }
      return;
    }
    if (e.key === '?' && !e.ctrlKey) {
      e.preventDefault();
      this.openHelp();
      return;
    }
    if (this.modal || !this.ready) return;
    if (e.ctrlKey && !KEYMAP[e.code]) return;
    if (m === 'title' && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) {
      if (onOwnButton || e.repeat) return;
      e.preventDefault();
      this.sound.unlock();
      this.start(1);
      return;
    }
    if (m === 'over' && (e.code === 'Enter' || e.code === 'NumpadEnter')) {
      if (onOwnButton || !this.overShown || e.repeat) return;
      e.preventDefault();
      this.restart();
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
    // 메뉴 화면에서는 방향키/스페이스로 페이지 스크롤 · 버튼 조작을 가로채지 않는다
    if (m === 'title' || m === 'over' || m === 'ending') return;
    if (m === 'pause' && this.resumeT <= 0) return;
    if (onOwnButton && (k === 'jump' || k === 'fire')) t?.blur();
    e.preventDefault();
    if (e.repeat) return;
    this.setKey(k, true);
  }

  private onKeyUp(e: KeyboardEvent): void {
    const k = KEYMAP[e.code];
    if (!k) return;
    if (this.mode !== 'title' && this.mode !== 'over' && this.mode !== 'ending') e.preventDefault();
    this.keys[k] = false;
    /* 화면 버튼을 누르고 있는 중이면 그 입력은 유지 */
    if (k === this.padDir && this.padPointer !== null) this.keys[k] = true;
    if (k === 'fire' && this.firePointers.size > 0) this.keys.fire = true;
    if (k === 'jump' && this.jumpPointers.size > 0) this.keys.jump = true;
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

  /** 좌우 중 가까운 쪽 (가운데 좁은 띠는 무입력) — 누른 채 문지르면 방향이 바로 바뀐다 */
  private updatePadDir(e: PointerEvent, el: HTMLElement): void {
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dead = r.width * 0.05;
    if (Math.abs(dx) < dead) {
      if (!this.padDir) this.setPadDir(null);
      return;
    }
    this.setPadDir(dx < 0 ? 'left' : 'right');
  }

  private setPadDir(dir: 'left' | 'right' | null): void {
    if (dir === this.padDir) return;
    if (this.padDir) this.keys[this.padDir] = false;
    this.padDir = dir;
    if (dir) {
      this.keys[dir] = true;
      this.vibrate(8);
    }
    const padEl = this.root.querySelector<HTMLElement>('.dd-pad');
    if (padEl) {
      if (dir) padEl.setAttribute('data-dir', dir);
      else padEl.removeAttribute('data-dir');
    }
  }

  private onBtnDown(e: PointerEvent, el: HTMLElement, key: 'fire' | 'jump', set: Set<number>): void {
    e.preventDefault();
    e.stopPropagation();
    this.sound.unlock();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* 무시 */
    }
    const first = set.size === 0;
    set.add(e.pointerId);
    el.classList.add('dd-pressed');
    if (first) {
      this.setKey(key, true);
      this.vibrate(6);
    }
  }

  private onBtnUp(e: PointerEvent, el: HTMLElement, key: 'fire' | 'jump', set: Set<number>): void {
    if (!set.delete(e.pointerId)) return;
    if (set.size === 0) {
      el.classList.remove('dd-pressed');
      this.setKey(key, false);
    }
  }

  private releaseInputs(): void {
    this.clearKeys();
    this.player.jumpBuf = 0;
    this.player.fireBuf = 0;
    this.padPointer = null;
    this.padDir = null;
    this.firePointers.clear();
    this.jumpPointers.clear();
    this.root.querySelector('.dd-pad')?.removeAttribute('data-dir');
    this.root.querySelectorAll('.dd-pressed').forEach((el) => el.classList.remove('dd-pressed'));
  }

  private autoPause(): void {
    if (this.mode === 'play' || this.mode === 'intro') this.pause();
    else if (this.mode === 'clear' || this.mode === 'dying') this.autoPauseArmed = true;
    else if (this.mode === 'pause' && this.resumeT > 0) this.pause();
  }

  /* ================================================================ *
   * DOM UI
   * ================================================================ */

  private onUiClick(e: MouseEvent): void {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.classList.contains('dd-modal')) {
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
    /* 마우스로 누른 위쪽 아이콘 버튼은 포커스를 풀어 둔다 (스페이스 점프가 버튼을 다시 누르지 않게) */
    if (e.detail > 0 && btn.closest('.dd-topbtns')) btn.blur();
    const setting = btn.getAttribute('data-setting');
    if (setting) {
      this.changeSetting(setting, btn.getAttribute('data-value'));
      this.sound.click();
      return;
    }
    switch (btn.getAttribute('data-act')) {
      case 'start':
        this.start(1);
        break;
      case 'continue':
        this.startContinue();
        break;
      case 'restart':
        this.restart();
        break;
      case 'loop2':
        this.startSecondLoop();
        break;
      case 'resume':
        this.resume();
        break;
      case 'pause':
        this.pause();
        break;
      case 'title':
        this.sound.click();
        this.toTitle();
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
        if (!this.sound.muted()) this.sound.click();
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
    if ((key === 'bgm' || key === 'sfx') && (s.bgm || s.sfx) && this.sound.muted()) {
      /* 음소거 상태에서 소리를 켜면 음소거도 푼다 */
      this.sound.setMuted(false);
      if (this.persistProgress) writeStorage(STORAGE_KEYS.muted + this.storeSuffix, '0');
    }
    this.applySound();
    this.saveSettings();
    this.syncSettingsUi();
    this.emitHud(true);
  }

  private applySound(): void {
    this.sound.setBgm(this.settings.bgm);
    this.sound.setSfx(this.settings.sfx);
    const m = this.mode;
    if (!this.sound.muted() && this.settings.bgm && (m === 'play' || m === 'intro' || m === 'clear' || m === 'dying')) {
      this.sound.unlock();
      this.sound.startMusic(this.musicMode());
    }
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
    const muted = this.sound.muted();
    this.root.querySelectorAll<HTMLElement>('.dd-toggle[data-setting]').forEach((el) => {
      const k = el.getAttribute('data-setting') as keyof DuckjiduckjiSettings | null;
      if (!k) return;
      let on = s[k] === true;
      if ((k === 'bgm' || k === 'sfx') && muted) on = false;
      el.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    this.root.querySelectorAll<HTMLElement>('[data-setting="graphics"]').forEach((el) => {
      el.setAttribute('aria-checked', el.getAttribute('data-value') === s.graphics ? 'true' : 'false');
    });
    const snd = this.root.querySelector<HTMLButtonElement>('[data-act="sound"]');
    if (snd) {
      snd.innerHTML = muted ? ICON.soundOff : ICON.soundOn;
      snd.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
      snd.classList.toggle('dd-off', muted);
    }
    if (s.swap) this.root.setAttribute('data-swap', '');
    else this.root.removeAttribute('data-swap');
  }

  private syncCharUi(): void {
    this.root.querySelectorAll<HTMLElement>('[data-char]').forEach((el) => {
      el.setAttribute('aria-checked', el.getAttribute('data-char') === this.char ? 'true' : 'false');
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

  private toast(text: string): void {
    const el = this.root.querySelector<HTMLElement>('[data-bind="toast"]');
    if (!el) return;
    el.textContent = text;
    el.classList.add('dd-show');
    if (this.toastTimer) {
      window.clearTimeout(this.toastTimer);
      this.timeouts.delete(this.toastTimer);
    }
    this.toastTimer = this.later(() => {
      el.classList.remove('dd-show');
      this.toastTimer = 0;
    }, 1300);
  }

  private stageLabel(): string {
    const loop = this.loop > 0 ? ` (${this.loop + 1}회차)` : '';
    return `STAGE ${pad2(this.stage)}${loop} · ${this.zoneName()}`;
  }

  /** 타이틀의 기록 · 이어하기 */
  private bindRecords(): void {
    const hi = Math.max(this.hiScore, this.score);
    this.bind('hi', fmt(hi));
    this.bind('best', this.bestStage > 0 ? `STAGE ${pad2(this.bestStage)}` : '-');
    const cont = this.root.querySelector<HTMLButtonElement>('[data-act="continue"]');
    const canCont = this.bestStage >= 2;
    if (cont) cont.hidden = !canCont;
    this.root.querySelector('.dd-startrow')?.classList.toggle('dd-has-cont', canCont);
    this.bind('contStage', `STAGE ${pad2(clamp(this.bestStage || 1, 1, MAX_STAGE))}`);
  }

  private bindPause(): void {
    this.bind('pauseStage', this.stageLabel());
    this.bind('pauseScore', fmt(this.score));
    this.bind('pauseLives', String(this.lives));
    this.bind('pauseLeft', String(this.enemiesLeft()));
  }

  private bindResults(): void {
    const st = this.stats;
    this.bind('overStage', this.stageLabel());
    this.bind('overScore', fmt(this.score));
    this.bind('rBest', pad2(Math.max(1, this.bestStage)));
    this.bind('rCleared', String(st.cleared));
    this.bind('rPops', String(st.pops));
    this.bind('rChains', String(st.chains));
    this.bind('restartStage', `STAGE ${pad2(clamp(this.bestStage || 1, 1, MAX_STAGE))}부터`);
    const nb = this.root.querySelector<HTMLElement>('[data-bind="overNew"]');
    if (nb) nb.hidden = !this.newHigh;
    this.bind('endScore', fmt(this.score));
    this.bind('eCleared', String(st.cleared));
    this.bind('ePops', String(st.pops));
    this.bind('eGolden', String(st.golden));
    this.bind('eChains', String(st.chains));
    this.bind('endNote', this.endNote || '다크 디워르 봉인! 8길에 평화가 돌아왔다.');
    this.bindRecords();
    this.applyDomImages();
  }

  private showScreen(name: ScreenName): void {
    if (this.screen === name) return;
    this.screen = name;
    this.root.setAttribute('data-ui-screen', name ?? 'none');
    if (name === 'over' || name === 'ending') this.bindResults();
    if (name === 'title') this.bindRecords();
    if (name === 'pause') this.bindPause();
    this.root.querySelectorAll<HTMLElement>('[data-screen]').forEach((el) => {
      const on = el.getAttribute('data-screen') === name;
      if (on && el.hidden) {
        el.hidden = false;
        el.classList.remove('dd-enter');
        void el.offsetWidth;
        el.classList.add('dd-enter');
      } else if (!on) el.hidden = true;
    });
    if (name === 'over') this.announce(`게임 오버. 점수 ${fmt(this.score)}`);
    if (name === 'ending') this.announce(`해피 엔딩! 점수 ${fmt(this.score)}`);
    if (name && name !== 'loading' && typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const main = this.root.querySelector<HTMLButtonElement>(`[data-screen="${name}"] .dd-btn-main`);
      try {
        main?.focus({ preventScroll: true });
      } catch {
        /* 무시 */
      }
    }
  }

  private wantScreen(): ScreenName {
    if (!this.ready) return 'loading';
    const m = this.mode;
    if (m === 'title') return 'title';
    if (m === 'pause') return this.resumeT > 0 ? null : 'pause';
    if (m === 'over') return this.overShown ? 'over' : null;
    if (m === 'ending') return this.endOverlayVisible && this.clock >= this.endOverlayAt ? 'ending' : null;
    return null;
  }

  private modeTag(): string {
    const m = this.mode;
    if (m === 'intro' || m === 'play' || m === 'clear' || m === 'dying') return 'play';
    if (m === 'pause') return this.resumeT > 0 ? 'play' : 'pause';
    return m;
  }

  /** 모드에 맞는 화면 표시 */
  private syncUi(): void {
    this.showScreen(this.wantScreen());
    const tag = this.modeTag();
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
    const body = this.root.querySelector<HTMLElement>('[data-modal="howto"] .dd-modal-body');
    if (body) body.scrollTop = 0;
  }

  private openModal(which: ModalName): void {
    if (this.mode === 'play' || this.mode === 'intro' || (this.mode === 'pause' && this.resumeT > 0)) {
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
      const main = this.root.querySelector<HTMLButtonElement>(`[data-screen="${this.screen ?? 'none'}"] .dd-btn-main`);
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

  private flashFx(rgb: string, a: number): void {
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
      ...ART_KEYS.map((k) => ({ key: k as string, urls: [`${this.base}/${k}.webp`, `${this.base}/${k}.png`] })),
      ...(['duckji', 'ducksoon'] as const).map((k) => ({ key: `${k}_face`, urls: [`${this.base}/${DUCK_IMAGES[k].face}`] })),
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
      this.opts.onHud?.(this.getHud());
    }, 120);
  }

  private async waitFonts(): Promise<void> {
    if (typeof document.fonts === 'undefined') return;
    try {
      this.detectFonts();
      await Promise.race([
        Promise.all([
          document.fonts.load(`20px ${this.fontPixel}`, 'SCORE0123'),
          document.fonts.load(`30px ${this.fontDisplay}`, '덕지덕지스테이지'),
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
      const px = cs.getPropertyValue('--dd-font-pixel').trim();
      const dp = cs.getPropertyValue('--dd-font-display').trim();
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

  private artSrc(key: string): { src: string; srcset: string } {
    if (this.webpOk) return { src: `${this.base}/${key}.webp`, srcset: `${this.base}/${key}.webp 1x, ${this.base}/hd/${key}.webp 2x` };
    return { src: `${this.base}/${key}.png`, srcset: '' };
  }

  private zoneBossKey(): string {
    const z = this.stageInfo ? this.stageInfo.zone : ZONES[0];
    return z.key === 'dewar' ? 'dark_dewar' : (z?.key ?? 'blaze');
  }

  /** 타이틀/결과 화면의 그림 (고해상도 화면은 HD) */
  private applyDomImages(): void {
    this.root.querySelectorAll<HTMLImageElement>('img[data-art], img[data-boss]').forEach((img) => {
      const art = img.getAttribute('data-art') ?? '';
      const bossKey = img.getAttribute('data-boss') ?? '';
      let key = '';
      let src = '';
      let srcset = '';
      if (bossKey) key = bossKey;
      else if (art === 'hero') key = this.char;
      else if (art === 'duckji' || art === 'ducksoon') key = art;
      else if (art === 'zoneboss') key = this.zoneBossKey();
      else if (art === 'face') src = `${this.base}/${DUCK_IMAGES[this.char].face}`;
      if (key) {
        const r = this.artSrc(key);
        src = r.src;
        srcset = r.srcset;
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
        if (key) img.src = `${this.base}/${key}.png`;
      };
    });
  }

  private applyDomIcons(): void {
    const cache = new Map<string, string>();
    const z = ZONES[0];
    this.root.querySelectorAll<HTMLImageElement>('img[data-icon]').forEach((img) => {
      const kind = img.getAttribute('data-icon') as IconKind | null;
      if (!kind) return;
      let url = cache.get(kind);
      if (url === undefined) {
        url = iconDataUrl(kind, 64, z?.color, z?.color2);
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
    this.root.querySelectorAll<HTMLElement>('.dd-topbtns > button').forEach((b) => {
      if (!b.hidden && getComputedStyle(b).display !== 'none') n++;
    });
    return Math.max(3, n);
  }

  /** 거품 · 점프 버튼 두 개 (A/B 처럼 대각선) */
  private btnCluster(rightEdge: number, leftEdge: number, bottom: number, size: number, mirror: boolean): { fire: Rect; jump: Rect } {
    const gap = size * 0.1;
    if (!mirror) {
      const jump: Rect = { x: rightEdge - size, y: bottom - size * 1.5, w: size, h: size };
      const fire: Rect = { x: jump.x - size - gap, y: bottom - size, w: size, h: size };
      return { fire, jump };
    }
    const jump: Rect = { x: leftEdge, y: bottom - size * 1.5, w: size, h: size };
    const fire: Rect = { x: jump.x + size + gap, y: bottom - size, w: size, h: size };
    return { fire, jump };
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
    const swap = this.settings.swap;

    /* ---------- 가로 + 터치: 가운데 게임 화면, 양옆에 HUD 와 버튼 ---------- */
    if (touch && aw > ah * 1.15) {
      const colMin = clamp(ah * 0.42, 150, 230);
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
      const padCol = swap ? rc : lc;
      const btnCol = swap ? lc : rc;
      const padW = Math.min(padCol.w - 4, 214);
      const padH = padW * 0.46;
      const bottom = B0 - pad * 0.8 - 6;
      const padRect: Rect = { x: padCol.x + (padCol.w - padW) / 2, y: bottom - padH - Math.min(14, ah * 0.03), w: padW, h: padH };
      const size = clamp(Math.min((btnCol.w - 6) / 2.1, ah * 0.25), 54, 96);
      const cl = this.btnCluster(btnCol.x + btnCol.w - 2, btnCol.x + 2, bottom, size, swap);
      const clusterTop = cl.jump.y;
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
      const lLimit = (swap ? clusterTop : padRect.y) - 8;
      const lEnd = stack(lc, lTop, [['score', 46 * u], ['hi', 34 * u], ['chain', 30 * u]], lLimit);
      const rTop = rc.y + bs + 10;
      const rLimit = (swap ? padRect.y : clusterTop) - 8;
      const rEnd = stack(rc, rTop, [['stage', 42 * u], ['time', 24 * u], ['lives', 28 * u], ['enemies', 26 * u]], rLimit);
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
        ctl: { pad: padRect, fire: cl.fire, jump: cl.jump },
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
        for (const [name, h] of [['score', 64 * u], ['hi', 46 * u], ['chain', 44 * u], ['legend', 104 * u]] as Array<[HudBlock, number]>) {
          if (y + h > lp.y + lp.h - 10) break;
          blocks[name] = { x: lp.x + ix, y, w: lp.w - ix * 2, h };
          y += h + 16 * u;
        }
        const charH = Math.min(lp.y + lp.h - y - 10 * u, lp.w * 1.15);
        if (charH > 110) blocks.char = { x: lp.x + ix, y: lp.y + lp.h - charH - 12 * u, w: lp.w - ix * 2, h: charH };
        y = rp.y + 14 * u + bs + 16 * u;
        for (const [name, h] of [['stage', 68 * u], ['time', 40 * u], ['lives', 46 * u], ['enemies', 46 * u], ['route', 78 * u]] as Array<[HudBlock, number]>) {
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
          hintText: '← → 이동   ·   SPACE · ↑ 점프   ·   Z · X 거품   ·   ESC 일시정지   ·   M 소리   ·   ? 게임 방법',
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
    const minCtl = touch ? clamp(ah * 0.25, 160, 250) : 0;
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
    blocks.enemies = { x: fx + 10, y: sy + 3, w: fw * 0.46, h: stripH - 6 };
    blocks.chain = { x: fx + fw * 0.5, y: sy + 3, w: fw * 0.5 - 10, h: stripH - 6 };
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
      const bottom = B0 - pad - 6 - Math.min(16, Math.max(0, areaH - 170) * 0.2);
      const padW = clamp(Math.min(aw * 0.46, 236), 150, 236);
      const padH = padW * 0.46;
      const size = clamp(Math.min(aw * 0.215, areaH * 0.5, 104), 62, 104);
      const padY = bottom - padH - size * 0.18;
      const padRect: Rect = swap ? { x: R0 - pad - 4 - padW, y: padY, w: padW, h: padH } : { x: L0 + pad + 4, y: padY, w: padW, h: padH };
      const cl = this.btnCluster(R0 - pad - 6, L0 + pad + 6, bottom, size, swap);
      ctl = { pad: padRect, fire: cl.fire, jump: cl.jump };
      const gapTop = areaTop;
      const gapBottom = Math.min(padRect.y, cl.jump.y) - 8;
      const gap = gapBottom - gapTop;
      let hintTop = gapTop;
      if (gap >= 78) {
        /* 세로로 긴 휴대폰: 남는 자리에 8길 지도(수문장 얼굴)를 보여 준다 */
        const rh = clamp(gap * 0.42, 56, 74);
        const rw = Math.min(aw - pad * 2 - 20, 420);
        const ry = gapTop + 8 + Math.max(0, (gap - rh - 40) * 0.3);
        blocks.route = { x: L0 + (aw - rw) / 2, y: ry, w: rw, h: rh };
        panels.push({ x: L0 + (aw - rw) / 2 - 10, y: ry - 8, w: rw + 20, h: rh + 14 });
        hintTop = ry + rh + 10;
      }
      if (gapBottom - hintTop >= 30) {
        const hh = Math.min(28, gapBottom - hintTop);
        hint = { x: L0 + pad, y: hintTop + (gapBottom - hintTop - hh) * 0.45, w: aw - pad * 2, h: hh };
        hintText = '◀ ▶ 누른 채 문질러 이동   |   거품 · 점프 동시에 OK';
      }
    } else {
      hint = { x: fx, y: sy + stripH + 4, w: fw, h: hintH - 4 };
      hintText = '← → 이동 · SPACE 점프 · Z 거품 · ESC 일시정지';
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
    st.setProperty('--dd-it', `${ins.t}px`);
    st.setProperty('--dd-ir', `${ins.r}px`);
    st.setProperty('--dd-ib', `${ins.b}px`);
    st.setProperty('--dd-il', `${ins.l}px`);
    st.setProperty('--dd-pad', `${L.pad.toFixed(1)}px`);
    st.setProperty('--dd-btn-top', `${L.btn.top.toFixed(1)}px`);
    st.setProperty('--dd-btn-right', `${L.btn.right.toFixed(1)}px`);
    st.setProperty('--dd-btn-size', `${L.btn.size.toFixed(1)}px`);
    this.placeControls(L);
    this.chromeKey = '';
    this.sceneKey = '';
    this.sprites.clear();
    this.iconCache.clear();
    this.hudCache.clear();
  }

  private placeControls(L: Layout): void {
    const wrap = this.root.querySelector<HTMLElement>('.dd-controls');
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
    set('.dd-pad', L.ctl.pad);
    set('.dd-act-fire', L.ctl.fire);
    set('.dd-act-jump', L.ctl.jump);
  }

  /* ================================================================ *
   * 루프
   * ================================================================ */

  private frameLoop = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frameLoop);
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
    for (const e of this.enemies) {
      e.prevX = e.x;
      e.prevY = e.y;
    }
    const b = this.boss;
    if (b) {
      b.prevX = b.x;
      b.prevY = b.y;
    }
  }

  private tickLogic(): void {
    this.snapshotPrev();
    const before = this.mode;
    this.update(STEP);
    const m = this.mode;
    if (before === 'intro' && m === 'play') {
      /* 스테이지 시작 'GO!' — 배너는 'GO!' 와 겹치지 않게 일찍 접는다 */
      this.goT = 0.6;
      if (this.banner.until > this.clock + 0.2) this.banner.until = this.clock + 0.2;
    }
    if (this.autoPauseArmed && (m === 'play' || m === 'intro')) {
      this.autoPauseArmed = false;
      this.pause();
    }
    if (m === 'ending' && !this.reducedMotion) {
      this.fireworkT -= STEP;
      if (this.fireworkT <= 0) {
        this.fireworkT = 0.55 + Math.random() * 0.5;
        const x = 90 + Math.random() * (CW - 180);
        const y = 70 + Math.random() * 150;
        this.ring(x, y, 50 + Math.random() * 30, ['#ffd75e', '#6ee7ff', '#ff8fcf', '#8dffb0'][Math.floor(Math.random() * 4)] ?? '#fff', 0.7, 2.5);
        this.sparks(x, y, Math.round(26 * this.particleScale()), ['#fff1b8', '#bff6ff', '#ffc8ea'][Math.floor(Math.random() * 3)] ?? '#fff');
      }
    }
    this.updateVfx(STEP);
  }

  private updateVfx(dt: number): void {
    for (const r of this.rings) {
      r.t += dt;
      r.r = r.max * Math.min(1, 1 - Math.pow(1 - r.t / r.life, 3));
    }
    this.rings = this.rings.filter((r) => r.t < r.life);
    for (const v of this.vfx) {
      v.t += dt;
      v.x += v.vx;
      v.y += v.vy;
      v.rot += v.vr;
      if (v.kind === 'confetti') {
        v.vy += 0.09;
        v.vx *= 0.985;
        v.vy = Math.min(v.vy, 2.2);
        v.x += Math.sin(v.t * 6 + v.rot) * 0.4;
      } else if (v.kind === 'dust') {
        v.vx *= 0.9;
        v.vy *= 0.92;
      } else {
        v.vy += 0.12;
        v.vx *= 0.97;
      }
    }
    this.vfx = this.vfx.filter((v) => v.t < v.life);
  }

  /** 그림 전용 타이머 (실시간) */
  private tickUi(dt: number): void {
    if (this.needsLayout && (this.real - this.lastLayoutAt > 0.1 || !this.layout)) this.relayout();
    const m = this.mode;
    if (m === 'over' && !this.overShown && this.overAt >= 0 && this.real - this.overAt > 1.0) {
      this.overShown = true;
      if (this.newHigh) this.sound.newBest();
    }
    if (this.modeTag() !== this.uiMode || this.wantScreen() !== this.screen) this.syncUi();

    this.flashA = Math.max(0, this.flashA - dt * 1.6);
    this.landFx = Math.max(0, this.landFx - dt * 5);
    if (this.goT > 0 && m === 'play') this.goT = Math.max(0, this.goT - dt);
    if (this.deathFx) {
      this.deathFx.t += dt;
      if (this.deathFx.t > 1.3) this.deathFx = null;
    }
    if (this.lives < this.lastLives) this.livesLostAt = this.real;
    this.lastLives = this.lives;
    const ds = this.score - this.displayScore;
    if (ds !== 0) this.displayScore += Math.abs(ds) < 2 ? ds : ds * Math.min(1, dt * 12);
    if (m === 'title') this.displayScore = this.score;
    const zoneCol = this.stageInfo ? this.stageInfo.zone.color : (ZONES[0]?.color ?? '#ff7a2b');
    if (this.root.style.getPropertyValue('--dd-zone') !== zoneCol) this.root.style.setProperty('--dd-zone', zoneCol);
  }

  private adaptQuality(): void {
    if (this.settings.graphics !== 'auto' || this.autoLevel >= 2) return;
    if (this.mode !== 'play') return;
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
   * 그리기 — 캐시
   * ================================================================ */

  private glow(color: string): HTMLCanvasElement {
    let g = this.glows.get(color);
    if (!g) {
      g = makeGlow(color, 64);
      this.glows.set(color, g);
    }
    return g;
  }

  /** 덕지/덕순 · 보스 그림 (기기 픽셀 크기로 미리 축소, 플레이어는 어두운 외곽선) */
  private sprite(key: ArtKey, hPx: number): SpriteSet {
    const h = Math.max(8, Math.round(hPx));
    const id = `${key}:${h}`;
    const got = this.sprites.get(id);
    if (got) return got;
    const img = this.images.get(key);
    const duck = key === 'duckji' || key === 'ducksoon';
    let canvas: HTMLCanvasElement;
    if (img) {
      const w = Math.round((h * img.naturalWidth) / img.naturalHeight);
      canvas = scaleImage(img, w, h);
    } else if (duck) {
      const l = makeLayer(h * 0.78, h);
      drawDuckFallback(l.ctx, h * 0.78, h, key === 'ducksoon');
      canvas = l.canvas;
    } else {
      const l = makeLayer(h, h);
      const z = ZONE_STRIP.find((zz) => zz.key === key);
      drawBossFallback(l.ctx, h, h, z?.color ?? '#b06bff');
      canvas = l.canvas;
    }
    let padPx = 0;
    if (duck) {
      /* 화려한 배경 위에서도 또렷하게: 얇은 어두운 테두리 */
      const t = Math.max(1, h * 0.022);
      padPx = Math.ceil(t) + 1;
      const out = makeLayer(canvas.width + padPx * 2, canvas.height + padPx * 2);
      const sil = tintSilhouette(canvas, '#160822');
      out.ctx.globalAlpha = 0.85;
      for (let i = 0; i < 8; i++) {
        const an = (i / 8) * TAU;
        out.ctx.drawImage(sil, padPx + Math.cos(an) * t, padPx + Math.sin(an) * t);
      }
      out.ctx.globalAlpha = 1;
      out.ctx.drawImage(canvas, padPx, padPx);
      canvas = out.canvas;
    }
    const set: SpriteSet = { img: canvas, white: tintSilhouette(canvas, '#ffffff'), pad: padPx };
    this.sprites.set(id, set);
    return set;
  }

  /** 졸개 그림 캐시 — 상자 40 논리px, 발 위치 = 82% 높이 */
  private monsterSprite(type: EnemyType | 'minion', color: string, color2: string, angry: boolean, frame: number, k: number): HTMLCanvasElement {
    const box = 40;
    const px = Math.max(8, Math.ceil(box * k));
    const id = `m:${type}:${color}:${angry ? 1 : 0}:${frame}:${px}`;
    let c = this.iconCache.get(id);
    if (c) return c;
    const l = makeLayer(px, px);
    l.ctx.setTransform(px / box, 0, 0, px / box, px / 2, px * 0.82);
    drawMonster(l.ctx, type, color, color2, angry, frame);
    c = l.canvas;
    this.iconCache.set(id, c);
    return c;
  }

  private bubbleSprite(r: number, low: boolean, k: number): HTMLCanvasElement {
    const box = r * 2 + 4;
    const px = Math.max(8, Math.ceil(box * k));
    const id = `b:${r}:${low ? 1 : 0}:${px}`;
    let c = this.iconCache.get(id);
    if (c) return c;
    const l = makeLayer(px, px);
    l.ctx.setTransform(px / box, 0, 0, px / box, px / 2, px / 2);
    drawBubbleArt(l.ctx, r, low);
    c = l.canvas;
    this.iconCache.set(id, c);
    return c;
  }

  /** 과일 · 황금알 아이콘 (k = 논리 1px 당 기기 px) */
  private itemIcon(kind: ItemKind, k: number): HTMLCanvasElement {
    const box = 26;
    const px = Math.max(8, Math.ceil(box * k));
    const id = `i:${kind}:${px}`;
    let c = this.iconCache.get(id);
    if (c) return c;
    const l = makeLayer(px, px);
    l.ctx.setTransform(px / box, 0, 0, px / box, px / 2, px / 2);
    drawItemArt(l.ctx, kind);
    c = l.canvas;
    this.iconCache.set(id, c);
    return c;
  }

  private faceIcon(char: DuckjiduckjiCharacter, px: number, gray: boolean): HTMLCanvasElement | null {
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

  /** 보스 얼굴 동그라미 (경로 · HP 바) */
  private bossFace(key: string, px: number, dim: boolean): HTMLCanvasElement | null {
    const size = Math.max(8, Math.round(px));
    const id = `bf:${key}:${size}:${dim ? 1 : 0}`;
    let c = this.iconCache.get(id);
    if (c) return c;
    const img = this.images.get(key);
    if (!img) return null;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const side = Math.min(w, h) * 0.62;
    const crop = scaleImage(img, size, size, (w - side) / 2, h * 0.03, side, side);
    const l = makeLayer(size, size);
    l.ctx.beginPath();
    l.ctx.arc(size / 2, size / 2, size / 2, 0, TAU);
    l.ctx.clip();
    l.ctx.fillStyle = '#1a0f30';
    l.ctx.fillRect(0, 0, size, size);
    l.ctx.drawImage(crop, 0, 0);
    if (dim) {
      l.ctx.globalCompositeOperation = 'saturation';
      l.ctx.fillStyle = '#808080';
      l.ctx.fillRect(0, 0, size, size);
      l.ctx.globalCompositeOperation = 'source-over';
      l.ctx.fillStyle = 'rgba(10,6,24,.45)';
      l.ctx.fillRect(0, 0, size, size);
    }
    c = l.canvas;
    this.iconCache.set(id, c);
    return c;
  }

  private pixelFont(size: number): string {
    return `${this.pixelFontOk ? 400 : 800} ${Math.max(4, size).toFixed(1)}px ${this.fontPixel}`;
  }

  private displayFont(size: number): string {
    return `${this.displayFontOk ? 400 : 800} ${Math.max(5, size).toFixed(1)}px ${this.fontDisplay}`;
  }

  private zonePal(): ZonePalette {
    return this.stageInfo ? this.stageInfo.zone.pal : (ZONES[0]?.pal ?? FINAL.pal);
  }

  private zoneColor(): string {
    return this.stageInfo ? this.stageInfo.zone.color : (ZONES[0]?.color ?? '#ff7a2b');
  }

  /* ================================================================ *
   * 그리기 — 프레임
   * ================================================================ */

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
      c.fillStyle = C.ink;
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
    if (this.settings.shake && this.shake > 0.4 && !this.reducedMotion && this.mode !== 'title') {
      const s = this.shake;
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
      c.fillStyle = '#05020c';
      c.fillRect(fx, fy, fw, fh);
    }
    if (this.scene) c.drawImage(this.scene, fx + this.shakeX * k, fy + this.shakeY * k, fw, fh);
    c.setTransform(k, 0, 0, k, fx + this.shakeX * k, fy + this.shakeY * k);
    this.drawWorld(c, k);
    c.setTransform(k, 0, 0, k, fx, fy);
    this.drawFieldOverlay(c, L);
    c.restore();

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawHud(c, L);
  }

  /* ---------------- 정적 배경 (패널 · 틀) ---------------- */

  private ensureChrome(L: Layout): void {
    const zoneIdx = this.stageInfo ? this.stageInfo.zoneInfo.idx : 0;
    const key = `${this.layoutKey}|${zoneIdx}|${this.char}|${this.imagesVersion}`;
    if (this.chrome && key === this.chromeKey) return;
    this.chromeKey = key;
    this.chromeDrawn = false;
    const dpr = this.dpr;
    const layer = makeLayer(this.canvas.width, this.canvas.height);
    const c = layer.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = this.W;
    const H = this.H;
    const pal = this.zonePal();
    const zc = this.zoneColor();

    // 배경
    const bg = c.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.85);
    bg.addColorStop(0, '#24154a');
    bg.addColorStop(0.5, '#120a2a');
    bg.addColorStop(1, '#05030d');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    const tint = c.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.max(W, H) * 0.7);
    tint.addColorStop(0, rgba(pal.sky1, 0.7));
    tint.addColorStop(1, rgba(pal.sky1, 0));
    c.fillStyle = tint;
    c.fillRect(0, 0, W, H);

    // 거품 무늬
    c.save();
    let seed = 7;
    const rnd = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const n = Math.round((W * H) / 9000);
    for (let i = 0; i < n; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const r = 2 + rnd() * rnd() * 16;
      c.strokeStyle = `rgba(190,230,255,${(0.04 + rnd() * 0.07).toFixed(3)})`;
      c.lineWidth = 1;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.stroke();
      if (r > 6) {
        c.fillStyle = 'rgba(255,255,255,.06)';
        c.beginPath();
        c.arc(x - r * 0.35, y - r * 0.35, r * 0.18, 0, TAU);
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

    const title = this.mode === 'title';
    // 패널 (타이틀에서는 HUD 가 없으니 생략)
    if (!title) for (const p of L.panels) this.drawPanel(c, p, dpr, zc);

    // 게임 화면 틀 (아케이드 네온)
    const f = L.field;
    const fr = clamp(f.w * 0.009, 3, 8);
    c.save();
    c.shadowColor = 'rgba(0,0,0,.65)';
    c.shadowBlur = 26 * dpr;
    c.shadowOffsetY = 6 * dpr;
    c.fillStyle = '#000';
    rrect(c, f.x - fr, f.y - fr, f.w + fr * 2, f.h + fr * 2, fr * 1.6);
    c.fill();
    c.restore();
    c.save();
    c.shadowColor = rgba(zc, 0.55);
    c.shadowBlur = 24 * dpr;
    const fg = c.createLinearGradient(f.x, f.y - fr, f.x + f.w, f.y + f.h + fr);
    fg.addColorStop(0, lighten(zc, 0.55));
    fg.addColorStop(0.3, zc);
    fg.addColorStop(0.55, '#2a1650');
    fg.addColorStop(0.8, zc);
    fg.addColorStop(1, lighten(zc, 0.3));
    c.fillStyle = fg;
    rrect(c, f.x - fr, f.y - fr, f.w + fr * 2, f.h + fr * 2, fr * 1.6);
    c.fill();
    c.restore();
    c.fillStyle = '#0a0518';
    rrect(c, f.x - 1, f.y - 1, f.w + 2, f.h + 2, 2);
    c.fill();
    // 모서리 거품 장식
    const gem = clamp(fr * 1.5, 4.5, 10);
    for (const [gx, gy] of [[f.x - fr / 2, f.y - fr / 2], [f.x + f.w + fr / 2, f.y - fr / 2], [f.x - fr / 2, f.y + f.h + fr / 2], [f.x + f.w + fr / 2, f.y + f.h + fr / 2]] as const) {
      const gg = c.createRadialGradient(gx - gem * 0.3, gy - gem * 0.3, 0.5, gx, gy, gem);
      gg.addColorStop(0, '#ffffff');
      gg.addColorStop(0.35, '#bff6ff');
      gg.addColorStop(1, rgba(zc, 0.9));
      c.fillStyle = gg;
      c.beginPath();
      c.arc(gx, gy, gem, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.8)';
      c.lineWidth = 1;
      c.stroke();
    }

    // 조작 안내
    if (L.hint && L.hintText && !title) {
      c.font = `600 ${clamp(L.hint.h * 0.5, 10, 13).toFixed(1)}px ${FONT_UI}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = 'rgba(205,200,240,.62)';
      c.fillText(L.hintText, L.hint.x + L.hint.w / 2, L.hint.y + L.hint.h / 2, L.hint.w);
    }
    this.chrome = layer.canvas;
  }

  private drawPanel(c: CanvasRenderingContext2D, r: Rect, dpr: number, zc: string): void {
    const rad = clamp(Math.min(r.w, r.h) * 0.14, 8, 16);
    c.save();
    c.shadowColor = 'rgba(0,0,0,.5)';
    c.shadowBlur = 16 * dpr;
    c.shadowOffsetY = 4 * dpr;
    const g = c.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, 'rgba(40,26,84,.92)');
    g.addColorStop(1, 'rgba(16,10,40,.94)');
    c.fillStyle = g;
    rrect(c, r.x, r.y, r.w, r.h, rad);
    c.fill();
    c.restore();
    c.strokeStyle = rgba(zc, 0.5);
    c.lineWidth = 1.2;
    rrect(c, r.x + 0.6, r.y + 0.6, r.w - 1.2, r.h - 1.2, rad);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.08)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(r.x + rad, r.y + 2.2);
    c.lineTo(r.x + r.w - rad, r.y + 2.2);
    c.stroke();
  }

  private ensureScene(L: Layout): void {
    const s = this.stageInfo;
    if (!s) return;
    const k = L.s * this.dpr;
    const key = `${s.stage}|${k.toFixed(3)}|${this.lowFx()}`;
    if (this.scene && key === this.sceneKey) return;
    this.sceneKey = key;
    this.scene = buildScene(
      { key: s.zone.key, pal: s.zone.pal, seed: s.stage, platforms: this.platforms, floorSegs: this.floorSegs, bricks: this.bricks, pits: this.pits },
      k,
      this.lowFx(),
    );
  }

  /* ---------------- 게임 화면 (논리 좌표) ---------------- */

  private additive(c: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, a: number): void {
    if (a <= 0.01) return;
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = clamp(a, 0, 1);
    c.drawImage(this.glow(color), x - r, y - r, r * 2, r * 2);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  private drawWorld(c: CanvasRenderingContext2D, k: number): void {
    if (!this.stageInfo) return;
    const a = clamp(this.acc / STEP_MS, 0, 1);
    const t = this.real;
    const m = this.mode;
    const zc = this.zoneColor();
    const lowFx = this.lowFx();

    /* 떠오르는 배경 거품 */
    c.lineWidth = 1;
    for (const b of this.bgBubbles) {
      c.strokeStyle = `rgba(220,245,255,${(b.a * 1.4).toFixed(3)})`;
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, TAU);
      c.stroke();
    }

    /* 아이템 */
    for (const it of this.items) {
      if (it.life < 2 && Math.floor(it.life * 8) % 2 === 0) continue;
      const cx = it.x + it.w / 2;
      const resting = it.vy === 0;
      const cy = it.y + it.h / 2 - (resting ? Math.abs(Math.sin(t * 4 + it.x)) * 1.6 : 0);
      if (it.kind === 'egg') this.additive(c, '#ffd75e', cx, cy, 20, 0.4 + 0.15 * Math.sin(t * 6 + it.x));
      if (resting) {
        c.fillStyle = 'rgba(0,0,0,.3)';
        c.beginPath();
        c.ellipse(cx, it.y + it.h, 7, 2, 0, 0, TAU);
        c.fill();
      }
      const size = 24;
      c.drawImage(this.itemIcon(it.kind, (k * size) / 26), cx - size / 2, cy - size / 2, size, size);
    }

    /* 특수 거품 */
    for (const s of this.specials) {
      if (s.dead) continue;
      this.additive(c, s.kind === 'ice' ? '#7fe3ff' : '#a98bff', s.x, s.y, s.r * 2.6, 0.55 + 0.2 * Math.sin(t * 7));
      c.save();
      c.translate(s.x, s.y);
      const sq = 1 + Math.sin(t * 5 + s.wob) * 0.05;
      c.scale(sq, 2 - sq);
      drawSpecialArt(c, s.r, s.kind, t);
      c.restore();
    }

    /* 졸개 */
    for (const en of this.enemies) {
      if (!en.alive) continue;
      const x = lerp(en.prevX ?? en.x, en.x, a);
      const y = lerp(en.prevY ?? en.y, en.y, a);
      const minion = en.sprite === 'dewarMinion';
      const frozen = this.freezeT > 0;
      const frame = frozen ? 0 : Math.floor((t * (en.angry ? 9 : 6)) + en.bob * 3) % 2;
      const cx = x + en.w / 2;
      const feet = y + en.h + (en.type === 'flyer' ? Math.sin(t * 6 + en.bob) * 0.8 : 0);
      if (frozen) this.additive(c, '#7fe3ff', cx, feet - 14, 24, 0.3);
      else if (en.angry) this.additive(c, '#ff4060', cx, feet - 11, 22, 0.35 + 0.2 * Math.sin(t * 12));
      else if (minion) this.additive(c, '#b06bff', cx, feet - 11, 20, 0.35);
      if (en.type !== 'flyer') {
        c.fillStyle = 'rgba(0,0,0,.28)';
        c.beginPath();
        c.ellipse(cx, feet, 9, 2.2, 0, 0, TAU);
        c.fill();
      }
      const spr = this.monsterSprite(minion ? 'minion' : en.type, en.hue, en.hue2, en.angry, frame, k);
      c.save();
      c.translate(cx, feet);
      if (en.face < 0) c.scale(-1, 1);
      c.drawImage(spr, -20, -40 * 0.82, 40, 40);
      c.restore();
      if (frozen) this.drawIceBlock(c, cx, feet, en.w + 10, en.h + 12, t + en.bob);
    }

    /* 보스 */
    this.drawBoss(c, k, a);

    /* 거품 */
    for (const b of this.bubbles) {
      if (b.dead) continue;
      const low = !!b.enemy && b.life < 2;
      const blink = low && Math.floor(t * (b.life < 1 ? 14 : 8)) % 2 === 0;
      const wob = Math.sin(b.age * 6 + b.wob) * 0.045;
      const sx = 1 + wob;
      const sy = 1 - wob;
      if (b.enemy) {
        const en = b.enemy;
        const minion = en.sprite === 'dewarMinion';
        const angry = low;
        const spr = this.monsterSprite(minion ? 'minion' : en.type, en.hue, en.hue2, angry, Math.floor(t * (angry ? 10 : 3)) % 2, k * 0.82);
        c.save();
        c.translate(b.x, b.y + 9);
        c.rotate(Math.sin(b.age * 2.4 + b.wob) * 0.18);
        c.scale(0.82, 0.82);
        if (angry) c.translate(Math.sin(t * 40) * 1.2, 0);
        c.drawImage(spr, -20, -40 * 0.82, 40, 40);
        c.restore();
      } else if (b.owner && b.age < 0.24) {
        this.additive(c, '#bff6ff', b.x, b.y, b.r * 1.8, 0.35 * (1 - b.age / 0.24));
      }
      const r = b.r;
      const spr = this.bubbleSprite(r, blink, k * 1.05);
      const bw = (r * 2 + 4) * 1.0;
      c.save();
      c.translate(b.x, b.y);
      c.scale(sx, sy);
      c.drawImage(spr, -bw / 2, -bw / 2, bw, bw);
      c.restore();
    }

    /* 보스 공격 */
    const bossAtk = this.boss ? this.boss.kindAtk : '';
    for (const p of this.projectiles) {
      const kind = p.kind === 'orb' && bossAtk === 'ink' ? 'ink' : p.kind;
      const gc = kind === 'dark' ? '#b06bff' : kind === 'homing' ? '#ff5aa0' : kind === 'ink' ? '#5a3aa0' : p.col;
      if (!lowFx && kind !== 'rock' && kind !== 'ink') this.additive(c, gc, p.x, p.y, p.r * 2.6, 0.45);
      c.save();
      c.translate(p.x, p.y);
      drawProjectileArt(c, kind, p.r, p.col, p.t, p.vx, p.vy);
      c.restore();
    }

    /* 플레이어 */
    if (m !== 'title') {
      this.drawPlayer(c, k, a);
      this.drawDeath(c, k);
    }

    /* v2.1: 어둠의 물 · 회오리 */
    if (this.tideOn) this.drawTide(c, t);
    if (this.whirlFx) this.drawWhirlFx(c, t);

    /* 효과 (규칙 쪽 파티클) */
    for (const p of this.parts) {
      const life = p.t / p.life;
      if (p.spr) {
        /* 쓰러진 졸개가 빙글빙글 날아간다 */
        const minion = p.spr === 'dewarMinion';
        const type: EnemyType | 'minion' = minion ? 'minion' : p.spr === 'flyer' ? 'flyer' : 'grunt';
        const spr = this.monsterSprite(type, minion ? '#6b3fa0' : zc, minion ? '#2a1440' : this.stageInfo.zone.color2, true, 0, k);
        c.save();
        c.globalAlpha = 1 - life * 0.6;
        c.translate(p.x, p.y);
        c.rotate(p.t * 14);
        c.scale(1, -1);
        c.drawImage(spr, -20, -40 * 0.6, 40, 40);
        c.restore();
        c.globalAlpha = 1;
        continue;
      }
      const sz = p.sz ?? 3;
      const col = p.col ?? '#fff';
      if (!lowFx) this.additive(c, col, p.x, p.y, sz * 3, (1 - life) * 0.7);
      c.globalAlpha = 1 - life;
      c.fillStyle = col;
      c.beginPath();
      c.arc(p.x, p.y, sz * 0.55 * (1 - life * 0.5), 0, TAU);
      c.fill();
      c.globalAlpha = 1;
    }

    /* 효과 (그림 전용) */
    for (const v of this.vfx) {
      const life = v.t / v.life;
      const al = 1 - life;
      if (v.kind === 'dust') {
        c.globalAlpha = al * 0.7;
        c.fillStyle = v.color;
        c.beginPath();
        c.arc(v.x, v.y, v.size * (0.6 + life * 0.8), 0, TAU);
        c.fill();
      } else if (v.kind === 'spark') {
        if (!lowFx) this.additive(c, v.color, v.x, v.y, v.size * 3.2, al * 0.8);
        c.globalAlpha = al;
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(v.x, v.y, v.size * 0.5, 0, TAU);
        c.fill();
      } else if (v.kind === 'star') {
        c.globalAlpha = al;
        c.fillStyle = v.color;
        starPath(c, v.x, v.y, v.size, 0.4, 4, v.rot);
        c.fill();
      } else {
        c.globalAlpha = Math.min(1, al * 2);
        c.fillStyle = v.color;
        c.save();
        c.translate(v.x, v.y);
        c.rotate(v.rot);
        c.scale(1, Math.abs(Math.sin(v.t * 9 + v.rot)) * 0.8 + 0.2);
        c.fillRect(-v.size / 2, -v.size * 0.35, v.size, v.size * 0.7);
        c.restore();
      }
    }
    c.globalAlpha = 1;
    for (const r of this.rings) {
      const al = 1 - r.t / r.life;
      c.globalAlpha = al;
      c.strokeStyle = r.color;
      c.lineWidth = r.w * (0.4 + al * 0.6);
      c.beginPath();
      c.arc(r.x, r.y, r.r, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;

    /* 점수 · CHAIN 글자 */
    const s = this.layout ? this.layout.s : 1;
    const popSize = clamp(11 / s, 9, 20);
    for (const p of this.pops) {
      const al = p.t < 0.6 ? 1 : 1 - (p.t - 0.6) / 0.3;
      const pop = p.t < 0.12 ? 0.6 + (p.t / 0.12) * 0.5 : 1.1 - Math.min(0.1, (p.t - 0.12) * 0.4);
      this.outlined(c, p.txt, p.x, p.y - 8 - p.t * 26, popSize * pop, this.pixelFont.bind(this), al, p.col, CW);
    }
    const floatSize = clamp(15 / s, 12, 28);
    for (const f of this.floats) {
      const al = f.t < 0.7 ? 1 : 1 - (f.t - 0.7) / 0.4;
      const sc = 0.7 + easeOutBack(Math.min(1, f.t * 5)) * 0.35;
      this.outlined(c, f.txt, f.x, f.y - f.t * 16, floatSize * sc, this.displayFont.bind(this), al, f.col, CW);
    }
  }

  /** v2.1: 얼음 거품에 언 졸개 — 반투명 얼음 덩어리 */
  private drawIceBlock(c: CanvasRenderingContext2D, cx: number, feet: number, w: number, h: number, t: number): void {
    const left = this.freezeT;
    /* 녹기 직전 1초는 깜빡여서 알려 준다 */
    if (left < 1 && Math.sin(t * 22) > 0.2) return;
    const x = cx - w / 2;
    const y = feet - h + 2;
    c.save();
    c.fillStyle = 'rgba(160,230,255,.34)';
    c.strokeStyle = 'rgba(225,250,255,.9)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.roundRect(x, y, w, h, 6);
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,.55)';
    c.beginPath();
    c.moveTo(x + 4, y + 4);
    c.lineTo(x + 12, y + 4);
    c.lineTo(x + 4, y + 14);
    c.closePath();
    c.fill();
    c.translate(x + w - 7, y + 7);
    drawSnowflake(c, 4.5, '#ffffff', 'rgba(40,140,200,.8)');
    c.restore();
  }

  /** v2.1: 어둠의 물 — 바닥부터 차오르는 보랏빛 물 */
  private drawTide(c: CanvasRenderingContext2D, t: number): void {
    const top = this.tideY;
    if (top >= CH) return;
    c.save();
    c.beginPath();
    c.rect(T, 0, CW - T * 2, CH);
    c.clip();
    const wave = (x: number) => top + Math.sin(x * 0.045 + t * 2.6) * 3 + Math.sin(x * 0.11 - t * 3.4) * 1.6;
    const g = c.createLinearGradient(0, top - 4, 0, Math.min(CH, top + 160));
    g.addColorStop(0, 'rgba(120,70,220,.62)');
    g.addColorStop(0.25, 'rgba(60,24,120,.72)');
    g.addColorStop(1, 'rgba(18,6,40,.86)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(T, CH);
    for (let x = T; x <= CW - T; x += 8) c.lineTo(x, wave(x));
    c.lineTo(CW - T, CH);
    c.closePath();
    c.fill();
    /* 물결 띠 */
    c.strokeStyle = 'rgba(214,190,255,.85)';
    c.lineWidth = 2;
    c.beginPath();
    for (let x = T; x <= CW - T; x += 8) {
      if (x === T) c.moveTo(x, wave(x));
      else c.lineTo(x, wave(x));
    }
    c.stroke();
    /* 물방울 */
    c.fillStyle = 'rgba(220,200,255,.45)';
    for (let i = 0; i < 9; i++) {
      const bx = T + ((i * 97 + t * 14 * (1 + (i % 3) * 0.3)) % (CW - T * 2));
      const life = (t * 0.6 + i * 0.37) % 1;
      const by = top + 18 + (1 - life) * 90;
      if (by > CH || by < top + 6) continue;
      c.beginPath();
      c.arc(bx, by, 1.5 + (i % 3), 0, TAU);
      c.fill();
    }
    /* 안전선: 맨 윗층 */
    if (top < TIDE_TOP + 70) {
      c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 6);
      c.strokeStyle = '#8dffb0';
      c.setLineDash([6, 6]);
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(T, TIDE_TOP);
      c.lineTo(CW - T, TIDE_TOP);
      c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }

  /** v2.1: 회오리 거품 — 빙글빙글 감기는 소용돌이 */
  private drawWhirlFx(c: CanvasRenderingContext2D, t: number): void {
    const w = this.whirlFx;
    if (!w) return;
    const life = (t - w.t) / 0.75;
    if (life >= 1 || life < 0) {
      this.whirlFx = null;
      return;
    }
    const al = 1 - life;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.translate(w.x, w.y);
    c.rotate(-life * 7);
    for (let arm = 0; arm < 4; arm++) {
      c.strokeStyle = `rgba(${arm % 2 ? '255,255,255' : '185,164,255'},${(0.75 * al).toFixed(3)})`;
      c.lineWidth = 5 - arm;
      c.beginPath();
      for (let i = 0; i <= 24; i++) {
        const k2 = i / 24;
        const a = arm * (TAU / 4) + k2 * 4;
        const r = WHIRL_RADIUS * (1 - life * 0.7) * k2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.restore();
  }

  private drawBoss(c: CanvasRenderingContext2D, k: number, a: number): void {
    const b = this.boss;
    if (!b || b.dead) return;
    const t = this.real;
    const x = lerp(b.prevX ?? b.x, b.x, a);
    const y = lerp(b.prevY ?? b.y, b.y, a);
    const big = b.kind === 'dewar';
    const dh = big ? DEWAR_DRAW_H : BOSS_DRAW_H;
    const key = BOSS_IMG[b.kind] as ArtKey;
    const spr = this.sprite(key, dh * k);
    const dw = (spr.img.width / spr.img.height) * dh;
    const cx = x + b.w / 2;
    const feet = y + b.h + 8;
    const zc = big ? '#b06bff' : this.zoneColor();
    const bob = Math.sin(t * 2.4) * 2;
    // 오라
    this.additive(c, zc, cx, feet - dh * 0.5, dh * 0.85, 0.42 + 0.14 * Math.sin(t * 3));
    if (big && b.phase >= 2) {
      c.save();
      c.globalAlpha = 0.45;
      c.strokeStyle = b.phase >= 3 ? '#ff5aa0' : '#b06bff';
      c.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const an = t * 0.8 + (i / 6) * TAU;
        c.beginPath();
        c.moveTo(cx + Math.cos(an) * dh * 0.3, feet - dh * 0.5 + Math.sin(an) * dh * 0.3);
        c.quadraticCurveTo(
          cx + Math.cos(an + 0.5) * dh * 0.7,
          feet - dh * 0.5 + Math.sin(an + 0.5) * dh * 0.55,
          cx + Math.cos(an + 0.9) * dh * 0.62,
          feet - dh * 0.5 + Math.sin(an + 0.9) * dh * 0.62,
        );
        c.stroke();
      }
      c.restore();
    }
    // 그림자
    c.fillStyle = 'rgba(0,0,0,.3)';
    c.beginPath();
    c.ellipse(cx, feet + 2, dw * 0.32, 4, 0, 0, TAU);
    c.fill();
    const hitAgo = t - this.bossHitAt;
    const squash = hitAgo < 0.2 ? 1 - Math.sin((hitAgo / 0.2) * Math.PI) * 0.06 : 1;
    c.save();
    c.translate(cx, feet + bob);
    /* 원화가 왼쪽을 보고 있어서, 오른쪽으로 갈 때 뒤집는다 */
    c.scale((b.face > 0 ? -1 : 1) * (2 - squash), squash);
    c.rotate(Math.sin(t * 1.6) * 0.03);
    c.drawImage(spr.img, -dw / 2, -dh, dw, dh);
    if (b.flash > 0) {
      c.globalAlpha = clamp(b.flash / 0.18, 0, 1) * 0.85;
      c.drawImage(spr.white, -dw / 2, -dh, dw, dh);
    }
    c.restore();
    c.globalAlpha = 1;
    /* v2.1: 얼음 거품에 언 보스 — 하늘색 서리 */
    if (this.bossFreezeT > 0 && (this.bossFreezeT > 0.8 || Math.sin(t * 22) < 0.2)) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.22;
      c.translate(cx, feet + bob);
      c.scale(b.face > 0 ? -1 : 1, 1);
      c.drawImage(spr.white, -dw / 2, -dh, dw, dh);
      c.restore();
      this.additive(c, '#5fd8ff', cx, feet - dh * 0.5, dh * 0.6, 0.32);
      for (let i = 0; i < 3; i++) {
        c.save();
        c.translate(cx + (i - 1) * dw * 0.32, feet - dh * (0.35 + (i % 2) * 0.35));
        c.rotate(t * 0.6 + i);
        drawSnowflake(c, 7, '#ffffff', 'rgba(40,140,200,.8)');
        c.restore();
      }
    }
  }

  private drawPlayer(c: CanvasRenderingContext2D, k: number, a: number): void {
    const p = this.player;
    if (p.dead) return;
    const x = lerp(p.prevX ?? p.x, p.x, a) + p.w / 2;
    const y = lerp(p.prevY ?? p.y, p.y, a) + p.h;
    const spr = this.sprite(this.char, DUCK_DRAW_H * k);
    const padL = spr.pad / k;
    const dh = DUCK_DRAW_H + padL * 2;
    const dw = (spr.img.width / spr.img.height) * dh;
    const t = this.real;
    const moving = Math.abs(p.vx) > 0.3 && p.onGround;
    let sx = 1;
    let sy = 1;
    let rot = 0;
    let lift = 0;
    if (!p.onGround) {
      if (p.vy < -2) {
        sy = 1.08;
        sx = 0.93;
      } else if (p.vy > 3) {
        sy = 1.04;
        sx = 0.97;
      }
      rot = clamp(p.vx * 0.014, -0.06, 0.06) * p.face;
    } else if (moving) {
      const ph = p.animT * 0.9;
      lift = Math.abs(Math.sin(ph)) * 2.2;
      rot = Math.sin(ph) * 0.07;
    } else {
      sy = 1 + Math.sin(t * 3) * 0.018;
    }
    if (this.landFx > 0 && p.onGround) {
      sy *= 1 - this.landFx * 0.14;
      sx *= 1 + this.landFx * 0.1;
    }
    if (p.riding) {
      lift -= Math.sin(t * 5) * 0.6;
    }
    // 그림자
    if (p.onGround && !p.riding) {
      c.fillStyle = 'rgba(0,0,0,.36)';
      c.beginPath();
      c.ellipse(x, y - 0.5, 10 - lift * 0.8, 2.4, 0, 0, TAU);
      c.fill();
    }
    // 발사 순간 반짝
    if (p.fireCd > 0.18 && this.mode === 'play') this.additive(c, '#bff6ff', x + p.face * 14, y - 18, 16, (p.fireCd - 0.18) * 8);
    const inv = p.inv > 0 && this.mode === 'play';
    const blinkHide = inv && Math.floor(p.inv * 12) % 2 === 0;
    c.save();
    c.translate(x, y - lift + padL);
    c.rotate(rot);
    c.scale(sx * (p.face < 0 ? -1 : 1), sy);
    c.globalAlpha = blinkHide ? 0.35 : 1;
    c.drawImage(spr.img, -dw / 2, -dh, dw, dh);
    if (inv && p.inv > 1.4) {
      c.globalAlpha = clamp((p.inv - 1.4) / 0.4, 0, 1) * 0.7;
      c.drawImage(spr.white, -dw / 2, -dh, dw, dh);
    }
    c.restore();
    c.globalAlpha = 1;
  }

  private drawDeath(c: CanvasRenderingContext2D, k: number): void {
    const ko = this.deathFx;
    if (!ko) return;
    const spr = this.sprite(this.char, DUCK_DRAW_H * k);
    const dh = DUCK_DRAW_H;
    const dw = (spr.img.width / spr.img.height) * dh;
    const tt = ko.t;
    const hop = tt < 0.25 ? 0 : tt - 0.25;
    const y = Math.min(ko.y, CH - 4) - 210 * hop + 360 * hop * hop;
    if (y - dh > CH + 40) return;
    c.save();
    c.translate(ko.x, y - dh * 0.4);
    c.rotate(tt < 0.25 ? Math.sin(tt * 60) * 0.12 : (tt - 0.25) * 8 * ko.face);
    c.scale(ko.face < 0 ? -1 : 1, 1);
    c.drawImage(spr.img, -dw / 2, -dh * 0.6, dw, dh);
    if (tt < 0.25) {
      c.globalAlpha = 1 - tt / 0.25;
      c.drawImage(spr.white, -dw / 2, -dh * 0.6, dw, dh);
    }
    c.restore();
    c.globalAlpha = 1;
    // 별 빙글빙글
    if (tt < 0.25) {
      for (let i = 0; i < 3; i++) {
        const an = tt * 18 + (i / 3) * TAU;
        c.fillStyle = '#ffe45e';
        starPath(c, ko.x + Math.cos(an) * 12, ko.y - dh - 4 + Math.sin(an) * 4, 3.2, 0.4, 4, an);
        c.fill();
      }
    }
  }

  /* ---------------- 게임 화면 위 오버레이 ---------------- */

  private drawFieldOverlay(c: CanvasRenderingContext2D, L: Layout): void {
    const s = L.s;
    const m = this.mode;
    const t = this.real;
    const counting = m === 'pause' && this.resumeT > 0;

    // 100판 어둠 연출 (v1 과 같은 조건)
    const b = this.boss;
    if (this.stageInfo && this.stageInfo.isFinal && b && !b.dead && b.phase >= 3) {
      const px = this.player.x + this.player.w / 2;
      const py = this.player.y + this.player.h / 2;
      const vg = c.createRadialGradient(px, py, 70, CW / 2, CH / 2, 440);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(30,0,50,.62)');
      c.fillStyle = vg;
      c.fillRect(0, 0, CW, CH);
    }

    // 서두름 경고
    if (this.hurry && this.time <= 25 && (m === 'play' || m === 'dying' || counting)) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 7);
      const vg = c.createRadialGradient(CW / 2, CH / 2, CH * 0.38, CW / 2, CH / 2, CW * 0.66);
      vg.addColorStop(0, 'rgba(255,40,60,0)');
      vg.addColorStop(1, `rgba(255,40,60,${(0.16 + pulse * 0.16).toFixed(3)})`);
      c.fillStyle = vg;
      c.fillRect(0, 0, CW, CH);
      if (this.time <= 0) {
        c.fillStyle = 'rgba(14,0,28,.22)';
        c.fillRect(0, 0, CW, CH);
      }
    }

    // 섬광 (얼음 · 보스)
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,255,255,${(this.flash * 0.5).toFixed(3)})`;
      c.fillRect(0, 0, CW, CH);
    }
    if (this.flashA > 0.01) {
      c.fillStyle = `rgba(${this.flashColor},${this.flashA.toFixed(3)})`;
      c.fillRect(0, 0, CW, CH);
    }

    // 보스 HP
    if (b && !b.dead && m !== 'title' && m !== 'over') this.drawBossBar(c, s);

    // 모드별 어둡게
    if (m === 'clear') {
      const p = clamp(this.clearT / 0.35, 0, 1);
      c.fillStyle = `rgba(8,4,22,${(p * 0.32).toFixed(3)})`;
      c.fillRect(0, 0, CW, CH);
    }
    if (m === 'pause' || m === 'title') {
      c.fillStyle = m === 'title' ? 'rgba(8,4,22,.5)' : 'rgba(8,4,22,.5)';
      c.fillRect(0, 0, CW, CH);
    }
    if (m === 'over') {
      const p = clamp((t - this.overAt) / 0.8, 0, 1);
      c.fillStyle = `rgba(8,4,22,${(p * 0.6).toFixed(3)})`;
      c.fillRect(0, 0, CW, CH);
    }
    if (m === 'ending') {
      const g = c.createRadialGradient(CW / 2, CH * 0.4, 20, CW / 2, CH * 0.4, CW * 0.7);
      g.addColorStop(0, 'rgba(255,215,94,.22)');
      g.addColorStop(1, 'rgba(8,4,22,.55)');
      c.fillStyle = g;
      c.fillRect(0, 0, CW, CH);
    }

    // 배너
    const endPanel = m === 'ending' && this.screen === 'ending';
    if (m !== 'title' && this.clock < this.banner.until && !counting && m !== 'pause' && !endPanel) this.drawBanner(c, s);

    // 카운트다운
    if (counting) {
      const n = Math.max(1, Math.ceil(this.resumeT / 0.4));
      const ph = 1 - ((this.resumeT % 0.4) / 0.4 || 1);
      const sc = 1.5 - easeOutBack(Math.min(1, ph * 2.2)) * 0.5;
      const sizeCss = clamp(L.field.h * 0.28, 48, 140);
      this.outlined(c, String(n), CW / 2, CH / 2, (sizeCss / s) * sc, this.pixelFont.bind(this), 1 - Math.max(0, ph - 0.75) * 3);
    }
    // 시작 READY / GO
    if (m === 'intro' && this.introT > 0.45) {
      const sizeCss = clamp(L.field.h * 0.075, 14, 34);
      const blink = Math.floor(t * 6) % 2 === 0 ? 1 : 0.55;
      this.outlined(c, 'READY', CW / 2, CH * 0.7, sizeCss / s, this.pixelFont.bind(this), blink, C.goldHi);
    }
    if (m === 'play' && this.goT > 0) {
      const p = 1 - this.goT / 0.6;
      const sizeCss = clamp(L.field.h * 0.16, 30, 86);
      this.outlined(c, 'GO!', CW / 2, CH / 2, (sizeCss / s) * (0.8 + easeOutBack(Math.min(1, p * 3)) * 0.3), this.pixelFont.bind(this), 1 - Math.max(0, p - 0.6) / 0.4, '#bff6ff');
    }
    if (m === 'over' && !this.overShown) {
      const p = clamp((t - this.overAt) / 0.5, 0, 1);
      const sizeCss = clamp(L.field.h * 0.12, 24, 64);
      this.outlined(c, 'GAME OVER', CW / 2, CH * 0.45, (sizeCss / s) * (0.6 + easeOutBack(p) * 0.4), this.pixelFont.bind(this), p, '#ffd0d6');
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

  private drawBossBar(c: CanvasRenderingContext2D, s: number): void {
    const b = this.boss;
    if (!b) return;
    const big = b.kind === 'dewar';
    const zc = big ? '#b06bff' : this.zoneColor();
    const u = clamp(1 / s, 1, 2.2);
    const w = Math.min(CW - T * 2 - 20, 300 * Math.min(u, 1.5));
    const h = 22 * u;
    const x = (CW - w) / 2;
    const y = 12;
    c.save();
    c.globalAlpha = 0.94;
    c.fillStyle = 'rgba(10,6,26,.82)';
    rrect(c, x, y, w, h, h / 2);
    c.fill();
    c.strokeStyle = rgba(zc, 0.8);
    c.lineWidth = 1.4;
    c.stroke();
    const face = this.bossFace(BOSS_IMG[b.kind], h * 1.5 * s * this.dpr, false);
    const fs = h * 1.5;
    const fx = x - fs * 0.25;
    const fy = y + h / 2 - fs / 2;
    c.fillStyle = '#100822';
    c.beginPath();
    c.arc(fx + fs / 2, fy + fs / 2, fs / 2 + 1.5, 0, TAU);
    c.fill();
    if (face) c.drawImage(face, fx, fy, fs, fs);
    c.strokeStyle = zc;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(fx + fs / 2, fy + fs / 2, fs / 2 + 0.8, 0, TAU);
    c.stroke();
    // 이름
    const ns = h * 0.46;
    c.font = this.displayFont(ns);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = C.cream;
    const nameX = fx + fs + 4;
    const label = big ? `${b.name}${b.phase > 1 ? ` · ${b.phase}단계` : ''}` : b.name;
    c.fillText(label, nameX, y + h * 0.5, w * 0.3);
    const nw = Math.min(c.measureText(label).width, w * 0.3);
    // 체력 칸
    const bx = nameX + nw + 6;
    const bw = x + w - 8 - bx;
    const bh = h * 0.42;
    const by = y + (h - bh) / 2;
    c.fillStyle = 'rgba(0,0,0,.55)';
    rrect(c, bx, by, bw, bh, bh / 2);
    c.fill();
    const pct = clamp(b.hp / b.hpMax, 0, 1);
    if (pct > 0) {
      const g = c.createLinearGradient(bx, 0, bx + bw, 0);
      g.addColorStop(0, pct < 0.34 ? '#ff4060' : lighten(zc, 0.1));
      g.addColorStop(1, pct < 0.34 ? '#ff9a7a' : lighten(zc, 0.5));
      c.fillStyle = g;
      rrect(c, bx + 1, by + 1, Math.max(bh - 2, (bw - 2) * pct), bh - 2, (bh - 2) / 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.fillRect(bx + 3, by + 1.5, Math.max(0, (bw - 6) * pct), Math.max(1, bh * 0.25));
    }
    // 칸 나눔
    const segs = Math.min(b.hpMax, 22);
    c.fillStyle = 'rgba(10,6,26,.6)';
    for (let i = 1; i < segs; i++) c.fillRect(bx + (bw * i) / segs - 0.5, by + 1, 1, bh - 2);
    if (this.real - this.bossHitAt < 0.18) {
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(255,255,255,.35)';
      rrect(c, bx, by, bw, bh, bh / 2);
      c.fill();
    }
    c.restore();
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
    c.lineWidth = size * 0.24;
    c.strokeStyle = 'rgba(14,6,30,.95)';
    c.strokeText(text, x, y);
    if (fill) c.fillStyle = fill;
    else {
      const g = c.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
      g.addColorStop(0, '#fffbe0');
      g.addColorStop(0.45, '#ffd75e');
      g.addColorStop(1, '#ff9a3a');
      c.fillStyle = g;
    }
    c.fillText(text, x, y);
    c.restore();
  }

  private drawBanner(c: CanvasRenderingContext2D, s: number): void {
    const life = this.clock - this.banner.start;
    const remain = this.banner.until - this.clock;
    const inP = clamp(life / 0.2, 0, 1);
    const outP = clamp(remain / 0.25, 0, 1);
    const al = Math.min(inP, outP);
    if (al <= 0) return;
    const main = this.banner.main;
    const sub = this.banner.sub;
    const bad = main.startsWith('서둘러') || main.startsWith('어둠의') || main.startsWith('디워르');
    const clear = main === 'STAGE CLEAR' || main === 'ALL CLEAR';
    const fieldCssW = CW * s;
    const mainCss = clamp(fieldCssW * (clear ? 0.074 : 0.068), 20, 56);
    const subCss = clamp(fieldCssW * 0.03, 11, 20);
    const ms = mainCss / s;
    const ss = subCss / s;
    const cy = CH * 0.42;
    const bandH = ms * 1.25 + (sub ? ss * 1.9 : 0) + 22 / s;
    c.save();
    c.globalAlpha = al;
    const bw = CW * (0.4 + 0.6 * easeOutBack(inP));
    const bx = (CW - bw) / 2;
    const bg = c.createLinearGradient(bx, 0, bx + bw, 0);
    const col = bad ? '110,10,40' : '18,10,46';
    bg.addColorStop(0, `rgba(${col},0)`);
    bg.addColorStop(0.18, `rgba(${col},.86)`);
    bg.addColorStop(0.82, `rgba(${col},.86)`);
    bg.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = bg;
    c.fillRect(bx, cy - bandH / 2, bw, bandH);
    const lg = c.createLinearGradient(bx, 0, bx + bw, 0);
    const lc = bad ? '255,120,140' : clear ? '255,215,94' : '110,231,255';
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
    this.outlined(c, main, CW / 2, mainY, ms * scale * (korean ? 1.25 : 1), korean ? this.displayFont.bind(this) : this.pixelFont.bind(this), al, bad ? '#ffd0d8' : undefined);
    if (sub) {
      c.save();
      c.globalAlpha = al;
      c.font = this.displayFont(ss);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = ss * 0.25;
      c.strokeStyle = 'rgba(12,4,26,.9)';
      const sy = mainY + ms * 0.62 + ss * 0.85;
      c.strokeText(sub, CW / 2, sy, CW * 0.9);
      c.fillStyle = '#f2f0ff';
      c.fillText(sub, CW / 2, sy, CW * 0.9);
      c.restore();
    }
  }

  /* ---------------- HUD (CSS px 좌표) ---------------- */

  private drawHud(c: CanvasRenderingContext2D, L: Layout): void {
    if (this.mode === 'title') return;
    const b = L.blocks;
    const t = this.real;
    const fv = `${this.fontsVersion}|${this.imagesVersion}|${this.char}`;
    const sec = Math.max(0, Math.ceil(this.time));
    const pct = Math.round(clamp(this.time / this.timeMax, 0, 1) * 300);
    const live = this.mode === 'play' || this.mode === 'intro' || this.mode === 'pause' || this.mode === 'dying';
    const low = sec <= 25 && live;
    const q = (v: number, n: number): number => Math.round(v * n);
    const lostAgo = t - this.livesLostAt;
    const chainOn = this.chain > 1 && this.chainT > 0;
    const left = this.enemiesLeft();
    const hi = Math.max(this.hiScore, this.score);
    const zi = this.stageInfo ? this.stageInfo.zoneInfo.idx : 0;
    if (b.score) this.hudBlock(c, 'score', b.score, `${Math.round(this.displayScore)}|${fv}`, (g) => this.hudScore(g, b.score as Rect, 'SCORE', this.displayScore, true));
    if (b.hi) this.hudBlock(c, 'hi', b.hi, `${hi}|${fv}`, (g) => this.hudScore(g, b.hi as Rect, 'HI-SCORE', hi, false));
    if (b.stage) this.hudBlock(c, 'stage', b.stage, `${this.stage}|${this.loop}|${fv}`, (g) => this.hudStage(g, b.stage as Rect));
    if (b.lives) this.hudBlock(c, 'lives', b.lives, `${this.lives}|${lostAgo < 0.6 ? q(lostAgo, 30) : -1}|${fv}`, (g) => this.hudLives(g, b.lives as Rect));
    if (b.time) this.hudBlock(c, 'time', b.time, `${sec}|${pct}|${low ? q(Math.sin(t * 8), 3) : 'n'}|${fv}`, (g) => this.hudTime(g, b.time as Rect));
    if (b.enemies) this.hudBlock(c, 'enemies', b.enemies, `${left}|${zi}|${fv}`, (g) => this.hudEnemies(g, b.enemies as Rect, left));
    if (b.chain) this.hudBlock(c, 'chain', b.chain, chainOn ? `${this.chain}|${q(this.chainT, 20)}|${q(Math.max(0, Math.sin(t * 10)), 3)}|${fv}` : `off|${this.bestChain}|${fv}`, (g) => this.hudChain(g, b.chain as Rect));
    if (b.char) this.hudBlock(c, 'char', b.char, `${q(Math.sin(t * 2.2), 4)}|${fv}`, (g) => this.hudChar(g, b.char as Rect));
    if (b.legend) this.hudBlock(c, 'legend', b.legend, fv, (g) => this.hudLegend(g, b.legend as Rect));
    if (b.route) this.hudBlock(c, 'route', b.route, `${zi}|${this.bestStage}|${this.loop}|${q(Math.sin(t * 4), 4)}|${fv}`, (g) => this.hudRoute(g, b.route as Rect));
  }

  private hudBlock(c: CanvasRenderingContext2D, name: HudBlock, r: Rect, key: string, draw: (g: CanvasRenderingContext2D) => void): void {
    const dpr = this.dpr;
    const padPx = 10;
    const w = Math.max(1, Math.ceil((r.w + padPx * 2) * dpr));
    const h = Math.max(1, Math.ceil((r.h + padPx * 2) * dpr));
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
      g.setTransform(dpr, 0, 0, dpr, (padPx - r.x) * dpr, (padPx - r.y) * dpr);
      g.globalAlpha = 1;
      draw(g);
    }
    c.drawImage(e.canvas, r.x - padPx, r.y - padPx, w / dpr, h / dpr);
  }

  private label(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left', color = C.muted): void {
    /* 픽셀 글꼴에는 한글이 없어서, 한글이 섞이면 둥근 제목 글꼴로 */
    c.font = /[가-힣]/.test(text) ? this.displayFont(size * 1.3) : this.pixelFont(size);
    c.textAlign = align;
    c.textBaseline = 'top';
    c.fillStyle = color;
    c.fillText(text, x, y);
  }

  private hudScore(c: CanvasRenderingContext2D, r: Rect, label: string, value: number, big: boolean): void {
    const ls = clamp(r.h * (big ? 0.2 : 0.24), 6.5, 12);
    this.label(c, big && !this.layout?.inline ? `1UP  ${label}` : label, r.x, r.y, ls, 'left', big ? C.cyan : 'rgba(183,176,232,.85)');
    const v = Math.max(0, Math.round(value));
    const digits = String(v).padStart(7, '0');
    const avail = r.h - ls - 6;
    const vs = Math.max(6, Math.min(avail * (big ? 0.95 : 0.85), r.w / (digits.length * 1.02)));
    const y = r.y + ls + 4 + (avail - vs) / 2 + vs / 2;
    c.font = this.pixelFont(vs);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const lead = digits.length - String(v).length;
    let x = r.x;
    const cw = c.measureText('0').width;
    for (let i = 0; i < digits.length; i++) {
      const ch = digits[i] ?? '0';
      if (i < lead) {
        c.fillStyle = 'rgba(110,231,255,.16)';
        c.fillText(ch, x, y);
      } else {
        c.lineWidth = Math.max(2, vs * 0.2);
        c.lineJoin = 'round';
        c.strokeStyle = 'rgba(10,4,24,.9)';
        c.strokeText(ch, x, y);
        if (big) {
          const g = c.createLinearGradient(0, y - vs / 2, 0, y + vs / 2);
          g.addColorStop(0, '#fffbe0');
          g.addColorStop(0.5, '#ffd75e');
          g.addColorStop(1, '#ff9a3a');
          c.fillStyle = g;
        } else c.fillStyle = C.cream;
        c.fillText(ch, x, y);
      }
      x += cw;
    }
  }

  private hudStage(c: CanvasRenderingContext2D, r: Rect): void {
    const si = this.stageInfo;
    const zc = this.zoneColor();
    const boss = !!si && si.isBoss;
    const tall = r.h > 36 && !this.layout?.inline;
    const zname = this.zoneName();
    if (tall) {
      const ls = clamp(r.h * 0.16, 6.5, 11);
      this.label(c, this.loop > 0 ? `STAGE · ${this.loop + 1}회차` : 'STAGE', r.x, r.y, ls, 'left', this.loop > 0 ? C.pink : C.muted);
      const ns = Math.min(r.h * 0.34, r.w * 0.17);
      c.font = this.pixelFont(ns);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const ny = r.y + ls + 5 + ns / 2;
      c.lineWidth = Math.max(2, ns * 0.2);
      c.strokeStyle = 'rgba(10,4,24,.9)';
      const num = pad2(this.stage);
      c.strokeText(num, r.x, ny);
      c.fillStyle = C.gold;
      c.fillText(num, r.x, ny);
      const nw = c.measureText(num).width;
      c.font = this.pixelFont(ns * 0.42);
      c.fillStyle = 'rgba(183,176,232,.8)';
      c.fillText(`/${MAX_STAGE}`, r.x + nw + 4, ny + ns * 0.18);
      if (boss) {
        const bs = ns * 0.42;
        c.font = this.pixelFont(bs);
        const bt = si?.isFinal ? 'FINAL' : 'BOSS';
        const bw = c.measureText(bt).width + bs * 1.4;
        const bx = r.x + r.w - bw;
        c.fillStyle = 'rgba(255,64,96,.9)';
        rrect(c, bx, ny - bs * 0.95, bw, bs * 1.9, bs * 0.95);
        c.fill();
        c.fillStyle = '#fff';
        c.textAlign = 'center';
        c.fillText(bt, bx + bw / 2, ny + 0.5);
        c.textAlign = 'left';
      }
      const ts = clamp(r.h * 0.24, 11, 20);
      c.font = this.displayFont(ts);
      c.fillStyle = lighten(zc, 0.25);
      c.textBaseline = 'middle';
      c.fillText(zname, r.x, r.y + r.h - ts * 0.55, r.w);
    } else {
      const ns = clamp(r.h * 0.42, 8, 19);
      const chipW = ns * 4.9;
      c.fillStyle = rgba(zc, 0.2);
      rrect(c, r.x, r.y + r.h * 0.12, chipW, r.h * 0.76, r.h * 0.38);
      c.fill();
      c.strokeStyle = rgba(zc, 0.7);
      c.lineWidth = 1;
      c.stroke();
      c.font = this.pixelFont(ns * 0.78);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = lighten(zc, 0.35);
      c.fillText(`ST ${pad2(this.stage)}`, r.x + chipW / 2, r.y + r.h / 2 + 0.5);
      let x = r.x + chipW + 7;
      let wLeft = r.w - chipW - 8;
      if (boss) {
        const bs = ns * 0.62;
        c.font = this.pixelFont(bs);
        const bt = si?.isFinal ? 'FINAL' : 'BOSS';
        const bw = c.measureText(bt).width + bs * 1.2;
        c.fillStyle = 'rgba(255,64,96,.9)';
        rrect(c, x, r.y + r.h / 2 - bs, bw, bs * 2, bs);
        c.fill();
        c.fillStyle = '#fff';
        c.fillText(bt, x + bw / 2, r.y + r.h / 2 + 0.5);
        x += bw + 6;
        wLeft -= bw + 6;
      }
      const ts = clamp(r.h * 0.56, 11, 24);
      c.font = this.displayFont(ts);
      c.textAlign = 'left';
      c.fillStyle = C.cream;
      const label = this.loop > 0 ? `${zname} · ${this.loop + 1}회차` : zname;
      c.fillText(label, x, r.y + r.h / 2 + 1, Math.max(10, wLeft));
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
      const alive = i < this.lives;
      const justLost = !alive && i === this.lives && lostAgo < 0.6;
      const icon = this.faceIcon(this.char, size * this.dpr, !alive);
      const cx = x + size / 2;
      const cy = y + h / 2;
      c.save();
      c.translate(cx, cy);
      if (justLost) {
        const p = lostAgo / 0.6;
        c.rotate(Math.sin(p * 20) * 0.3 * (1 - p));
        c.scale(1 + (1 - p) * 0.35, 1 + (1 - p) * 0.35);
      }
      c.globalAlpha = alive ? 1 : 0.3;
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
    const pctv = clamp(this.time / this.timeMax, 0, 1);
    const sec = Math.max(0, Math.ceil(this.time));
    const live = this.mode === 'play' || this.mode === 'intro' || this.mode === 'pause' || this.mode === 'dying';
    const hurry = sec <= 25 && live;
    const crit = sec <= 10 && live;
    const tall = r.h > 30 && !this.layout?.inline;
    let barY = r.y;
    let barH = r.h;
    if (tall) {
      const ls = clamp(r.h * 0.24, 6.5, 11);
      this.label(c, sec === 0 && live ? 'TIME · 어둠의 물!' : hurry ? 'TIME · 서둘러요!' : 'TIME', r.x, r.y, ls, 'left', hurry ? '#ff9aa4' : C.muted);
      barY = r.y + ls + 5;
      barH = r.h - ls - 5;
    }
    const numS = tall ? clamp(barH * 0.72, 7, 16) : clamp(barH * 0.62, 7, 18);
    c.font = this.pixelFont(numS);
    const numW = c.measureText('000').width + 6;
    const icon = barH;
    const bx = r.x + (tall ? 0 : icon + 4);
    const bw = r.w - numW - (tall ? 0 : icon + 4);
    if (!tall) {
      const cx = r.x + icon / 2;
      const cy = barY + barH / 2;
      c.strokeStyle = hurry ? '#ff8a96' : C.cyan;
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
    if (pctv > 0) {
      const g = c.createLinearGradient(bx, 0, bx + bw, 0);
      if (crit) {
        const pulse = 0.5 + 0.5 * Math.sin(this.real * 8);
        g.addColorStop(0, '#ff3a4e');
        g.addColorStop(1, lighten('#ff5d6c', pulse * 0.3));
      } else if (hurry) {
        g.addColorStop(0, '#ff8a3a');
        g.addColorStop(1, '#ffc24c');
      } else {
        g.addColorStop(0, '#3ec8ff');
        g.addColorStop(1, '#bff6ff');
      }
      c.fillStyle = g;
      rrect(c, bx + 1, ty + 1, Math.max(th - 2, (bw - 2) * pctv), th - 2, (th - 2) / 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)';
      rrect(c, bx + 2, ty + 1.5, Math.max(0, (bw - 4) * pctv), Math.max(1, (th - 2) * 0.32), (th - 2) / 4);
      c.fill();
    } else if (live) {
      c.fillStyle = `rgba(176,107,255,${(0.35 + 0.25 * Math.sin(this.real * 8)).toFixed(3)})`;
      rrect(c, bx + 1, ty + 1, bw - 2, th - 2, (th - 2) / 2);
      c.fill();
    }
    c.font = this.pixelFont(numS);
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.lineWidth = Math.max(2, numS * 0.22);
    c.strokeStyle = 'rgba(10,4,24,.9)';
    const sy = ty + th / 2 + 0.5;
    c.strokeText(String(sec), r.x + r.w, sy);
    c.fillStyle = crit ? '#ff8a96' : hurry ? '#ffc070' : C.cream;
    c.fillText(String(sec), r.x + r.w, sy);
  }

  private hudEnemies(c: CanvasRenderingContext2D, r: Rect, left: number): void {
    const si = this.stageInfo;
    const tall = r.h > 36 && !this.layout?.inline;
    let y = r.y;
    let h = r.h;
    if (tall) {
      const ls = clamp(r.h * 0.2, 6.5, 11);
      this.label(c, '남은 적', r.x, r.y, ls * 1.05);
      y = r.y + ls + 4;
      h = r.h - ls - 4;
    }
    const is = Math.min(h * 1.15, r.w * 0.22);
    const color = si ? si.zone.color : '#ff7a2b';
    const color2 = si ? si.zone.color2 : '#a8301a';
    const spr = this.monsterSprite('grunt', color, color2, false, 0, (is / 26) * this.dpr);
    c.drawImage(spr, r.x + is / 2 - (is * 40) / 26 / 2, y + h / 2 + is * 0.45 - (is * 40 * 0.82) / 26, (is * 40) / 26, (is * 40) / 26);
    const ts = clamp(h * 0.62, 9, 24);
    c.font = this.pixelFont(ts * 0.85);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const x = r.x + is + 6;
    if (left === 0) {
      c.fillStyle = C.ok;
      c.fillText('CLEAR!', x, y + h / 2 + 0.5);
    } else {
      c.fillStyle = C.cream;
      c.fillText(`×${left}`, x, y + h / 2 + 0.5);
      if (this.boss && !this.boss.dead && si) {
        const tw = c.measureText(`×${left}`).width;
        const fs = h * 0.9;
        const face = this.bossFace(BOSS_IMG[this.boss.kind], fs * this.dpr, false);
        if (face && x + tw + 8 + fs < r.x + r.w) c.drawImage(face, x + tw + 8, y + h / 2 - fs / 2, fs, fs);
      }
    }
  }

  private hudChain(c: CanvasRenderingContext2D, r: Rect): void {
    const chain = this.chain;
    const active = chain > 1 && this.chainT > 0;
    const tall = r.h > 34 && !this.layout?.inline;
    const ls = tall ? clamp(r.h * 0.22, 6.5, 12) : clamp(r.h * 0.36, 6.5, 14);
    const pulse = active ? 1 + Math.max(0, Math.sin(this.real * 10)) * 0.04 : 1;
    const frac = clamp(this.chainT / 1.8, 0, 1);
    if (tall) {
      this.label(c, active ? 'CHAIN' : `CHAIN · BEST ×${Math.max(1, this.bestChain)}`, r.x, r.y, ls, 'left', active ? C.cyan : C.muted);
      const vs = Math.min((r.h - ls - 10) * 0.9, r.w * 0.22) * pulse;
      c.font = this.pixelFont(vs);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const vy = r.y + ls + 4 + vs / 2;
      c.lineWidth = Math.max(2, vs * 0.2);
      c.strokeStyle = 'rgba(10,4,24,.9)';
      const txt = active ? `×${chain}` : '—';
      c.strokeText(txt, r.x, vy);
      c.fillStyle = active ? C.cyan : 'rgba(255,246,232,.3)';
      c.fillText(txt, r.x, vy);
      const bx = r.x + vs * 3.1;
      const bw = r.w - (bx - r.x);
      const bh = Math.max(5, vs * 0.36);
      if (bw > 20) {
        c.fillStyle = 'rgba(0,0,0,.45)';
        rrect(c, bx, vy - bh / 2, bw, bh, bh / 2);
        c.fill();
        if (active) {
          c.fillStyle = '#6ee7ff';
          rrect(c, bx, vy - bh / 2, Math.max(bh, bw * frac), bh, bh / 2);
          c.fill();
        }
      }
    } else {
      const cy = r.y + r.h / 2;
      c.font = this.pixelFont(ls);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = active ? C.cyan : 'rgba(183,176,232,.7)';
      c.fillText('CHAIN', r.x, cy);
      const lw = c.measureText('CHAIN ').width;
      const vs = clamp(r.h * 0.6, 9, 22) * pulse;
      c.font = this.pixelFont(vs);
      const txt = active ? `×${chain}` : '—';
      c.fillStyle = active ? '#bff6ff' : 'rgba(255,246,232,.3)';
      c.fillText(txt, r.x + lw, cy + 0.5);
      const bx = r.x + lw + vs * 2.4;
      const bw = r.w - (bx - r.x);
      const bh = Math.max(4, r.h * 0.22);
      if (bw > 14) {
        c.fillStyle = 'rgba(0,0,0,.45)';
        rrect(c, bx, cy - bh / 2, bw, bh, bh / 2);
        c.fill();
        if (active) {
          c.fillStyle = '#6ee7ff';
          rrect(c, bx, cy - bh / 2, Math.max(bh, bw * frac), bh, bh / 2);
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
    const cx = r.x + r.w / 2;
    const gy = areaY + areaH * 0.98;
    const g = c.createRadialGradient(cx, gy, 2, cx, gy, r.w * 0.5);
    g.addColorStop(0, 'rgba(110,231,255,.35)');
    g.addColorStop(1, 'rgba(110,231,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(cx, gy, r.w * 0.48, r.w * 0.11, 0, 0, TAU);
    c.fill();
    const h = Math.min(areaH, r.w * 1.1);
    const spr = this.sprite(this.char, h * this.dpr);
    const w = (spr.img.width / spr.img.height) * h;
    const bob = Math.sin(this.real * 2.2) * 2;
    c.drawImage(spr.img, cx - w / 2, areaY + areaH - h + bob, w, h);
    const ns = clamp(r.w * 0.11, 14, 24);
    c.font = this.displayFont(ns);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = ns * 0.2;
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(10,4,24,.9)';
    const nm = DUCK_IMAGES[this.char].label;
    c.strokeText(nm, cx, r.y + r.h - 13);
    c.fillStyle = C.goldHi;
    c.fillText(nm, cx, r.y + r.h - 13);
  }

  private hudLegend(c: CanvasRenderingContext2D, r: Rect): void {
    const ls = clamp(r.w * 0.045, 7, 11);
    this.label(c, 'POINTS', r.x, r.y, ls);
    const items: ItemKind[] = ['peach', 'apple', 'cherry', 'strawberry', 'melon', 'egg'];
    const top = r.y + ls + 8;
    const rowH = (r.h - ls - 8) / 3;
    const colW = r.w / 2;
    const is = Math.min(rowH * 0.86, 30);
    const kdev = (is / 26) * this.dpr;
    for (let i = 0; i < items.length; i++) {
      const kind = items[i];
      if (!kind) continue;
      const cx = r.x + (i % 2) * colW;
      const cy = top + Math.floor(i / 2) * rowH + rowH / 2;
      c.drawImage(this.itemIcon(kind, kdev), cx, cy - is / 2, is, is);
      c.font = this.pixelFont(clamp(is * 0.36, 7, 11));
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = kind === 'egg' ? C.gold : C.goldHi;
      c.fillText(fmt(ITEM_VALUE[kind]), cx + is + 5, cy + 0.5, colW - is - 8);
    }
  }

  private hudRoute(c: CanvasRenderingContext2D, r: Rect): void {
    const ls = clamp(r.w * 0.045, 7, 11);
    this.label(c, this.bestStage > 0 ? `ROUTE · BEST ${pad2(this.bestStage)}` : 'ROUTE', r.x, r.y, ls, 'left', this.loop > 0 ? C.pink : C.muted);
    const n = ZONE_STRIP.length;
    const cur = this.stageInfo ? this.stageInfo.zoneInfo.idx : 0;
    const top = r.y + ls + 8;
    const h = r.h - ls - 8;
    /* 한 줄(9개) / 두 줄(5+4) 중 동그라미가 더 커지는 쪽 */
    const d1 = Math.min(h, (r.w - (n - 1) * 6) / n);
    const d2 = Math.min((h - 6) / 2, (r.w - 4 * 6) / 5);
    const perRow = d2 > d1 ? 5 : n;
    const rows = Math.ceil(n / perRow);
    const d = Math.min((h - (rows - 1) * 6) / rows, (r.w - (perRow - 1) * 6) / perRow, 46);
    const gapX = perRow > 1 ? (r.w - d * perRow) / (perRow - 1) : 0;
    for (let i = 0; i < n; i++) {
      const z = ZONE_STRIP[i];
      if (!z) continue;
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const inRow = Math.min(perRow, n - row * perRow);
      const rowOff = (r.w - (inRow * d + (inRow - 1) * gapX)) / 2;
      const cx = r.x + rowOff + d / 2 + col * (d + gapX);
      const cy = top + d / 2 + row * (d + 6);
      const done = i < cur;
      const now = i === cur;
      if (now) {
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.55 + 0.2 * Math.sin(this.real * 4);
        c.drawImage(this.glow(z.color), cx - d, cy - d, d * 2, d * 2);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      }
      const face = this.bossFace(z.key, d * this.dpr, !done && !now);
      if (face) c.drawImage(face, cx - d / 2, cy - d / 2, d, d);
      else {
        c.fillStyle = done || now ? z.color : 'rgba(0,0,0,.35)';
        c.beginPath();
        c.arc(cx, cy, d / 2, 0, TAU);
        c.fill();
      }
      c.strokeStyle = now ? '#ffffff' : done ? z.color : 'rgba(183,176,232,.3)';
      c.lineWidth = now ? 2 : 1.3;
      c.beginPath();
      c.arc(cx, cy, d / 2, 0, TAU);
      c.stroke();
      if (done) {
        c.fillStyle = C.ok;
        c.beginPath();
        c.arc(cx + d * 0.34, cy + d * 0.34, d * 0.17, 0, TAU);
        c.fill();
        c.strokeStyle = '#0b0620';
        c.lineWidth = Math.max(1, d * 0.05);
        c.beginPath();
        c.moveTo(cx + d * 0.27, cy + d * 0.34);
        c.lineTo(cx + d * 0.32, cy + d * 0.4);
        c.lineTo(cx + d * 0.42, cy + d * 0.27);
        c.stroke();
      }
    }
  }

  /* ================================================================ *
   * 디버그 훅 (v1 과 같은 window.__DUCKJIDUCKJI__)
   * ================================================================ */

  private installDebug(): void {
    if (typeof window === 'undefined') return;
    const engine = this;
    const api: DuckjiduckjiDebugApi = {
      startAt(stage: number, char?: DuckjiduckjiCharacter) {
        engine.beforeNewRun();
        if (char) engine.char = char;
        engine.score = 0;
        engine.lives = 3;
        engine.loop = 0;
        engine.stats = emptyStats();
        engine.newHigh = false;
        engine.endOverlayVisible = false;
        engine.resumeT = 0;
        engine.loadStage(clamp(stage, 1, MAX_STAGE));
        engine.mode = 'intro';
        engine.introT = 0;
        engine.showBanner('STAGE ' + pad2(engine.stage), engine.stageIntroSub());
        engine.emitHud(true);
        engine.afterNewRun();
        return engine.debugState();
      },
      state: () => engine.debugState(),
      platformList: () =>
        engine.platforms.concat(engine.floorSegs).map((p) => ({
          x: p.x,
          y: p.y,
          w: p.w,
          h: p.h,
          row: p.row,
          floor: !!p.floor,
        })),
      setTime(t: number) {
        engine.time = t;
        engine.emitHud(true);
      },
      finishStage() {
        if (engine.mode === 'play') engine.stageClear();
        return engine.mode;
      },
      giveBubbleAt(idx?: number) {
        const en = engine.enemies.filter((e) => e.alive)[idx || 0];
        if (!en) return false;
        engine.bubbles.push({
          x: en.x + en.w / 2,
          y: en.y + en.h / 2,
          vx: 0,
          vy: 0,
          r: 15,
          enemy: en,
          state: 'hover',
          age: 0,
          life: 6.4,
          owner: false,
          kind: 'normal',
          wob: 0,
          flash: 0,
          grace: 0,
        });
        en.alive = false;
        return true;
      },
      specialNow(kind?: 'ice' | 'whirl' | 'lightning' | 'fire') {
        engine.spawnSpecial(kind === 'whirl' || kind === 'fire' ? 'whirl' : 'ice');
        return true;
      },
      popSpecials() {
        const n = engine.specials.length;
        engine.specials.forEach((s) => engine.popSpecial(s));
        return n;
      },
      bubbleAbove() {
        engine.bubbles.push({
          x: engine.player.x + engine.player.w / 2,
          y: engine.player.y - 34,
          vx: 0,
          vy: 0,
          r: 15,
          enemy: null,
          state: 'hover',
          age: 0,
          life: 12,
          owner: false,
          kind: 'normal',
          wob: 0,
          flash: 0,
          grace: 0,
        });
        return engine.bubbles.length;
      },
      hurt() {
        engine.loseLife();
      },
      audio: () => engine.sound.status(),
      bossHp: () => (engine.boss ? engine.boss.hp : -1),
      damageBoss(n?: number) {
        engine.hitBoss(n || 1);
        return engine.boss ? engine.boss.hp : -1;
      },
      score: () => engine.score,
      popAllBubbles() {
        const n = engine.bubbles.length;
        engine.bubbles.forEach((b) => engine.popBubble(b, true));
        return n;
      },
      setKey(key: InputKey, down: boolean) {
        engine.setKey(key, down);
      },
      api: engine,
    };
    (window as unknown as { __DUCKJIDUCKJI__?: DuckjiduckjiDebugApi }).__DUCKJIDUCKJI__ = api;
    this.debugInstalled = true;
  }

  private removeDebug(): void {
    if (typeof window === 'undefined' || !this.debugInstalled) return;
    const w = window as unknown as { __DUCKJIDUCKJI__?: DuckjiduckjiDebugApi };
    if (w.__DUCKJIDUCKJI__ && w.__DUCKJIDUCKJI__.api === this) delete w.__DUCKJIDUCKJI__;
    this.debugInstalled = false;
  }

  private debugState(): DuckjiduckjiDebugState {
    return {
      mode: this.mode,
      stage: this.stage,
      score: this.score,
      lives: this.lives,
      time: this.time,
      char: this.char,
      chain: this.chain,
      stats: { ...this.stats },
      player: {
        x: this.player.x,
        y: this.player.y,
        vx: this.player.vx,
        vy: this.player.vy,
        onGround: this.player.onGround,
        riding: !!this.player.riding,
        inv: this.player.inv,
      },
      enemies: this.enemies.filter((e) => e.alive).map((e) => ({ x: e.x, y: e.y, type: e.type, w: e.w, h: e.h })),
      bubbles: this.bubbles.map((b) => ({ x: b.x, y: b.y, vx: b.vx, enemy: !!b.enemy, kind: b.kind, state: b.state, r: b.r })),
      items: this.items.map((i) => ({ x: i.x, y: i.y, kind: i.kind })),
      specials: this.specials.map((s) => ({ x: s.x, y: s.y, kind: s.kind })),
      wisps: [],
      tideY: this.tideOn ? Math.round(this.tideY) : null,
      frozen: Math.round(this.freezeT * 100) / 100,
      floats: this.floats.map((f) => ({ txt: f.txt, t: f.t })),
      boss: this.boss && !this.boss.dead
        ? { x: this.boss.x, y: this.boss.y, hp: this.boss.hp, hpMax: this.boss.hpMax, name: this.boss.name, w: this.boss.w, h: this.boss.h }
        : null,
      stageInfo: this.stageInfo
        ? {
            isBoss: this.stageInfo.isBoss,
            isFinal: this.stageInfo.isFinal,
            tpl: this.stageInfo.tplName,
            zone: this.stageInfo.zone.keeper,
            enemies: this.stageInfo.enemies.length,
          }
        : null,
    };
  }
}

/**
 * 프레임워크 없이 붙이기: host 요소 안에 게임을 만들고 명령형 API(엔진)를 돌려준다.
 * host 에는 `duckjiduckji-root` 클래스가 붙고, destroy() 하면 원래대로 비워진다.
 */
export function mountDuckjiduckji(host: HTMLElement, options: DuckjiduckjiMountOptions = {}): DuckjiduckjiEngine {
  return new DuckjiduckjiEngine(host, options);
}

export type { DuckjiduckjiHud };
