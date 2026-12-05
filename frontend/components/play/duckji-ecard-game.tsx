"use client";

/**
 * DUCKJI E-CARD — 천상계 vs 지하계 (아레나 UI)
 * ---------------------------------------------------------------
 * · 6턴 풀배틀 / 12회전 / 3회전마다 진영 교대 규칙은 원본 그대로 유지
 * · 넓은 화면(≥900px)에서는 좌: 아레나, 우: 전광판·타임라인·베팅의 2단 레이아웃
 * · 첫 방문 시 게임 룰 모달 자동 표시(localStorage), 📖 게임 룰 · 하는 법 버튼 상시 노출
 * · 스타일: 같은 폴더의 DuckjiECardGame.css (모든 선택자는 .ec-app 하위로 스코프)
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./DuckjiECardGame.css";

/* ============================ 카드 정의 ============================ */

type CardCat = "dragon" | "hero" | "friend" | "boss" | "vill" | "guard";
type Side = "heaven" | "dark";
type Phase = "bet" | "play" | "reveal" | "round_end" | "game_over";
type JudgeResult = "heaven_5x" | "heaven" | "draw" | "dark";
type Outcome = "win" | "draw" | "lose";
type SfxKind = "tap" | "bet" | "win" | "lose" | "draw" | "kill" | "round" | "none";

interface CardDef {
  id: string;
  name: string;
  role: string;
  img: string;
  cat: CardCat;
  side: Side;
}

const IMG = "/images/ecard";

const CARDS: Record<string, CardDef> = {
  dukyong:  { id: "dukyong",  name: "덕용",        role: "천상 수호룡",   img: `${IMG}/dukyong_card.webp`,    cat: "dragon", side: "heaven" },
  duckji:   { id: "duckji",   name: "덕지",        role: "천상 영웅",     img: `${IMG}/image-13-2.png`,       cat: "hero",   side: "heaven" },
  ducksoon: { id: "ducksoon", name: "덕순",        role: "천상 영웅",     img: `${IMG}/image-14-2.png`,       cat: "hero",   side: "heaven" },
  f_mouse:  { id: "f_mouse",  name: "덕찍",        role: "덕지 프렌즈",   img: `${IMG}/image-41-2.webp`,      cat: "friend", side: "heaven" },
  f_ox:     { id: "f_ox",     name: "덕메",        role: "덕지 프렌즈",   img: `${IMG}/image-42-2.webp`,      cat: "friend", side: "heaven" },
  f_tiger:  { id: "f_tiger",  name: "덕흥",        role: "덕지 프렌즈",   img: `${IMG}/image-43-2.webp`,      cat: "friend", side: "heaven" },

  dewar:    { id: "dewar",    name: "다크 디워르", role: "지하계 군주",   img: `${IMG}/dark_dewar_card.webp`, cat: "boss",   side: "dark" },
  clow:     { id: "clow",     name: "클로우",      role: "지하계 참모",   img: `${IMG}/image-31-2.png`,       cat: "vill",   side: "dark" },
  grimo:    { id: "grimo",    name: "그리모",      role: "마지막 수문장", img: `${IMG}/image-37-2.webp`,      cat: "vill",   side: "dark" },
  g_blaze:  { id: "g_blaze",  name: "블레이즈",    role: "황금알 수문장", img: `${IMG}/image-34-2.webp`,      cat: "guard",  side: "dark" },
  g_kraken: { id: "g_kraken", name: "크라켄",      role: "황금알 수문장", img: `${IMG}/image-35-2.webp`,      cat: "guard",  side: "dark" },
  g_arc:    { id: "g_arc",    name: "아크",        role: "황금알 수문장", img: `${IMG}/image-36-2.webp`,      cat: "guard",  side: "dark" },
};

const HEAVEN_DECK = ["dukyong", "duckji", "ducksoon", "f_mouse", "f_ox", "f_tiger"];
const DARK_DECK = ["dewar", "clow", "grimo", "g_blaze", "g_kraken", "g_arc"];
const TOTAL_ROUNDS = 12;

const CATSUM: Record<CardCat, string> = {
  dragon: "디워르 ⚡5배 · 클로우·그리모 승 · 수문장 3종 패",
  hero:   "수문장 3종 승 · 클로우·그리모 무 · 디워르 패",
  friend: "수문장 3종 무 · 디워르·클로우·그리모 패",
  boss:   "덕지·덕순·프렌즈 승 · 덕용 패",
  vill:   "프렌즈 승 · 덕지·덕순 무 · 덕용 패",
  guard:  "덕용 승 · 덕지·덕순 패 · 프렌즈 무",
};

/* ============================ 규칙 ============================ */

function isPlayerHeaven(round: number): boolean {
  return Math.floor((round - 1) / 3) % 2 === 0;
}

/** 천상 카드 관점 vs 지하 카드 */
function vsHeavenDark(h: CardCat, d: CardCat): JudgeResult {
  if (h === "dragon") {
    if (d === "boss") return "heaven_5x";
    if (d === "vill") return "heaven";
    return "dark";
  }
  if (h === "hero") {
    if (d === "guard") return "heaven";
    if (d === "vill") return "draw";
    return "dark";
  }
  if (d === "guard") return "draw";
  return "dark";
}

/** 플레이어 관점 판정 (원본 judge 로직 그대로) */
function judge(pKey: string, oKey: string): JudgeResult | "win" | "lose" {
  const p = CARDS[pKey].cat;
  const o = CARDS[oKey].cat;
  const pIsHeaven = CARDS[pKey].side === "heaven";
  const outcome = pIsHeaven ? vsHeavenDark(p, o) : vsHeavenDark(o, p);
  if (outcome === "draw") return "draw";
  if (pIsHeaven) return outcome === "dark" ? "lose" : outcome;
  return outcome === "dark" ? "win" : "lose";
}

/* ============================ 상태 ============================ */

interface TurnRec { t: number; p: string; o: string; r: string }

interface RoundResult {
  round: number;
  outcome: Outcome;
  delta: number;
  mult: number;
  dragonKill: boolean;
  hWins: number;
  dWins: number;
  points: number;
  final: boolean;
  cleared: boolean;
}

interface Game {
  round: number;
  points: number;
  bet: number;
  phase: Phase;
  turn: number;
  pScore: number;
  oScore: number;
  dragonKill: boolean;
  playerHand: string[];
  oppHand: string[];
  selectedIdx: number | null;
  oppPickedIdx: number | null;
  playerPlayed: string | null;
  oppPlayed: string | null;
  history: TurnRec[];
  result: RoundResult | null;
  flash: { text: string; kind: string } | null;
  callout: string;
  calloutKind: string;
}

function freshGame(points = 1000): Game {
  return {
    round: 1,
    points,
    bet: Math.min(100, Math.max(50, points)),
    phase: "bet",
    turn: 1,
    pScore: 0,
    oScore: 0,
    dragonKill: false,
    playerHand: [],
    oppHand: [],
    selectedIdx: null,
    oppPickedIdx: null,
    playerPlayed: null,
    oppPlayed: null,
    history: [],
    result: null,
    flash: null,
    callout: "베팅을 고르고 6턴 결전을 시작하세요. 무승부면 베팅 포인트는 그대로 돌아옵니다.",
    calloutKind: "",
  };
}

function reasonText(pKey: string, oKey: string, res: string): string {
  const p = CARDS[pKey];
  const o = CARDS[oKey];
  if (res === "heaven_5x") return `${p.name}(${p.role})가 ${o.name}(${o.role})를 격파!! ⚡5배 찬스 발동 (이 회전 승리 시 베팅 ×5)`;
  if (res === "win" || res === "heaven") return `${p.name}(${p.role})가 ${o.name}(${o.role})를 제압했습니다! (+1승)`;
  if (res === "draw") return `${p.name} vs ${o.name} — 서로 물러서지 않는 무승부! (양쪽 승수 그대로)`;
  return `${p.name}(${p.role})가 ${o.name}(${o.role})에게 밀렸습니다… (상대 +1승)`;
}

