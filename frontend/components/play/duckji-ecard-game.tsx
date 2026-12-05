"use client";

import React, { useMemo, useState } from "react";

type CardCat = "dragon" | "hero" | "friend" | "boss" | "vill" | "guard";
type Phase = "bet" | "play" | "reveal" | "round_end" | "game_over";

interface CardDef {
  id: string;
  name: string;
  role: string;
  img: string;
  cat: CardCat;
}

const CARDS: Record<string, CardDef> = {
  dukyong:  { id: "dukyong",  name: "덕용",       role: "천상 수호룡",   img: "/images/ecard/dukyong_card.webp",    cat: "dragon" },
  duckji:   { id: "duckji",   name: "덕지",       role: "천상 영웅",     img: "/images/ecard/image-13-2.png",       cat: "hero" },
  ducksoon: { id: "ducksoon", name: "덕순",       role: "천상 영웅",     img: "/images/ecard/image-14-2.png",       cat: "hero" },
  f_mouse:  { id: "f_mouse",  name: "덕찍",       role: "덕지 프렌즈",   img: "/images/ecard/image-41-2.webp",      cat: "friend" },
  f_ox:     { id: "f_ox",     name: "덕메",       role: "덕지 프렌즈",   img: "/images/ecard/image-42-2.webp",      cat: "friend" },
  f_tiger:  { id: "f_tiger",  name: "덕흥",       role: "덕지 프렌즈",   img: "/images/ecard/image-43-2.webp",      cat: "friend" },

  dewar:    { id: "dewar",    name: "다크 디워르", role: "지하계 군주",   img: "/images/ecard/dark_dewar_card.webp", cat: "boss" },
  clow:     { id: "clow",     name: "클로우",     role: "지하계 참모",   img: "/images/ecard/image-31-2.png",       cat: "vill" },
  grimo:    { id: "grimo",    name: "그리모",     role: "마지막 수문장", img: "/images/ecard/image-37-2.webp",      cat: "vill" },
  g_blaze:  { id: "g_blaze",  name: "블레이즈",   role: "황금알 수문장", img: "/images/ecard/image-34-2.webp",      cat: "guard" },
  g_kraken: { id: "g_kraken", name: "크라켄",     role: "황금알 수문장", img: "/images/ecard/image-35-2.webp",      cat: "guard" },
  g_arc:    { id: "g_arc",    name: "아크",       role: "황금알 수문장", img: "/images/ecard/image-36-2.webp",      cat: "guard" },
};

const HEAVEN_DECK = ["dukyong", "duckji", "ducksoon", "f_mouse", "f_ox", "f_tiger"];
const DARK_DECK   = ["dewar", "clow", "grimo", "g_blaze", "g_kraken", "g_arc"];

function isPlayerHeaven(round: number) {
  return Math.floor((round - 1) / 3) % 2 === 0;
}

function judge(pKey: string, oKey: string): "heaven_5x" | "heaven" | "win" | "draw" | "lose" {
  const p = CARDS[pKey].cat;
  const o = CARDS[oKey].cat;
  const vs = (h: CardCat, d: CardCat) => {
    if (h === "dragon") return d === "boss" ? "heaven_5x" : d === "vill" ? "heaven" : "dark";
    if (h === "hero") return d === "guard" ? "heaven" : d === "vill" ? "draw" : "dark";
    return d === "guard" ? "draw" : "dark";
  };
  const pIsH = p === "dragon" || p === "hero" || p === "friend";
  const outcome = pIsH ? vs(p, o) : vs(o, p);
  if (outcome === "draw") return "draw";
  if (pIsH) return outcome === "heaven_5x" || outcome === "heaven" ? outcome : "lose";
  return outcome === "dark" ? "win" : "lose";
}

export interface DuckjiECardProps {
  initialPoints?: number;
  onRoundSettled?: (result: { round: number; deltaPoints: number; newPoints: number; outcome: "win" | "draw" | "lose" }) => void;
}

