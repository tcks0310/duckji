"use client";

/* =============================================================================
 * 덕지 악당 팡팡 — 30초 콤보 어택
 * duckji.com (Next.js App Router) 이식용 React + TypeScript 컴포넌트
 *
 * 원본: pang-duckji/index.html (바닐라 JS 단일 파일 · 30초 콤보 어택)
 *   · 3×3 황금 구멍 보드 / onPointerDown 즉시 타격 / 망치 스윙 · 팝업 · 화면 흔들림
 *   · 일반 악당 +100, 보스 +300~350, 덕지·덕순 함정 -200 + 콤보 초기화
 *   · 콤보 배율 ×1.0 ~ ×3.0 / 10콤보마다 4초 피버(점수 2배 + 2초 보너스)
 *   · 8비트 Web Audio BGM · 효과음 / localStorage 최고 기록 / 게임방법 모달 / 사운드 토글
 *
 * 이 파일 하나로 게임이 완결됩니다. (스타일은 PangDuckjiGame.css)
 * 배치 경로·props·에셋 경로는 같은 패키지의 README.md 를 참고하세요.
 * ========================================================================== */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";

import "./PangDuckjiGame.css";

/* =============================== 공개 타입 =============================== */

/** 한 판이 끝났을 때(`onGameEnd`) 전달되는 결과. */
export type PangDuckjiResult = {
  /** 그 판 최종 점수 (0 이상) */
  score: number;
  /** 그 판 최고 연속 콤보 */
  maxCombo: number;
  /** 등급 문구 — 예: "S+ 대길의 전설" */
  grade: string;
};

export type PangDuckjiGameProps = {
  /**
   * 캐릭터 PNG 가 놓인 기본 경로.
   * 기본값: "/games/pang-duckji/assets"  →  public/games/pang-duckji/assets/ 에 파일을 두세요.
   * 끝의 "/" 는 있어도 없어도 됩니다. (CDN 절대 주소도 가능)
   */
  assetBasePath?: string;
  /** 30초가 끝나 한 판이 종료될 때 1회 호출됩니다. (점수·콤보·등급) */
  onGameEnd?: (result: PangDuckjiResult) => void;
  /** 바깥 레이아웃용 클래스 (여백/높이 조정 등) */
  className?: string;
};

/** assets/ 의 캐릭터 이미지 키 (11장 전부 — 다크 디워르는 보스로 사용) */
export type PangDuckjiImageKey =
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

/* =============================== 내부 타입 =============================== */

/** HUD 렌더링에 필요한 값 묶음 (엔진 → React) */
type PangDuckjiHud = {
  score: number;
  best: number;
  bestCombo: number;
  plays: number;
  combo: number;
  /** 콤보 배율 1.0 / 1.5 / 2.0 / 3.0 */
  multiplier: number;
  /** 피버 남은 시간(초, 0.1 단위) */
  feverLeft: number;
  /** 남은 시간(초, 0.1 단위) */
  timeLeft: number;
  /** 남은 시간 7초 이하 — 타이머 카드 점멸 */
  urgent: boolean;
};

type OverlayState =
  | { type: "title" }
  | {
      type: "result";
      score: number;
      maxCombo: number;
      grade: string;
      isNewBest: boolean;
    };

type MobKind = "mob" | "boss" | "ally";

type Mob = {
  kind: MobKind;
  name: string;
  img: PangDuckjiImageKey;
  /** 획득 점수 (함정은 음수) */
  pts: number;
};

type HoleState = {
  el: HTMLDivElement;
  img: HTMLImageElement;
  tag: HTMLSpanElement;
  active: boolean;
  whacked: boolean;
  mob: Mob | null;
  /** 이 게임 시각(초)을 지나면 내려간다 */
  hideAt: number;
};

type EngineOptions = {
  root: HTMLDivElement;
  board: HTMLElement;
  holeEls: HTMLDivElement[];
  assetBasePath: string;
  onHud: (hud: PangDuckjiHud) => void;
  onOverlay: (overlay: OverlayState | null) => void;
  onEnd: (result: PangDuckjiResult) => void;
};

