/**
 * 덕지덕지(DUCKJI DUCKJI) v2 — 게임 규칙 (상태 머신 · 물리 · 점수 · 스테이지 흐름)
 *
 * v1 gameEngine.ts 의 규칙 코드를 그대로 옮겼다. 점수 · 보스 HP · 시간 · 스테이지 데이터(gameData.ts)는 v1 과 같다.
 * 화면 · 입력 · HUD · 메뉴는 gameEngine.ts(DuckjiduckjiEngine)가 이 클래스를 상속해서 담당한다.
 *
 * v1 과 달라진 점 (모두 이 파일 안에서 찾을 수 있게 v2 표시):
 *  1. PASS_THROUGH — 덕지/덕순은 발판을 "아래에서 뚫고" 올라간다.
 *     v1 은 발판 아래 머리 공간이 6px 뿐이라 발판 밑에서 점프하면 바로 머리를 박았다.
 *     옆으로도 발판에 막히지 않고, 위에서 떨어질 때만 발판에 선다. 벽돌 · 벽 · 바닥은 v1 그대로 단단하다.
 *     적 · 아이템 · 보스 공격은 v1 충돌 그대로다. v1 동작으로 되돌리려면 PASS_THROUGH = false.
 *  2. 일시정지 해제 시 3·2·1 카운트다운 (그동안 mode 는 'pause'), 시작 연출(intro) 중에도 일시정지 가능.
 *  3. 보스 격파 후 0.7초 뒤 클리어를 setTimeout 대신 게임 시간으로 잰다 (일시정지 중에 흐르지 않음).
 *  4. 화면 연출용 이벤트(fx) · 배너 시작 시각 · 타이틀 배경용 미리보기(previewStage).
 *  5. 버그 수정: (v2.0) 번개 · 불 거품에 맞은 졸개가 점수만 주고 계속 살아 움직이던 문제 — v2.1 에서 특수 거품 자체를 바꿨다.
 *     스테이지 클리어 보너스로 최고점수를 넘었을 때도 최고점수 · NEW 표시가 저장되게 했다.
 *     onScoreChange 가 클리어 보너스와 연쇄의 마지막 점수까지 빠짐없이 불리게 했다.
 *  6. v2.1 — 다른 고전 게임과 겹치던 요소를 덕지덕지만의 규칙으로 바꿨다.
 *     · 특수 거품: 번개(가로줄) · 불(세로줄) → 얼음(모든 졸개 4초 꽁꽁, 닿아도 안전 · 보스 2.5초 정지)
 *       · 회오리(반경 140 안의 졸개를 한꺼번에 거품에 가둠 · 보스 2 피해)
 *     · 시간 초과: 쫓아오는 다크 기운 → 바닥부터 차오르는 "어둠의 물"(잠기면 목숨 -1, 맨 윗층은 안전)
 *     · 경고 문구 HURRY UP → "서둘러요!", 엔딩 HAPPY ENDING → ALL CLEAR
 *     · 거품이 7개를 넘을 때 졸개가 갇힌 거품부터 지워지던 문제 → 빈 거품부터 지운다
 *
 * window / localStorage / AudioContext 는 생성자 이후(클라이언트)에서만 만진다.
 */

import { CH, CW, FLOOR_ROW, ITEMS, MAX_STAGE, SPRITES, STORAGE_KEYS, T, ZONES, build, zoneLabel } from './gameData';
import { DuckjiduckjiSound } from './sound';
import type {
  BgBubble,
  BossEntity,
  BubbleEntity,
  DuckjiduckjiCharacter,
  DuckjiduckjiHud,
  EnemyEntity,
  FloatText,
  GameCompletePayload,
  GameMode,
  GameOverPayload,
  InputKey,
  ItemEntity,
  Particle,
  PlayStats,
  PlayerState,
  PopText,
  ProjectileEntity,
  Rect,
  SpecialEntity,
  StageChangePayload,
  StageClearPayload,
  SpecialKind,
  StageDefinition,
} from './types';

/** v2: 플레이어는 발판을 아래에서 뚫고 올라간다 (false = v1 처럼 발판이 사방에서 단단함) */
export const PASS_THROUGH = true;

export const GRAV = 0.62;
export const JUMPV = -10.7;
export const WALK = 2.8;
export const STEP = 1 / 60;
/** v2: 일시정지 해제 카운트다운 (초) */
export const RESUME_SEC = 1.2;
/** v2.1: 얼음 거품 — 졸개 / 보스가 얼어 있는 시간 (초) */
export const FREEZE_SEC = 4;
export const BOSS_FREEZE_SEC = 2.5;
/** v2.1: 회오리 거품 — 졸개를 빨아들이는 반경 (논리 px) */
export const WHIRL_RADIUS = 140;
/** v2.1: 어둠의 물 — 오르는 속도(px/초)와 가장 높이 올라오는 곳(맨 윗층 발판 윗면, 3행) */
export const TIDE_SPEED = 10;
export const TIDE_TOP = 3 * T;

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
export const fmt = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const pad = (n: number): string => String(n).padStart(2, '0');