function setupRoundHands(g: Game): Game {
  const pH = isPlayerHeaven(g.round);
  return {
    ...g,
    playerHand: pH ? [...HEAVEN_DECK] : [...DARK_DECK],
    oppHand: pH ? [...DARK_DECK] : [...HEAVEN_DECK],
    turn: 1,
    pScore: 0,
    oScore: 0,
    dragonKill: false,
    history: [],
    selectedIdx: null,
    oppPickedIdx: null,
    playerPlayed: null,
    oppPlayed: null,
    flash: null,
    result: null,
  };
}

function startTurnState(g: Game): Game {
  const pH = isPlayerHeaven(g.round);
  // 홀수 턴 지하계 선공 / 짝수 턴 천상계 선공
  const playerLeads = pH ? g.turn % 2 === 0 : g.turn % 2 === 1;
  const base: Game = { ...g, selectedIdx: null, playerPlayed: null, oppPlayed: null, flash: null };

  if (base.playerHand.length === 1) {
    return resolveTurnState({ ...base, phase: "play", selectedIdx: 0, oppPickedIdx: 0 }).next;
  }
  if (!playerLeads) {
    return {
      ...base,
      phase: "play",
      oppPickedIdx: Math.floor(Math.random() * base.oppHand.length),
      callout: `TURN ${base.turn} · ${sideName(oppSideOf(base))}가 카드를 냈습니다. 뒷면을 보고 내 카드를 고르세요!`,
      calloutKind: "",
    };
  }
  return {
    ...base,
    phase: "play",
    oppPickedIdx: null,
    callout: `TURN ${base.turn} · 당신이 선공입니다. 내 카드를 먼저 고르세요!`,
    calloutKind: "",
  };
}

function settleRound(g: Game): Game {
  const pH = isPlayerHeaven(g.round);
  const hWins = pH ? g.pScore : g.oScore;
  const dWins = pH ? g.oScore : g.pScore;
  let outcome: Outcome;
  let delta = 0;
  let mult = 1;
  let points = g.points;

  if (g.pScore > g.oScore) {
    outcome = "win";
    mult = g.dragonKill ? 5 : 1;
    delta = g.bet * mult;
    points = g.points + delta;
  } else if (g.pScore === g.oScore) {
    outcome = "draw";
  } else {
    outcome = "lose";
    delta = -Math.min(g.points, g.bet);
    points = Math.max(0, g.points + delta);
  }

  const final = points <= 0 || g.round >= TOTAL_ROUNDS;
  const result: RoundResult = {
    round: g.round,
    outcome,
    delta,
    mult,
    dragonKill: g.dragonKill,
    hWins,
    dWins,
    points,
    final,
    cleared: g.round >= TOTAL_ROUNDS && points > 0,
  };

  let callout: string;
  let kind: string;
  if (outcome === "win") {
    callout = g.dragonKill
      ? `최종 ${hWins}:${dWins} 회전 승리! 덕용이 디워르를 격파해 베팅 ×5 → +${delta.toLocaleString()} P`
      : `최종 ${hWins}:${dWins} 회전 승리! +${delta.toLocaleString()} P`;
    kind = "win";
  } else if (outcome === "draw") {
    callout = `최종 ${hWins}:${dWins} 무승부! 베팅 ${g.bet.toLocaleString()}P는 그대로 유지됩니다.`;
    kind = "draw";
  } else {
    callout = `최종 ${hWins}:${dWins} 패배… ${delta.toLocaleString()} P`;
    kind = "lose";
  }

  return {
    ...g,
    points,
    phase: final ? "game_over" : "round_end",
    result,
    flash: null,
    callout,
    calloutKind: kind,
  };
}

function resolveTurnState(g: Game): { next: Game; sfx: SfxKind } {
  if (g.selectedIdx === null || g.phase !== "play") return { next: g, sfx: "none" };
  const oIdx = g.oppPickedIdx ?? Math.floor(Math.random() * g.oppHand.length);
  const playerHand = [...g.playerHand];
  const oppHand = [...g.oppHand];
  const pKey = playerHand.splice(g.selectedIdx, 1)[0];
  const oKey = oppHand.splice(oIdx, 1)[0];
  const res = judge(pKey, oKey);

  let pScore = g.pScore;
  let oScore = g.oScore;
  let dragonKill = g.dragonKill;
  let kind = "draw";
  let sfxKind: SfxKind = "draw";
  let flash = { text: "DRAW", kind: "draw" };

  if (res === "draw") {
    sfxKind = "draw";
  } else if (res === "heaven_5x") {
    pScore += 1;
    dragonKill = true;
    kind = "win";
    sfxKind = "kill";
    flash = { text: "⚡ 5배 격파!", kind: "k" };
  } else if (res === "win" || res === "heaven") {
    pScore += 1;
    kind = "win";
    sfxKind = "win";
    flash = { text: "WIN!", kind: "win" };
  } else {
    oScore += 1;
    kind = "lose";
    sfxKind = "lose";
    flash = { text: "LOSE", kind: "lose" };
  }

  const base: Game = {
    ...g,
    playerHand,
    oppHand,
    playerPlayed: pKey,
    oppPlayed: oKey,
    pScore,
    oScore,
    dragonKill,
    history: [...g.history, { t: g.turn, p: pKey, o: oKey, r: res }],
    flash,
    callout: reasonText(pKey, oKey, res),
    calloutKind: kind,
    selectedIdx: null,
    oppPickedIdx: null,
  };

  if (playerHand.length > 0) {
    return { next: { ...base, turn: g.turn + 1, phase: "reveal" }, sfx: sfxKind };
  }
  return { next: settleRound(base), sfx: sfxKind };
}

/* ============================ 헬퍼 ============================ */

const sideName = (s: Side) => (s === "heaven" ? "천상계" : "지하계");
const sideIcon = (s: Side) => (s === "heaven" ? "☀️" : "🌑");
const mySideOf = (g: Game): Side => (isPlayerHeaven(g.round) ? "heaven" : "dark");
const oppSideOf = (g: Game): Side => (isPlayerHeaven(g.round) ? "dark" : "heaven");