type EngineHandle = {
  start: () => void;
  whack: (index: number) => void;
  setSound: (on: boolean) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
};

/* =============================== 상수 =============================== */

const HOLE_COUNT = 9;

/** 한 판 길이(초) */
const GAME_SECONDS = 30;
/** 피버 발동 콤보 간격 */
const FEVER_EVERY = 10;
/** 피버 지속(초) */
const FEVER_SECONDS = 4;
/** 피버 발동 시 늘어나는 시간(초) */
const FEVER_TIME_BONUS = 2;
/** 피버 중 점수 배수 */
const FEVER_SCORE_MULTIPLIER = 2;

/** 남은 시간이 이 값 이하이면 타이머가 점멸한다 */
const URGENT_SECONDS = 7;

/** 등장 확률 — 일반 58% / 보스 22% / 덕지·덕순 함정 20% */
const SPAWN_RATE_MOB = 0.58;
const SPAWN_RATE_BOSS = 0.8;

const BGM_NOTES = [
  523, 659, 784, 1046, 880, 784, 659, 587, 523, 659, 784, 880, 988, 880, 784,
  659,
];
const BGM_INTERVAL_MS = 150;

const IMAGE_FILE: Record<PangDuckjiImageKey, string> = {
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
  dark_dewar: "dark_dewar.png",
};

/** 원본과 동일한 키 — 기존 기록을 그대로 이어받습니다. */
const STORAGE_KEYS = {
  best: "pang_duckji_best",
  bestCombo: "pang_duckji_best_combo",
  plays: "pang_duckji_plays",
} as const;

/** 원본 캐릭터 풀 — 점수·이름·이미지 동일 */
const MOBS: Mob[] = [
  { kind: "mob", name: "블레이즈", img: "blaze", pts: 100 },
  { kind: "mob", name: "사이렌", img: "siren", pts: 100 },
  { kind: "mob", name: "크라켄", img: "kraken", pts: 100 },
  { kind: "mob", name: "피터", img: "peter", pts: 100 },
  { kind: "mob", name: "아크", img: "arc", pts: 100 },
  { kind: "mob", name: "녹스", img: "nox", pts: 100 },
  { kind: "boss", name: "그리모", img: "grimo", pts: 300 },
  { kind: "boss", name: "클로우", img: "clow", pts: 300 },
  { kind: "boss", name: "디워르", img: "dark_dewar", pts: 350 },
  { kind: "ally", name: "덕지", img: "duckji", pts: -200 },
  { kind: "ally", name: "덕순", img: "ducksoon", pts: -200 },
];

const MOB_POOL = MOBS.filter((mob) => mob.kind === "mob");
const BOSS_POOL = MOBS.filter((mob) => mob.kind === "boss");
const ALLY_POOL = MOBS.filter((mob) => mob.kind === "ally");

const numberFormatter = new Intl.NumberFormat("ko-KR");
const formatNumber = (value: number): string => numberFormatter.format(value);

const nowMs = (): number =>
  typeof performance !== "undefined" ? performance.now() : Date.now();

/** 점수 → 등급 (원본 기준 그대로) */
export function pangDuckjiGrade(score: number): string {
  if (score >= 12000) return "S+ 대길의 전설";
  if (score >= 7500) return "S 천상 수호자";
  if (score >= 4000) return "A 백발백중";
  return "B 수련생";
}

/** 콤보 → 점수 배율 (원본 기준 그대로) */
const comboMultiplier = (combo: number): number => {
  if (combo >= 15) return 3;
  if (combo >= 10) return 2;
  if (combo >= 5) return 1.5;
  return 1;
};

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

function writeStoredInt(key: string, value: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    /* 사파리 프라이빗 모드 등 저장이 막힌 환경은 조용히 무시 */
  }
}

/* =============================== 게임 엔진 ===============================
 * 타이머(rAF 한 개)·스폰·타격 판정·사운드를 담당하는 팩토리.
 * React 는 구조와 HUD/오버레이만 그리고, 구멍 9개의 클래스·이미지·태그는
 * 엔진이 직접 갱신합니다(원본 HTML 과 같은 방식, 60fps 리렌더 없음).
 * ======================================================================= */