export default function DuckjiECardGame({ initialPoints = 1000, onRoundSettled }: DuckjiECardProps) {
  const [round, setRound] = useState(1);
  const [points, setPoints] = useState(initialPoints);
  const [bet, setBet] = useState(100);
  const [phase, setPhase] = useState<Phase>("bet");
  const [turn, setTurn] = useState(1);
  const [pScore, setPScore] = useState(0);
  const [oScore, setOScore] = useState(0);
  const [dragonKill, setDragonKill] = useState(false);

  const [playerHand, setPlayerHand] = useState<string[]>([]);
  const [oppHand, setOppHand] = useState<string[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [oppPickedIdx, setOppPickedIdx] = useState<number | null>(null);
  const [playerPlayed, setPlayerPlayed] = useState<string | null>(null);
  const [oppPlayed, setOppPlayed] = useState<string | null>(null);
  const [banner, setBanner] = useState("6장 전부 사용해 승부를 가립니다! 무승부 시 포인트 유지!");
  const [showGuide, setShowGuide] = useState(true);

  const pH = useMemo(() => isPlayerHeaven(round), [round]);
  const displayHand = phase === "bet" ? (pH ? HEAVEN_DECK : DARK_DECK) : playerHand;

  const beginRound = () => {
    const ph = pH ? [...HEAVEN_DECK] : [...DARK_DECK];
    const oh = pH ? [...DARK_DECK] : [...HEAVEN_DECK];
    setPlayerHand(ph);
    setOppHand(oh);
    setTurn(1);
    setPScore(0);
    setOScore(0);
    setDragonKill(false);
    setPlayerPlayed(null);
    setOppPlayed(null);
    setSelectedIdx(null);

    const playerLeads = pH ? false : true; // Turn 1: Dark leads
    if (!playerLeads) {
      setOppPickedIdx(Math.floor(Math.random() * oh.length));
      setBanner("1턴: 상대가 카드를 제시했습니다. 카드를 고르세요!");
    } else {
      setOppPickedIdx(null);
      setBanner("1턴: 당신이 선공입니다. 카드를 고르세요!");
    }
    setPhase("play");
  };

  const resolveTurn = (pIdx: number, oIdx: number, curPHand: string[], curOHand: string[], curPScore: number, curOScore: number, curDK: boolean) => {
    const nextP = [...curPHand];
    const nextO = [...curOHand];
    const pKey = nextP.splice(pIdx, 1)[0];
    const oKey = nextO.splice(oIdx, 1)[0];
    setPlayerHand(nextP);
    setOppHand(nextO);
    setPlayerPlayed(pKey);
    setOppPlayed(oKey);

    const res = judge(pKey, oKey);
    let nPScore = curPScore;
    let nOScore = curOScore;
    let nDK = curDK;
    let msg = "";

    if (res === "draw") {
      msg = `${CARDS[pKey].name} vs ${CARDS[oKey].name} 무승부!`;
    } else if (res === "heaven_5x" || res === "heaven" || res === "win") {
      nPScore += 1;
      if (res === "heaven_5x") nDK = true;
      msg = res === "heaven_5x" ? "덕용이 다크 디워르 격파!! (승리 시 5배!)" : `${CARDS[pKey].name} 승리! (+1승)`;
    } else {
      nOScore += 1;
      msg = `${CARDS[oKey].name}에게 패배 (+1패)`;
    }

    setPScore(nPScore);
    setOScore(nOScore);
    setDragonKill(nDK);

    if (nextP.length > 0) {
      setTurn((t) => t + 1);
      setPhase("reveal");
      setBanner(`${msg} (현재 ${nPScore} : ${nOScore})`);
      return;
    }

    let delta = 0;
    let outcome: "win" | "draw" | "lose" = "draw";
    if (nPScore > nOScore) {
      delta = bet * (nDK ? 5 : 1);
      outcome = "win";
      setBanner(`최종 ${nPScore}:${nOScore} 승리! +${delta.toLocaleString()} P`);
    } else if (nPScore === nOScore) {
      setBanner(`최종 ${nPScore}:${nOScore} 무승부! 베팅 포인트 유지`);
    } else {
      delta = -Math.min(points, bet);
      outcome = "lose";
      setBanner(`최종 ${nPScore}:${nOScore} 패배! ${delta.toLocaleString()} P`);
    }

    const newPts = Math.max(0, points + delta);
    setPoints(newPts);
    onRoundSettled?.({ round, deltaPoints: delta, newPoints: newPts, outcome });
    setPhase(newPts <= 0 || round >= 12 ? "game_over" : "round_end");
  };

  const nextTurn = () => {
    const nextT = turn;
    setSelectedIdx(null);
    setPlayerPlayed(null);
    setOppPlayed(null);
    if (playerHand.length === 1) {
      resolveTurn(0, 0, playerHand, oppHand, pScore, oScore, dragonKill);
      return;
    }
    const playerLeads = pH ? nextT % 2 === 0 : nextT % 2 === 1;
    if (!playerLeads) {
      setOppPickedIdx(Math.floor(Math.random() * oppHand.length));
      setBanner(`${nextT}턴: 상대가 카드를 제시했습니다. 카드를 고르세요!`);
    } else {
      setOppPickedIdx(null);
      setBanner(`${nextT}턴: 당신이 선공입니다. 카드를 고르세요!`);
    }
    setPhase("play");
  };

  const handleMainAction = () => {
    if (phase === "bet") beginRound();
    else if (phase === "play" && selectedIdx !== null) {
      const oIdx = oppPickedIdx ?? Math.floor(Math.random() * oppHand.length);
      resolveTurn(selectedIdx, oIdx, playerHand, oppHand, pScore, oScore, dragonKill);
    } else if (phase === "reveal") {
      nextTurn();
    } else if (phase === "round_end") {
      setRound((r) => r + 1);
      setPlayerPlayed(null);
      setOppPlayed(null);
      setPhase("bet");
      setBanner(`${round + 1}회전 베팅 포인트를 선택하세요.`);
    } else {
      setRound(1);
      setPoints(initialPoints);
      setBet(100);
      setPhase("bet");
      setPScore(0);
      setOScore(0);
      setBanner("새 게임이 시작되었습니다!");
    }
  };

  return (
    <div style={{ background: "radial-gradient(circle at 50% 10%, #4B0A12 0%, #140407 75%)", color: "#F7DEBA", borderRadius: 18, padding: 16, maxWidth: 680, margin: "0 auto", border: "1px solid rgba(227,195,143,0.3)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <strong style={{ color: "#F4CC81", fontSize: 18 }}>DUCKJI E-CARD ({round}/12회전)</strong>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            style={{
              padding: "4px 10px",
              borderRadius: 999,
              border: "1px solid rgba(244,204,129,0.45)",
              background: showGuide ? "rgba(244,204,129,0.18)" : "rgba(0,0,0,0.28)",
              color: "#F4CC81",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {showGuide ? "게임 설명 닫기" : "게임 설명 · 상성표"}
          </button>
          <span style={{ fontWeight: 800, color: "#F4CC81" }}>{points.toLocaleString()} P</span>
        </div>
      </div>

      <div style={{ textAlign: "center", fontSize: 13, fontWeight: 700, color: "#E3C38F", marginBottom: 10 }}>
        스코어 · 나 {pScore} : {oScore} 상대 ({pH ? "천상계" : "지하계"})
      </div>

      <div style={{ display: "flex", justifyContent: "center", gap: 16, marginBottom: 12 }}>
        <div style={{ width: 88, height: 128, borderRadius: 10, border: "1px dashed rgba(227,195,143,0.4)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", background: "rgba(0,0,0,0.3)" }}>
          {oppPlayed ? <img src={CARDS[oppPlayed].img} alt={CARDS[oppPlayed].name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ fontSize: 12, opacity: 0.6 }}>{phase === "play" && oppPickedIdx !== null ? "제시됨" : "상대"}</span>}
        </div>
        <div style={{ alignSelf: "center", fontWeight: 800, color: "#F4CC81" }}>VS</div>
        <div style={{ width: 88, height: 128, borderRadius: 10, border: "1px dashed rgba(227,195,143,0.4)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", background: "rgba(0,0,0,0.3)" }}>
          {playerPlayed ? <img src={CARDS[playerPlayed].img} alt={CARDS[playerPlayed].name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : selectedIdx !== null && phase === "play" ? <img src={CARDS[playerHand[selectedIdx]].img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ fontSize: 12, opacity: 0.6 }}>나</span>}
        </div>
      </div>

      <p style={{ textAlign: "center", fontSize: 13, fontWeight: 700, minHeight: 20, margin: "8px 0" }}>{banner}</p>

      <div style={{ display: "flex", justifyContent: "center", gap: 6, flexWrap: "nowrap", overflowX: "auto", padding: "6px 0" }}>
        {displayHand.map((id, idx) => {
          const c = CARDS[id];
          const active = selectedIdx === idx && phase === "play";
          return (
            <button
              key={`${id}-${idx}`}
              disabled={phase !== "play"}
              onClick={() => setSelectedIdx(idx)}
              style={{
                width: 74, height: 112, borderRadius: 8, padding: 0, overflow: "hidden", cursor: phase === "play" ? "pointer" : "default",
                border: active ? "2px solid #F4CC81" : "1px solid rgba(227,195,143,0.4)",
                background: "#1b080c", color: "#F7DEBA", display: "flex", flexDirection: "column",
                transform: active ? "translateY(-6px)" : "none", opacity: phase === "play" || phase === "bet" ? 1 : 0.45,
              }}
            >
              <img src={c.img} alt={c.name} style={{ width: "100%", height: 70, objectFit: "cover", objectPosition: "top" }} />
              <div style={{ padding: "2px 2px 0", fontSize: 10, fontWeight: 800, textAlign: "center", width: "100%", lineHeight: 1.2 }}>{c.name}</div>
              <div style={{ padding: "1px 2px 3px", fontSize: 8.5, color: "#E3C38F", opacity: 0.85, textAlign: "center", width: "100%", lineHeight: 1.1 }}>{c.role}</div>
            </button>
          );
        })}
      </div>

      {phase === "bet" && (
        <div style={{ display: "flex", justifyContent: "center", gap: 8, margin: "10px 0" }}>
          {[50, 100, 200, 500].map((v) => (
            <button key={v} disabled={v > points} onClick={() => setBet(v)} style={{ padding: "5px 12px", borderRadius: 999, border: "1px solid #E3C38F", background: bet === v ? "#E41721" : "transparent", color: "#fff", fontWeight: 700, cursor: "pointer" }}>
              {v}P
            </button>
          ))}
        </div>
      )}

      <button
        onClick={handleMainAction}
        disabled={phase === "play" && selectedIdx === null}
        style={{ width: "100%", marginTop: 8, padding: 12, borderRadius: 12, border: "none", background: "linear-gradient(135deg, #E41721, #a30f16)", color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer", opacity: phase === "play" && selectedIdx === null ? 0.4 : 1 }}
      >
        {phase === "bet" ? `${bet}P 걸고 ${round}회전 시작` : phase === "play" ? (selectedIdx === null ? "낼 카드를 선택하세요" : "카드 오픈!") : phase === "reveal" ? "다음 턴 진행" : phase === "round_end" ? `${round + 1}회전 준비` : "새 게임 시작"}
      </button>

      {showGuide && (
        <div
          style={{
            marginTop: 16,
            padding: 14,
            borderRadius: 14,
            background: "rgba(0, 0, 0, 0.35)",
            border: "1px solid rgba(227, 195, 143, 0.25)",
            fontSize: 12,
            lineHeight: 1.65,
            color: "#F3DEC0",
          }}
        >
          <div style={{ fontWeight: 800, fontSize: 13, color: "#F4CC81", marginBottom: 8 }}>
            게임 방법 · 천상계 vs 지하계 상성표
          </div>
          <ul style={{ margin: 0, paddingLeft: 16, display: "grid", gap: 4 }}>
            <li>
              <strong style={{ color: "#fff" }}>진행 방식:</strong> 총 12회전으로 진행되며,{" "}
              <strong style={{ color: "#F4CC81" }}>3회전마다 천상계 ↔ 지하계 진영을 교대</strong>합니다. 한 회전당 6장의 카드를 모두 소진(6턴)해 더 많은 승수를 얻은 쪽이 승리합니다.
            </li>
            <li>
              <strong style={{ color: "#fff" }}>선공 규칙:</strong> 1·3·5턴은 지하계 선공, 2·4·6턴은 천상계 선공입니다. 마지막 6턴은 남은 1장끼리 자동 대결합니다.
            </li>
            <li>
              <strong style={{ color: "#fff" }}>포인트 정산:</strong> 라운드 승리 시 <strong style={{ color: "#6ee7b7" }}>+베팅P</strong>, 무승부 시 베팅 유지, 패배 시 <strong style={{ color: "#fca5a5" }}>-베팅P</strong>.
              특히 <strong style={{ color: "#F4CC81" }}>덕용으로 다크 디워르를 격파하고 라운드에서 승리하면 5배 보너스(+베팅P × 5)</strong>를 받습니다!
            </li>
          </ul>

          <div
            style={{
              marginTop: 10,
              paddingTop: 10,
              borderTop: "1px solid rgba(227, 195, 143, 0.18)",
              display: "grid",
              gap: 5,
            }}
          >
            <div style={{ fontWeight: 800, color: "#F4CC81", fontSize: 12 }}>카드 상성표</div>
            <div>
              • <strong style={{ color: "#fde68a" }}>덕용 (천상 수호룡)</strong> : 다크 디워르(승리 + <strong>5배 보너스</strong>)·클로우·그리모에게 <strong>승</strong> / 황금알 수문장에게 <strong>패</strong>
            </div>
            <div>
              • <strong style={{ color: "#fca5a5" }}>다크 디워르 (지하계 군주)</strong> : 덕지·덕순·덕지 프렌즈에게 <strong>승</strong> / 덕용에게 <strong>패</strong>
            </div>
            <div>
              • <strong style={{ color: "#93c5fd" }}>덕지 · 덕순 (천상 영웅)</strong> : 황금알 수문장에게 <strong>승</strong> / 다크 디워르에게 <strong>패</strong> / 클로우·그리모와 <strong>무승부</strong>
            </div>
            <div>
              • <strong style={{ color: "#c4b5fd" }}>클로우 · 그리모 (지하계 참모·수문장)</strong> : 덕지 프렌즈에게 <strong>승</strong> / 덕용에게 <strong>패</strong> / 덕지·덕순과 <strong>무승부</strong>
            </div>
            <div>
              • <strong style={{ color: "#d4d4d8" }}>덕지 프렌즈 (덕찍·덕메·덕흥)</strong> ↔ <strong style={{ color: "#d4d4d8" }}>황금알 수문장 (블레이즈·크라켄·아크)</strong> : <strong>무승부</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