function rectHit(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function emptyStats(): PlayStats {
  return { pops: 0, golden: 0, items: 0, chains: 0, rides: 0, bossHits: 0, deaths: 0, cleared: 0, specials: 0 };
}

export function readStorage(key: string, def: string): string {
  try {
    const v = window.localStorage.getItem(key);
    return v === null ? def : v;
  } catch {
    return def;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 사생활 보호 모드 등: 저장 실패는 무시 */
  }
}

/** v2: 화면 연출 이벤트 (규칙에는 영향 없음) */
export type FxKind =
  | 'jump'
  | 'land'
  | 'shoot'
  | 'trap'
  | 'pop'
  | 'popTrapped'
  | 'ride'
  | 'escape'
  | 'item'
  | 'egg'
  | 'hurt'
  | 'bossHit'
  | 'bossDown'
  | 'phase'
  | 'freeze'
  | 'whirl'
  | 'clear'
  | 'hurry'
  | 'tide'
  | 'over'
  | 'ending';

export interface CoreOptions {
  userId?: string;
  initialHighScore?: number;
  initialBestStage?: number;
  initialCharacter?: DuckjiduckjiCharacter;
  persistProgress?: boolean;
}

export interface CoreCallbacks {
  onHud?: (hud: DuckjiduckjiHud) => void;
  onScoreChange?: (score: number, stage: number) => void;
  onStageClear?: (payload: StageClearPayload) => void;
  onGameComplete?: (payload: GameCompletePayload) => void;
  onGameOver?: (payload: GameOverPayload) => void;
  onStageChange?: (payload: StageChangePayload) => void;
}

export abstract class DuckjiduckjiCore {
  protected readonly persistProgress: boolean;
  protected readonly storeSuffix: string;
  protected cb: CoreCallbacks = {};

  /* ---------------- 상태 (v1) ---------------- */
  protected mode: GameMode = 'title';
  protected char: DuckjiduckjiCharacter;
  protected stage = 1;
  protected loop = 0;
  protected score = 0;
  protected lives = 3;
  protected time = 100;
  protected timeMax = 100;
  protected chain = 0;
  protected chainT = 0;
  protected bestChain = 0;
  protected introT = 0;
  protected clearT = 0;
  protected dieT = 0;
  protected shake = 0;
  protected flash = 0;
  protected hurry = false;
  protected lastTick = -1;
  protected frames = 0;
  protected stats: PlayStats = emptyStats();
  protected hiScore = 0;
  protected bestStage = 0;
  protected newHigh = false;
  protected overNote = '';
  protected endNote = '';
  protected endOverlayVisible = false;
  protected endOverlayAt = 0;
  protected playSeconds = 0;
  protected clock = 0;
  /** v2: start = 배너가 뜬 시각 (등장 연출용) */
  protected banner = { main: '', sub: '', until: 0, start: 0 };

  protected player: PlayerState = {
    x: 96, y: 0, w: 20, h: 26, vx: 0, vy: 0, face: 1, onGround: false,
    inv: 0, animT: 0, dead: false, coyote: 0, jumpBuf: 0, fireBuf: 0, fireCd: 0, riding: null, rideT: 0,
  };

  protected solids: Rect[] = [];
  /** v2: 플레이어가 옆 · 아래에서 부딪히는 단단한 것 (벽돌) */
  protected hardSolids: Rect[] = [];
  protected platforms: Rect[] = [];
  protected floorSegs: Rect[] = [];
  protected bricks: Rect[] = [];
  protected pits: Rect[] = [];
  protected enemies: EnemyEntity[] = [];
  protected bubbles: BubbleEntity[] = [];
  protected items: ItemEntity[] = [];
  protected projectiles: ProjectileEntity[] = [];
  protected parts: Particle[] = [];
  protected pops: PopText[] = [];
  protected floats: FloatText[] = [];
  protected specials: SpecialEntity[] = [];
  protected bgBubbles: BgBubble[] = [];
  protected specialT = 0;
  /** v2.1: 얼음 거품 남은 시간 (졸개 · 보스) */
  protected freezeT = 0;
  protected bossFreezeT = 0;
  /** v2.1: 어둠의 물 — 켜졌는지, 수면 높이(논리 y) */
  protected tideOn = false;
  protected tideY = CH + 20;
  protected boss: BossEntity | null = null;
  protected stageInfo: StageDefinition | null = null;
  /** v2: 보스 격파 → 클리어까지 남은 시간 (v1: setTimeout 700ms) */
  protected bossClearT = 0;

  protected keys: Record<InputKey, boolean> = { left: false, right: false, jump: false, fire: false };

  /** 최고 도달 거리 비교에 쓰는 값 (이번 판에 도달한 최대 스테이지) */
  protected sessionBestStage = 1;

  /* ---------------- v2: 일시정지 ---------------- */
  protected pausedFrom: 'play' | 'intro' = 'play';
  /** 0 보다 크면 일시정지 해제 카운트다운 중 (초) */
  protected resumeT = 0;

  readonly sound: DuckjiduckjiSound;

  constructor(opts: CoreOptions) {
    this.persistProgress = opts.persistProgress !== false;
    const suffix = opts.userId ? '::' + opts.userId : '';
    this.storeSuffix = suffix;
    const fallbackChar: DuckjiduckjiCharacter = opts.initialCharacter === 'ducksoon' ? 'ducksoon' : 'duckji';
    const storedChar = this.persistProgress ? readStorage(STORAGE_KEYS.character + suffix, '') : '';
    this.char = storedChar === 'duckji' || storedChar === 'ducksoon' ? storedChar : fallbackChar;

    const storedHi = +(this.persistProgress ? readStorage(STORAGE_KEYS.highScore + suffix, '0') : 0) || 0;
    const storedBest = +(this.persistProgress ? readStorage(STORAGE_KEYS.bestStage + suffix, '0') : 0) || 0;
    this.hiScore = Math.max(storedHi, opts.initialHighScore || 0);
    this.bestStage = clamp(Math.max(storedBest, opts.initialBestStage || 0), 0, MAX_STAGE);

    const muted = this.persistProgress ? readStorage(STORAGE_KEYS.muted + suffix, '0') === '1' : false;
    this.sound = new DuckjiduckjiSound(muted);
  }

  /* ---------------- 셸(gameEngine.ts)이 구현 ---------------- */
  protected abstract emitHud(force?: boolean): void;
  /** v2: 연출 이벤트 (진동 · 링 · 섬광 등) */
  protected onFx(_kind: FxKind, _x: number, _y: number, _n?: number): void {
    /* 기본: 아무것도 안 함 */
  }

  /* ================================================================
     저장
     ================================================================ */

  protected persist(): void {
    if (!this.persistProgress) return;
    writeStorage(STORAGE_KEYS.highScore + this.storeSuffix, String(this.hiScore));
    writeStorage(STORAGE_KEYS.bestStage + this.storeSuffix, String(this.bestStage));
    writeStorage(STORAGE_KEYS.character + this.storeSuffix, this.char);
  }

  /* ================================================================
     입력
     ================================================================ */

  /** 모바일 조작패드 / 외부 제어용 */
  setKey(key: InputKey, down: boolean): void {
    if (down) {
      if (!this.keys[key] && key === 'jump') this.player.jumpBuf = 0.16;
      if (!this.keys[key] && key === 'fire') this.player.fireBuf = 0.12;
      this.sound.unlock();
    }
    this.keys[key] = down;
  }

  protected clearKeys(): void {
    this.keys = { left: false, right: false, jump: false, fire: false };
  }

  /* ================================================================
     스테이지 로딩
     ================================================================ */

  /** v2: 발판 · 적 · 보스만 배치 (v1 loadStage 앞부분 그대로) */
  private setupLevel(n: number): StageDefinition {
    const s = build(n);
    this.stageInfo = s;
    this.platforms = s.platforms.map((p) => ({
      x: p.c1 * T,
      y: p.row * T,
      w: (p.c2 - p.c1 + 1) * T,
      h: T,
      row: p.row,
      c1: p.c1,
      c2: p.c2,
    }));
    this.floorSegs = s.floor.map((p) => ({
      x: p.c1 * T,
      y: p.row * T,
      w: (p.c2 - p.c1 + 1) * T,
      h: T,
      row: p.row,
      c1: p.c1,
      c2: p.c2,
      floor: true,
    }));
    this.bricks = s.bricks.map((b) => ({ x: b.col * T, y: b.row * T, w: T, h: T }));
    this.solids = this.platforms.concat(this.floorSegs).concat(this.bricks);
    this.hardSolids = this.bricks.slice();
    this.pits = s.pits.map((p) => ({ x: p[0] * T, y: FLOOR_ROW * T, w: (p[1] - p[0] + 1) * T, h: T }));

    this.enemies = [];
    this.bubbles = [];
    this.items = [];
    this.projectiles = [];
    this.parts = [];
    this.pops = [];
    this.floats = [];
    this.specials = [];
    this.specialT = 8 + rnd(0, 4);
    this.freezeT = 0;
    this.bossFreezeT = 0;
    this.tideOn = false;
    this.tideY = CH + 20;
    this.bossClearT = 0;

    const mul = 1 + s.zoneInfo.idx * 0.05 + this.loop * 0.14;
    s.enemies.forEach((e) => {
      const px = e.c * T + T / 2;
      const py = e.row * T;
      const type = e.type;
      this.enemies.push({
        type,
        sprite: type === 'flyer' ? 'flyer' : 'grunt',
        x: px - 9,
        y: py - 20,
        w: 18,
        h: 19,
        vx: (Math.random() < 0.5 ? -1 : 1) * (type === 'flyer' ? 1.1 : 0.85) * mul,
        vy: 0,
        face: 1,
        angry: false,
        spd: mul,
        jumpT: rnd(0.6, 2),
        bob: rnd(0, 6.28),
        hue: s.zone.color,
        hue2: s.zone.color2,
        alive: true,
      });
    });

    this.boss = null;
    if (s.boss) {
      const b = s.boss;
      const spriteName = b.kind === 'dewar' ? 'dewar' : b.kind;
      const spr = SPRITES[spriteName] || SPRITES.grunt;
      let sw = 0;
      for (const r of spr.rows) sw = Math.max(sw, r.length);
      const sh = spr.rows.length;
      const big = b.kind === 'dewar';
      const bw = big ? 96 : 68;
      const bh = big ? 84 : 72;
      const spriteW = ((big ? 92 : 74) * sw) / sh;
      this.boss = {
        kind: b.kind,
        sprite: spriteName,
        name: b.name,
        x: b.c * T - bw / 2,
        y: b.row * T - bh + 22,
        w: bw,
        h: bh,
        pad: Math.max(0, (spriteW - bw) / 2),
        vx: (Math.random() < 0.5 ? -1 : 1) * b.spd,
        vy: 0,
        hp: b.hp,
        hpMax: b.hp,
        spd: b.spd * (1 + this.loop * 0.1),
        atk: b.atk,
        atkT: 1.6,
        kindAtk: b.atkKind,
        face: 1,
        flash: 0,
        phase: 1,
        minionT: 6,
        dead: false,
        spawnT: 6,
      };
    }

    const sp = s.spawn;
    this.player.x = sp.c * T;
    this.player.y = sp.row * T - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dead = false;
    this.player.face = 1;
    this.player.riding = null;

    this.bgBubbles = [];
    for (let i = 0; i < 14; i++) {
      this.bgBubbles.push({ x: rnd(40, 600), y: rnd(40, 420), r: rnd(2, 6), s: rnd(0.12, 0.4), a: rnd(0.06, 0.2) });
    }
    return s;
  }

  /** v2: 타이틀 화면 배경 — 콜백 · 기록 변경 없이 스테이지 모양만 불러온다 */
  protected previewStage(n: number): void {
    this.setupLevel(clamp(n, 1, MAX_STAGE));
  }

  protected loadStage(n: number): void {
    const s = this.setupLevel(n);

    this.stage = n;
    this.sessionBestStage = Math.max(this.sessionBestStage, n);
    if (n > this.bestStage) {
      this.bestStage = n;
      this.persist();
    }

    this.timeMax = Math.max(60, s.time - this.loop * 4);
    this.time = this.timeMax;
    this.hurry = false;
    this.chain = 0;
    this.lastTick = -1;
    this.player.inv = 1.6;

    const payload: StageChangePayload = {
      stage: this.stage,
      loop: this.loop + 1,
      zoneName: s.isFinal ? '지하계 최심부' : zoneLabel(s.zone),
      keeper: s.zone.keeper,
      isBossStage: s.isBoss,
      isFinal: s.isFinal,
    };
    this.cb.onStageChange?.(payload);
    this.emitHud();
  }

  /* ================================================================
     HUD
     ================================================================ */

  protected zoneName(): string {
    if (!this.stageInfo) return '1길 ' + ZONES[0].path;
    return this.stageInfo.isFinal ? '지하계 최심부' : zoneLabel(this.stageInfo.zone);
  }

  protected enemiesLeft(): number {
    const alive = this.enemies.filter((e) => e.alive).length;
    const trapped = this.bubbles.filter((b) => b.enemy).length;
    const bossAlive = this.boss && !this.boss.dead ? 1 : 0;
    return alive + trapped + bossAlive;
  }

  getHud(): DuckjiduckjiHud {
    const timePct = clamp(this.time / this.timeMax, 0, 1) * 100;
    const zone = this.stageInfo ? this.stageInfo.zone : ZONES[0];
    return {
      mode: this.mode,
      character: this.char,
      score: this.score,
      highScore: Math.max(this.hiScore, this.score),
      stage: this.stage,
      bestStage: this.bestStage,
      loop: this.loop + 1,
      lives: this.lives,
      timeSec: Math.ceil(this.time),
      timePct,
      zoneName: this.zoneName(),
      zoneColor: zone.color,
      keeper: zone.keeper,
      isBossStage: !!(this.stageInfo && this.stageInfo.isBoss),
      isFinal: !!(this.stageInfo && this.stageInfo.isFinal),
      enemiesLeft: this.enemiesLeft(),
      chain: this.chain,
      muted: this.sound.muted(),
      newHighScore: this.newHigh,
      banner: {
        main: this.banner.main,
        sub: this.banner.sub,
        visible: this.clock < this.banner.until,
      },
      overNote: this.overNote,
      endNote: this.endNote,
      endOverlayVisible: this.endOverlayVisible && this.clock >= this.endOverlayAt,
    };
  }

  private scoreT = 0;
  /** v2: 0.2초 제한에 걸려 못 보낸 점수가 있으면 다음 프레임에 보낸다 (v1 은 연쇄 마지막 점수가 빠질 수 있었음) */
  private scoreDirty = false;

  private publishScore(): void {
    if (this.scoreT > 0) {
      this.scoreDirty = true;
      return;
    }
    this.scoreT = 0.2;
    this.scoreDirty = false;
    this.cb.onScoreChange?.(this.score, this.stage);
  }

  /* ================================================================
     물리 · 충돌
     ================================================================ */

  protected solidAt(x: number, y: number, w: number, h: number): Rect | null {
    for (let i = 0; i < this.solids.length; i++) {
      const s = this.solids[i];
      if (x < s.x + s.w && x + w > s.x && y < s.y + s.h && y + h > s.y) return s;
    }
    return null;
  }

  private groundAhead(x: number, y: number, dir: number): boolean {
    return !!this.solidAt(x + (dir > 0 ? 12 : -12), y + 4, 8, 8);
  }

  private moveEntity(e: { x: number; y: number; w: number; h: number; vx: number; vy: number }, dt: number): 'wall' | null {
    e.x += e.vx * dt * 60;
    const s = this.solidAt(e.x, e.y, e.w, e.h);
    if (s) {
      if (e.vx > 0) e.x = s.x - e.w;
      else if (e.vx < 0) e.x = s.x + s.w;
      return 'wall';
    }
    if (e.x < T) {
      e.x = T;
      return 'wall';
    }
    if (e.x + e.w > CW - T) {
      e.x = CW - T - e.w;
      return 'wall';
    }
    return null;
  }

  private moveEntityY(
    e: { x: number; y: number; w: number; h: number; vx: number; vy: number },
    dt: number,
  ): 'floor' | 'ceil' | null {
    e.y += e.vy * dt * 60;
    const s = this.solidAt(e.x, e.y, e.w, e.h);
    if (s) {
      if (e.vy > 0) {
        e.y = s.y - e.h;
        e.vy = 0;
        return 'floor';
      }
      if (e.vy < 0) {
        e.y = s.y + s.h;
        e.vy = 0;
        return 'ceil';
      }
    }
    return null;
  }

  /* ---- v2: 플레이어 전용 (PASS_THROUGH) ---- */

  private hardAt(x: number, y: number, w: number, h: number): Rect | null {
    for (let i = 0; i < this.hardSolids.length; i++) {
      const s = this.hardSolids[i];
      if (x < s.x + s.w && x + w > s.x && y < s.y + s.h && y + h > s.y) return s;
    }
    return null;
  }

  /** 옆으로는 벽돌과 양쪽 벽에만 막힌다 */
  private movePlayerX(e: PlayerState, dt: number): 'wall' | null {
    if (!PASS_THROUGH) return this.moveEntity(e, dt);
    e.x += e.vx * dt * 60;
    const s = this.hardAt(e.x, e.y, e.w, e.h);
    if (s) {
      if (e.vx > 0) e.x = s.x - e.w;
      else if (e.vx < 0) e.x = s.x + s.w;
      return 'wall';
    }
    if (e.x < T) {
      e.x = T;
      return 'wall';
    }
    if (e.x + e.w > CW - T) {
      e.x = CW - T - e.w;
      return 'wall';
    }
    return null;
  }

  /** 올라갈 때는 벽돌에만 머리를 박고, 내려올 때는 발이 발판 윗면을 지날 때만 선다 */
  private movePlayerY(e: PlayerState, dt: number): 'floor' | 'ceil' | null {
    if (!PASS_THROUGH) return this.moveEntityY(e, dt);
    const prevFeet = e.y + e.h;
    e.y += e.vy * dt * 60;
    if (e.vy < 0) {
      const s = this.hardAt(e.x, e.y, e.w, e.h);
      if (s) {
        e.y = s.y + s.h;
        e.vy = 0;
        return 'ceil';
      }
      return null;
    }
    if (e.vy > 0) {
      let best: Rect | null = null;
      for (let i = 0; i < this.solids.length; i++) {
        const s = this.solids[i];
        if (e.x < s.x + s.w && e.x + e.w > s.x && e.y < s.y + s.h && e.y + e.h > s.y && prevFeet <= s.y + 1) {
          if (!best || s.y < best.y) best = s;
        }
      }
      if (best) {
        e.y = best.y - e.h;
        e.vy = 0;
        return 'floor';
      }
    }
    return null;
  }

  /* ================================================================
     거품
     ================================================================ */

  private shootBubble(): void {
    if (this.player.fireCd > 0 || this.mode !== 'play') return;
    if (this.bubbles.filter((b) => b.owner && b.age < 0.2).length > 2) return;
    this.player.fireCd = 0.24;
    this.bubbles.push({
      x: this.player.x + this.player.w / 2 + this.player.face * 26,
      y: this.player.y + 2,
      vx: this.player.face * 5.6,
      vy: 0,
      r: 15,
      enemy: null,
      state: 'fly',
      age: 0,
      life: 4.6,
      owner: true,
      kind: 'normal',
      wob: rnd(0, 6.28),
      flash: 0,
      grace: 0.16,
    });
    this.sound.bubble();
    this.onFx('shoot', this.player.x + this.player.w / 2 + this.player.face * 18, this.player.y + 4, this.player.face);
  }

  protected spawnSpecial(kind: SpecialKind): void {
    this.specials.push({
      x: rnd(70, 560),
      y: -20,
      vx: rnd(-0.5, 0.5),
      vy: 0.55,
      kind,
      r: 17,
      age: 0,
      life: 16,
      wob: rnd(0, 6.28),
    });
  }

  protected popBubble(b: BubbleEntity, _byPlayer: boolean): void {
    if (b.dead) return;
    b.dead = true;
    const zx = b.x;
    const zy = b.y;
    this.burst(zx, zy, 8, b.kind === 'ice' ? '#bff6ff' : b.kind === 'whirl' ? '#b9a4ff' : '#bff6ff');

    if (b.kind === 'ice') {
      this.stats.specials++;
      this.freezeAll(b);
      return;
    }
    if (b.kind === 'whirl') {
      this.stats.specials++;
      this.whirl(b);
      return;
    }

    if (b.enemy) {
      const en = b.enemy;
      en.dead = true;
      this.chain = this.chainT > 0 ? this.chain + 1 : 1;
      this.chainT = 1.8;
      this.bestChain = Math.max(this.bestChain, this.chain);
      this.stats.pops++;
      if (this.chain > 1) {
        this.stats.chains++;
        this.sound.chain(this.chain);
      }
      const isKeeper = !!en.keeper;
      const val = isKeeper ? 1000 : en.type === 'flyer' ? 200 : en.type === 'hopper' ? 150 : 100;
      this.addScore(val + (this.chain > 1 ? Math.round(val * 0.5 * (this.chain - 1)) : 0), zx, zy - 10, isKeeper ? '#ffd75e' : '#fff2c0');
      if (this.chain > 1) {
        this.floats.push({ x: zx, y: zy - 28, t: 0, txt: 'CHAIN x' + this.chain, col: '#6ee7ff', big: true });
      }
      this.parts.push({
        x: zx,
        y: zy,
        vx: rnd(-1, 1),
        vy: -3,
        t: 0,
        life: 0.5,
        col: en.type === 'flyer' ? '#c78bff' : '#ffb3a0',
        spr: en.sprite,
      });
      if (isKeeper) {
        this.sound.golden();
        this.scatterEggs(zx, zy, 5);
      } else {
        this.dropItem(zx, zy);
      }
      this.sound.pop();
      this.shakeBy(3);
      this.onFx('popTrapped', zx, zy, this.chain);
    } else {
      this.sound.pop();
      this.onFx('pop', zx, zy);
    }
    this.emitHud();
  }

  protected popSpecial(s: SpecialEntity): void {
    if (s.dead) return;
    s.dead = true;
    this.stats.specials++;
    if (s.kind === 'ice') this.freezeAll(s);
    else this.whirl(s);
  }

  /** v2.1 얼음 거품: 모든 졸개가 얼어서 멈추고(닿아도 안전), 보스는 잠깐 멈추며, 날아오던 공격은 깨진다 */
  private freezeAll(s: { x: number; y: number }): void {
    this.sound.zap();
    this.flash = 0.3;
    this.shakeBy(4);
    this.freezeT = FREEZE_SEC;
    if (this.boss && !this.boss.dead) this.bossFreezeT = BOSS_FREEZE_SEC;
    for (const p of this.projectiles) this.burst(p.x, p.y, 5, '#bff6ff');
    this.projectiles = [];
    this.onFx('freeze', s.x, s.y);
  }

  /** v2.1 회오리 거품: 반경 안의 졸개를 한꺼번에 거품에 가두고, 가까운 보스에게 2 피해 */
  private whirl(s: { x: number; y: number }): void {
    this.sound.fire();
    this.shakeBy(5);
    let n = 0;
    this.enemies.forEach((en) => {
      if (!en.alive) return;
      const cx = en.x + en.w / 2;
      const cy = en.y + en.h / 2;
      if (Math.hypot(cx - s.x, cy - s.y) > WHIRL_RADIUS) return;
      en.alive = false;
      this.bubbles.push({
        x: clamp(cx, T + 15, CW - T - 15),
        y: clamp(cy, T + 15, CH - 19),
        vx: 0,
        vy: 0,
        r: 15,
        enemy: en,
        state: 'rise',
        age: 0,
        life: 6.4,
        owner: false,
        kind: 'normal',
        wob: rnd(0, 6.28),
        flash: 0,
        grace: 0.3,
      });
      n++;
    });
    if (this.boss && !this.boss.dead && Math.hypot(this.boss.x + this.boss.w / 2 - s.x, this.boss.y + this.boss.h / 2 - s.y) < WHIRL_RADIUS + 30) this.hitBoss(2);
    this.onFx('whirl', s.x, s.y, n);
    this.emitHud();
  }

  private dropItem(x: number, y: number): void {
    const pool =
      this.stage > 60
        ? (['strawberry', 'melon', 'apple', 'cherry', 'peach'] as const)
        : this.stage > 30
          ? (['apple', 'cherry', 'peach', 'strawberry'] as const)
          : (['peach', 'apple', 'cherry'] as const);
    const kind = pool[Math.floor(Math.random() * pool.length)];
    this.items.push({ kind, x: x - 9, y: y - 9, w: 18, h: 18, vy: -1.4, vx: rnd(-0.6, 0.6), life: 9, t: 0 });
  }

  private scatterEggs(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      this.items.push({
        kind: 'egg',
        x: x - 9 + rnd(-16, 16),
        y: y - 9,
        w: 18,
        h: 18,
        vy: rnd(-3.2, -1.6),
        vx: rnd(-1.6, 1.6),
        life: 11,
        t: 0,
      });
    }
  }

  private addScore(v: number, x: number, y: number, col?: string): void {
    this.score += v;
    this.pops.push({ x, y, t: 0, txt: '+' + v, col: col || '#fff2c0' });
    if (this.score > this.hiScore) {
      this.hiScore = this.score;
      this.newHigh = true;
    }
    this.publishScore();
  }

  private shakeBy(v: number): void {
    this.shake = Math.max(this.shake, v);
  }

  protected burst(x: number, y: number, n: number, col: string): void {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28);
      const sp = rnd(1, 3.6);
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 0.6,
        t: 0,
        life: rnd(0.25, 0.6),
        col,
        sz: rnd(2, 4),
      });
    }
  }

  /* ================================================================
     보스
     ================================================================ */

  protected hitBoss(dmg: number): void {
    const boss = this.boss;
    if (!boss || boss.dead) return;
    boss.hp -= dmg;
    boss.flash = 0.18;
    this.stats.bossHits += dmg;
    this.sound.bossHit();
    this.shakeBy(4);
    this.burst(boss.x + boss.w / 2, boss.y + boss.h / 2, 10, '#ffb3ff');
    this.onFx('bossHit', boss.x + boss.w / 2, boss.y + boss.h / 2, dmg);
    if (boss.hp <= 0) {
      boss.hp = 0;
      boss.dead = true;
      this.addScore(boss.kind === 'dewar' ? 20000 : 5000, boss.x + boss.w / 2, boss.y + 10, '#ffd75e');
      this.scatterEggs(boss.x + boss.w / 2, boss.y + 30, boss.kind === 'dewar' ? 10 : 7);
      this.shakeBy(10);
      this.flash = 0.7;
      this.sound.golden();
      this.sound.clear();
      this.stats.golden++;
      this.onFx('bossDown', boss.x + boss.w / 2, boss.y + boss.h / 2);
      this.bossClearT = 0.7;
    }
    this.emitHud();
  }

  private bossAttack(): void {
    const boss = this.boss;
    if (!boss) return;
    const mx = boss.x + boss.w / 2;
    const my = boss.y + boss.h * 0.7;
    const col = this.stageInfo ? this.stageInfo.zone.color : ZONES[0].color;
    const kind = boss.kindAtk;
    const mul = 1 + this.loop * 0.12;
    const p = (vx: number, vy: number, r?: number, k?: string, extra?: Partial<ProjectileEntity>): void => {
      this.projectiles.push(
        Object.assign(
          {
            x: mx,
            y: my,
            vx,
            vy,
            r: r || 8,
            kind: k || 'orb',
            col,
            life: 6,
            t: 0,
            bounce: false,
          },
          extra || {},
        ),
      );
    };
    if (kind === 'fire') {
      for (let i = -1; i <= 1; i++) p(i * 1.5 * mul, 2.4 * mul, 8);
    } else if (kind === 'water') {
      for (let i = -1; i <= 1; i++) p(i * 1.9 * mul, 2.1 * mul, 7, 'wave');
    } else if (kind === 'ink') {
      p(-0.9, 1.9 * mul, 12);
      p(0.9, 1.9 * mul, 12);
    } else if (kind === 'leaf') {
      for (let i = -2; i <= 2; i++) p(i * 1.5 * mul, 1.7 * mul + Math.abs(i) * 0.3, 6, 'leaf');
    } else if (kind === 'feather') {
      for (let i = -1; i <= 1; i++) p(i * 2.3 * mul, 2.7 * mul, 6, 'feather');
    } else if (kind === 'bolt') {
      const dir = this.player.x + this.player.w / 2 < mx ? -1 : 1;
      p(dir * 4.2 * mul, 0, 7, 'bolt', { y: this.player.y + 8, life: 4 });
      p(dir * 3.4 * mul, 0.4, 6, 'bolt', { y: my + 20, life: 4 });
    } else if (kind === 'rock') {
      p(-1.2, 1.5 * mul, 13, 'rock');
      p(1.2, 1.5 * mul, 13, 'rock');
    } else if (kind === 'joker') {
      for (let i = -1; i <= 1; i++) p(i * 2 * mul, 1.6 * mul, 7, 'joker', { bounce: true });
    } else if (kind === 'dark') {
      const ph = boss.phase;
      const n2 = ph >= 3 ? 5 : ph === 2 ? 4 : 3;
      for (let i = 0; i < n2; i++) p((i - (n2 - 1) / 2) * 1.7 * mul, 2.0 * mul, ph >= 3 ? 9 : 8, 'dark');
      if (ph >= 2) {
        const dx = this.player.x + this.player.w / 2 - mx;
        p(dx > 0 ? 1.6 : -1.6, 0.9, 10, 'homing', { homing: true });
      }
    }
    this.sound.bubble();
  }

  /* ================================================================
     스테이지 진행
     ================================================================ */

  start(stage?: number, charName?: DuckjiduckjiCharacter): void {
    if (charName) this.char = charName;
    this.persist();
    this.score = 0;
    this.lives = 3;
    this.loop = 0;
    this.stats = emptyStats();
    this.bestChain = 0;
    this.newHigh = false;
    this.overNote = '';
    this.endNote = '';
    this.endOverlayVisible = false;
    this.playSeconds = 0;
    this.sessionBestStage = 1;
    this.resumeT = 0;
    this.sound.unlock();
    this.loadStage(clamp(stage || 1, 1, MAX_STAGE));
    this.sound.startMusic(this.musicMode());
    this.sound.start();
    this.mode = 'intro';
    this.introT = 0;
    this.showBanner('STAGE ' + pad(this.stage), this.stageIntroSub());
    this.emitHud(true);
  }

  startContinue(): void {
    this.start(clamp(this.bestStage || 1, 1, MAX_STAGE));
  }

  restart(): void {
    this.start(clamp(this.bestStage || 1, 1, MAX_STAGE));
  }

  /** 100판 클리어 후 2회차 (원작 `2회차 시작` 버튼) */
  startSecondLoop(): void {
    this.score = 0;
    this.lives = 3;
    this.loop = 1;
    this.stats = emptyStats();
    this.newHigh = false;
    this.endOverlayVisible = false;
    this.playSeconds = 0;
    this.resumeT = 0;
    this.loadStage(1);
    this.mode = 'intro';
    this.introT = 0;
    this.showBanner('2회차', 'STAGE 01 · 더 빨라진 수문장');
    this.sound.unlock();
    this.sound.startMusic('normal');
    this.emitHud(true);
  }

  protected musicMode(): 'normal' | 'boss' {
    return this.stageInfo && this.stageInfo.isBoss ? 'boss' : 'normal';
  }

  protected stageIntroSub(): string {
    if (!this.stageInfo) return '';
    const z = this.stageInfo.zone;
    if (this.stageInfo.isFinal) return '최종 보스 · 다크 디워르';
    if (this.stageInfo.isBoss) return '수문장 보스 · ' + z.keeper;
    return zoneLabel(z) + (this.loop > 0 ? ' · ' + (this.loop + 1) + '회차' : '');
  }

  private nextStage(): void {
    if (this.stage >= MAX_STAGE) {
      this.ending();
      return;
    }
    this.loadStage(this.stage + 1);
    this.mode = 'intro';
    this.introT = 0;
    this.showBanner('STAGE ' + pad(this.stage), this.stageIntroSub());
    this.sound.startMusic(this.musicMode());
    this.emitHud(true);
  }

  protected stageClear(): void {
    if (this.mode !== 'play') return;
    this.mode = 'clear';
    this.clearT = 0;
    this.stats.cleared++;
    const timeBonus = Math.floor(Math.max(0, this.time)) * 10;
    const stageBonus = 1000 + timeBonus;
    this.score += stageBonus;
    if (this.score > this.hiScore) {
      this.hiScore = this.score;
      this.newHigh = true;
    }
    this.bestStage = Math.max(this.bestStage, Math.min(MAX_STAGE, this.stage + 1));
    this.persist();
    this.scoreT = 0;
    this.publishScore();
    this.sound.clear();
    this.sound.setHurry(false);
    this.showBanner('STAGE CLEAR', '보너스 +' + fmt(stageBonus) + ' · 다음 STAGE ' + pad(Math.min(MAX_STAGE, this.stage + 1)));
    this.onFx('clear', CW / 2, CH / 2);
    this.emitHud(true);

    const zone = this.stageInfo ? this.stageInfo.zone : ZONES[0];
    this.cb.onStageClear?.({
      stage: this.stage,
      score: this.score,
      isBossStage: !!(this.stageInfo && this.stageInfo.isBoss),
      bossId: this.stageInfo && this.stageInfo.boss ? this.stageInfo.boss.kind : undefined,
      loop: this.loop + 1,
      stageBonus,
      timeBonus,
      lives: this.lives,
      zone: { n: zone.n, key: zone.key, keeper: zone.keeper, path: zone.path },
      clearedStages: this.stats.cleared,
      playSeconds: Math.round(this.playSeconds),
    });
  }

  private ending(): void {
    this.mode = 'ending';
    this.sound.stopMusic();
    this.sound.ending();
    this.showBanner('ALL CLEAR', '100 STAGE CLEAR · 다크 디워르 봉인!', 3000);
    this.bestStage = MAX_STAGE;
    if (this.score > this.hiScore) this.hiScore = this.score;
    this.persist();
    this.overNote = '';
    this.endNote = '다크 디워르 봉인! 8길에 평화가 돌아왔다. SCORE ' + fmt(this.score);
    this.endOverlayAt = this.clock + 1.5;
    this.endOverlayVisible = true;
    this.onFx('ending', CW / 2, CH / 2);
    this.emitHud(true);
    this.cb.onGameComplete?.({
      score: this.score,
      highScore: Math.max(this.hiScore, this.score),
      character: this.char,
      bestStage: this.bestStage,
      clearedStages: this.stats.cleared,
      playSeconds: Math.round(this.playSeconds),
      stats: { ...this.stats },
    });
  }

  private gameOver(): void {
    this.mode = 'over';
    this.sound.stopMusic();
    this.sound.over();
    if (this.score > this.hiScore) this.hiScore = this.score;
    this.persist();
    this.overNote = '도달 STAGE ' + pad(this.stage) + ' · HI ' + fmt(this.hiScore) + ' · BEST ' + pad(this.bestStage);
    this.onFx('over', CW / 2, CH / 2);
    this.emitHud(true);
    this.cb.onGameOver?.({
      score: this.score,
      highScore: this.hiScore,
      stage: this.stage,
      bestStage: this.bestStage,
      character: this.char,
      loop: this.loop + 1,
      isNewHighScore: this.newHigh,
      clearedStages: this.stats.cleared,
      playSeconds: Math.round(this.playSeconds),
      stats: { ...this.stats },
    });
  }

  protected loseLife(): void {
    if (this.player.inv > 0 || this.player.dead || this.mode !== 'play') return;
    this.lives--;
    this.stats.deaths++;
    this.player.dead = true;
    this.mode = 'dying';
    this.dieT = 0;
    this.sound.hurt();
    this.shakeBy(7);
    this.burst(this.player.x + 10, this.player.y + 12, 16, '#ff9a8a');
    this.onFx('hurt', this.player.x + this.player.w / 2, this.player.y + this.player.h, this.player.face);
    this.emitHud(true);
  }

  private respawn(): void {
    if (!this.stageInfo) return;
    const sp = this.stageInfo.spawn;
    this.player.x = sp.c * T;
    this.player.y = sp.row * T - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dead = false;
    this.player.inv = 2.0;
    if (this.tideOn) this.tideY = CH + 20;
    this.player.prevX = this.player.x;
    this.player.prevY = this.player.y;
    this.mode = 'play';
    this.emitHud(true);
  }

  /* ================================================================
     배너 · 일시정지 · 설정
     ================================================================ */

  protected showBanner(main: string, sub?: string, ms?: number): void {
    this.banner = { main, sub: sub || '', until: this.clock + (ms || 1700) / 1000, start: this.clock };
    this.emitHud();
  }

  pause(): void {
    if (this.mode === 'pause' && this.resumeT > 0) {
      /* 카운트다운 중 다시 일시정지 */
      this.resumeT = 0;
      this.sound.stopMusic();
      this.emitHud(true);
      return;
    }
    if (this.mode !== 'play' && this.mode !== 'intro') return;
    this.pausedFrom = this.mode;
    this.mode = 'pause';
    this.resumeT = 0;
    this.clearKeys();
    this.sound.stopMusic();
    this.sound.setHurry(false);
    this.emitHud(true);
  }

  /** v2: 바로 시작하지 않고 3·2·1 카운트다운 뒤 재개 */
  resume(): void {
    if (this.mode !== 'pause' || this.resumeT > 0) return;
    this.resumeT = RESUME_SEC;
    this.sound.unlock();
    this.sound.count(false);
    this.emitHud(true);
  }

  togglePause(): void {
    if (this.mode === 'play' || this.mode === 'intro') this.pause();
    else if (this.mode === 'pause') {
      if (this.resumeT > 0) this.pause();
      else this.resume();
    }
  }

  syncProgress(highScore?: number, bestStage?: number): void {
    let changed = false;
    if (typeof highScore === 'number' && highScore > this.hiScore) {
      this.hiScore = highScore;
      changed = true;
    }
    if (typeof bestStage === 'number') {
      const b = clamp(bestStage, 0, MAX_STAGE);
      if (b > this.bestStage) {
        this.bestStage = b;
        changed = true;
      }
    }
    if (changed) {
      this.persist();
      this.emitHud(true);
    }
  }

  /* ================================================================
     업데이트 (1 로직 프레임 = 1/60초)
     ================================================================ */

  protected update(dt: number): void {
    this.frames++;
    this.clock += dt;
    if (this.scoreT > 0) this.scoreT -= dt;
    if (this.scoreDirty && this.scoreT <= 0) this.publishScore();
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.6);

    if (this.mode === 'pause') {
      if (this.resumeT > 0) {
        const before = Math.ceil(this.resumeT / 0.4);
        this.resumeT -= dt;
        const now = Math.ceil(this.resumeT / 0.4);
        if (this.resumeT <= 0) {
          this.resumeT = 0;
          this.mode = this.pausedFrom;
          this.sound.count(true);
          this.sound.startMusic(this.musicMode());
          this.emitHud(true);
        } else if (now !== before) this.sound.count(false);
      }
      return;
    }
    if (this.mode === 'intro') {
      this.introT += dt;
      if (this.introT > 0.95) {
        this.mode = 'play';
        this.player.inv = 0.9;
        this.emitHud(true);
      }
      this.updateAmbient(dt);
      return;
    }
    if (this.mode === 'clear') {
      this.clearT += dt;
      this.updateAmbient(dt);
      this.updateParticles(dt);
      if (this.clearT > 2.0) {
        if (this.stage >= MAX_STAGE) this.ending();
        else this.nextStage();
      }
      return;
    }
    if (this.mode === 'dying') {
      this.dieT += dt;
      this.updateParticles(dt);
      if (this.dieT > 1.1) {
        if (this.lives <= 0) this.gameOver();
        else this.respawn();
      }
      return;
    }
    if (this.mode !== 'play') {
      this.updateAmbient(dt);
      this.updateParticles(dt);
      if (this.mode === 'title') this.updateEnemies(dt);
      return;
    }

    this.playSeconds += dt;

    /* 시간 */
    this.time -= dt;
    if (this.time <= 25 && !this.hurry) {
      this.hurry = true;
      this.sound.hurry();
      this.sound.setHurry(true);
      this.showBanner('서둘러요!', '시간이 다 되면 바닥부터 어둠의 물이 차올라요', 1500);
      this.onFx('hurry', CW / 2, CH / 2);
    }
    if (this.time <= 0) {
      this.time = 0;
      if (!this.tideOn) {
        this.tideOn = true;
        this.tideY = CH + 20;
        this.sound.hurry();
        this.showBanner('어둠의 물!', '물에 잠기면 목숨 -1 · 맨 윗층은 안전해요', 1600);
        this.onFx('tide', CW / 2, CH);
      }
      this.tideY = Math.max(TIDE_TOP, this.tideY - TIDE_SPEED * dt);
    }
    if (this.freezeT > 0) this.freezeT = Math.max(0, this.freezeT - dt);
    if (this.bossFreezeT > 0) this.bossFreezeT = Math.max(0, this.bossFreezeT - dt);
    if (this.chainT > 0) {
      this.chainT -= dt;
      if (this.chainT <= 0) this.chain = 0;
    }
    if (this.player.fireCd > 0) this.player.fireCd -= dt;
    if (this.player.inv > 0) this.player.inv -= dt;
    if (this.player.jumpBuf > 0) this.player.jumpBuf -= dt;
    if (this.player.fireBuf > 0) this.player.fireBuf -= dt;

    this.updatePlayer(dt);
    this.updateBubbles(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updateItems(dt);
    this.updateSpecials(dt);
    this.updateAmbient(dt);
    this.updateParticles(dt);

    if (Math.ceil(this.time) !== this.lastTick) {
      this.lastTick = Math.ceil(this.time);
      if (this.time <= 10 && this.time > 0) this.sound.tick();
    }
    this.emitHud();

    /* v2: 보스 격파 0.7초 뒤 클리어 (v1 은 setTimeout) */
    if (this.bossClearT > 0 && this.mode === 'play') {
      this.bossClearT -= dt;
      if (this.bossClearT <= 0) {
        this.bossClearT = 0;
        this.stageClear();
        return;
      }
    }

    /* 클리어 판정 */
    if (this.mode !== 'play') return;
    const aliveEnemies = this.enemies.some((e) => e.alive);
    const trapped = this.bubbles.some((b) => b.enemy && !b.dead);
    const bossAlive = this.boss && !this.boss.dead;
    if (!aliveEnemies && !trapped && !bossAlive) this.stageClear();
  }

  private updateAmbient(dt: number): void {
    this.bgBubbles.forEach((b) => {
      b.y -= b.s * dt * 60 * 0.5;
      if (b.y < 30) {
        b.y = 430;
        b.x = rnd(40, 600);
      }
    });
  }

  private updatePlayer(dt: number): void {
    const player = this.player;
    if (player.dead) return;
    const acc = player.onGround ? 0.55 : 0.4;
    let want = 0;
    if (this.keys.left) want -= 1;
    if (this.keys.right) want += 1;
    if (want !== 0) {
      player.face = want;
      player.vx = clamp(player.vx + want * acc, -WALK, WALK);
      player.animT += dt * 12;
    } else {
      player.vx *= player.onGround ? 0.72 : 0.94;
      if (Math.abs(player.vx) < 0.06) player.vx = 0;
    }

    /* 점프 */
    if (player.jumpBuf > 0 && (player.onGround || player.coyote > 0 || player.riding)) {
      player.vy = JUMPV;
      player.onGround = false;
      player.coyote = 0;
      player.jumpBuf = 0;
      player.riding = null;
      this.sound.jump();
      this.burst(player.x + 10, player.y + player.h, 4, '#c9b6ff');
      this.onFx('jump', player.x + player.w / 2, player.y + player.h);
    }

    /* X */
    const wall = this.movePlayerX(player, dt);
    if (wall === 'wall') player.vx = 0;
    if (player.x < T) player.x = T;
    if (player.x + player.w > CW - T) player.x = CW - T - player.w;

    /* Y */
    const wasGround = player.onGround;
    player.onGround = false;
    player.vy = Math.min(player.vy + GRAV * dt * 60, 10.5);
    const fallV = player.vy;
    const hit = this.movePlayerY(player, dt);
    if (hit === 'floor') {
      player.onGround = true;
      player.coyote = 0.1;
      if (!wasGround && player.vy >= 0) {
        this.sound.land();
        if (fallV > 3) this.onFx('land', player.x + player.w / 2, player.y + player.h, fallV);
      }
    } else if (hit === 'ceil') {
      player.vy = 0;
    }
    if (!player.onGround) player.coyote = Math.max(0, player.coyote - dt);

    /* 거품 위에 서기 */
    let ride: BubbleEntity | null = null;
    if (player.vy >= 0) {
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        if (b.dead) continue;
        const top = b.y - b.r;
        const pcx = player.x + player.w / 2;
        const pcy = player.y + player.h / 2;
        const feet = player.y + player.h;
        if (Math.abs(pcx - b.x) > b.r + 6) continue;
        if (feet >= top - 8 && feet <= b.y + b.r * 0.6 && pcy < b.y) {
          if (b.enemy) {
            this.popBubble(b, true);
            player.vy = -8.8;
            this.stats.rides++;
            this.sound.jump();
            this.onFx('ride', pcx, feet);
          } else {
            player.y = top - player.h;
            player.vy = 0;
            player.onGround = true;
            ride = b;
            if (player.riding !== b) this.stats.rides++;
            player.riding = b;
            b.rideT = (b.rideT || 0) + dt;
          }
          break;
        }
      }
    }
    if (!ride) player.riding = null;

    /* 거품 옆에 닿으면 터뜨리기 */
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      if (b.dead || (b.grace || 0) > 0) continue;
      if (player.vy < -2) continue;
      const dx = player.x + player.w / 2 - b.x;
      const dy = player.y + player.h / 2 - b.y;
      if (Math.abs(dx) < b.r + 4 && Math.abs(dy) < b.r * 0.78) {
        if (b.enemy) this.popBubble(b, true);
        else if (!player.riding) this.popBubble(b, true);
      }
    }

    /* 특수 거품 */
    for (let i = 0; i < this.specials.length; i++) {
      const s = this.specials[i];
      if (s.dead) continue;
      if (Math.abs(player.x + 10 - s.x) < s.r + 12 && Math.abs(player.y + 13 - s.y) < s.r + 14) this.popSpecial(s);
    }

    /* 발사 */
    if (this.keys.fire || player.fireBuf > 0) {
      this.shootBubble();
      player.fireBuf = 0;
    }

    /* 낙하 */
    if (player.y > CH + 40) this.loseLife();

    /* v2.1: 어둠의 물에 잠기면 */
    if (this.tideOn && player.y + player.h * 0.5 > this.tideY) {
      this.loseLife();
      return;
    }

    /* 적 접촉 (v2.1: 얼어 있는 졸개 · 보스는 닿아도 안전) */
    if (player.inv <= 0) {
      const pb: Rect = { x: player.x + 2, y: player.y + 2, w: player.w - 4, h: player.h - 4 };
      if (this.freezeT <= 0) {
        for (let i = 0; i < this.enemies.length; i++) {
          const en = this.enemies[i];
          if (!en.alive) continue;
          if (rectHit(pb, en)) {
            this.loseLife();
            return;
          }
        }
      }
      if (this.boss && !this.boss.dead && this.bossFreezeT <= 0 && rectHit(pb, { x: this.boss.x + 8, y: this.boss.y + 8, w: this.boss.w - 16, h: this.boss.h - 12 })) {
        this.loseLife();
        return;
      }
      for (let i = 0; i < this.projectiles.length; i++) {
        const p = this.projectiles[i];
        if (rectHit(pb, { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 })) {
          this.loseLife();
          return;
        }
      }
    }
  }

  private updateBubbles(dt: number): void {
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      if (b.dead) continue;
      b.age += dt;
      b.flash += dt;
      if (b.grace > 0) b.grace -= dt;
      if (b.state === 'fly') {
        b.x += b.vx * dt * 60;
        b.vx *= 0.985;
        if (b.x < T + b.r) {
          b.x = T + b.r;
          b.vx = 0;
        }
        if (b.x > CW - T - b.r) {
          b.x = CW - T - b.r;
          b.vx = 0;
        }
        if (Math.abs(b.vx) < 2.4 || b.age > 0.24) b.state = 'rise';
        for (let j = 0; j < this.enemies.length; j++) {
          const en = this.enemies[j];
          if (!en.alive) continue;
          if (Math.abs(en.x + en.w / 2 - b.x) < b.r + 12 && Math.abs(en.y + en.h / 2 - b.y) < b.r + 12) {
            b.enemy = en;
            en.alive = false;
            b.state = 'rise';
            b.life = 6.4;
            b.age = 0;
            this.sound.bubble();
            this.onFx('trap', b.x, b.y);
            break;
          }
        }
      } else if (b.state === 'rise') {
        b.vy = -1.15;
        b.y += b.vy * dt * 60;
        b.x += Math.sin(b.age * 3.4 + b.wob) * 0.7;
        for (let j = 0; j < this.enemies.length; j++) {
          const en = this.enemies[j];
          if (!en.alive) continue;
          if (Math.abs(en.x + en.w / 2 - b.x) < b.r + 12 && Math.abs(en.y + en.h / 2 - b.y) < b.r + 14) {
            b.enemy = en;
            en.alive = false;
            b.life = 6.4;
            b.age = 0;
            this.sound.bubble();
            this.onFx('trap', b.x, b.y);
            break;
          }
        }
        const above = this.solidAt(b.x - b.r * 0.55, b.y - b.r - 9, b.r * 1.1, 9);
        if (b.y <= T + b.r + 4 || above) {
          b.state = 'hover';
          if (above) b.y = above.y + above.h + b.r;
          else b.y = T + b.r + 4;
        }
      } else {
        b.x += Math.sin(b.age * 1.8 + b.wob) * 0.85;
        b.y += Math.sin(b.age * 2.4 + b.wob) * 0.35;
      }
      b.x = clamp(b.x, T + b.r, CW - T - b.r);
      b.y = clamp(b.y, T + b.r, CH - b.r - 4);

      /* 탈출 / 소멸 */
      if (b.enemy) {
        b.life -= dt;
        if (b.life <= 0) {
          const en = b.enemy;
          b.enemy = null;
          b.dead = true;
          en.alive = true;
          en.angry = true;
          en.x = b.x - 9;
          en.y = b.y - 9;
          en.vx = (Math.random() < 0.5 ? -1 : 1) * 1.5 * en.spd;
          en.prevX = en.x;
          en.prevY = en.y;
          this.burst(b.x, b.y, 8, '#ff8a8a');
          this.sound.hurt();
          this.onFx('escape', b.x, b.y);
        }
      } else {
        if (b.age > 4.2 && !b.rideT) {
          b.dead = true;
          this.burst(b.x, b.y, 4, '#bff6ff');
        }
        if (b.rideT && b.age > 6.5) b.dead = true;
      }
    }
    this.bubbles = this.bubbles.filter((b) => !b.dead);
  }

  private updateEnemies(dt: number): void {
    /* v2.1: 얼음 거품 — 얼어 있는 동안 졸개는 그 자리에 멈춘다 */
    if (this.freezeT > 0) return;
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      if (!en.alive) continue;
      if (en.type === 'flyer') {
        en.bob += dt * 3;
        en.x += en.vx * dt * 60 * (en.angry ? 1.45 : 1);
        en.y += Math.sin(en.bob) * 1.15;
        if (en.x < T + 4) {
          en.x = T + 4;
          en.vx = Math.abs(en.vx);
        }
        if (en.x + en.w > CW - T - 4) {
          en.x = CW - T - 4 - en.w;
          en.vx = -Math.abs(en.vx);
        }
        if (en.y < 70) en.y = 70;
        if (en.y > CH - 80) en.y = CH - 80;
        en.face = en.vx > 0 ? 1 : -1;
      } else {
        en.vy = Math.min(en.vy + GRAV * dt * 60, 9);
        const w = this.moveEntity(en, dt);
        if (w === 'wall') en.vx = -en.vx;
        const f = this.moveEntityY(en, dt);
        const dir = en.vx > 0 ? 1 : -1;
        if (f === 'floor') {
          if (!this.groundAhead(en.x + en.w / 2, en.y + en.h, dir)) en.vx = -en.vx;
        }
        if (en.type === 'hopper') {
          en.jumpT -= dt;
          if (en.jumpT <= 0 && f === 'floor') {
            en.vy = -7.2;
            en.jumpT = rnd(1.2, 2.4);
          }
        }
        en.face = en.vx > 0 ? 1 : -1;
        if (en.y > CH + 60) {
          en.y = 100;
          en.x = rnd(T + 20, CW - T - 40);
          en.vy = 0;
          en.prevX = en.x;
          en.prevY = en.y;
        }
      }
      const spd = en.angry ? 1.45 : 1;
      if (!en.type.includes('flyer')) {
        const base = Math.abs(en.vx);
        const want = (en.type === 'hopper' ? 1.05 : 0.9) * en.spd * spd;
        if (base > 0) en.vx = Math.sign(en.vx) * clamp(base * 0.94 + want * 0.06, 0.3, 3.2);
      }
    }
  }

  private updateBoss(dt: number): void {
    const boss = this.boss;
    if (!boss || boss.dead) return;
    if (boss.flash > 0) boss.flash -= dt;
    /* v2.1: 얼음 거품에 얼어 있으면 움직임 · 공격을 멈추고, 거품 피해만 받는다 */
    if (this.bossFreezeT <= 0) this.updateBossMotion(dt, boss);
    this.updateBossHits(boss);
  }

  private updateBossMotion(dt: number, boss: BossEntity): void {
    boss.x += boss.vx * dt * 60;
    const lo = T + (boss.pad || 0) + 2;
    const hi = CW - T - (boss.pad || 0) - 2 - boss.w;
    if (boss.x < lo) {
      boss.x = lo;
      boss.vx = Math.abs(boss.vx);
    }
    if (boss.x > hi) {
      boss.x = hi;
      boss.vx = -Math.abs(boss.vx);
    }
    boss.face = boss.vx > 0 ? 1 : -1;
    boss.y += Math.sin(this.clock * 1.428) * 0.35;
    boss.y = clamp(boss.y, 44, CH - 120);

    if (boss.kind === 'dewar') {
      const hpPct = boss.hp / boss.hpMax;
      const ph = hpPct > 0.66 ? 1 : hpPct > 0.33 ? 2 : 3;
      if (ph !== boss.phase) {
        boss.phase = ph;
        this.showBanner(
          ph === 2 ? '디워르 · 2단계' : '디워르 · 최후의 발악',
          ph === 3 ? '어둠이 화면을 삼킨다!' : '다크 기운이 끓어오른다!',
          1400,
        );
        this.shakeBy(8);
        this.flash = 0.5;
        this.onFx('phase', boss.x + boss.w / 2, boss.y + boss.h / 2, ph);
      }
      boss.spawnT -= dt;
      if (boss.spawnT <= 0 && ph >= 2) {
        boss.spawnT = 9;
        for (let i = 0; i < 2; i++) {
          this.enemies.push({
            type: 'grunt',
            sprite: 'dewarMinion',
            x: rnd(T + 20, CW - T - 40),
            y: 90,
            w: 18,
            h: 19,
            vx: rnd(-1, 1),
            vy: 0,
            face: 1,
            angry: true,
            spd: 1.2 + this.loop * 0.1,
            jumpT: 1.2,
            bob: 0,
            hue: '#b06bff',
            hue2: '#3a2352',
            alive: true,
          });
        }
      }
    }

    boss.atkT -= dt;
    if (boss.atkT <= 0) {
      boss.atkT = Math.max(0.7, boss.atk * (boss.kind === 'dewar' && boss.phase >= 3 ? 0.7 : 1));
      this.bossAttack();
    }
  }

  private updateBossHits(boss: BossEntity): void {
    /* 플레이어 거품 맞으면 데미지 */
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      if (b.dead) continue;
      if (
        b.x + b.r > boss.x + 6 &&
        b.x - b.r < boss.x + boss.w - 6 &&
        b.y + b.r > boss.y + 6 &&
        b.y - b.r < boss.y + boss.h - 6
      ) {
        const dmg = 1 + (this.chain > 1 ? Math.min(2, this.chain - 1) : 0);
        this.popBubble(b, true);
        this.hitBoss(dmg);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      p.t += dt;
      p.life -= dt;
      if (p.homing) {
        const dx = this.player.x + 10 - p.x;
        const dy = this.player.y + 13 - p.y;
        const d = Math.hypot(dx, dy) || 1;
        p.vx += (dx / d) * 0.08;
        p.vy += (dy / d) * 0.08;
        p.vx = clamp(p.vx, -3, 3);
        p.vy = clamp(p.vy, -3, 3);
      }
      if (p.kind !== 'bolt') p.vy += p.kind === 'rock' ? 0.28 : 0.1;
      p.x += p.vx * dt * 60;
      p.y += p.vy * dt * 60;
      if (p.bounce) {
        const s = this.solidAt(p.x - p.r * 0.5, p.y + p.r * 0.5, p.r, 4);
        if (s && p.vy > 0) {
          p.vy = -Math.abs(p.vy) * 0.92;
          p.y = s.y - p.r;
        }
        if (p.x < T + p.r) {
          p.x = T + p.r;
          p.vx = Math.abs(p.vx);
        }
        if (p.x > CW - T - p.r) {
          p.x = CW - T - p.r;
          p.vx = -Math.abs(p.vx);
        }
      } else {
        const s = this.solidAt(p.x - p.r * 0.6, p.y - p.r * 0.6, p.r * 1.2, p.r * 1.2);
        if (s) {
          p.life = 0;
          this.burst(p.x, p.y, 4, p.col);
        }
      }
      if (p.y > CH + 30 || p.life <= 0) p.life = 0;
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }

  private updateItems(dt: number): void {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      it.t += dt;
      it.life -= dt;
      it.vy = Math.min(it.vy + GRAV * 0.85 * dt * 60, 8);
      it.x += it.vx * dt * 60;
      it.y += it.vy * dt * 60;
      const s = this.solidAt(it.x + 2, it.y + 2, it.w - 4, it.h - 4);
      if (s && it.vy > 0) {
        it.y = s.y - it.h;
        it.vy = 0;
        it.vx *= 0.7;
      }
      if (it.x < T) {
        it.x = T;
        it.vx *= -0.6;
      }
      if (it.x + it.w > CW - T) {
        it.x = CW - T - it.w;
        it.vx *= -0.6;
      }
      if (it.y > CH + 40) it.life = 0;
      if (it.life <= 0) continue;
      /* 획득 */
      if (rectHit({ x: this.player.x, y: this.player.y, w: this.player.w, h: this.player.h }, it)) {
        const meta = ITEMS[it.kind];
        this.stats.items++;
        this.addScore(meta.v, it.x + 9, it.y, it.kind === 'egg' ? '#ffd75e' : '#ffe9a3');
        if (it.kind === 'egg') {
          this.sound.golden();
          this.stats.golden++;
        } else {
          this.sound.item();
        }
        this.burst(it.x + 9, it.y + 9, 6, '#fff2c0');
        this.onFx(it.kind === 'egg' ? 'egg' : 'item', it.x + 9, it.y + 9);
        it.life = 0;
        this.emitHud();
      }
    }
    this.items = this.items.filter((it) => it.life > 0);
    if (this.bubbles.length > 7) {
      /* v2.1: 빈 거품부터 지운다 (v1 은 졸개가 갇힌 거품도 지워져 그 졸개가 사라졌다) */
      let excess = this.bubbles.length - 7;
      this.bubbles = this.bubbles.filter((b) => {
        if (excess > 0 && !b.enemy) {
          excess--;
          return false;
        }
        return true;
      });
    }
  }

  private updateSpecials(dt: number): void {
    this.specialT -= dt;
    if (this.specialT <= 0 && this.specials.length < 1) {
      this.spawnSpecial(Math.random() < 0.5 ? 'ice' : 'whirl');
      this.specialT = 14 + rnd(0, 5);
    }
    for (let i = 0; i < this.specials.length; i++) {
      const s = this.specials[i];
      s.age += dt;
      s.y += s.vy * dt * 60;
      s.x += Math.sin(s.age * 1.7 + s.wob) * 0.6;
      s.x = clamp(s.x, T + 30, CW - T - 30);
      if (s.y > CH - 40) s.dead = true;
    }
    this.specials = this.specials.filter((s) => !s.dead);
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      p.t += dt;
      p.x += (p.vx || 0) * dt * 60;
      p.y += (p.vy || 0) * dt * 60;
      p.vy = (p.vy || 0) + (p.spr ? 0.06 : 0.18) * dt * 60;
    }
    this.parts = this.parts.filter((p) => p.t < p.life);
    this.pops.forEach((p) => (p.t += dt));
    this.pops = this.pops.filter((p) => p.t < 0.9);
    this.floats.forEach((f) => (f.t += dt));
    this.floats = this.floats.filter((f) => f.t < 1.1);
  }
}