function createEngine({
  root,
  board,
  holeEls,
  assetBasePath,
  onHud,
  onOverlay,
  onEnd,
}: EngineOptions): EngineHandle {
  const base = assetBasePath.replace(/\/+$/, "");
  const assetUrl = (key: PangDuckjiImageKey): string =>
    `${base}/${IMAGE_FILE[key]}`;

  /* ---------- 저장된 기록 ---------- */
  let best = readStoredInt(STORAGE_KEYS.best, 0);
  let bestCombo = readStoredInt(STORAGE_KEYS.bestCombo, 0);
  let plays = readStoredInt(STORAGE_KEYS.plays, 0);

  /* ---------- 사운드 (8비트 Web Audio) ---------- */
  const AudioCtor: typeof AudioContext | undefined =
    typeof window === "undefined"
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext);

  let audioCtx: AudioContext | null = null;
  let soundOn = true;
  let bgmTimer: number | null = null;
  let bgmStep = 0;
  let disposed = false;
  const sfxTimers = new Set<number>();

  const later = (fn: () => void, ms: number): void => {
    if (typeof window === "undefined") return;
    const id = window.setTimeout(() => {
      sfxTimers.delete(id);
      if (!disposed) fn();
    }, ms);
    sfxTimers.add(id);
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
      if (slideTo)
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      /* 오디오가 막힌 환경(자동재생 정책 등)에서는 조용히 넘어감 */
    }
  }

  function startBgm(): void {
    stopBgm();
    if (!soundOn || !AudioCtor || disposed) return;
    bgmTimer = window.setInterval(() => {
      if (!soundOn || disposed || !running || paused) return;
      const note =
        BGM_NOTES[bgmStep % BGM_NOTES.length] * (feverLeft > 0 ? 1.12 : 1);
      playTone(note, 0.1, "triangle", 0.028);
      if (bgmStep % 2 === 0) playTone(note / 2, 0.14, "sine", 0.035);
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
    hit: (currentCombo: number) =>
      playTone(
        380 + Math.min(400, currentCombo * 22),
        0.09,
        "square",
        0.09,
        680,
      ),
    boss: () => {
      playTone(523, 0.08, "triangle", 0.1);
      later(() => playTone(880, 0.12, "triangle", 0.1), 50);
    },
    bad: () => playTone(170, 0.24, "sawtooth", 0.11, 70),
    fever: () =>
      [523, 659, 784, 1046].forEach((freq, i) =>
        later(() => playTone(freq, 0.11, "square", 0.08), i * 55),
      ),
    end: () =>
      [784, 659, 523, 1046].forEach((freq, i) =>
        later(() => playTone(freq, 0.16, "triangle", 0.09), i * 95),
      ),
  };

  /* ---------- 구멍 9개 ---------- */
  const holes: HoleState[] = [];
  for (const el of holeEls.slice(0, HOLE_COUNT)) {
    const img = el.querySelector<HTMLImageElement>(".pdg-mole img");
    const tag = el.querySelector<HTMLSpanElement>(".pdg-mole-tag");
    if (!img || !tag) continue;
    holes.push({
      el,
      img,
      tag,
      active: false,
      whacked: false,
      mob: null,
      hideAt: Number.POSITIVE_INFINITY,
    });
  }

  /* ---------- 게임 상태 ---------- */
  let running = false;
  let paused = false;
  let score = 0;
  let combo = 0;
  let maxRunCombo = 0;
  let timeLeft = GAME_SECONDS;
  let feverLeft = 0;
  /** 게임 시각(초) — 30초 타이머와 별개로 "언제 내려갈지"를 재는 데 쓴다 */
  let clock = 0;
  let spawnCooldown = 0;
  let rafId: number | null = null;
  let lastTs = 0;

  const popups: { el: HTMLDivElement; expireAt: number }[] = [];

  /* ---------- HUD 반영 (값이 바뀔 때만 React 로 전달) ---------- */
  let lastHudKey = "";

  function syncHud(force = false): void {
    const hud: PangDuckjiHud = {
      score,
      best,
      bestCombo,
      plays,
      combo,
      multiplier: comboMultiplier(combo),
      feverLeft: Math.max(0, Math.round(feverLeft * 10) / 10),
      timeLeft: Math.max(0, Math.round(timeLeft * 10) / 10),
      urgent: running && timeLeft <= URGENT_SECONDS,
    };
    const key = JSON.stringify(hud);
    if (!force && key === lastHudKey) return;
    lastHudKey = key;
    onHud(hud);
  }

  /* ---------- 화면 연출 ----------
   * 팝업 텍스트는 구멍이 아니라 보드에 붙입니다. 구멍은 overflow:hidden 이라
   * "앗! 덕순 (-200)" 같은 긴 문구가 잘리기 때문입니다. (0.56초 뒤 제거)
   */
  function showPop(
    el: HTMLDivElement,
    text: string,
    tone: "" | "pdg-bad" | "pdg-good" = "",
  ): void {
    const node = document.createElement("div");
    node.className = tone ? `pdg-pop-text ${tone}` : "pdg-pop-text";
    node.textContent = text;
    node.style.left = `${el.offsetLeft + el.offsetWidth / 2}px`;
    node.style.top = `${el.offsetTop + el.offsetHeight * 0.2}px`;
    board.appendChild(node);
    popups.push({ el: node, expireAt: nowMs() + 560 });
  }

  function clearPopups(): void {
    while (popups.length) {
      const entry = popups.pop();
      entry?.el.remove();
    }
  }

  function triggerShake(): void {
    root.classList.remove("pdg-shake");
    void root.offsetWidth;
    root.classList.add("pdg-shake");
  }

  /* ---------- 구멍 상태 ---------- */
  function renderMob(st: HoleState, mob: Mob): void {
    st.img.src = assetUrl(mob.img);
    st.img.alt = mob.name;
    if (mob.kind === "ally") {
      st.tag.textContent = `${mob.name} ✕`;
      st.tag.className = "pdg-mole-tag pdg-ally";
    } else if (mob.kind === "boss") {
      st.tag.textContent = `★ ${mob.name}`;
      st.tag.className = "pdg-mole-tag pdg-boss";
    } else {
      st.tag.textContent = mob.name;
      st.tag.className = "pdg-mole-tag";
    }
  }

  function hideHole(st: HoleState): void {
    st.active = false;
    st.whacked = false;
    st.mob = null;
    st.hideAt = Number.POSITIVE_INFINITY;
    st.el.classList.remove("pdg-up", "pdg-whacked");
  }

  /* ---------- 타격 ---------- */
  function whack(index: number): void {
    if (disposed) return;
    const st = holes[index];
    if (!st) return;

    /* 빈 구멍을 쳐도 망치는 휘두른다 (원본과 동일) */
    st.el.classList.remove("pdg-swing");
    void st.el.offsetWidth;
    st.el.classList.add("pdg-swing");

    if (!running || paused) return;
    if (!st.active || st.whacked) return;

    st.whacked = true;
    st.el.classList.add("pdg-whacked");

    const mob = st.mob;
    if (!mob) {
      st.hideAt = clock + 0.13;
      return;
    }

    if (mob.kind === "ally") {
      /* 덕지·덕순 함정 — 감점 + 콤보·피버 초기화 + 화면 흔들림 */
      score = Math.max(0, score + mob.pts);
      combo = 0;
      feverLeft = 0;
      sfx.bad();
      triggerShake();
      st.el.classList.add("pdg-bad-flash");
      later(() => st.el.classList.remove("pdg-bad-flash"), 220);
      showPop(st.el, `앗! ${mob.name} (${mob.pts})`, "pdg-bad");
    } else {
      combo += 1;
      if (combo > maxRunCombo) maxRunCombo = combo;
      const feverMul = feverLeft > 0 ? FEVER_SCORE_MULTIPLIER : 1;
      const gained = Math.round(mob.pts * comboMultiplier(combo) * feverMul);
      score += gained;

      if (mob.kind === "boss") sfx.boss();
      else sfx.hit(combo);

      st.el.classList.add("pdg-hit-flash");
      later(() => st.el.classList.remove("pdg-hit-flash"), 160);
      showPop(
        st.el,
        `+${formatNumber(gained)}`,
        mob.kind === "boss" ? "pdg-good" : "",
      );

      if (combo % FEVER_EVERY === 0) {
        feverLeft = FEVER_SECONDS;
        timeLeft += FEVER_TIME_BONUS;
        sfx.fever();
        showPop(st.el, "🔥 FEVER +2초!", "pdg-good");
      }
    }

    st.hideAt = clock + 0.13;
    syncHud();
  }

  /* ---------- 스폰 ---------- */
  function spawnOne(): void {
    const avail = holes.filter((st) => !st.active);
    if (!avail.length) return;
    const st = avail[Math.floor(Math.random() * avail.length)];
    if (!st) return;

    const roll = Math.random();
    const pool =
      roll < SPAWN_RATE_MOB
        ? MOB_POOL
        : roll < SPAWN_RATE_BOSS
          ? BOSS_POOL
          : ALLY_POOL;
    const mob = pool[Math.floor(Math.random() * pool.length)];
    if (!mob) return;

    st.mob = mob;
    st.active = true;
    st.whacked = false;
    renderMob(st, mob);
    st.el.classList.remove("pdg-whacked");
    st.el.classList.add("pdg-up");

    /* 시간이 지날수록 더 빨리 내려간다 (피버 중엔 680ms 고정) */
    const elapsed = GAME_SECONDS - timeLeft;
    const stayMs = feverLeft > 0 ? 680 : Math.max(540, 1050 - elapsed * 14);
    st.hideAt = clock + stayMs / 1000;
  }

  /* ---------- 시작 / 종료 ---------- */
  function startGame(): void {
    if (disposed) return;
    plays += 1;
    writeStoredInt(STORAGE_KEYS.plays, plays);

    score = 0;
    combo = 0;
    maxRunCombo = 0;
    timeLeft = GAME_SECONDS;
    feverLeft = 0;
    clock = 0;
    spawnCooldown = 0;

    holes.forEach(hideHole);
    clearPopups();

    running = true;
    paused = false;
    onOverlay(null);
    syncHud(true);
    startBgm();
  }

  function endGame(): void {
    running = false;
    paused = false;
    stopBgm();
    holes.forEach(hideHole);

    const isNewBest = score > best;
    if (isNewBest) {
      best = score;
      writeStoredInt(STORAGE_KEYS.best, best);
    }
    if (maxRunCombo > bestCombo) {
      bestCombo = maxRunCombo;
      writeStoredInt(STORAGE_KEYS.bestCombo, bestCombo);
    }

    const grade = pangDuckjiGrade(score);
    syncHud(true);
    sfx.end();
    onOverlay({
      type: "result",
      score,
      maxCombo: maxRunCombo,
      grade,
      isNewBest: isNewBest && score > 0,
    });

    try {
      onEnd({ score, maxCombo: maxRunCombo, grade });
    } catch {
      /* 연동 콜백 오류가 게임을 멈추지 않도록 */
    }
  }

  /* ---------- 프레임 루프 ---------- */
  function frame(timestamp: number): void {
    if (disposed) return;
    if (!lastTs) lastTs = timestamp;
    const dt = Math.min(0.05, Math.max(0, (timestamp - lastTs) / 1000));
    lastTs = timestamp;

    if (running && !paused) {
      clock += dt;
      timeLeft -= dt;
      if (feverLeft > 0) feverLeft = Math.max(0, feverLeft - dt);

      spawnCooldown -= dt;
      if (spawnCooldown <= 0) {
        spawnOne();
        if (timeLeft < 15 || feverLeft > 0) {
          if (Math.random() < 0.55) spawnOne();
        }
        const elapsed = GAME_SECONDS - timeLeft;
        spawnCooldown =
          feverLeft > 0 ? 0.34 : Math.max(0.36, 0.68 - elapsed * 0.01);
      }

      for (const st of holes) {
        if ((st.active || st.whacked) && clock >= st.hideAt) hideHole(st);
      }

      if (timeLeft <= 0) {
        timeLeft = 0;
        endGame();
      } else {
        syncHud();
      }
    }

    /* 팝업 텍스트 정리 (0.56s) */
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const entry = popups[i];
      if (entry && timestamp >= entry.expireAt) {
        entry.el.remove();
        popups.splice(i, 1);
      }
    }

    rafId = window.requestAnimationFrame(frame);
  }

  /* ---------- 초기화 ---------- */
  onOverlay({ type: "title" });
  syncHud(true);
  rafId = window.requestAnimationFrame(frame);

  return {
    start: startGame,
    whack,
    setSound: (value: boolean) => {
      soundOn = value;
      if (!soundOn) stopBgm();
      else if (running && !paused) startBgm();
    },
    setPaused: (value: boolean) => {
      paused = value;
      if (paused) stopBgm();
      else if (running) startBgm();
    },
    dispose: () => {
      disposed = true;
      stopBgm();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = null;
      sfxTimers.forEach((id) => window.clearTimeout(id));
      sfxTimers.clear();
      clearPopups();
      if (audioCtx) {
        void audioCtx.close().catch(() => undefined);
        audioCtx = null;
      }
    },
  };
}