function todayStr(): string {
  const d = new Date();
  const p = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const RULES_KEY = "duckji_ecard_rules_v1";

const MATCH_GROUPS: {
  key: string;
  extra?: string[];
  label: string;
  rows: { res: "w" | "d" | "l" | "k"; keys: string[]; note: string }[];
}[] = [
  {
    key: "dukyong",
    label: "덕용",
    rows: [
      { res: "k", keys: ["dewar"], note: "다크 디워르 — ⚡5배 대승" },
      { res: "w", keys: ["clow", "grimo"], note: "클로우 · 그리모" },
      { res: "l", keys: ["g_blaze", "g_kraken", "g_arc"], note: "황금알 수문장 3인" },
    ],
  },
  {
    key: "duckji",
    extra: ["ducksoon"],
    label: "덕지 · 덕순",
    rows: [
      { res: "w", keys: ["g_blaze", "g_kraken", "g_arc"], note: "황금알 수문장 3인" },
      { res: "d", keys: ["clow", "grimo"], note: "클로우 · 그리모" },
      { res: "l", keys: ["dewar"], note: "다크 디워르" },
    ],
  },
  {
    key: "f_mouse",
    extra: ["f_ox", "f_tiger"],
    label: "덕찍 · 덕메 · 덕흥",
    rows: [
      { res: "d", keys: ["g_blaze", "g_kraken", "g_arc"], note: "황금알 수문장 3인" },
      { res: "l", keys: ["dewar", "clow", "grimo"], note: "디워르 · 클로우 · 그리모" },
    ],
  },
];
const RES_LABEL: Record<string, string> = { w: "이김", d: "비김", l: "짐", k: "⚡5배" };

function cellFor(h: string, d: string): { cls: string; txt: string } {
  const out = vsHeavenDark(CARDS[h].cat, CARDS[d].cat);
  if (out === "heaven_5x") return { cls: "k", txt: "⚡5배" };
  if (out === "heaven") return { cls: "w", txt: "승" };
  if (out === "draw") return { cls: "d", txt: "무" };
  return { cls: "l", txt: "패" };
}

/* ============================ props ============================ */

export interface ECardGameSummary {
  finalPoints: number;
  roundsPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  dragonKills: number;
  peakPoints: number;
  cleared: boolean;
}

export interface DuckjiECardProps {
  initialPoints?: number;
  onRoundSettled?: (result: {
    round: number;
    deltaPoints: number;
    newPoints: number;
    outcome: Outcome;
  }) => void;
  onGameFinished?: (summary: ECardGameSummary) => void;
}

/* ============================ 컴포넌트 ============================ */

type RunStats = {
  wins: number;
  draws: number;
  losses: number;
  dragonKills: number;
  peakPoints: number;
};

const emptyRunStats = (pts: number): RunStats => ({
  wins: 0,
  draws: 0,
  losses: 0,
  dragonKills: 0,
  peakPoints: pts,
});

export default function DuckjiECardGame({ initialPoints = 1000, onRoundSettled, onGameFinished }: DuckjiECardProps) {
  const [g, setG] = useState<Game>(() => freshGame(initialPoints));
  const [runStats, setRunStats] = useState<RunStats>(() => emptyRunStats(initialPoints));
  const [soundOn, setSoundOn] = useState(true);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rulesTab, setRulesTab] = useState<"how" | "matrix" | "reward">("how");
  const [matrixFlipped, setMatrixFlipped] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [rulesNever, setRulesNever] = useState(false);
  const [resetArmed, setResetArmed] = useState(false);

  const audioRef = useRef<AudioContext | null>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ---------- sound ---------- */
  const playSfx = useCallback(
    (kind: SfxKind) => {
      if (!soundOn || kind === "none") return;
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        if (!audioRef.current) audioRef.current = new AC();
        const ctx = audioRef.current;
        if (ctx.state === "suspended") void ctx.resume();
        const tone = (freq: number, dur = 0.09, type: OscillatorType = "triangle", gainVal = 0.07, delay = 0) => {
          const t = ctx.currentTime + delay;
          const o = ctx.createOscillator();
          const gain = ctx.createGain();
          o.type = type;
          o.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(gainVal, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
          o.connect(gain);
          gain.connect(ctx.destination);
          o.start(t);
          o.stop(t + dur + 0.02);
        };
        if (kind === "tap") tone(520, 0.05, "triangle", 0.05);
        else if (kind === "bet") tone(400, 0.05, "square", 0.04);
        else if (kind === "win") { tone(660, 0.11); tone(880, 0.13, "triangle", 0.07, 0.09); }
        else if (kind === "lose") tone(170, 0.18, "sawtooth", 0.07);
        else if (kind === "draw") tone(430, 0.1, "sine", 0.06);
        else if (kind === "kill") { tone(520, 0.1); tone(780, 0.1, "triangle", 0.07, 0.08); tone(1040, 0.16, "triangle", 0.07, 0.17); }
        else if (kind === "round") { tone(700, 0.1); tone(900, 0.1, "triangle", 0.07, 0.1); tone(1180, 0.16, "triangle", 0.07, 0.21); }
      } catch {
        /* 오디오 미지원 환경 무시 */
      }
    },
    [soundOn]
  );

  /* ---------- 첫 방문 룰 모달 ---------- */
  useEffect(() => {
    let skip = false;
    try {
      const v = window.localStorage.getItem(RULES_KEY);
      if (v === "never") skip = true;
      if (v === `today:${todayStr()}`) skip = true;
    } catch {
      skip = false;
    }
    if (skip) return;
    const t = setTimeout(() => setRulesOpen(true), 320);
    return () => clearTimeout(t);
  }, []);

  /* ---------- 회전 정산 후 결과 모달 ---------- */
  useEffect(() => {
    if (g.phase !== "round_end" && g.phase !== "game_over") return;
    const t = setTimeout(() => setResultOpen(true), 1000);
    return () => clearTimeout(t);
  }, [g.phase, g.result]);

  /* ---------- 액션 ---------- */
  const beginRound = () => {
    const bet = Math.min(g.bet, g.points);
    if (bet <= 0) return;
    setG(startTurnState(setupRoundHands({ ...g, bet })));
    playSfx("tap");
  };

  const recordRoundOutcome = (res: NonNullable<Game["result"]>) => {
    const nextStats: RunStats = {
      wins: runStats.wins + (res.outcome === "win" ? 1 : 0),
      draws: runStats.draws + (res.outcome === "draw" ? 1 : 0),
      losses: runStats.losses + (res.outcome === "lose" ? 1 : 0),
      dragonKills: runStats.dragonKills + (res.outcome === "win" && res.mult === 5 ? 1 : 0),
      peakPoints: Math.max(runStats.peakPoints, res.points),
    };
    setRunStats(nextStats);
    onRoundSettled?.({
      round: res.round,
      deltaPoints: res.delta,
      newPoints: res.points,
      outcome: res.outcome,
    });
    if (res.final) {
      setResultOpen(true);
      onGameFinished?.({
        finalPoints: res.points,
        roundsPlayed: res.round,
        wins: nextStats.wins,
        draws: nextStats.draws,
        losses: nextStats.losses,
        dragonKills: nextStats.dragonKills,
        peakPoints: nextStats.peakPoints,
        cleared: res.cleared,
      });
    }
  };

  const commitTurn = () => {
    const { next, sfx } = resolveTurnState(g);
    if (sfx === "none") return;
    setG(next);
    playSfx(sfx);
    if (next.result) {
      recordRoundOutcome(next.result);
    }
  };

  const nextTurn = () => {
    const n = startTurnState(g);
    setG(n);
    if (n.history.length > g.history.length) {
      // 마지막 1장이 자동으로 맞붙은 경우
      const r = n.history[n.history.length - 1].r;
      playSfx(r === "heaven_5x" ? "kill" : r === "draw" ? "draw" : r === "lose" ? "lose" : "win");
      if (n.result) {
        recordRoundOutcome(n.result);
      }
    } else {
      playSfx("tap");
    }
  };

  const advanceRound = () => {
    setResultOpen(false);
    setG((prev) => ({
      ...prev,
      round: prev.round + 1,
      phase: "bet",
      playerHand: [],
      oppHand: [],
      playerPlayed: null,
      oppPlayed: null,
      selectedIdx: null,
      oppPickedIdx: null,
      history: [],
      pScore: 0,
      oScore: 0,
      dragonKill: false,
      flash: null,
      result: null,
      turn: 1,
      callout: `ROUND ${prev.round + 1} · 베팅 포인트를 고르고 시작하세요.`,
      calloutKind: "",
    }));
    playSfx("tap");
  };

  const newGame = () => {
    setResultOpen(false);
    setG(freshGame(initialPoints));
    setRunStats(emptyRunStats(initialPoints));
    playSfx("tap");
  };

  const handleMain = () => {
    if (g.phase === "bet") beginRound();
    else if (g.phase === "play") commitTurn();
    else if (g.phase === "reveal") nextTurn();
    else setResultOpen(true);
  };

  const handleCardClick = (idx: number) => {
    if (g.phase !== "play") return;
    if (g.selectedIdx === idx) {
      commitTurn();
      return;
    }
    setG((prev) => ({ ...prev, selectedIdx: idx }));
    playSfx("tap");
  };

  const handleChip = (v: number | "all") => {
    if (g.phase !== "bet") return;
    setG((prev) => ({ ...prev, bet: v === "all" ? prev.points : Math.min(v, prev.points) }));
    playSfx("bet");
  };

  const closeRules = () => {
    if (rulesNever) {
      try { window.localStorage.setItem(RULES_KEY, "never"); } catch { /* noop */ }
    }
    setRulesOpen(false);
  };

  const hideRulesToday = () => {
    try { window.localStorage.setItem(RULES_KEY, `today:${todayStr()}`); } catch { /* noop */ }
    setRulesOpen(false);
  };

  const openRules = (tab: "how" | "matrix" | "reward" = "how") => {
    setRulesTab(tab);
    setRulesOpen(true);
  };

  const handleReset = () => {
    if (!resetArmed) {
      setResetArmed(true);
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setResetArmed(false), 3000);
      return;
    }
    if (resetTimer.current) clearTimeout(resetTimer.current);
    setResetArmed(false);
    newGame();
  };

  // 키보드 단축키: 1~6 또는 ←/→ 카드 선택, Space/Enter 진행(카드 공개·다음 턴·베팅 시작·모달 확인), Esc 모달 닫기
  const keyActionRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyActionRef.current = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
      return;
    }

    if (e.key === "Escape") {
      if (rulesOpen) {
        e.preventDefault();
        closeRules();
      } else if (resultOpen) {
        e.preventDefault();
        setResultOpen(false);
      }
      return;
    }

    if (e.key === " " || e.code === "Space" || e.key === "Enter") {
      // 스페이스바는 항상 페이지 스크롤·버튼 중복 클릭 방지
      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        e.stopPropagation();
      }
      if (e.repeat) return;
      if (target && target.tagName === "BUTTON") {
        target.blur();
      }
      if (rulesOpen) {
        e.preventDefault();
        closeRules();
        return;
      }
      if (resultOpen && g.result) {
        e.preventDefault();
        if (g.phase === "game_over") newGame();
        else advanceRound();
        return;
      }
      if (g.phase === "play" && g.selectedIdx === null) return;
      e.preventDefault();
      e.stopPropagation();
      handleMain();
      return;
    }

    if (rulesOpen || resultOpen || g.phase !== "play") return;

    if (e.key >= "1" && e.key <= "6") {
      const idx = Number(e.key) - 1;
      if (idx < g.playerHand.length) {
        e.preventDefault();
        handleCardClick(idx);
      }
      return;
    }

    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if (g.playerHand.length === 0) return;
      e.preventDefault();
      const len = g.playerHand.length;
      const cur = g.selectedIdx;
      const nextIdx =
        cur === null
          ? e.key === "ArrowRight" ? 0 : len - 1
          : (cur + (e.key === "ArrowRight" ? 1 : -1) + len) % len;
      setG((prev) => ({ ...prev, selectedIdx: nextIdx }));
      playSfx("tap");
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keyActionRef.current(e);
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " " || e.code === "Space") {
        const target = e.target as HTMLElement | null;
        if (!target || (target.tagName !== "INPUT" && target.tagName !== "TEXTAREA" && target.tagName !== "SELECT" && !target.isContentEditable)) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, []);

  /* ---------- 파생 값 ---------- */
  const my = mySideOf(g);
  const opp = oppSideOf(g);
  const pH = isPlayerHeaven(g.round);
  const hWins = pH ? g.pScore : g.oScore;
  const dWins = pH ? g.oScore : g.pScore;
  const doneCount = g.phase === "bet" ? 0 : Math.max(g.history.length, g.turn - 1);

  const oppDeck = opp === "dark" ? DARK_DECK : HEAVEN_DECK;
  const oppHand = g.phase === "bet" ? oppDeck : g.oppHand;
  const dangerKey = opp === "dark" ? "dewar" : "dukyong";
  const dangerLeft = oppHand.indexOf(dangerKey) !== -1;
  const leadsSide: Side = (pH ? g.turn % 2 === 0 : g.turn % 2 === 1) ? my : opp;

  const displayHand = g.phase === "bet" ? (pH ? HEAVEN_DECK : DARK_DECK) : g.playerHand;
  const selectedCard = g.phase === "play" && g.selectedIdx !== null ? g.playerHand[g.selectedIdx] : null;

  const mainLabel = useMemo(() => {
    if (g.phase === "bet") return `${g.bet.toLocaleString()}P 걸고 ${g.round}회전 시작`;
    if (g.phase === "play") return g.selectedIdx === null ? "낼 카드를 선택하세요" : "⚔️ 결전! 카드 공개";
    if (g.phase === "reveal") return `다음 턴으로 (${Math.min(g.turn, 6)}/6)`;
    return "결과 보기";
  }, [g.phase, g.bet, g.round, g.selectedIdx, g.turn]);

  const rows = matrixFlipped ? DARK_DECK : HEAVEN_DECK;
  const cols = matrixFlipped ? HEAVEN_DECK : DARK_DECK;

  /* ============================ 렌더 ============================ */

  return (
    <div className="ec-app">
      <div className="ec-shell">
        {/* ---------- HUD ---------- */}
        <header className="ec-hud">
          <div className="ec-brand">
            <div className="ec-crest">🃏</div>
            <div>
              <h1>덕지 E-카드</h1>
              <p>천상계 vs 지하계 · 6턴 풀배틀</p>
            </div>
          </div>

          <div className="ec-hudstats">
            <div className="ec-stat">
              <span>ROUND</span>
              <b>{g.round} / {TOTAL_ROUNDS}</b>
            </div>
            <div className="ec-stat turn">
              <span>TURN</span>
              <b>{Math.min(g.turn, 6)} / 6</b>
              <div className="ec-dots">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <i key={i} className={i <= doneCount ? "on" : ""} />
                ))}
              </div>
            </div>
            <div className="ec-stat">
              <span>덕력 DP</span>
              <b>{g.points.toLocaleString()} P</b>
            </div>
            <div className={`ec-sidepill ${my}`}>
              {sideIcon(my)} {sideName(my)}
            </div>
          </div>

          <div className="ec-hudbtns">
            <button type="button" className="ec-rulesbtn" onClick={() => openRules("how")}>
              📖 게임 룰 · 하는 법
            </button>
            <button
              type="button"
              className="ec-iconbtn"
              aria-label="사운드 켜기/끄기"
              onClick={() => { setSoundOn((v) => !v); }}
            >
              {soundOn ? "🔊" : "🔇"}
            </button>
            <button
              type="button"
              className={`ec-iconbtn${resetArmed ? " armed" : ""}`}
              aria-label={resetArmed ? "한 번 더 누르면 새 게임" : "새 게임"}
              onClick={handleReset}
            >
              {resetArmed ? "↺?" : "↺"}
            </button>
          </div>
        </header>

        <div className="ec-body">
          {/* ---------- 전광판 ---------- */}
          <section className="ec-score ec-panel">
            <div className="ec-sechead">
              <h2>🏆 승수 전광판</h2>
              <span className="ec-sub">이번 회전 {Math.min(g.turn, 6)}/6턴</span>
            </div>
            <div className="ec-scoreline">
              <div className={`ec-scorecol heaven${my === "heaven" ? " mine" : ""}`}>
                <small>천상계 ☀️</small>
                <span className="ec-scorenum">{hWins}</span>
              </div>
              <span className="ec-scorevs">:</span>
              <div className={`ec-scorecol dark${my === "dark" ? " mine" : ""}`}>
                <small>지하계 🌑</small>
                <span className="ec-scorenum">{dWins}</span>
              </div>
            </div>
          </section>

          {/* ---------- 타임라인 ---------- */}
          <section className="ec-timeline ec-panel">
            <div className="ec-sechead">
              <h2>⏱ 6턴 타임라인</h2>
              <span className="ec-sub">{g.history.length ? `${g.history.length}/6턴 완료` : "T1부터 시작"}</span>
            </div>
            <div className="ec-tl-list">
              {[1, 2, 3, 4, 5, 6].map((i) => {
                const h = g.history[i - 1];
                if (!h) {
                  const now = g.phase !== "bet" && i === g.turn;
                  return (
                    <div key={i} className={`ec-tl${now ? " now" : ""}`}>
                      <b>T{i}</b>
                      <span className="ec-tlpair" />
                      <span className="ec-tlres">{now ? "진행" : "-"}</span>
                    </div>
                  );
                }
                const cls = h.r === "draw" ? "d" : h.r === "lose" ? "l" : "w";
                const label = h.r === "draw" ? "무" : h.r === "lose" ? "패" : h.r === "heaven_5x" ? "⚡" : "승";
                return (
                  <div key={i} className={`ec-tl ${cls}`}>
                    <b>T{i}</b>
                    <span className="ec-tlpair">
                      <img src={CARDS[h.p].img} alt="" />
                      <img src={CARDS[h.o].img} alt="" />
                    </span>
                    <span className="ec-tlres">{label}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ---------- 상대 남은 패 ---------- */}
          <section className="ec-threat ec-panel">
            <div className="ec-sechead">
              <h2>🕵️ 상대 남은 패</h2>
              <span className="ec-sub">
                {dangerLeft ? `⚠ ${CARDS[dangerKey].name} 아직 남음!` : `✔ ${CARDS[dangerKey].name} 소진`}
              </span>
            </div>
            <div className="ec-threatlist">
              {oppDeck.map((key) => {
                const inHand = oppHand.indexOf(key) !== -1;
                return (
                  <div
                    key={key}
                    className={`ec-titem${inHand ? "" : " used"}${inHand && key === dangerKey ? " danger" : ""}`}
                    title={`${CARDS[key].name} · ${CARDS[key].role}${inHand ? " (아직 안 냄)" : " (사용됨)"}`}
                  >
                    <img src={CARDS[key].img} alt={CARDS[key].name} />
                    <span>{CARDS[key].name}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ---------- 아레나 ---------- */}
          <section className="ec-arena">
            <div className="ec-arena-head">
              {g.phase === "bet" ? (
                <>
                  <span className="ec-chipinfo">ROUND {g.round} 준비</span>
                  <span className="ec-chipinfo gold">베팅 {g.bet.toLocaleString()}P</span>
                  <span className="ec-chipinfo">6턴 풀배틀</span>
                </>
              ) : (
                <>
                  <span className="ec-chipinfo">TURN {Math.min(g.turn, 6)} / 6</span>
                  <span className="ec-chipinfo">
                    {sideIcon(leadsSide)} {sideName(leadsSide)} 선공
                  </span>
                  <span className="ec-chipinfo gold">베팅 {g.bet.toLocaleString()}P</span>
                  {g.dragonKill ? <span className="ec-chipinfo k">⚡5배 찬스 ON</span> : null}
                </>
              )}
            </div>
            <div className="ec-duel">
              <div className="ec-slotwrap">
                <div className={`ec-slotlabel ${opp}`}>
                  {sideIcon(opp)} {sideName(opp)} · 상대
                </div>
                <div className={`ec-slot ${opp}${!g.oppPlayed && !(g.phase === "play" && g.oppPickedIdx !== null) ? " empty" : ""}`}>
                  {g.phase === "play" && g.oppPickedIdx !== null ? (
                    <div className="ec-back shimmer"><span>덕</span></div>
                  ) : g.oppPlayed ? (
                    <div className={`ec-card tier-${CARDS[g.oppPlayed].cat}${g.phase === "reveal" ? " dealt" : ""}`}>
                      <img src={CARDS[g.oppPlayed].img} alt={CARDS[g.oppPlayed].name} />
                      <span className="ec-cardfoot">
                        <b>{CARDS[g.oppPlayed].name}</b>
                        <i>{CARDS[g.oppPlayed].role}</i>
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="ec-vs">VS</div>

              <div className="ec-slotwrap">
                <div className={`ec-slotlabel ${my}`}>
                  {sideIcon(my)} {sideName(my)} · 나
                </div>
                <div className={`ec-slot ${my}${!g.playerPlayed && !selectedCard ? " empty" : ""}`}>
                  {g.playerPlayed ? (
                    <div className={`ec-card tier-${CARDS[g.playerPlayed].cat}${g.phase === "reveal" ? " dealt" : ""}`}>
                      <img src={CARDS[g.playerPlayed].img} alt={CARDS[g.playerPlayed].name} />
                      <span className="ec-cardfoot">
                        <b>{CARDS[g.playerPlayed].name}</b>
                        <i>{CARDS[g.playerPlayed].role}</i>
                      </span>
                    </div>
                  ) : selectedCard ? (
                    <div className={`ec-card tier-${CARDS[selectedCard].cat}`}>
                      <img src={CARDS[selectedCard].img} alt={CARDS[selectedCard].name} />
                      <span className="ec-cardfoot">
                        <b>{CARDS[selectedCard].name}</b>
                        <i>{CARDS[selectedCard].role}</i>
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {g.flash && g.phase === "reveal" ? (
              <div className={`ec-flash ${g.flash.kind}`}>{g.flash.text}</div>
            ) : null}

            <div className={`ec-callout ${g.calloutKind}`}>
              <span className="ec-cicon">
                {g.calloutKind === "win" ? "🏅" : g.calloutKind === "lose" ? "💥" : g.calloutKind === "draw" ? "🤝" : "🎴"}
              </span>
              <span>{g.callout}</span>
            </div>
          </section>

          {/* ---------- 손패 ---------- */}
          <section className="ec-hand ec-panel">
            <div className="ec-sechead">
              <h2>✋ 내 손패</h2>
              <span className="ec-sub">
                {g.phase === "bet" ? "6장 (배포 전)" : `${g.playerHand.length}장 남음`}
              </span>
            </div>
            <div className="ec-handgrid">
              {displayHand.map((key, idx) => {
                const c = CARDS[key];
                const canPlay = g.phase === "play";
                const cls = [
                  "ec-card",
                  `tier-${c.cat}`,
                  canPlay ? "playable" : "muted",
                  g.selectedIdx === idx && g.phase === "play" ? "selected" : "",
                ].filter(Boolean).join(" ");
                return (
                  <button
                    key={`${key}-${idx}`}
                    type="button"
                    className={cls}
                    disabled={!canPlay}
                    onClick={() => handleCardClick(idx)}
                  >
                    <img src={c.img} alt={c.name} />
                    <span className="ec-cardfoot">
                      <b>{c.name}</b>
                      <i>{c.role}</i>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="ec-hint">
              <span>💡</span>
              <span>
                {g.phase === "play" && selectedCard ? (
                  <>
                    <b>{CARDS[selectedCard].name}</b> ({CARDS[selectedCard].role}) — {CATSUM[CARDS[selectedCard].cat]}
                  </>
                ) : g.phase === "bet" ? (
                  <>베팅을 확정하면 6장이 배포됩니다. <b>상대 남은 패</b>와 상성 족보를 먼저 확인하세요.</>
                ) : (
                  <>카드를 고르면 <b>상성 요약</b>이 여기에 표시됩니다.</>
                )}
              </span>
            </div>
          </section>

          {/* ---------- 베팅 & 결전 ---------- */}
          <section className="ec-actions ec-panel">
            <div className="ec-sechead">
              <h2>🎲 베팅 &amp; 결전</h2>
              <span className="ec-sub">보유 {g.points.toLocaleString()} P</span>
            </div>

            {g.phase === "bet" ? (
              <>
                <div className="ec-chips">
                  {[50, 100, 200, 500].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={`ec-chip${g.bet === v ? " active" : ""}`}
                      disabled={v > g.points}
                      onClick={() => handleChip(v)}
                    >
                      <b>{v}</b>
                      <small>P</small>
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`ec-chip${g.bet === g.points && g.points > 0 ? " active" : ""}`}
                    disabled={g.points <= 0}
                    onClick={() => handleChip("all")}
                  >
                    <b>ALL</b>
                    <small>IN</small>
                  </button>
                </div>
                <p className="ec-betinfo">
                  베팅 <strong>{g.bet.toLocaleString()}P</strong> · 승리 +{g.bet.toLocaleString()}P / 디워르 격파 +
                  {(g.bet * 5).toLocaleString()}P / 무승부 0P / 패배 −{g.bet.toLocaleString()}P
                </p>
              </>
            ) : (
              <p className="ec-betinfo">
                이번 회전 베팅 <strong>{g.bet.toLocaleString()}P</strong> · 현재 {hWins} : {dWins}
                {g.dragonKill ? <> · <strong>⚡5배 찬스 ON</strong></> : null}
              </p>
            )}

            {g.phase !== "bet" ? (
              <div className="ec-statgrid">
                <div className="ec-statbox"><span>내 손패</span><b>{g.playerHand.length}장</b></div>
                <div className="ec-statbox"><span>상대 남은 패</span><b>{oppHand.length}장</b></div>
                <div className="ec-statbox"><span>이번 회전 승수</span><b>{hWins} : {dWins}</b></div>
                <div className="ec-statbox"><span>5배 찬스</span><b>{g.dragonKill ? "ON ⚡" : "-"}</b></div>
              </div>
            ) : null}

            <button
              type="button"
              className={`ec-mainbtn${g.phase === "round_end" || g.phase === "game_over" ? " gold" : ""}`}
              disabled={g.phase === "play" && g.selectedIdx === null}
              onClick={handleMain}
            >
              {mainLabel}
            </button>
            <p style={{ marginTop: 8, textAlign: "center", fontSize: 11, color: "rgba(227, 195, 143, 0.72)" }}>
              단축키 · <b style={{ color: "#F4CC81" }}>1~6 / ←→</b> 카드 선택 · <b style={{ color: "#F4CC81" }}>Space / Enter</b> 진행
            </p>
          </section>

          {/* ---------- 족보 요약 ---------- */}
          <section className="ec-legend ec-panel">
            <div className="ec-sechead">
              <h2>📜 상성 족보 요약</h2>
              <button type="button" className="ec-linkbtn" onClick={() => openRules("matrix")}>
                전체 표 보기
              </button>
            </div>
            <div className="ec-badges">
              <span className="ec-badge w">이김 WIN</span>
              <span className="ec-badge d">비김 DRAW</span>
              <span className="ec-badge l">짐 LOSE</span>
              <span className="ec-badge k">⚡ 5배 격파</span>
            </div>
            <ul className="ec-legendlist">
              <li><b>덕용</b> 다크 디워르 ⚡5배 · 클로우·그리모 승 · 수문장 패</li>
              <li><b>덕지 · 덕순</b> 수문장 승 · 클로우·그리모 무 · 디워르 패</li>
              <li><b>덕찍 · 덕메 · 덕흥</b> 수문장 무 · 디워르·클로우·그리모 패</li>
            </ul>
          </section>
        </div>

        <footer className="ec-foot">
          3회전마다 천상계 ↔ 지하계 진영 자동 교대 · 총 12회전 · 무승부는 베팅 포인트 유지
        </footer>
      </div>

      {/* ================= 게임 룰 모달 ================= */}
      {rulesOpen && typeof document !== "undefined"
        ? createPortal(
            <div className="ec-app ec-portal-root">
              <div
                className="ec-modal-backdrop open"
                onClick={(e) => { if (e.target === e.currentTarget) closeRules(); }}
              >
          <div className="ec-modal" role="dialog" aria-modal="true" aria-labelledby="ec-rules-title">
            <div className="ec-modalhead">
              <div>
                <h2 id="ec-rules-title">🃏 덕지 E-카드 · 게임 룰 &amp; 하는 법</h2>
                <p>6턴 풀배틀 · 천상계 6장 vs 지하계 6장 · 1분이면 이해 끝</p>
              </div>
              <button type="button" className="ec-xbtn" aria-label="닫기" onClick={closeRules}>✕</button>
            </div>

            <div className="ec-tabs">
              {([
                ["how", "① 1분 게임 방법"],
                ["matrix", "② 상성 족보"],
                ["reward", "③ 필승 팁"],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`ec-tab${rulesTab === key ? " active" : ""}`}
                  onClick={() => setRulesTab(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="ec-modalbody">
              {/* ---- ① 게임 방법 ---- */}
              {rulesTab === "how" ? (
                <div className="ec-tabpane active">
                  <div className="ec-rulehero">
                    <div className="ec-ruleheroline">
                      6장을 <b>전부</b> 써서, <b>6턴</b> 동안 <b>1:1</b>로 붙는 심리전 카드 배틀!
                    </div>
                    <p>
                      천상계 6장 vs 지하계 6장이 매 턴 한 장씩 맞붙습니다. 이기면 1승 —{" "}
                      <b>6턴이 끝났을 때 승수가 더 많은 쪽이 회전 승리</b>입니다. 동점이면{" "}
                      <b>무승부로 베팅 포인트를 100% 그대로</b> 돌려받습니다.
                    </p>
                    <div className="ec-herochips">
                      <span>🎴 6턴 풀배틀</span>
                      <span>⚔️ 1:1 상성</span>
                      <span>⚡ 덕용 5배</span>
                      <span>🤝 무승부 = 베팅 반환</span>
                      <span>💰 DP 정산</span>
                    </div>
                  </div>

                  <div className="ec-flow">
                    <div className="ec-flowstep">
                      <i>1</i>
                      <h3>베팅 칩 고르기</h3>
                      <p>50 · 100 · 200 · 500 · ALL-IN 중 하나를 고르고 <b>게임 시작</b>을 누릅니다.</p>
                    </div>
                    <div className="ec-flowstep">
                      <i>2</i>
                      <h3>상대 뒷면 카드 추리</h3>
                      <p>상대가 <b>뒷면</b>으로 낸 카드 1장을 보며 <b>“뭘 냈을까?”</b> 추리합니다.</p>
                    </div>
                    <div className="ec-flowstep">
                      <i>3</i>
                      <h3>내 카드 1장 선택</h3>
                      <p>상성상 유리한 카드를 고르고 <b>⚔️ 결전! 카드 공개</b>를 누릅니다.</p>
                    </div>
                    <div className="ec-flowstep">
                      <i>4</i>
                      <h3>6턴 뒤 승수 정산</h3>
                      <p>승수가 많으면 <b>베팅액 획득</b>, 동점이면 <b>베팅 그대로</b>, 적으면 <b>베팅액 차감</b>.</p>
                    </div>
                  </div>

                  <div className="ec-demo">
                    <div className="ec-demohead">🎬 실전 예시 — 이렇게 6턴을 치릅니다</div>
                    <div className="ec-demolist">
                      <div className="ec-demoturn">
                        <b>T1</b>
                        <div className="ec-demopair">
                          <img src={`${IMG}/image-13-2.png`} alt="덕지" />
                          <em>VS</em>
                          <img src={`${IMG}/image-34-2.webp`} alt="블레이즈" />
                        </div>
                        <span className="ec-res w">덕지 승 +1</span>
                      </div>
                      <div className="ec-demoturn">
                        <b>T2</b>
                        <div className="ec-demopair">
                          <img src={`${IMG}/image-41-2.webp`} alt="덕찍" />
                          <em>VS</em>
                          <img src={`${IMG}/image-31-2.png`} alt="클로우" />
                        </div>
                        <span className="ec-res l">덕찍 패</span>
                      </div>
                      <div className="ec-demoturn">
                        <b>T3</b>
                        <div className="ec-demopair">
                          <img src={`${IMG}/dukyong_card.webp`} alt="덕용" />
                          <em>VS</em>
                          <img src={`${IMG}/dark_dewar_card.webp`} alt="다크 디워르" />
                        </div>
                        <span className="ec-res k">⚡5배 격파</span>
                      </div>
                    </div>
                    <div className="ec-demofoot">
                      … 이렇게 6턴을 마치고 <b>4승 1무 1패</b> → 승수 <b>4 : 1</b> → <b>회전 승리!</b> 베팅이
                      100P라면 <b>+100P</b>, 디워르를 격파한 회전이라면 <b>×5 = +500P</b>.
                    </div>
                  </div>

                  <div className="ec-reversal">
                    <div className="ec-revtitle">⚡ 핵심 역전 룰 — 덕용이 다크 디워르를 잡으면?</div>
                    <div className="ec-revvisual">
                      <div className="ec-revcard">
                        <img src={`${IMG}/dukyong_card.webp`} alt="덕용" />
                        <span>덕용</span>
                      </div>
                      <span className="ec-revarrow">격파 →</span>
                      <div className="ec-revcard">
                        <img src={`${IMG}/dark_dewar_card.webp`} alt="다크 디워르" />
                        <span>다크 디워르</span>
                      </div>
                      <span className="ec-revbadge">베팅 ×5</span>
                    </div>
                    <p>
                      덕용이 디워르를 격파하면 <b>⚡5배 찬스</b>가 켜집니다. 그 회전을 이기면 베팅액의{" "}
                      <b>5배</b>(100P → 500P)를 받습니다. 단, <b>덕용은 수문장 3인에게 지므로</b> 상대에게 덕용을
                      함부로 쓰면 역전 기회가 사라집니다.
                    </p>
                  </div>

                  <div className="ec-roundbox">
                    <div className="ec-roundhead">🔄 3판마다 진영이 바뀝니다 (한 게임 = 12회전)</div>
                    <div className="ec-rounds">
                      {Array.from({ length: TOTAL_ROUNDS }, (_, i) => i + 1).map((r) => (
                        <div
                          key={r}
                          className={`${isPlayerHeaven(r) ? "h" : "d"}${r === g.round ? " now" : ""}`}
                        >
                          {r}
                        </div>
                      ))}
                    </div>
                    <div className="ec-roundlegend">
                      <span>☀️ 천상계 진영</span>
                      <span>🌑 지하계 진영</span>
                    </div>
                    <p>
                      1~3라운드는 <b>천상계</b>(덕용·덕지·덕순·프렌즈), 4~6라운드는{" "}
                      <b>지하계</b>(디워르·클로우·그리모·수문장)로 번갈아 플레이합니다. 내가{" "}
                      <b>지하계일 때는 상성표를 정확히 반대로</b> 읽으면 됩니다.
                    </p>
                  </div>
                </div>
              ) : null}

              {/* ---- ② 상성 족보 ---- */}
              {rulesTab === "matrix" ? (
                <div className="ec-tabpane active">
                  <div className="ec-axisnote">
                    <span>가위바위보처럼 <b>내 카드 → 상대 카드</b> 결과만 보면 됩니다.</span>
                    <button
                      type="button"
                      className="ec-flipbtn"
                      onClick={() => setMatrixFlipped((v) => !v)}
                    >
                      {matrixFlipped ? "🔄 천상계 시점으로 보기" : "🔄 지하계 시점으로 보기"}
                    </button>
                  </div>

                  <div className="ec-matchlist">
                    {MATCH_GROUPS.map((group) => (
                      <div className="ec-matchrow" key={group.key}>
                        <div className="ec-matchowner">
                          <div className="ec-ownerimgs">
                            {[group.key, ...(group.extra ?? [])].map((k) => (
                              <img key={k} src={CARDS[k].img} alt={CARDS[k].name} />
                            ))}
                          </div>
                          <b>{group.label}</b>
                          <small>{CARDS[group.key].role}</small>
                        </div>
                        <div className="ec-matchgroups">
                          {group.rows.map((r, i) => (
                            <div className={`ec-mg ${r.res}`} key={`${group.key}-${i}`}>
                              <span className="ec-mglabel">{RES_LABEL[r.res]}</span>
                              <span className="ec-mgimgs">
                                {r.keys.map((k) => (
                                  <img key={k} src={CARDS[k].img} alt={CARDS[k].name} />
                                ))}
                              </span>
                              <span className="ec-mgname">{r.note}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="ec-note">
                    지하계로 플레이할 때(4~6 · 10~12라운드)는 <b>정확히 반대</b>입니다. 예: 내{" "}
                    <b>클로우</b>는 상대 덕지와 <b>무승부</b>, 상대 덕용에게는 <b>패배</b>. 위의{" "}
                    <b>🔄 지하계 시점으로 보기</b>를 누르면 표가 내 진영 기준으로 바뀝니다.
                  </div>

                  <details className="ec-details">
                    <summary>전체 1:1 상성표 (36칸 표로 보기)</summary>
                    <div className="ec-detailsbody">
                      <div className="ec-axisnote">
                        <span>
                          {matrixFlipped
                            ? "행 = 지하계 카드, 열 = 천상계 카드 · 칸의 결과는 지하계 카드 기준"
                            : "행 = 천상계 카드, 열 = 지하계 카드 · 칸의 결과는 천상계 카드 기준"}
                        </span>
                      </div>
                      <div className="ec-matrixwrap">
                        <table className="ec-matrix">
                          <thead>
                            <tr>
                              <th />
                              {cols.map((k) => (
                                <th key={k}>
                                  <div className={`ec-mt ${matrixFlipped ? "hh" : "dd"}`}>
                                    <img src={CARDS[k].img} alt={CARDS[k].name} />
                                    <span>{CARDS[k].name}</span>
                                  </div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((h) => (
                              <tr key={h}>
                                <th>
                                  <div className={`ec-mt ${matrixFlipped ? "dd" : "hh"}`}>
                                    <img src={CARDS[h].img} alt={CARDS[h].name} />
                                    <span>{CARDS[h].name}</span>
                                  </div>
                                </th>
                                {cols.map((c) => {
                                  let cell: { cls: string; txt: string };
                                  if (matrixFlipped) {
                                    const base = cellFor(c, h);
                                    if (base.cls === "w") cell = { cls: "l", txt: "패" };
                                    else if (base.cls === "l") cell = { cls: "w", txt: "승" };
                                    else if (base.cls === "d") cell = { cls: "d", txt: "무" };
                                    else cell = { cls: "l", txt: "⚡피격" };
                                  } else {
                                    cell = cellFor(h, c);
                                  }
                                  return (
                                    <td key={c}>
                                      <div className={`ec-cell ${cell.cls}`}>{cell.txt}</div>
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </details>

                  <div className="ec-note">
                    <b>⚡ 5배 격파</b> — 덕용이 다크 디워르를 잡는 유일한 조합. 이기면 그 회전 정산에서 베팅액의{" "}
                    <b>5배</b>를 받습니다. 반대로 상대 덕용에게 내 디워르가 잡히면 그 회전은 위험해집니다.
                  </div>
                </div>
              ) : null}

              {/* ---- ③ 필승 팁 ---- */}
              {rulesTab === "reward" ? (
                <div className="ec-tabpane active">
                  <div className="ec-tipbox">
                    <div className="ec-tipboxhead">👀 상대 남은 패 읽는 법 — 이게 이 게임의 핵심입니다</div>
                    <p>
                      게임 화면의 <b>상대 남은 패</b>에는 상대 6장이 항상 표시됩니다.{" "}
                      <b>회색으로 바뀐 카드는 이미 나온 카드</b>!
                    </p>
                    <div className="ec-threatdemo">
                      {["dewar", "clow", "grimo", "g_blaze", "g_kraken", "g_arc"].map((k, i) => (
                        <div key={k} className={`ec-titem${i < 2 ? " used" : ""}`}>
                          <img src={CARDS[k].img} alt="" />
                          <span>{CARDS[k].name}</span>
                        </div>
                      ))}
                    </div>
                    <p>
                      이 화면은 <b>디워르와 클로우가 이미 나온 상태</b>. “디워르가 아직 안 나왔네?” → 상대가 최강
                      카드를 쥐고 있으니 <b>덕용을 아끼고</b>, “디워르 사용됨” → 이제 <b>덕용을 안심하고 써도</b> 됩니다.
                    </p>
                  </div>

                  <table className="ec-paytable">
                    <thead>
                      <tr>
                        <th>회전 결과</th>
                        <th>DP 정산</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr><td>승수 우세 (승리)</td><td>+ 베팅액</td></tr>
                      <tr><td>덕용이 디워르 격파 후 승리</td><td>+ 베팅액 × 5</td></tr>
                      <tr><td>승수 동률 (무승부)</td><td>0 (베팅 포인트 유지)</td></tr>
                      <tr><td>승수 열세 (패배)</td><td>− 베팅액</td></tr>
                      <tr><td>DP 0 또는 12회전 완주</td><td>게임 종료</td></tr>
                    </tbody>
                  </table>

                  <div className="ec-tips">
                    <div className="ec-tip"><i>⚡</i><span><b>덕용은 디워르를 기다리세요.</b> 덕용은 수문장 3인에게 지므로, 상대에게 디워르가 남아 있다면 덕용을 아끼는 게 5배 역전의 길입니다.</span></div>
                    <div className="ec-tip"><i>🛡️</i><span><b>수문장은 3장.</b> 블레이즈·크라켄·아크는 덕지·덕순에게 지고, 덕지 프렌즈와는 비깁니다. 상대 수문장 수를 세면서 덕지·덕순을 배분하세요.</span></div>
                    <div className="ec-tip"><i>🤝</i><span><b>무승부 카드는 손해가 없습니다.</b> 프렌즈 3장은 수문장과 비기므로, 상대 수문장을 태우는 소모전용으로 쓰면 좋습니다.</span></div>
                    <div className="ec-tip"><i>🎯</i><span><b>선공 턴을 기억하세요.</b> 홀수 턴은 지하계, 짝수 턴은 천상계가 먼저 냅니다. 내가 상대 뒷면을 보고 고르는 턴이 더 유리합니다.</span></div>
                    <div className="ec-tip"><i>💰</i><span><b>무승부 회전은 베팅이 그대로 돌아옵니다.</b> 확신이 없을 때 큰 베팅을 피하면 DP를 지킬 수 있습니다.</span></div>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="ec-modalfoot">
              <label className="ec-check">
                <input
                  type="checkbox"
                  checked={rulesNever}
                  onChange={(e) => setRulesNever(e.target.checked)}
                />
                다시 보지 않기
              </label>
              <div className="ec-footbtns">
                <button type="button" className="ec-ghost" onClick={hideRulesToday}>오늘 하루만 숨기기</button>
                <button type="button" className="ec-mainbtn sm" onClick={closeRules}>게임 시작하기 →</button>
              </div>
            </div>
          </div>
        </div>
            </div>,
            document.body
          )
        : null}

      {/* ================= 결과 모달 ================= */}
      {resultOpen && g.result && typeof document !== "undefined"
        ? createPortal(
            <div className="ec-app ec-portal-root">
              <div
                className="ec-modal-backdrop open"
                onClick={(e) => { if (e.target === e.currentTarget) setResultOpen(false); }}
              >
          <div className="ec-modal small" role="dialog" aria-modal="true" aria-labelledby="ec-result-title">
            <div className="ec-modalhead">
              <div>
                <h2 id="ec-result-title">
                  {g.result.final
                    ? g.result.points <= 0
                      ? "GAME OVER"
                      : "12회전 완주!"
                    : `ROUND ${g.result.round} 결과`}
                </h2>
                <p>{g.result.final ? (g.result.points <= 0 ? "덕력 포인트 소진" : "최종 덕력 포인트") : "6턴 정산"}</p>
              </div>
              <button type="button" className="ec-xbtn" aria-label="닫기" onClick={() => setResultOpen(false)}>✕</button>
            </div>
            <div className="ec-resbody">
              <div
                className={`ec-reslabel ${
                  g.result.final ? (g.result.points <= 0 ? "lose" : "win") : g.result.outcome
                }`}
              >
                {g.result.final ? (g.result.points <= 0 ? "패배" : "완주") : g.result.outcome === "win" ? "승리" : g.result.outcome === "draw" ? "무승부" : "패배"}
              </div>
              <div className="ec-rescore">
                천상계 {g.result.hWins} : {g.result.dWins} 지하계
              </div>
              <div className={`ec-rdelta ${g.result.delta > 0 ? "plus" : g.result.delta < 0 ? "minus" : "zero"}`}>
                {g.result.delta > 0 ? "+" : ""}
                {g.result.delta.toLocaleString()} P
              </div>
              <p className="ec-rnote">
                {g.result.outcome === "win" && g.result.mult === 5 ? "덕용이 다크 디워르를 격파 → 베팅 ×5 보너스! " : null}
                {g.result.outcome === "draw" ? "무승부 정산: 베팅 포인트가 그대로 유지됩니다. " : null}
                {g.result.outcome === "lose" ? "승수 열세: 베팅액이 차감되었습니다. " : null}
                보유 덕력 {g.result.points.toLocaleString()} P
                {g.result.final && g.result.points <= 0 ? " · DP가 0이 되어 게임이 종료되었습니다." : null}
                {g.result.cleared ? " · 12회전을 모두 완주했습니다!" : null}
              </p>
              {g.result.final ? (
                <div
                  style={{
                    marginTop: 12,
                    padding: 12,
                    borderRadius: 12,
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(245,196,81,0.28)",
                    textAlign: "left",
                    fontSize: 12,
                    display: "grid",
                    gap: 6,
                  }}
                >
                  <div style={{ fontWeight: 800, color: "#F4CC81", textAlign: "center" }}>
                    🏆 12회전 최종 결과 리포트
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                    <div>최종 포인트: <b style={{ color: "#fde68a" }}>{g.result.points.toLocaleString()} P</b></div>
                    <div>
                      수익:{" "}
                      <b style={{ color: g.result.points - initialPoints >= 0 ? "#6ee7b7" : "#fca5a5" }}>
                        {g.result.points - initialPoints >= 0 ? "+" : ""}
                        {(g.result.points - initialPoints).toLocaleString()} P
                      </b>
                    </div>
                    <div>총 전적: <b>{runStats.wins}승 {runStats.draws}무 {runStats.losses}패</b></div>
                    <div>⚡ 5배 격파: <b style={{ color: "#F4CC81" }}>{runStats.dragonKills}회</b></div>
                  </div>
                  <div style={{ fontSize: 11, color: "rgba(227,195,143,0.78)", textAlign: "center", marginTop: 2 }}>
                    아래 대시보드 랭킹에 기록이 반영됩니다 · 새 게임은 1,000 P로 다시 시작됩니다.
                  </div>
                </div>
              ) : null}
            </div>
            <div className="ec-rfoot">
              <button
                type="button"
                className="ec-mainbtn"
                onClick={() => { if (g.phase === "game_over") newGame(); else advanceRound(); }}
              >
                {g.phase === "game_over" ? "새 게임 시작 (1,000P)" : "다음 회전 준비"}
              </button>
            </div>
          </div>
        </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
