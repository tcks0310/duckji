"use client";

/* =============================================================================
 * 원더 덕지 — 여덟 황금알 대모험
 * duckji.com (Next.js App Router) 이식용 React + TypeScript 컴포넌트
 *
 * 원본: wonder-duckji/index.html (바닐라 JS 단일 파일 · 8스테이지 최종판)
 *   · 8길 수문장 (블레이즈·사이렌·크라켄·피터·아크·녹스·그리모·클로우)
 *   · 게임 로직 / 고퀄리티 캔버스 아케이드 스프라이트 / 비율 유지 누끼 드로잉
 *   · 8비트 BGM + 효과음(AudioContext) / 불기둥·바위·갑충·화염박쥐 기믹
 *   · 게임 방법 모달 / 오토런 ↔ 클래식 조작 / 하이스코어(localStorage)
 *
 * 이 파일 하나로 게임이 완결됩니다. (스타일은 WonderDuckjiGame.css)
 * 배치 경로·사용 예시·주의사항은 같은 패키지의 README.md 를 참고하세요.
 * ========================================================================== */

import { useEffect, useId, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";

import "./WonderDuckjiGame.css";

/* =============================== 공개 타입 =============================== */

/** 오버레이(타이틀 / 게임오버 / 길 클리어 / 8길 완전 정복) 상태. null 이면 게임 진행 중. */
export type WonderDuckjiOverlay =
  | { type: "title" }
  | { type: "gameover"; score: number; stageName: string }
  | { type: "clear"; score: number; bossName: string; nextStageName: string }
  | { type: "final"; score: number };

/** 화면 HUD 렌더링에 필요한 값 묶음. */
export type WonderDuckjiHud = {
  score: number;
  bestScore: number;
  bestStage: number;
  plays: number;
  hearts: number;
  maxHearts: number;
  /** 0 ~ vitalityMax (소수점 있음) */
  vitality: number;
  vitalityMax: number;
  stageName: string;
  bossPreviewKey: WonderDuckjiImageKey;
  skate: boolean;
  /** 덕순 요정 남은 시간(초, 올림) */
  fairySeconds: number;
};

/** assets/ 의 캐릭터 이미지 키 (게임이 실제로 쓰는 10장) */
export type WonderDuckjiImageKey =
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

export type WonderDuckjiGameProps = {
  /**
   * 캐릭터 PNG 가 놓인 기본 경로.
   * 기본값: "/games/wonder-duckji/assets"  →  public/games/wonder-duckji/assets/ 에 파일을 두세요.
   * 끝의 "/" 는 있어도 없어도 됩니다. (CDN 주소도 가능)
   */
  imgBasePath?: string;
  /**
   * 런(게임오버) 종료 시 1회 호출됩니다. 덕지 포인트(DP) 적립 연동 지점.
   * score: 런 전체 누적 점수, stage: 도달한 길 번호(1~8)
   */
  onScoreSubmit?: (score: number, stage: number) => void;
  /** 바깥 레이아웃용 클래스 (예: 여백/높이 조정) */
  className?: string;
};

/* =============================== 내부 타입 =============================== */

type Phase = "idle" | "playing" | "boss" | "clear" | "gameover";

type Stage = {
  name: string;
  sky1: string;
  sky2: string;
  hill: string;
  bush: string;
  ground: string;
  dirt: string;
  bossName: string;
  bossImg: WonderDuckjiImageKey;
  bossHp: number;
  speed: number;
  /** 체력 1칸이 줄어드는 간격(초). 뒤 길로 갈수록 짧아짐 */
  vitDrain: number;
  /** 낭떠러지 등장 확률 */
  pitRate: number;
  /** 적 배치 간격(px) */
  enemyStep: number;
  /** 보스 탄 개수 */
  bulletCount: number;
  /** 보스 탄 속도 */
  bulletSpeed: number;
  /** 보스 사격 간격(초) */
  shootCd: number;
};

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

type FruitKindName = "apple" | "banana" | "peach" | "melon";
type FruitKind = { kind: FruitKindName; val: number; pts: number };
type Fruit = FruitKind & { x: number; y: number };
type Egg = { x: number; y: number; w: number; h: number };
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
  /** 불기둥·통나무처럼 도끼로 부서지지 않는 지형 */
  indestructible?: boolean;
  /** 화염박쥐가 낙하탄을 쐈는지 */
  shot?: boolean;
};
type Pit = { x: number; w: number };
type Axe = { x: number; y: number; vx: number; vy: number; rot: number };
type Boss = {
  name: string;
  imgKey: WonderDuckjiImageKey;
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
type Bullet = { x: number; y: number; vx: number; vy: number; r: number };
type Particle = { x: number; y: number; vx: number; vy: number; color: string; life: number };
type Popup = { x: number; y: number; text: string; color: string; life: number };
type Rect = { x: number; y: number; w: number; h: number };
type Ctx = CanvasRenderingContext2D;

type EngineOptions = {
  canvas: HTMLCanvasElement;
  imgBasePath: string;
  onHud: (hud: WonderDuckjiHud) => void;
  onOverlay: (overlay: WonderDuckjiOverlay | null) => void;
  onRunEnd: (score: number, stage: number) => void;
};

type EngineHandle = {
  start: () => void;
  nextStage: () => void;
  jump: () => void;
  attack: () => void;
  setMoveKey: (dir: "left" | "right", pressed: boolean) => void;
  setAutoRun: (value: boolean) => void;
  setSound: (value: boolean) => void;
  setPaused: (value: boolean) => void;
  dispose: () => void;
};

/* =============================== 상수 =============================== */

const VIEW_W = 900;
const VIEW_H = 460;
const GROUND_Y = 376;
const VIT_MAX = 16;
const MAX_HEARTS = 3;
const STAGE_GOAL = 680;
const BGM_INTERVAL_MS = 168;

const IMAGE_FILE: Record<WonderDuckjiImageKey, string> = {
  duckji: "duckji.png",
  ducksoon: "ducksoon.png",
  blaze: "blaze.png",
  siren: "siren.png",
  kraken: "kraken.png",
  peter: "peter.png",
  arc: "arc.png",
  nox: "nox.png",
  grimo: "grimo.png",
  clow: "clow.png",
};

const STORAGE_KEY = {
  bestScore: "wonder_duckji_best_score",
  bestStage: "wonder_duckji_best_stage",
  plays: "wonder_duckji_plays",
} as const;

/** 여덟 길 — 속도는 쾌적하게, 난이도는 불·바위·단단한 적 기믹으로 상승 */
const STAGES: Stage[] = [
  {
    name: "1길 · 불꽃 늑대 블레이즈",
    sky1: "#1b2e4b",
    sky2: "#3b5678",
    hill: "#21463a",
    bush: "#18332a",
    ground: "#468a44",
    dirt: "#5c3923",
    bossName: "블레이즈",
    bossImg: "blaze",
    bossHp: 5,
    speed: 248,
    vitDrain: 1.55,
    pitRate: 0.14,
    enemyStep: 245,
    bulletCount: 1,
    bulletSpeed: 295,
    shootCd: 1.65,
  },
  {
    name: "2길 · 바다 뱀 사이렌",
    sky1: "#102c44",
    sky2: "#225a7a",
    hill: "#143e52",
    bush: "#0e2c3b",
    ground: "#2c7c8c",
    dirt: "#1b3d4a",
    bossName: "사이렌",
    bossImg: "siren",
    bossHp: 6,
    speed: 256,
    vitDrain: 1.48,
    pitRate: 0.18,
    enemyStep: 230,
    bulletCount: 1,
    bulletSpeed: 325,
    shootCd: 1.5,
  },
  {
    name: "3길 · 심해 문어 크라켄",
    sky1: "#0c1f33",
    sky2: "#16425b",
    hill: "#0f3045",
    bush: "#091e2c",
    ground: "#226873",
    dirt: "#112b33",
    bossName: "크라켄",
    bossImg: "kraken",
    bossHp: 7,
    speed: 264,
    vitDrain: 1.42,
    pitRate: 0.2,
    enemyStep: 215,
    bulletCount: 2,
    bulletSpeed: 340,
    shootCd: 1.42,
  },
  {
    name: "4길 · 거짓 고양이 피터",
    sky1: "#291c3a",
    sky2: "#52356b",
    hill: "#33224a",
    bush: "#211433",
    ground: "#5d3f7a",
    dirt: "#2d1a3d",
    bossName: "피터",
    bossImg: "peter",
    bossHp: 8,
    speed: 270,
    vitDrain: 1.36,
    pitRate: 0.22,
    enemyStep: 200,
    bulletCount: 2,
    bulletSpeed: 360,
    shootCd: 1.34,
  },
  {
    name: "5길 · 하늘 독수리 아크",
    sky1: "#1f2a4d",
    sky2: "#4b5d8c",
    hill: "#2a3559",
    bush: "#1c233d",
    ground: "#536996",
    dirt: "#27314a",
    bossName: "아크",
    bossImg: "arc",
    bossHp: 10,
    speed: 276,
    vitDrain: 1.3,
    pitRate: 0.24,
    enemyStep: 188,
    bulletCount: 2,
    bulletSpeed: 380,
    shootCd: 1.25,
  },
  {
    name: "6길 · 그림자 늑대 녹스",
    sky1: "#1c1229",
    sky2: "#3c2152",
    hill: "#261638",
    bush: "#160c21",
    ground: "#4c2b66",
    dirt: "#21102e",
    bossName: "녹스",
    bossImg: "nox",
    bossHp: 11,
    speed: 282,
    vitDrain: 1.24,
    pitRate: 0.25,
    enemyStep: 178,
    bulletCount: 3,
    bulletSpeed: 395,
    shootCd: 1.18,
  },
  {
    name: "7길 · 바위 드래곤 그리모",
    sky1: "#2e1414",
    sky2: "#63281e",
    hill: "#3d1a16",
    bush: "#260f0c",
    ground: "#753324",
    dirt: "#361510",
    bossName: "그리모",
    bossImg: "grimo",
    bossHp: 13,
    speed: 288,
    vitDrain: 1.18,
    pitRate: 0.26,
    enemyStep: 168,
    bulletCount: 3,
    bulletSpeed: 415,
    shootCd: 1.1,
  },
  {
    name: "8길 · 최종 수문장 클로우",
    sky1: "#14081f",
    sky2: "#3b114d",
    hill: "#240a33",
    bush: "#14051c",
    ground: "#571f6b",
    dirt: "#1f0929",
    bossName: "클로우",
    bossImg: "clow",
    bossHp: 15,
    speed: 295,
    vitDrain: 1.12,
    pitRate: 0.28,
    enemyStep: 158,
    bulletCount: 3,
    bulletSpeed: 435,
    shootCd: 1.0,
  },
];

const FRUIT_KINDS: FruitKind[] = [
  { kind: "apple", val: 3, pts: 100 },
  { kind: "banana", val: 3, pts: 120 },
  { kind: "peach", val: 4, pts: 150 },
  { kind: "melon", val: 5, pts: 200 },
];

const numberFormatter = new Intl.NumberFormat("ko-KR");
const formatNumber = (value: number): string => numberFormatter.format(value);

const clampStage = (value: number): number => Math.min(Math.max(value, 1), STAGES.length);

function readStoredInt(key: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw === null ? Number.NaN : parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeStored(key: string, value: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    /* 사파리 프라이빗 모드 등 저장이 막힌 환경은 조용히 무시 */
  }
}

function rectHit(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/* =============================== 캔버스 아트 ===============================
 * 원본의 직접 그린 아케이드 스프라이트를 그대로 옮긴 드로잉 헬퍼.
 * ======================================================================= */

/** 비율 유지 누끼 드로잉: 박스 안에 잘리지 않게 맞추고 바닥 중앙을 기준으로 그린다. */
function drawSpriteKeepRatio(
  c: Ctx,
  img: HTMLImageElement | undefined,
  x: number,
  y: number,
  boxW: number,
  boxH: number,
  flipX = false,
  tilt = 0,
): boolean {
  if (!img || !img.complete || !img.naturalWidth) return false;
  const scale = Math.min(boxW / img.naturalWidth, boxH / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const cx = x + boxW / 2;
  const cy = y + boxH - dh / 2;
  c.save();
  c.translate(cx, cy);
  if (tilt) c.rotate(tilt);
  if (flipX) c.scale(-1, 1);
  c.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  c.restore();
  return true;
}

function drawFruitSprite(c: Ctx, fruit: Fruit, sx: number, sy: number): void {
  c.save();
  c.translate(sx, sy);
  if (fruit.kind === "apple") {
    c.fillStyle = "#ff4d5a";
    c.beginPath();
    c.arc(0, 2, 12, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ff9aa2";
    c.beginPath();
    c.arc(-4, -2, 3.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#5be095";
    c.beginPath();
    c.ellipse(4, -12, 6, 3, -0.4, 0, Math.PI * 2);
    c.fill();
  } else if (fruit.kind === "banana") {
    c.strokeStyle = "#ffe259";
    c.lineWidth = 7;
    c.lineCap = "round";
    c.beginPath();
    c.arc(-2, -2, 12, 0.3, 2.2);
    c.stroke();
  } else if (fruit.kind === "peach") {
    c.fillStyle = "#ffb3c6";
    c.beginPath();
    c.arc(0, 2, 12, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ff5d8f";
    c.beginPath();
    c.arc(3, 3, 7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#5be095";
    c.beginPath();
    c.ellipse(-3, -11, 5, 3, 0.3, 0, Math.PI * 2);
    c.fill();
  } else {
    c.fillStyle = "#f6c445";
    c.beginPath();
    c.ellipse(0, 2, 11, 13, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#5be095";
    c.fillRect(-5, -15, 10, 6);
  }
  c.restore();
}

function drawEnemySprite(c: Ctx, enemy: Enemy, sx: number): void {
  const cx = sx + enemy.w / 2;
  const cy = enemy.y + enemy.h / 2;
  c.save();
  if (enemy.type === "snail") {
    c.fillStyle = "#b8e986";
    c.beginPath();
    c.ellipse(cx - 2, cy + 8, 16, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#c96f32";
    c.beginPath();
    c.arc(cx + 3, cy - 1, 12, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#5c2e11";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx + 3, cy - 1, 6, 0, Math.PI * 1.5);
    c.stroke();
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(cx - 12, cy - 2, 3.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#111";
    c.beginPath();
    c.arc(cx - 13, cy - 2, 1.5, 0, Math.PI * 2);
    c.fill();
  } else if (enemy.type === "snake") {
    c.fillStyle = "#8e44ad";
    c.beginPath();
    c.ellipse(cx, cy + 4, 14, 15, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#d291ff";
    c.beginPath();
    c.arc(cx - 4, cy - 6, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ff4757";
    c.fillRect(cx - 18, cy - 4, 7, 2);
    c.fillStyle = "#ffe27a";
    c.beginPath();
    c.arc(cx - 7, cy - 8, 2.5, 0, Math.PI * 2);
    c.fill();
  } else if (enemy.type === "bat" || enemy.type === "firebat") {
    const flap = Math.sin(enemy.t * 16) * 8;
    c.fillStyle = enemy.type === "firebat" ? "#8b1e1e" : "#4a235a";
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx - 20, cy - 10 + flap);
    c.lineTo(cx - 14, cy + 6);
    c.lineTo(cx + 14, cy + 6);
    c.lineTo(cx + 20, cy - 10 + flap);
    c.closePath();
    c.fill();
    c.fillStyle = enemy.type === "firebat" ? "#ff5733" : "#7d3c98";
    c.beginPath();
    c.arc(cx, cy, 9, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ffe27a";
    c.beginPath();
    c.arc(cx - 4, cy - 2, 2.2, 0, Math.PI * 2);
    c.arc(cx + 4, cy - 2, 2.2, 0, Math.PI * 2);
    c.fill();
  } else if (enemy.type === "fire") {
    // 솟구치는 불기둥
    const grad = c.createLinearGradient(cx, enemy.y, cx, GROUND_Y);
    grad.addColorStop(0, "#ffe27a");
    grad.addColorStop(0.5, "#ff6b35");
    grad.addColorStop(1, "#c0392b");
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(sx + 4, GROUND_Y);
    c.quadraticCurveTo(cx - 10, enemy.y + enemy.h * 0.4, cx, enemy.y);
    c.quadraticCurveTo(cx + 10, enemy.y + enemy.h * 0.4, sx + enemy.w - 4, GROUND_Y);
    c.closePath();
    c.fill();
    c.fillStyle = "#4a2311";
    c.fillRect(sx + 4, GROUND_Y - 6, enemy.w - 8, 6);
  } else if (enemy.type === "rock") {
    c.translate(cx, cy);
    c.rotate(-enemy.t * 8);
    c.fillStyle = "#7f8c8d";
    c.beginPath();
    c.arc(0, 0, 17, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#566573";
    c.beginPath();
    c.arc(-5, -4, 5, 0, Math.PI * 2);
    c.arc(6, 5, 4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#2c3e50";
    c.lineWidth = 2;
    c.stroke();
  } else if (enemy.type === "beetle") {
    c.fillStyle = "#1b4f72";
    c.beginPath();
    c.arc(cx, cy + 4, 18, Math.PI, 0);
    c.fill();
    c.fillStyle = "#f6c445";
    c.beginPath();
    c.moveTo(sx + 2, cy + 2);
    c.lineTo(sx - 8, cy - 6);
    c.lineTo(sx + 6, cy - 2);
    c.closePath();
    c.fill();
    c.fillStyle = "#ff4757";
    c.beginPath();
    c.arc(cx - 8, cy, 2.5, 0, Math.PI * 2);
    c.fill();
  } else {
    // 통나무
    c.fillStyle = "#6e3f1d";
    c.beginPath();
    c.roundRect(sx + 2, enemy.y + 4, enemy.w - 4, enemy.h - 4, 8);
    c.fill();
    c.fillStyle = "#b97a46";
    c.beginPath();
    c.ellipse(sx + 9, cy + 2, 6, 11, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#42230d";
    c.lineWidth = 2;
    c.strokeRect(sx + 2, enemy.y + 4, enemy.w - 4, enemy.h - 4);
  }
  c.restore();
}

function drawAxeSprite(c: Ctx, axe: Axe, sx: number): void {
  c.save();
  c.translate(sx, axe.y);
  c.rotate(axe.rot);
  c.fillStyle = "#a6632b";
  c.fillRect(-3, -12, 6, 24);
  c.fillStyle = "#ffe27a";
  c.beginPath();
  c.moveTo(2, -12);
  c.quadraticCurveTo(16, -8, 12, 4);
  c.lineTo(2, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = "#b68421";
  c.lineWidth = 1.5;
  c.stroke();
  c.restore();
}

/* =============================== 게임 엔진 ===============================
 * Canvas + rAF + AudioContext + BGM 을 직접 다루는 부분을 컴포넌트 밖의 팩토리로 분리했습니다.
 * 컴포넌트는 엔진을 만들고(useEffect) 없애며(cleanup), HUD/오버레이는 React 로 그립니다.
 * ======================================================================= */

function createEngine({ canvas, imgBasePath, onHud, onOverlay, onRunEnd }: EngineOptions): EngineHandle {
  const canvasCtx = canvas.getContext("2d");
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  const basePath = imgBasePath.replace(/\/+$/, "");

  /* ---------- 저장된 기록 ---------- */
  let bestScore = readStoredInt(STORAGE_KEY.bestScore, 0);
  let bestStage = clampStage(readStoredInt(STORAGE_KEY.bestStage, 1));
  let plays = readStoredInt(STORAGE_KEY.plays, 0);

  /* ---------- 사운드 (AudioContext) ---------- */
  const AudioCtor: typeof AudioContext | undefined =
    typeof window === "undefined"
      ? undefined
      : window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  let audioCtx: AudioContext | null = null;
  let soundOn = true;
  const timers = new Set<number>();
  let disposed = false;

  const later = (fn: () => void, ms: number): void => {
    if (typeof window === "undefined") return;
    const id = window.setTimeout(() => {
      timers.delete(id);
      if (!disposed) fn();
    }, ms);
    timers.add(id);
  };

  function ensureAudio(): boolean {
    if (!soundOn || !AudioCtor || disposed) return false;
    try {
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === "suspended") void audioCtx.resume();
      return true;
    } catch {
      return false;
    }
  }

  function playTone(
    freq: number,
    dur: number,
    type: OscillatorType = "square",
    gainValue = 0.08,
    slideTo?: number,
  ): void {
    if (!ensureAudio()) return;
    const ac = audioCtx;
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      /* 오디오가 차단된 환경(자동재생 정책 등)에서는 조용히 넘어감 */
    }
  }

  /* ---------- 8비트 아케이드 BGM (일반 / 보스전) ---------- */
  const BGM_NORMAL = [523, 659, 784, 659, 880, 784, 659, 523, 587, 698, 880, 698, 784, 659, 587, 523];
  const BGM_BOSS = [330, 392, 440, 494, 523, 494, 440, 392, 349, 440, 523, 587, 659, 587, 523, 440];
  let bgmTimer: number | null = null;
  let bgmStep = 0;

  function startBgm(): void {
    stopBgm();
    if (!soundOn || !AudioCtor || disposed) return;
    bgmTimer = window.setInterval(() => {
      if (!soundOn || disposed) return;
      if (phase !== "playing" && phase !== "boss") return;
      const isBoss = phase === "boss";
      const melody = isBoss ? BGM_BOSS : BGM_NORMAL;
      const note = melody[bgmStep % melody.length];
      playTone(note, isBoss ? 0.11 : 0.13, isBoss ? "sawtooth" : "triangle", 0.032);
      if (bgmStep % 2 === 0) playTone(note / 2, 0.18, "sine", 0.04);
      bgmStep += 1;
    }, BGM_INTERVAL_MS);
  }

  function stopBgm(): void {
    if (bgmTimer !== null) {
      window.clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  const sfx = {
    jump: () => playTone(290, 0.14, "square", 0.07, 580),
    axe: () => playTone(520, 0.09, "triangle", 0.07, 220),
    fruit: () => {
      playTone(587, 0.07, "sine", 0.08);
      later(() => playTone(880, 0.1, "sine", 0.08), 55);
    },
    egg: () => {
      playTone(440, 0.06, "square", 0.07);
      later(() => playTone(660, 0.08, "square", 0.07), 50);
      later(() => playTone(990, 0.12, "square", 0.07), 100);
    },
    hit: () => playTone(160, 0.22, "sawtooth", 0.1, 65),
    bossHit: () => playTone(240, 0.12, "sawtooth", 0.08, 120),
    clear: () =>
      [523, 659, 784, 1046].forEach((freq, i) => later(() => playTone(freq, 0.16, "triangle", 0.09), i * 100)),
  };

  /* ---------- 투명 누끼 PNG 프리로드 ---------- */
  const images: Partial<Record<WonderDuckjiImageKey, HTMLImageElement>> = {};
  (Object.keys(IMAGE_FILE) as WonderDuckjiImageKey[]).forEach((key) => {
    const img = new Image();
    img.decoding = "async";
    img.draggable = false;
    img.src = `${basePath}/${IMAGE_FILE[key]}`;
    images[key] = img;
  });

  /* ---------- 게임 상태 ---------- */
  let phase: Phase = "idle";
  let stageIdx = 0;
  let score = 0;
  let hearts = MAX_HEARTS;
  let vitality = VIT_MAX;
  let vitTimer = 0;
  let distance = 0;
  let cameraX = 0;
  let lastTs = 0;
  let spawnCursor = 460;
  let autoRun = true;
  let paused = false;
  let rafId: number | null = null;

  const keys = { left: false, right: false };

  const player: Player = {
    x: 150,
    y: GROUND_Y - 64,
    w: 50,
    h: 64,
    vy: 0,
    jumps: 0,
    onGround: true,
    skate: false,
    invulnTimer: 0,
    fairyTimer: 0,
    atkCooldown: 0,
    stumbleTimer: 0,
    runFrame: 0,
  };

  let axes: Axe[] = [];
  let fruits: Fruit[] = [];
  let eggs: Egg[] = [];
  let drops: Drop[] = [];
  let enemies: Enemy[] = [];
  let pits: Pit[] = [];
  let boss: Boss | null = null;
  let bullets: Bullet[] = [];
  let particles: Particle[] = [];
  let popups: Popup[] = [];

  /* ---------- HUD 반영 ---------- */
  let lastHudJson = "";

  function syncHud(): void {
    const stage = STAGES[stageIdx];
    const hud: WonderDuckjiHud = {
      score,
      bestScore,
      bestStage,
      plays,
      hearts,
      maxHearts: MAX_HEARTS,
      vitality,
      vitalityMax: VIT_MAX,
      stageName: stage.name,
      bossPreviewKey: stage.bossImg,
      skate: player.skate,
      fairySeconds: Math.ceil(player.fairyTimer),
    };
    const json = JSON.stringify(hud);
    if (json === lastHudJson) return;
    lastHudJson = json;
    onHud(hud);
  }

  function addPopup(x: number, y: number, text: string, color = "#ffe27a"): void {
    popups.push({ x, y, text, color, life: 0.9 });
  }

  function addBurst(x: number, y: number, color: string, count = 10): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 70 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        color,
        life: 0.45 + Math.random() * 0.25,
      });
    }
  }

  function resetStage(idx: number, keepStats = false): void {
    stageIdx = idx;
    if (!keepStats) {
      score = 0;
      hearts = MAX_HEARTS;
    }
    vitality = VIT_MAX;
    vitTimer = 0;
    distance = 0;
    cameraX = 0;
    spawnCursor = 460;
    axes = [];
    fruits = [];
    eggs = [];
    drops = [];
    enemies = [];
    pits = [];
    boss = null;
    bullets = [];
    particles = [];
    popups = [];
    player.x = 150;
    player.y = GROUND_Y - player.h;
    player.vy = 0;
    player.jumps = 0;
    player.onGround = true;
    player.invulnTimer = 1;
    player.stumbleTimer = 0;
    syncHud();
  }

  function startGame(): void {
    plays += 1;
    writeStored(STORAGE_KEY.plays, plays);
    player.skate = false;
    player.fairyTimer = 0;
    resetStage(0, false);
    phase = "playing";
    paused = false;
    onOverlay(null);
    sfx.egg();
    startBgm();
  }

  function nextStage(): void {
    const next = stageIdx + 1 >= STAGES.length ? 0 : stageIdx + 1;
    bestStage = Math.max(bestStage, clampStage(next + 1));
    writeStored(STORAGE_KEY.bestStage, bestStage);
    resetStage(next, true);
    phase = "playing";
    paused = false;
    onOverlay(null);
    sfx.egg();
    startBgm();
  }

  function saveHighScore(): void {
    if (score > bestScore) {
      bestScore = score;
      writeStored(STORAGE_KEY.bestScore, bestScore);
    }
    const reached = clampStage(stageIdx + 1);
    if (reached > bestStage) {
      bestStage = reached;
      writeStored(STORAGE_KEY.bestStage, bestStage);
    }
  }

  function triggerGameOver(): void {
    phase = "gameover";
    stopBgm();
    saveHighScore();
    syncHud();
    onOverlay({ type: "gameover", score, stageName: STAGES[stageIdx].name });
    try {
      onRunEnd(score, clampStage(stageIdx + 1));
    } catch {
      /* 연동 콜백 오류가 게임을 멈추지 않도록 */
    }
  }

  function triggerStageClear(): void {
    phase = "clear";
    stopBgm();
    score += 1000 + Math.ceil(vitality) * 50 + stageIdx * 300;
    saveHighScore();
    syncHud();
    sfx.clear();
    const stage = STAGES[stageIdx];
    if (stageIdx + 1 >= STAGES.length) {
      onOverlay({ type: "final", score });
      return;
    }
    onOverlay({
      type: "clear",
      score,
      bossName: stage.bossName,
      nextStageName: STAGES[stageIdx + 1].name,
    });
  }

  function hurtPlayer(fall = false): void {
    if (!fall && player.fairyTimer > 0) return;
    if (!fall && player.invulnTimer > 0) return;

    if (!fall && player.skate) {
      player.skate = false;
      player.invulnTimer = 1.6;
      sfx.hit();
      addPopup(player.x + 20, player.y, "보드 방어!", "#ffe27a");
      addBurst(player.x + 23, player.y + 45, "#f6c445", 12);
      syncHud();
      return;
    }

    hearts -= 1;
    sfx.hit();
    addBurst(player.x + 23, player.y + 28, "#ff5d6c", 14);
    if (hearts <= 0) {
      hearts = 0;
      triggerGameOver();
      return;
    }
    vitality = VIT_MAX;
    player.invulnTimer = 2;
    if (fall) {
      player.y = 120;
      player.vy = 0;
      player.x = Math.max(cameraX + 120, player.x - 40);
    }
    addPopup(player.x + 20, player.y, "하트 -1", "#ff5d6c");
    syncHud();
  }

  /* ---------- 액션 ---------- */
  function doJump(): void {
    if (phase !== "playing" && phase !== "boss") return;
    if (paused) return;
    if (player.jumps < 2) {
      player.vy = player.jumps === 0 ? -575 : -515;
      player.onGround = false;
      player.jumps += 1;
      sfx.jump();
      addBurst(player.x + 22, player.y + player.h, "#fff7e6", 5);
    }
  }

  function doAttack(): void {
    if (phase !== "playing" && phase !== "boss") return;
    if (paused) return;
    if (player.atkCooldown > 0) return;
    player.atkCooldown = 0.23;
    sfx.axe();
    axes.push({
      x: player.x + player.w - 6,
      y: player.y + 20,
      vx: 620 + (player.skate ? 70 : 0),
      vy: -240,
      rot: 0,
    });
  }

  /* ---------- 맵 생성 ---------- */
  function spawnChunk(): void {
    const stage = STAGES[stageIdx];
    const targetEnd = cameraX + VIEW_W + 450;
    while (spawnCursor < targetEnd && spawnCursor < STAGE_GOAL * 6.2) {
      const roll = Math.random();

      // 낭떠러지 (+ 위로 지나는 과일 아치)
      if (roll < stage.pitRate && spawnCursor > 620) {
        const pitWidth = 90 + Math.random() * (45 + stageIdx * 5);
        pits.push({ x: spawnCursor, w: pitWidth });
        for (let i = 0; i < 3; i += 1) {
          const fruitKind = FRUIT_KINDS[i % FRUIT_KINDS.length];
          fruits.push({
            x: spawnCursor + pitWidth * (0.2 + i * 0.3),
            y: GROUND_Y - 125 - (i === 1 ? 25 : 0),
            ...fruitKind,
          });
        }
        spawnCursor += pitWidth + Math.max(125, 175 - stageIdx * 5) + Math.random() * 75;
        continue;
      }

      // 과일
      const fruitKind = FRUIT_KINDS[Math.floor(Math.random() * FRUIT_KINDS.length)];
      fruits.push({
        x: spawnCursor + 20,
        y: GROUND_Y - (Math.random() < 0.5 ? 54 : 118),
        ...fruitKind,
      });

      // 황금알 (약 25%)
      if (Math.random() < 0.25) {
        eggs.push({ x: spawnCursor + 85, y: GROUND_Y - 40, w: 34, h: 40 });
      }

      // 적 / 지형 기믹 — 뒤 길로 갈수록 새 위협이 늘어난다
      const enemyRoll = Math.random();
      const enemyX = spawnCursor + 145;
      if (stageIdx >= 1 && enemyRoll < 0.22) {
        // 2길~: 솟구치는 불기둥 (도끼 파괴 불가, 점프 회피)
        enemies.push({
          type: "fire",
          x: enemyX,
          y: GROUND_Y - 48,
          w: 34,
          h: 48,
          vx: 0,
          baseY: GROUND_Y - 48,
          t: Math.random() * 4,
          hp: 99,
          indestructible: true,
        });
      } else if (stageIdx >= 2 && enemyRoll < 0.38) {
        // 3길~: 굴러오는 바위 (도끼 2방 또는 점프)
        enemies.push({
          type: "rock",
          x: enemyX,
          y: GROUND_Y - 38,
          w: 38,
          h: 38,
          vx: -135 - stageIdx * 8,
          baseY: GROUND_Y - 38,
          t: Math.random() * 2,
          hp: 2,
        });
      } else if (stageIdx >= 4 && enemyRoll < 0.54) {
        // 5길~: 2방 맷집 갑충
        enemies.push({
          type: "beetle",
          x: enemyX,
          y: GROUND_Y - 36,
          w: 42,
          h: 36,
          vx: -95 - stageIdx * 6,
          baseY: GROUND_Y - 36,
          t: 0,
          hp: 2,
        });
      } else if (stageIdx >= 3 && enemyRoll < 0.68) {
        // 4길~: 화염박쥐 (파동 비행 + 불탄 낙하)
        enemies.push({
          type: "firebat",
          x: enemyX,
          y: GROUND_Y - 140,
          w: 42,
          h: 34,
          vx: -115 - stageIdx * 8,
          baseY: GROUND_Y - 140,
          t: Math.random() * 4,
          hp: 1,
          shot: false,
        });
      } else if (enemyRoll < 0.78) {
        enemies.push({
          type: "snail",
          x: enemyX,
          y: GROUND_Y - 34,
          w: 38,
          h: 34,
          vx: -55,
          baseY: GROUND_Y - 34,
          t: 0,
          hp: 1,
        });
      } else if (enemyRoll < 0.88) {
        enemies.push({
          type: "snake",
          x: enemyX,
          y: GROUND_Y - 40,
          w: 36,
          h: 40,
          vx: -85 - stageIdx * 5,
          baseY: GROUND_Y - 40,
          t: Math.random() * 3,
          hp: 1,
        });
      } else if (enemyRoll < 0.94) {
        enemies.push({
          type: "bat",
          x: enemyX,
          y: GROUND_Y - 135,
          w: 42,
          h: 32,
          vx: -110 - stageIdx * 6,
          baseY: GROUND_Y - 135,
          t: Math.random() * 4,
          hp: 1,
        });
      } else {
        enemies.push({
          type: "log",
          x: enemyX,
          y: GROUND_Y - 32,
          w: 40,
          h: 32,
          vx: 0,
          baseY: GROUND_Y - 32,
          t: 0,
          hp: 99,
          indestructible: true,
        });
      }

      spawnCursor += stage.enemyStep + Math.random() * 85;
    }
  }

  function spawnBoss(): void {
    const stage = STAGES[stageIdx];
    phase = "boss";
    boss = {
      name: stage.bossName,
      imgKey: stage.bossImg,
      x: cameraX + VIEW_W - 260,
      y: GROUND_Y - 140,
      w: 124,
      h: 138,
      hp: stage.bossHp,
      maxHp: stage.bossHp,
      t: 0,
      shootTimer: 1.2,
      hitFlash: 0,
    };
    addPopup(cameraX + VIEW_W / 2, 140, `수문장 출현! ${stage.bossName}`, "#ff5d6c");
    sfx.egg();
  }

  function openEgg(egg: Egg): void {
    sfx.egg();
    addBurst(egg.x + 17, egg.y + 20, "#ffe27a", 14);
    const roll = Math.random();
    let kind: DropKind = "meat";
    if (!player.skate && roll < 0.44) kind = "skate";
    else if (roll < 0.74) kind = "fairy";
    drops.push({ x: egg.x, y: egg.y - 8, vy: -220, kind });
  }

  function isOverPit(centerX: number): boolean {
    return pits.some((pit) => centerX > pit.x + 10 && centerX < pit.x + pit.w - 10);
  }

  /** 플레이어 피격 판정 박스 (보스 탄 / 잔챙이 공통) */
  function playerBulletBox(): Rect {
    return { x: player.x + 10, y: player.y + 10, w: player.w - 20, h: player.h - 14 };
  }

  function resolveBulletHits(list: Bullet[], dt: number, removeOffTop: boolean): void {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const bullet = list[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.x < cameraX - 40 || (removeOffTop && bullet.y < 0) || bullet.y > GROUND_Y + 10) {
        list.splice(i, 1);
        continue;
      }
      if (
        rectHit(playerBulletBox(), {
          x: bullet.x - bullet.r,
          y: bullet.y - bullet.r,
          w: bullet.r * 2,
          h: bullet.r * 2,
        })
      ) {
        list.splice(i, 1);
        hurtPlayer(false);
      }
    }
  }

  /* ---------- 업데이트 ---------- */
  function update(dt: number): void {
    if (paused) return;
    if (phase !== "playing" && phase !== "boss") return;

    const stage = STAGES[stageIdx];
    player.atkCooldown = Math.max(0, player.atkCooldown - dt);
    player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    player.stumbleTimer = Math.max(0, player.stumbleTimer - dt);

    if (player.fairyTimer > 0) {
      const before = Math.ceil(player.fairyTimer);
      player.fairyTimer = Math.max(0, player.fairyTimer - dt);
      // 요정 무적 남은 초가 바뀔 때만 HUD 갱신 (매 프레임 리렌더 방지)
      if (Math.ceil(player.fairyTimer) !== before) syncHud();
    }

    // 체력 게이지 감소 (길마다 간격이 짧아진다)
    vitTimer += dt;
    if (vitTimer >= stage.vitDrain) {
      vitTimer = 0;
      vitality -= 1;
      if (vitality <= 0) {
        hurtPlayer(false);
        return;
      }
      syncHud();
    }

    // 이동 속도
    let baseSpeed = stage.speed + (player.skate ? 75 : 0);
    if (player.stumbleTimer > 0) baseSpeed *= 0.4;

    if (phase === "playing") {
      if (autoRun) {
        player.x += baseSpeed * dt;
      } else {
        if (keys.right) player.x += baseSpeed * dt;
        if (keys.left) player.x = Math.max(cameraX + 20, player.x - baseSpeed * 0.85 * dt);
      }
      cameraX = Math.max(cameraX, player.x - 190);
      distance = Math.floor(player.x / 6.2);
      if (distance >= STAGE_GOAL && !boss) {
        spawnBoss();
      } else {
        spawnChunk();
      }
    } else {
      if (keys.left) player.x = Math.max(cameraX + 24, player.x - baseSpeed * 0.85 * dt);
      if (keys.right) player.x = Math.min(cameraX + VIEW_W - 290, player.x + baseSpeed * 0.85 * dt);
    }

    player.runFrame += dt * (player.skate ? 14 : 11);

    // 중력
    player.vy += 1480 * dt;
    player.y += player.vy * dt;

    const footX = player.x + player.w * 0.5;
    const overPit = phase === "playing" && isOverPit(footX);
    if (!overPit && player.y + player.h >= GROUND_Y && player.vy >= 0) {
      player.y = GROUND_Y - player.h;
      player.vy = 0;
      player.onGround = true;
      player.jumps = 0;
    } else if (overPit && player.y + player.h >= GROUND_Y) {
      player.onGround = false;
    }

    if (player.y > VIEW_H + 40) {
      hurtPlayer(true);
      return;
    }

    // 도끼
    for (let i = axes.length - 1; i >= 0; i -= 1) {
      const axe = axes[i];
      axe.x += axe.vx * dt;
      axe.vy += 560 * dt;
      axe.y += axe.vy * dt;
      axe.rot += 16 * dt;
      if (axe.y > VIEW_H + 20 || axe.x > cameraX + VIEW_W + 60) axes.splice(i, 1);
    }

    // 과일 수집
    for (let i = fruits.length - 1; i >= 0; i -= 1) {
      const fruit = fruits[i];
      if (rectHit(player, { x: fruit.x - 16, y: fruit.y - 16, w: 32, h: 32 })) {
        vitality = Math.min(VIT_MAX, vitality + fruit.val);
        score += fruit.pts;
        sfx.fruit();
        addPopup(fruit.x, fruit.y - 10, `+${fruit.pts}`);
        fruits.splice(i, 1);
        syncHud();
      }
    }

    // 황금알 — 도끼 명중 또는 밟기
    for (let i = eggs.length - 1; i >= 0; i -= 1) {
      const egg = eggs[i];
      let broken = false;
      for (let j = axes.length - 1; j >= 0; j -= 1) {
        if (rectHit({ x: axes[j].x - 16, y: axes[j].y - 16, w: 32, h: 32 }, egg)) {
          axes.splice(j, 1);
          broken = true;
          break;
        }
      }
      if (!broken && rectHit(player, egg)) broken = true;
      if (broken) {
        openEgg(egg);
        eggs.splice(i, 1);
      }
    }

    // 드롭 아이템
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const drop = drops[i];
      drop.vy += 800 * dt;
      drop.y += drop.vy * dt;
      if (drop.y > GROUND_Y - 36) {
        drop.y = GROUND_Y - 36;
        drop.vy = 0;
      }
      if (rectHit(player, { x: drop.x - 16, y: drop.y - 16, w: 36, h: 36 })) {
        if (drop.kind === "skate") {
          player.skate = true;
          addPopup(player.x, player.y - 10, "스케이트보드 장착!", "#ffe27a");
        } else if (drop.kind === "fairy") {
          player.fairyTimer = 8;
          addPopup(player.x, player.y - 10, "덕순 요정 무적!", "#5be095");
        } else {
          vitality = VIT_MAX;
          score += 500;
          addPopup(player.x, player.y - 10, "체력 풀회복 +500!", "#ffe27a");
        }
        sfx.egg();
        drops.splice(i, 1);
        syncHud();
      }
    }

    // 적 이동 & 충돌
    for (let i = enemies.length - 1; i >= 0; i -= 1) {
      const enemy = enemies[i];
      enemy.t += dt;
      enemy.x += enemy.vx * dt;

      if (enemy.type === "snake") {
        enemy.y = enemy.baseY - Math.abs(Math.sin(enemy.t * (3.4 + stageIdx * 0.2))) * 48;
      } else if (enemy.type === "bat" || enemy.type === "firebat") {
        enemy.y = enemy.baseY + Math.sin(enemy.t * 4.4) * 34;
        if (enemy.type === "firebat" && !enemy.shot && enemy.x - player.x < 240 && enemy.x > player.x) {
          enemy.shot = true;
          bullets.push({ x: enemy.x + 10, y: enemy.y + 24, vx: -60, vy: 220, r: 8 });
        }
      } else if (enemy.type === "rock") {
        enemy.y = enemy.baseY - Math.abs(Math.sin(enemy.t * 5.2)) * 42;
      } else if (enemy.type === "fire") {
        const flare = (Math.sin(enemy.t * 3.8) + 1) * 0.5;
        enemy.h = 34 + flare * 38;
        enemy.y = GROUND_Y - enemy.h;
      }

      if (enemy.x < cameraX - 120) {
        enemies.splice(i, 1);
        continue;
      }

      // 도끼 명중 (불기둥·통나무는 통하지 않음)
      if (!enemy.indestructible) {
        let hitByAxe = false;
        for (let j = axes.length - 1; j >= 0; j -= 1) {
          if (rectHit({ x: axes[j].x - 16, y: axes[j].y - 16, w: 32, h: 32 }, enemy)) {
            axes.splice(j, 1);
            hitByAxe = true;
            break;
          }
        }
        if (hitByAxe) {
          enemy.hp = (enemy.hp || 1) - 1;
          sfx.bossHit();
          if (enemy.hp <= 0) {
            score += 220;
            addBurst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#ffe27a", 10);
            addPopup(enemy.x, enemy.y, "+220");
            enemies.splice(i, 1);
          } else {
            enemy.x += 22;
            addBurst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#ff9f1a", 6);
            addPopup(enemy.x, enemy.y, "딱! (1방 더!)", "#ff9f1a");
          }
          syncHud();
          continue;
        }
      }

      // 플레이어 충돌
      if (rectHit({ x: player.x + 8, y: player.y + 8, w: player.w - 16, h: player.h - 12 }, enemy)) {
        if (player.fairyTimer > 0 && !enemy.indestructible) {
          score += 250;
          sfx.bossHit();
          addBurst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#5be095", 10);
          addPopup(enemy.x, enemy.y, "요정 격파 +250", "#5be095");
          enemies.splice(i, 1);
          syncHud();
        } else if (enemy.type === "log") {
          if (player.stumbleTimer <= 0 && player.invulnTimer <= 0) {
            player.stumbleTimer = 0.7;
            vitality = Math.max(1, vitality - 2);
            sfx.hit();
            addPopup(player.x, player.y - 10, "통나무 걸림!", "#ff9b6a");
            syncHud();
          }
        } else {
          hurtPlayer(false);
          if (!enemy.indestructible) enemies.splice(i, 1);
        }
      }
    }

    // 보스전
    if (phase === "boss" && boss) {
      const currentBoss = boss;
      currentBoss.t += dt;
      currentBoss.hitFlash = Math.max(0, currentBoss.hitFlash - dt);
      currentBoss.y =
        GROUND_Y - currentBoss.h - 10 + Math.sin(currentBoss.t * (2.2 + stageIdx * 0.22)) * (22 + stageIdx * 2);

      currentBoss.shootTimer -= dt;
      if (currentBoss.shootTimer <= 0) {
        currentBoss.shootTimer = stage.shootCd;
        const count = stage.bulletCount;
        for (let b = 0; b < count; b += 1) {
          const vyOffset = count === 1 ? 0 : (b - (count - 1) / 2) * 85;
          bullets.push({
            x: currentBoss.x + 12,
            y: currentBoss.y + currentBoss.h * 0.5 + (Math.random() < 0.35 ? -36 : 16),
            vx: -stage.bulletSpeed,
            vy: vyOffset,
            r: 11,
          });
        }
      }

      // 도끼 → 보스
      for (let j = axes.length - 1; j >= 0; j -= 1) {
        const axe = axes[j];
        if (rectHit({ x: axe.x - 18, y: axe.y - 18, w: 36, h: 36 }, currentBoss)) {
          axes.splice(j, 1);
          currentBoss.hp -= 1;
          currentBoss.hitFlash = 0.14;
          score += 150;
          sfx.bossHit();
          addBurst(axe.x, axe.y, "#ffe27a", 8);
          syncHud();
          if (currentBoss.hp <= 0) {
            triggerStageClear();
            return;
          }
        }
      }

      // 보스 탄 → 플레이어
      resolveBulletHits(bullets, dt, true);
    }

    // 일반 구간: 화염박쥐가 떨어뜨린 불탄 처리
    if (phase === "playing") {
      resolveBulletHits(bullets, dt, false);
    }

    // 파티클 & 팝업
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 450 * dt;
      particle.life -= dt;
      if (particle.life <= 0) particles.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const popup = popups[i];
      popup.y -= 38 * dt;
      popup.life -= dt;
      if (popup.life <= 0) popups.splice(i, 1);
    }

    // 화면 밖으로 지나간 오브젝트 정리 (장시간 플레이 시 메모리 누수 방지)
    const behind = cameraX - 260;
    if (fruits.length > 40) fruits = fruits.filter((fruit) => fruit.x > behind);
    if (eggs.length > 24) eggs = eggs.filter((egg) => egg.x + egg.w > behind);
    if (pits.length > 16) pits = pits.filter((pit) => pit.x + pit.w > behind);
    if (drops.length > 16) drops = drops.filter((drop) => drop.x > behind);
  }

  /* ---------- 그리기 ---------- */
  function draw(): void {
    const c = canvasCtx;
    if (!c) return;
    const stage = STAGES[stageIdx];

    c.textAlign = "center";
    c.textBaseline = "middle";
    c.globalAlpha = 1;
    c.filter = "none";

    const sky = c.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, stage.sky1);
    sky.addColorStop(1, stage.sky2);
    c.fillStyle = sky;
    c.fillRect(0, 0, VIEW_W, VIEW_H);

    // 구름
    c.fillStyle = "rgba(255,255,255,0.14)";
    const cloudShift = -(cameraX * 0.12) % 320;
    for (let x = cloudShift - 320; x < VIEW_W + 320; x += 320) {
      c.beginPath();
      c.arc(x + 80, 75, 24, 0, Math.PI * 2);
      c.arc(x + 106, 70, 30, 0, Math.PI * 2);
      c.arc(x + 134, 78, 22, 0, Math.PI * 2);
      c.fill();
    }

    // 원경 산맥
    c.fillStyle = stage.hill;
    const hillShift = -(cameraX * 0.25) % 300;
    for (let x = hillShift - 300; x < VIEW_W + 300; x += 300) {
      c.beginPath();
      c.moveTo(x, GROUND_Y);
      c.quadraticCurveTo(x + 150, GROUND_Y - 145, x + 300, GROUND_Y);
      c.fill();
    }

    // 중경 수풀
    c.fillStyle = stage.bush;
    const bushShift = -(cameraX * 0.48) % 160;
    for (let x = bushShift - 160; x < VIEW_W + 160; x += 160) {
      c.beginPath();
      c.arc(x + 40, GROUND_Y, 34, Math.PI, 0);
      c.arc(x + 90, GROUND_Y, 26, Math.PI, 0);
      c.fill();
    }

    // 바닥
    c.fillStyle = stage.dirt;
    c.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
    c.fillStyle = stage.ground;
    c.fillRect(0, GROUND_Y, VIEW_W, 16);
    c.fillStyle = "rgba(255,255,255,0.1)";
    const tileShift = -(cameraX) % 48;
    for (let x = tileShift - 48; x < VIEW_W + 48; x += 48) {
      c.fillRect(x, GROUND_Y + 22, 22, 8);
    }

    for (const pit of pits) {
      const sx = pit.x - cameraX;
      if (sx + pit.w < 0 || sx > VIEW_W) continue;
      c.fillStyle = "#080206";
      c.fillRect(sx, GROUND_Y, pit.w, VIEW_H - GROUND_Y);
    }

    for (const fruit of fruits) {
      const sx = fruit.x - cameraX;
      if (sx < -30 || sx > VIEW_W + 30) continue;
      drawFruitSprite(c, fruit, sx, fruit.y);
    }

    for (const egg of eggs) {
      const sx = egg.x - cameraX;
      if (sx < -40 || sx > VIEW_W + 40) continue;
      c.fillStyle = "#ffe27a";
      c.beginPath();
      c.ellipse(sx + 17, egg.y + 21, 15, 19, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#b68421";
      c.lineWidth = 2.5;
      c.stroke();
      c.fillStyle = "#ff9f1a";
      c.beginPath();
      c.arc(sx + 13, egg.y + 15, 3.5, 0, Math.PI * 2);
      c.arc(sx + 21, egg.y + 24, 2.5, 0, Math.PI * 2);
      c.fill();
    }

    for (const drop of drops) {
      const sx = drop.x - cameraX;
      if (drop.kind === "skate") {
        c.fillStyle = "#ff5d6c";
        c.fillRect(sx, drop.y + 16, 30, 6);
        c.fillStyle = "#ffe27a";
        c.beginPath();
        c.arc(sx + 7, drop.y + 25, 4, 0, Math.PI * 2);
        c.arc(sx + 23, drop.y + 25, 4, 0, Math.PI * 2);
        c.fill();
      } else if (drop.kind === "fairy") {
        drawSpriteKeepRatio(c, images.ducksoon, sx - 2, drop.y - 4, 34, 34);
      } else {
        c.fillStyle = "#d9534f";
        c.beginPath();
        c.ellipse(sx + 14, drop.y + 14, 14, 10, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#fff7e6";
        c.fillRect(sx + 24, drop.y + 11, 8, 6);
      }
    }

    for (const enemy of enemies) {
      const sx = enemy.x - cameraX;
      if (sx < -50 || sx > VIEW_W + 50) continue;
      drawEnemySprite(c, enemy, sx);
    }

    // 보스 (누끼 PNG 비율 유지)
    if (phase === "boss" && boss) {
      const currentBoss = boss;
      const sx = currentBoss.x - cameraX;
      c.save();
      if (currentBoss.hitFlash > 0) c.filter = "brightness(2.3)";
      drawSpriteKeepRatio(c, images[currentBoss.imgKey], sx, currentBoss.y, currentBoss.w, currentBoss.h);
      c.restore();

      const barWidth = 240;
      const barX = VIEW_W / 2 - barWidth / 2;
      const barY = 16;
      c.fillStyle = "rgba(0,0,0,0.68)";
      c.fillRect(barX - 4, barY - 4, barWidth + 8, 22);
      c.fillStyle = "#ff4757";
      c.fillRect(barX, barY, barWidth * Math.max(0, currentBoss.hp / currentBoss.maxHp), 14);
      c.strokeStyle = "#f6c445";
      c.lineWidth = 1.5;
      c.strokeRect(barX, barY, barWidth, 14);
      c.fillStyle = "#fff";
      c.font = "bold 11px Pretendard, Malgun Gothic, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(`${currentBoss.name} (${currentBoss.hp}/${currentBoss.maxHp})`, VIEW_W / 2, barY + 7);
    }

    for (const bullet of bullets) {
      const sx = bullet.x - cameraX;
      c.fillStyle = "#ff4757";
      c.beginPath();
      c.arc(sx, bullet.y, bullet.r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffe27a";
      c.beginPath();
      c.arc(sx - 3, bullet.y - 3, bullet.r * 0.45, 0, Math.PI * 2);
      c.fill();
    }

    for (const axe of axes) {
      drawAxeSprite(c, axe, axe.x - cameraX);
    }

    // 덕지 (누끼 PNG 비율 유지 + 달리기 기울기)
    const px = player.x - cameraX;
    const blink = player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0;
    if (!blink) {
      c.save();
      if (player.fairyTimer > 0) {
        c.shadowColor = "#5be095";
        c.shadowBlur = 18;
      }
      const bob = player.onGround ? Math.sin(player.runFrame) * 3 : 0;
      const tilt = player.onGround ? Math.sin(player.runFrame) * 0.06 : -0.1;
      const drawn = drawSpriteKeepRatio(c, images.duckji, px, player.y + bob, player.w, player.h, false, tilt);
      if (!drawn) {
        c.fillStyle = "#ffe27a";
        c.fillRect(px, player.y, player.w, player.h);
      }
      if (player.skate) {
        c.fillStyle = "#ff5d6c";
        c.fillRect(px + 4, player.y + player.h - 4, player.w - 8, 6);
        c.fillStyle = "#ffe27a";
        c.beginPath();
        c.arc(px + 12, player.y + player.h + 4, 4.5, 0, Math.PI * 2);
        c.arc(px + player.w - 12, player.y + player.h + 4, 4.5, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    // 덕순 요정 오라
    if (player.fairyTimer > 0) {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const fx = px + player.w / 2 + Math.cos(now * 0.008) * 36;
      const fy = player.y + 8 + Math.sin(now * 0.008) * 18;
      drawSpriteKeepRatio(c, images.ducksoon, fx - 16, fy - 16, 32, 32);
    }

    // 파티클 & 팝업
    for (const particle of particles) {
      c.fillStyle = particle.color;
      c.globalAlpha = Math.max(0, particle.life * 1.5);
      c.fillRect(particle.x - cameraX, particle.y, 5, 5);
    }
    c.globalAlpha = 1;
    c.font = "bold 15px Jua, Pretendard, Malgun Gothic, sans-serif";
    c.textAlign = "center";
    for (const popup of popups) {
      c.fillStyle = popup.color;
      c.globalAlpha = Math.min(1, popup.life * 1.4);
      c.fillText(popup.text, popup.x - cameraX, popup.y);
    }
    c.globalAlpha = 1;

    // 진행도 바
    if (phase === "playing") {
      const pct = Math.min(1, distance / STAGE_GOAL);
      c.fillStyle = "rgba(0,0,0,0.55)";
      c.fillRect(VIEW_W - 180, 14, 164, 15);
      c.fillStyle = "#f6c445";
      c.fillRect(VIEW_W - 178, 16, 160 * pct, 11);
      c.fillStyle = "#fff";
      c.font = "bold 10px Pretendard, Malgun Gothic, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(
        `${stageIdx + 1}/${STAGES.length}길 · 보스까지 ${Math.max(0, STAGE_GOAL - distance)}m`,
        VIEW_W - 98,
        22,
      );
    }
  }

  /* ---------- 프레임 루프 ---------- */
  function tick(timestamp: number): void {
    if (disposed) return;
    if (!lastTs) lastTs = timestamp;
    const dt = Math.min(0.05, (timestamp - lastTs) / 1000);
    lastTs = timestamp;
    update(dt);
    draw();
    rafId = window.requestAnimationFrame(tick);
  }

  /* ---------- 입력 ---------- */
  function handleKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }
    if (phase !== "playing" && phase !== "boss") return;
    if (paused) return;

    switch (event.code) {
      case "Space":
      case "ArrowUp":
      case "KeyW":
        event.preventDefault();
        if (!event.repeat) doJump();
        break;
      case "KeyZ":
      case "Enter":
      case "KeyJ":
        event.preventDefault();
        doAttack();
        break;
      case "ArrowLeft":
      case "KeyA":
        event.preventDefault();
        keys.left = true;
        break;
      case "ArrowRight":
      case "KeyD":
        event.preventDefault();
        keys.right = true;
        break;
      default:
        break;
    }
  }

  function handleKeyUp(event: KeyboardEvent): void {
    if (event.code === "ArrowLeft" || event.code === "KeyA") keys.left = false;
    if (event.code === "ArrowRight" || event.code === "KeyD") keys.right = false;
  }

  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);

  onOverlay({ type: "title" });
  syncHud();
  rafId = window.requestAnimationFrame(tick);

  return {
    start: startGame,
    nextStage,
    jump: doJump,
    attack: doAttack,
    setMoveKey: (dir, pressed) => {
      keys[dir] = pressed;
    },
    setAutoRun: (value) => {
      autoRun = value;
    },
    setSound: (value) => {
      soundOn = value;
      if (!soundOn) stopBgm();
      else if (phase === "playing" || phase === "boss") startBgm();
    },
    setPaused: (value) => {
      paused = value;
    },
    dispose: () => {
      disposed = true;
      stopBgm();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = null;
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      if (audioCtx) {
        void audioCtx.close().catch(() => undefined);
        audioCtx = null;
      }
    },
  };
}

/* =============================== 게임 방법 =============================== */

type GuideTab = { label: string; body: ReactNode };

const GUIDE_TABS: GuideTab[] = [
  {
    label: "1. 조작법",
    body: (
      <>
        <div className="wdj-guide-item">
          <div className="wdj-guide-ico">🏃</div>
          <div>
            <strong>기본은 간편 오토런!</strong>
            덕지가 앞으로 달립니다. 폰에서는 왼쪽 <b>[점프]</b>, 오른쪽 <b>[도끼 던지기]</b> 엄지 두 개만
            누르세요.
          </div>
        </div>
        <div className="wdj-guide-item">
          <div className="wdj-guide-ico">⬆️</div>
          <div>
            <strong>2단 점프 &amp; 클래식 패드</strong>
            공중에서 한 번 더 누르면 2단 점프! 상단 <b>[🎮 오토런]</b> 버튼으로 ◀ ▶ 방향키 패드로 바꿀 수
            있어요.
          </div>
        </div>
        <div className="wdj-guide-item">
          <div className="wdj-guide-ico">🍎</div>
          <div>
            <strong>체력 게이지 유지</strong>
            달리는 동안 체력이 줄어듭니다. 과일을 먹어 채우고, 체력이 0이 되거나 적/낭떠러지에 당하면 하트
            1개가 줄어요.
          </div>
        </div>
      </>
    ),
  },
  {
    label: "2. 알 & 아이템",
    body: (
      <>
        <div className="wdj-guide-item">
          <div className="wdj-guide-ico">🥚</div>
          <div>
            <strong>황금알을 깨세요!</strong>
            도끼로 맞추거나 점프로 밟으면 알이 깨지며 강력한 보상이 나옵니다.
          </div>
        </div>
        <div className="wdj-guide-item">
          <div className="wdj-guide-ico">🛹</div>
          <div>
            <strong>스케이트보드</strong>
            이동 속도가 빨라지고, 적이나 장애물에 1번 부딪혀도 보드만 깨지고 덕지는 무사해요!
          </div>
        </div>
        <div className="wdj-guide-item">
          <div className="wdj-guide-ico">🧚</div>
          <div>
            <strong>덕순 요정 (무적 모드)</strong>
            8초 동안 덕순 요정이 맴돌며 닿는 적을 모두 날려버립니다!
          </div>
        </div>
        <div className="wdj-guide-item">
          <div className="wdj-guide-ico">🍖</div>
          <div>
            <strong>황금 고기</strong>
            체력을 한 번에 전부 채우고 +500점을 줍니다.
          </div>
        </div>
      </>
    ),
  },
  {
    label: "3. 8길 보스 & 팁",
    body: (
      <>
        <div className="wdj-guide-item">
          <div className="wdj-guide-ico">🔥</div>
          <div>
            <strong>뒤로 갈수록 늘어나는 함정 &amp; 잔챙이!</strong>
            속도는 쾌적하게 유지되지만, 2길부터 <b>불기둥 함정</b>, 3길부터 <b>굴러오는 바위</b>, 5길부터{" "}
            <b>2방 맷집 갑충</b>과 <b>화염탄</b>이 등장해 점점 어려워집니다!
          </div>
        </div>
        <div className="wdj-guide-item">
          <div className="wdj-guide-ico">👹</div>
          <div>
            <strong>여덟 길 수문장 순서</strong>
            1길 블레이즈 → 2길 사이렌 → 3길 크라켄 → 4길 피터 → 5길 아크 → 6길 녹스 → 7길 그리모 → 8길
            클로우!
          </div>
        </div>
        <div className="wdj-guide-item">
          <div className="wdj-guide-ico">🪵</div>
          <div>
            <strong>통나무 주의</strong>
            통나무는 도끼로 안 부서지니 꼭 점프로 넘어가세요.
          </div>
        </div>
      </>
    ),
  },
];

const INITIAL_HUD: WonderDuckjiHud = {
  score: 0,
  bestScore: 0,
  bestStage: 1,
  plays: 0,
  hearts: MAX_HEARTS,
  maxHearts: MAX_HEARTS,
  vitality: VIT_MAX,
  vitalityMax: VIT_MAX,
  stageName: STAGES[0].name,
  bossPreviewKey: "blaze",
  skate: false,
  fairySeconds: 0,
};

/* =============================== 컴포넌트 =============================== */

export default function WonderDuckjiGame({
  imgBasePath = "/games/wonder-duckji/assets",
  onScoreSubmit,
  className,
}: WonderDuckjiGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<EngineHandle | null>(null);

  // onScoreSubmit 은 props 로 바뀔 수 있으므로 ref 로 최신값을 엔진에 전달
  const submitRef = useRef<WonderDuckjiGameProps["onScoreSubmit"]>(onScoreSubmit);
  useEffect(() => {
    submitRef.current = onScoreSubmit;
  }, [onScoreSubmit]);

  const [hud, setHud] = useState<WonderDuckjiHud>(INITIAL_HUD);
  const [overlay, setOverlay] = useState<WonderDuckjiOverlay | null>({ type: "title" });
  const [autoRun, setAutoRun] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState(0);

  const guideTitleId = useId();

  /* 엔진 생성 / 정리 (StrictMode 이중 마운트 포함) */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const engine = createEngine({
      canvas,
      imgBasePath,
      onHud: setHud,
      onOverlay: setOverlay,
      onRunEnd: (score, stage) => submitRef.current?.(score, stage),
    });
    engineRef.current = engine;
    engine.setAutoRun(true);
    engine.setSound(true);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [imgBasePath]);

  const basePath = imgBasePath.replace(/\/+$/, "");
  const assetUrl = (key: WonderDuckjiImageKey): string => `${basePath}/${IMAGE_FILE[key]}`;

  /* ---------- 버튼 동작 ---------- */
  const openGuide = (tab = 0): void => {
    setGuideTab(tab);
    setGuideOpen(true);
    engineRef.current?.setPaused(true);
  };

  const closeGuide = (): void => {
    setGuideOpen(false);
    engineRef.current?.setPaused(false);
  };

  const toggleMode = (): void => {
    const next = !autoRun;
    setAutoRun(next);
    engineRef.current?.setAutoRun(next);
    if (next) {
      engineRef.current?.setMoveKey("left", false);
      engineRef.current?.setMoveKey("right", false);
    }
  };

  const toggleSound = (): void => {
    const next = !soundOn;
    setSoundOn(next);
    engineRef.current?.setSound(next);
  };

  const handlePrimary = (): void => {
    const engine = engineRef.current;
    if (!engine) return;
    if (overlay?.type === "clear") engine.nextStage();
    else engine.start();
  };

  const holdHandlers = (onDown: () => void, onUp?: () => void) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      onDown();
    },
    onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      onUp?.();
    },
    onPointerCancel: () => {
      onUp?.();
    },
    onPointerLeave: () => {
      onUp?.();
    },
  });

  /* ---------- HUD 파생값 ---------- */
  const vitalityInt = Math.ceil(hud.vitality);
  const heartsText =
    "❤️".repeat(Math.max(0, hud.hearts)) + "🖤".repeat(Math.max(0, hud.maxHearts - hud.hearts));

  const overlayTitle =
    overlay?.type === "gameover"
      ? "게임 오버!"
      : overlay?.type === "clear"
        ? `${overlay.bossName} 격파! 클리어!`
        : overlay?.type === "final"
          ? "🎉 8길 완전 정복! 클로우 격파!"
          : "원더 덕지: 여덟 황금알 대모험";

  const overlayDesc =
    overlay?.type === "gameover" ? (
      <>
        최종 점수 <b>{formatNumber(overlay.score)}점</b> ({overlay.stageName})
        <br />
        한 번 더 달려 여덟 황금알을 구출해 볼까요?
      </>
    ) : overlay?.type === "clear" ? (
      <>
        현재 점수 <b>{formatNumber(overlay.score)}점</b>!
        <br />
        다음 관문은 <b>{overlay.nextStageName}</b> (난이도 상승!)
      </>
    ) : overlay?.type === "final" ? (
      <>
        여덟 황금알을 모두 구출했습니다!
        <br />
        최종 점수 <b>{formatNumber(overlay.score)}점</b>
      </>
    ) : (
      <>
        여덟 길 수문장을 돌파하는 횡스크롤 아케이드 액션!
        <br />
        과일로 체력을 지키고, 황금알을 깨서 스케이트보드와 덕순 요정을 얻으세요.
      </>
    );

  const primaryLabel =
    overlay?.type === "clear"
      ? "다음 길로 ▶"
      : overlay?.type === "gameover"
        ? "다시 도전!"
        : overlay?.type === "final"
          ? "처음부터 다시!"
          : "모험 시작!";

  /* ---------- 렌더 ---------- */
  return (
    <div className={className ? `wdj-root ${className}` : "wdj-root"}>
      <header className="wdj-top-bar">
        <div className="wdj-brand">
          <img className="wdj-brand-badge" src={assetUrl("duckji")} alt="덕지" draggable={false} />
          <div className="wdj-brand-text">
            <div className="wdj-brand-title">원더 덕지 : 여덟 황금알 대모험</div>
            <div className="wdj-brand-sub">{hud.stageName}</div>
          </div>
        </div>
        <div className="wdj-top-actions">
          <button
            type="button"
            className="wdj-chip-btn"
            onClick={toggleMode}
            title="조작 방식 전환 (오토런 ↔ 클래식)"
            aria-label={autoRun ? "현재 오토런 — 클래식으로 전환" : "현재 클래식 — 오토런으로 전환"}
          >
            {autoRun ? "🎮 오토런" : "🕹️ 클래식"}
          </button>
          <button type="button" className="wdj-chip-btn" onClick={() => openGuide(0)}>
            📖 게임방법
          </button>
          <button
            type="button"
            className="wdj-chip-btn wdj-icon-only"
            onClick={toggleSound}
            title="BGM/효과음 켜기/끄기"
            aria-pressed={soundOn}
            aria-label={soundOn ? "BGM과 효과음 끄기" : "BGM과 효과음 켜기"}
          >
            {soundOn ? "🔊" : "🔇"}
          </button>
        </div>
      </header>

      <div className="wdj-hud-strip">
        <div className="wdj-hud-left">
          <div className="wdj-hearts" aria-label={`남은 하트 ${hud.hearts}개`}>
            {heartsText}
          </div>
          <div className="wdj-vit-wrap">
            <span className="wdj-vit-label">체력</span>
            <div
              className="wdj-vit-bar"
              role="progressbar"
              aria-label="체력"
              aria-valuemin={0}
              aria-valuemax={hud.vitalityMax}
              aria-valuenow={Math.min(vitalityInt, hud.vitalityMax)}
            >
              {Array.from({ length: hud.vitalityMax }, (_, index) => {
                const on = index < vitalityInt;
                const low = vitalityInt <= 4;
                const segClass = on ? (low ? "wdj-vit-seg wdj-low" : "wdj-vit-seg wdj-on") : "wdj-vit-seg";
                return <span key={index} className={segClass} />;
              })}
            </div>
          </div>
        </div>
        <div className="wdj-hud-right">
          <div className="wdj-hud-pill">
            점수 <strong>{formatNumber(hud.score)}</strong>
          </div>
          <div className="wdj-hud-pill">
            최고 <strong>{formatNumber(hud.bestScore)}</strong>
          </div>
        </div>
      </div>

      <div className="wdj-stage-box" role="region" aria-label="원더 덕지 게임 무대">
        <canvas
          ref={canvasRef}
          className="wdj-canvas"
          width={VIEW_W}
          height={VIEW_H}
          role="img"
          aria-label="원더 덕지 게임 화면"
        />

        {hud.skate || hud.fairySeconds > 0 ? (
          <div className="wdj-buff-badges">
            {hud.skate ? <span className="wdj-buff-pill">🛹 스케이트보드 (방어 1회)</span> : null}
            {hud.fairySeconds > 0 ? (
              <span className="wdj-buff-pill">🧚 덕순 요정 무적 {hud.fairySeconds}초</span>
            ) : null}
          </div>
        ) : null}

        {overlay ? (
          <div className="wdj-overlay" role="dialog" aria-modal="true" aria-label={overlayTitle}>
            <div className="wdj-panel">
              <div className="wdj-panel-heroes">
                <img src={assetUrl("duckji")} alt="덕지" draggable={false} />
                <img src={assetUrl("ducksoon")} alt="덕순" draggable={false} />
                <img src={assetUrl(hud.bossPreviewKey)} alt="수문장" draggable={false} />
              </div>
              <h1>{overlayTitle}</h1>
              <p>{overlayDesc}</p>
              <div className="wdj-stat-row">
                <div className="wdj-stat-box">
                  <small>최고 점수</small>
                  <strong>{formatNumber(hud.bestScore)}</strong>
                </div>
                <div className="wdj-stat-box">
                  <small>최고 길</small>
                  <strong>{hud.bestStage}길</strong>
                </div>
                <div className="wdj-stat-box">
                  <small>도전 횟수</small>
                  <strong>{formatNumber(hud.plays)}</strong>
                </div>
              </div>
              <div className="wdj-btn-row">
                <button type="button" className="wdj-secondary-btn" onClick={() => openGuide(0)}>
                  게임방법
                </button>
                <button type="button" className="wdj-primary-btn" onClick={handlePrimary}>
                  {primaryLabel}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <section className={autoRun ? "wdj-controls" : "wdj-controls wdj-classic"}>
        {autoRun ? null : (
          <>
            <button
              type="button"
              className="wdj-ctrl-btn"
              aria-label="뒤로"
              {...holdHandlers(
                () => engineRef.current?.setMoveKey("left", true),
                () => engineRef.current?.setMoveKey("left", false),
              )}
            >
              <span className="wdj-ctrl-main">◀</span>
              <span className="wdj-ctrl-sub">뒤로</span>
            </button>
            <button
              type="button"
              className="wdj-ctrl-btn"
              aria-label="앞으로"
              {...holdHandlers(
                () => engineRef.current?.setMoveKey("right", true),
                () => engineRef.current?.setMoveKey("right", false),
              )}
            >
              <span className="wdj-ctrl-main">▶</span>
              <span className="wdj-ctrl-sub">앞으로</span>
            </button>
          </>
        )}
        <button
          type="button"
          className="wdj-ctrl-btn wdj-jump-btn"
          aria-label="점프"
          {...holdHandlers(() => engineRef.current?.jump())}
        >
          <span className="wdj-ctrl-main">⬆️ 점프</span>
          <span className="wdj-ctrl-sub">2단 점프 가능 (Space / ↑)</span>
        </button>
        <button
          type="button"
          className="wdj-ctrl-btn wdj-atk-btn"
          aria-label="도끼 던지기"
          {...holdHandlers(() => engineRef.current?.attack())}
        >
          <span className="wdj-ctrl-main">🪓 도끼 던지기</span>
          <span className="wdj-ctrl-sub">적 · 황금알 격파 (Z / Enter)</span>
        </button>
      </section>

      {guideOpen ? (
        <div
          className="wdj-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby={guideTitleId}
          onClick={closeGuide}
        >
          <div className="wdj-modal-card" onClick={(event) => event.stopPropagation()}>
            <div className="wdj-modal-head">
              <h2 id={guideTitleId}>📖 원더 덕지 게임 방법</h2>
              <button type="button" className="wdj-chip-btn" onClick={closeGuide}>
                닫기 ✕
              </button>
            </div>
            <div className="wdj-tabs-nav" role="tablist" aria-label="게임 방법 항목">
              {GUIDE_TABS.map((tab, index) => (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={guideTab === index}
                  className={guideTab === index ? "wdj-tab-btn wdj-active" : "wdj-tab-btn"}
                  onClick={() => setGuideTab(index)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="wdj-modal-body" role="tabpanel">
              {GUIDE_TABS[guideTab].body}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