/* =============================== 게임 방법 =============================== */

const GUIDE_ITEMS = [
  {
    icon: "🔨",
    title: "악당을 팡팡! (+100 ~ +350점)",
    body: "블레이즈·사이렌·크라켄·피터·아크·녹스는 +100점, 보스(그리모·클로우 +300 / 디워르 +350)는 한 방에 큰 점수!",
  },
  {
    icon: "⚠️",
    title: "덕지 · 덕순은 절대 금물! (-200점)",
    body: "우리 편 덕지나 덕순을 잘못 때리면 점수가 깎이고 콤보·피버가 끊어집니다. 이름표를 꼭 확인하세요.",
  },
  {
    icon: "🔥",
    title: "콤보 & 피버 타임",
    body: "연속으로 맞히면 배율이 올라가고(5콤보 ×1.5 / 10콤보 ×2.0 / 15콤보 ×3.0), 10콤보마다 4초간 피버 타임(점수 2배 + 시간 2초 보너스)이 터집니다.",
  },
  {
    icon: "🏅",
    title: "등급",
    body: "12,000점 이상 S+ 대길의 전설 / 7,500점 이상 S 천상 수호자 / 4,000점 이상 A 백발백중 / 그 아래 B 수련생.",
  },
] as const;

const INITIAL_HUD: PangDuckjiHud = {
  score: 0,
  best: 0,
  bestCombo: 0,
  plays: 0,
  combo: 0,
  multiplier: 1,
  feverLeft: 0,
  timeLeft: GAME_SECONDS,
  urgent: false,
};

/* =============================== 컴포넌트 =============================== */

export default function PangDuckjiGame({
  assetBasePath = "/games/pang-duckji/assets",
  onGameEnd,
  className,
}: PangDuckjiGameProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLElement | null>(null);
  const holeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const engineRef = useRef<EngineHandle | null>(null);

  /* onGameEnd 는 바뀔 수 있으므로 항상 최신값을 엔진에 넘긴다 */
  const endRef = useRef<PangDuckjiGameProps["onGameEnd"]>(onGameEnd);
  useEffect(() => {
    endRef.current = onGameEnd;
  }, [onGameEnd]);

  const [hud, setHud] = useState<PangDuckjiHud>(INITIAL_HUD);
  const [overlay, setOverlay] = useState<OverlayState | null>({
    type: "title",
  });
  const [soundOn, setSoundOn] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const guideTitleId = useId();

  /* 엔진 생성 / 정리 (StrictMode 이중 마운트 포함) */
  useEffect(() => {
    const root = rootRef.current;
    const board = boardRef.current;
    const holeEls = holeRefs.current.filter(
      (el): el is HTMLDivElement => el !== null,
    );
    if (!root || !board || holeEls.length !== HOLE_COUNT) return undefined;

    const engine = createEngine({
      root,
      board,
      holeEls,
      assetBasePath,
      onHud: setHud,
      onOverlay: setOverlay,
      onEnd: (result) => endRef.current?.(result),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [assetBasePath]);

  const basePath = assetBasePath.replace(/\/+$/, "");
  const assetUrl = useCallback(
    (key: PangDuckjiImageKey): string => `${basePath}/${IMAGE_FILE[key]}`,
    [basePath],
  );

  /* ---------- 조작 ---------- */
  const handleWhack = useCallback((index: number) => {
    engineRef.current?.whack(index);
  }, []);

  const handleHoleDown =
    (index: number) => (event: ReactPointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      handleWhack(index);
    };

  const handleHoleKey =
    (index: number) => (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (
        event.key === "Enter" ||
        event.key === " " ||
        event.key === "Spacebar"
      ) {
        event.preventDefault();
        handleWhack(index);
      }
    };

  const openGuide = (): void => {
    setGuideOpen(true);
    engineRef.current?.setPaused(true);
  };

  const closeGuide = (): void => {
    setGuideOpen(false);
    engineRef.current?.setPaused(false);
  };

  const toggleSound = (): void => {
    const next = !soundOn;
    setSoundOn(next);
    engineRef.current?.setSound(next);
  };

  const handlePrimary = (): void => {
    engineRef.current?.start();
  };

  /* ---------- 화면 문구 ---------- */
  const isResult = overlay?.type === "result";
  const overlayTitle =
    overlay?.type === "result"
      ? `타임 업! ${overlay.grade}`
      : "덕지 악당 팡팡!";
  const primaryLabel = isResult ? "다시 하기! 🔨" : "30초 시작! 🔨";

  return (
    <div
      ref={rootRef}
      className={className ? `pdg-root ${className}` : "pdg-root"}
    >
      <header className="pdg-top-bar">
        <div className="pdg-brand">
          <img
            className="pdg-brand-badge"
            src={assetUrl("duckji")}
            alt="덕지"
            draggable={false}
          />
          <div className="pdg-brand-text">
            <div className="pdg-brand-title">덕지 악당 팡팡!</div>
            <div className="pdg-brand-sub">30초 순발력 콤보 어택</div>
          </div>
        </div>
        <div className="pdg-top-actions">
          <button type="button" className="pdg-chip-btn" onClick={openGuide}>
            📖 게임방법
          </button>
          <button
            type="button"
            className="pdg-chip-btn pdg-icon-only"
            onClick={toggleSound}
            title={soundOn ? "BGM·효과음 끄기" : "BGM·효과음 켜기"}
            aria-pressed={soundOn}
            aria-label={soundOn ? "BGM과 효과음 끄기" : "BGM과 효과음 켜기"}
          >
            {soundOn ? "🔊" : "🔇"}
          </button>
        </div>
      </header>

      <div className="pdg-hud-grid">
        <div className="pdg-hud-card">
          <small>현재 점수</small>
          <strong>{formatNumber(hud.score)}</strong>
        </div>
        <div
          className={
            hud.urgent
              ? "pdg-hud-card pdg-timer-card pdg-urgent"
              : "pdg-hud-card pdg-timer-card"
          }
        >
          <small>남은 시간</small>
          <strong>{hud.timeLeft.toFixed(1)}s</strong>
        </div>
        <div className="pdg-hud-card">
          <small>최고 점수</small>
          <strong>{formatNumber(hud.best)}</strong>
        </div>
      </div>

      <div
        className={
          hud.feverLeft > 0 ? "pdg-combo-bar pdg-fever" : "pdg-combo-bar"
        }
        aria-live="off"
      >
        <div className="pdg-combo-left">
          {hud.combo} COMBO (×{hud.multiplier.toFixed(1)})
        </div>
        <div className="pdg-combo-right">
          {hud.feverLeft > 0
            ? `🔥 피버 타임! 점수 2배 (${hud.feverLeft.toFixed(1)}s)`
            : "악당만 골라 팡팡 두드리세요!"}
        </div>
      </div>

      <div className="pdg-stage">
        <main
          ref={boardRef}
          className="pdg-board"
          role="region"
          aria-label="덕지 악당 팡팡 게임판"
        >
          {Array.from({ length: HOLE_COUNT }, (_, index) => (
            <div
              key={index}
              ref={(el) => {
                holeRefs.current[index] = el;
              }}
              className="pdg-hole"
              role="button"
              tabIndex={0}
              aria-label={`${index + 1}번 구멍 두드리기`}
              onPointerDown={handleHoleDown(index)}
              onKeyDown={handleHoleKey(index)}
            >
              <div className="pdg-mole">
                <span className="pdg-mole-tag" />
                <img alt="" draggable={false} />
              </div>
              <div className="pdg-hammer" aria-hidden="true">
                🔨
              </div>
            </div>
          ))}

          {overlay ? (
            <div
              className="pdg-overlay"
              role="dialog"
              aria-modal="true"
              aria-label={overlayTitle}
            >
              <div className="pdg-panel">
                <div className="pdg-panel-heroes">
                  <img
                    src={assetUrl("blaze")}
                    alt="블레이즈"
                    draggable={false}
                  />
                  <img src={assetUrl("clow")} alt="클로우" draggable={false} />
                  <img
                    src={assetUrl("dark_dewar")}
                    alt="다크 디워르"
                    draggable={false}
                  />
                </div>
                <h1>{overlayTitle}</h1>
                {overlay.type === "result" ? (
                  <p>
                    최종 점수 <b>{formatNumber(overlay.score)}점</b> · 최고 콤보{" "}
                    <b>{formatNumber(overlay.maxCombo)}연속</b>!
                    <br />한 판 더 도전해 기록을 깨보세요!
                  </p>
                ) : (
                  <p>
                    30초 동안 튀어나오는 지하계 악당들을 팡팡 두드리세요!
                    <br />
                    <b>덕지·덕순</b>은 때리면 감점! 콤보를 이어 <b>피버 타임</b>
                    을 노리세요.
                  </p>
                )}
                {overlay.type === "result" && overlay.isNewBest ? (
                  <div className="pdg-new-best">🏆 신기록 달성!</div>
                ) : null}
                <div className="pdg-stat-row">
                  <div className="pdg-stat-box">
                    <small>최고 점수</small>
                    <strong>{formatNumber(hud.best)}</strong>
                  </div>
                  <div className="pdg-stat-box">
                    <small>최고 콤보</small>
                    <strong>{formatNumber(hud.bestCombo)}</strong>
                  </div>
                  <div className="pdg-stat-box">
                    <small>도전 횟수</small>
                    <strong>{formatNumber(hud.plays)}</strong>
                  </div>
                </div>
                <div className="pdg-btn-row">
                  <button
                    type="button"
                    className="pdg-secondary-btn"
                    onClick={openGuide}
                  >
                    게임방법
                  </button>
                  <button
                    type="button"
                    className="pdg-primary-btn"
                    onClick={handlePrimary}
                  >
                    {primaryLabel}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </main>
      </div>

      {guideOpen ? (
        <div
          className="pdg-modal-backdrop"
          role="presentation"
          onClick={closeGuide}
        >
          <div
            className="pdg-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby={guideTitleId}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pdg-modal-head">
              <h2 id={guideTitleId}>📖 덕지 악당 팡팡 게임 방법</h2>
              <button
                type="button"
                className="pdg-chip-btn"
                onClick={closeGuide}
              >
                닫기 ✕
              </button>
            </div>
            <div className="pdg-modal-body">
              {GUIDE_ITEMS.map((item) => (
                <div className="pdg-guide-item" key={item.title}>
                  <div className="pdg-guide-ico" aria-hidden="true">
                    {item.icon}
                  </div>
                  <div>
                    <strong>{item.title}</strong>
                    {item.body}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
