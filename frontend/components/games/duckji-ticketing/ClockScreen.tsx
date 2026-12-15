'use client';
/* ==========================================================================
   ClockScreen.tsx — 1단계: 오픈 광클
   서버시계(08:19:56 시작)가 00.00 을 넘는 순간이 오픈. 반응속도를 0.01초로 기록.
   v2: 헬 난이도는 실제 오픈이 시계보다 최대 0.45초 늦다(서버시계 오차) — 버튼 색을 봐야 한다.
       PC 는 스페이스바 / Enter 로 누를 수 있다 (꾹 누르고 있는 자동 반복은 무시).
   ========================================================================== */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { STAGE_TIPS } from './gameData';
import { clamp, pad2, reactionTier } from './scoring';
import { useRaf, useTimers } from './hooks';
import { assetUrl, RichText, type Ui } from './ui';
import type { Concert } from './types';

export interface ClockScreenProps {
  concert: Concert;
  assetBasePath: string;
  ui: Ui;
  onFinish: (reactionMs: number, earlyClicks: number) => void;
}

const BASE_MS = 8 * 3600000 + 19 * 60000 + 56000; // 08:19:56
const COUNTDOWN_MS = 4000;
const PENALTY_MS = 3000;

type BtnState = 'idle' | 'live' | 'locked' | 'done';

interface ReactionCard {
  ms: number;
  label: string;
  note: string;
}

export function ClockScreen({ concert, assetBasePath, ui, onFinish }: ClockScreenProps): React.ReactElement {
  const timers = useTimers();
  const [digits, setDigits] = useState('08:19:56');
  const [centis, setCentis] = useState('00');
  const [remainSec, setRemainSec] = useState(4);
  const [barPct, setBarPct] = useState(0);
  const [opened, setOpened] = useState(false);
  const [penaltyLeft, setPenaltyLeft] = useState(0);
  const [btnState, setBtnState] = useState<BtnState>('idle');
  const [hint, setHint] = useState('아직 오픈 전입니다');
  const [tag, setTag] = useState('서버 동기화 완료');
  const [reaction, setReaction] = useState<ReactionCard | null>(null);

  const startAt = useRef(0);
  const openAt = useRef(0);
  /** 시계가 08:20:00.00 이 되는 시각 (헬 난이도에서는 실제 오픈보다 빠르다) */
  const zeroAt = useRef(0);
  const penaltyUntil = useRef(0);
  const openedRef = useRef(false);
  const doneRef = useRef(false);
  const earlyRef = useRef(0);
  const lastSec = useRef<number | null>(null);
  const lagRef = useRef(false);
  const [lagging, setLagging] = useState(false);
  const autoId = useRef(0);

  useEffect(() => {
    startAt.current = performance.now();
    zeroAt.current = startAt.current + COUNTDOWN_MS;
    const jitter = concert.rules.openJitterMs > 0 ? 120 + Math.random() * (concert.rules.openJitterMs - 120) : 0;
    openAt.current = zeroAt.current + jitter;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishClock = useCallback(
    (ms: number, auto: boolean) => {
      if (doneRef.current) return;
      doneRef.current = true;
      timers.clear(autoId.current);
      const tier = reactionTier(ms);
      const early = earlyRef.current;
      setBtnState('done');
      setTag('접수 완료');
      setHint(auto ? '6초나 늦었습니다… 대기열로 이동' : '대기열로 이동합니다');
      setReaction({
        ms,
        label: early > 0 ? '부정클릭 패널티' : tier.label,
        note: early > 0 ? `3초 딜레이 때문에 사실상 ${(ms / 1000).toFixed(2)}초입니다.` : tier.note,
      });
      if (ms <= 800 && early === 0) ui.sound.coin();
      else ui.sound.tap();
      ui.buzz(15);
      timers.later(() => onFinish(ms, early), 1500);
    },
    [onFinish, timers, ui.sound],
  );

  const openNow = useCallback(() => {
    if (openedRef.current) return;
    openedRef.current = true;
    setOpened(true);
    setTag('오픈!');
    setHint('지금이다! 눌러!!');
    const penalty = penaltyUntil.current > performance.now();
    setBtnState(penalty ? 'locked' : 'live');
    ui.sound.open();
    ui.flash();
    ui.buzz(25);
    autoId.current = timers.later(() => finishClock(penalty ? 7500 : 4500, true), penalty ? 7500 : 4500);
  }, [finishClock, timers, ui]);

  useRaf((now) => {
    const elapsed = now - startAt.current;
    const clock = BASE_MS + elapsed;
    const hh = Math.floor(clock / 3600000) % 24;
    const mm = Math.floor(clock / 60000) % 60;
    const ss = Math.floor(clock / 1000) % 60;
    const cs = Math.floor((clock % 1000) / 10);
    setDigits(`${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`);
    setCentis(pad2(cs));

    if (!openedRef.current) {
      const remain = Math.max(0, zeroAt.current - now);
      const sec = Math.ceil(remain / 1000);
      setRemainSec(Math.max(0, sec));
      setBarPct(100 * (1 - clamp(remain / COUNTDOWN_MS, 0, 1)));
      if (sec !== lastSec.current) {
        lastSec.current = sec;
        if (sec > 0) ui.sound.tick(sec);
      }
      if (now >= zeroAt.current && !lagRef.current && openAt.current > zeroAt.current) {
        lagRef.current = true;
        setLagging(true);
        setTag('서버 응답 대기');
        setHint('아직! 버튼이 바뀔 때까지');
      }
      if (now >= openAt.current) openNow();
    } else if (!doneRef.current) {
      const late = (now - openAt.current) / 1000;
      if (late > 0.8 && late < 6) setHint(`지금 누르세요! ${late.toFixed(1)}초 지남`);
    }

    if (penaltyUntil.current > now) {
      const left = Math.max(1, Math.ceil((penaltyUntil.current - now) / 1000));
      setPenaltyLeft(left);
      if (penaltyUntil.current - now < 60 && !doneRef.current) {
        setPenaltyLeft(0);
        setBtnState('live');
        setHint('이제 누르세요! (3초 늦었습니다)');
      }
    } else if (penaltyLeft !== 0) {
      setPenaltyLeft(0);
    }
  });

  useEffect(() => () => timers.clearAll(), [timers]);

  // v2: PC 스페이스바 / Enter
  const clickRef = useRef<() => void>(() => undefined);
  const kbdAt = useRef(-1e9);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      if (e.repeat) return;
      kbdAt.current = performance.now();
      clickRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onBookClick = (): void => {
    if (doneRef.current) return;
    const now = performance.now();
    if (!openedRef.current) {
      earlyRef.current += 1;
      const until = openAt.current + PENALTY_MS;
      if (until > penaltyUntil.current) penaltyUntil.current = until;
      setPenaltyLeft(3);
      setBtnState('locked');
      setHint('3초 딜레이 적용 중…');
      ui.sound.early();
      ui.buzz([40, 40, 40]);
      ui.flash('red');
      ui.shake();
      ui.toast('부정클릭 감지! 3초 딜레이가 적용됩니다', 'danger', 2100);
      return;
    }
    if (now < penaltyUntil.current) {
      ui.sound.error();
      ui.shake();
      ui.toast('아직 딜레이 중입니다. 기다리세요', 'warn');
      return;
    }
    finishClock(Math.round(now - openAt.current), false);
  };

  clickRef.current = onBookClick;

  const btnClass = `book-btn${btnState === 'live' ? ' live' : ''}${btnState === 'locked' ? ' locked' : ''}`;
  const btnLabel = btnState === 'done' ? '접수 완료' : '예매하기';

  return (
    <section className="screen screen--clock active" id="screen-clock" aria-label="1단계 오픈 광클">
      <div className="panel clock-panel">
        <div className="p-head">
          <span className="live-dot" />
          <span>실시간 예매 오픈</span>
          <span className={`p-tag${opened && !reaction ? ' danger' : ''}`}>{tag}</span>
        </div>

        <div className="concert-mini">
          <div className="cm-thumb">
            <img src={assetUrl(assetBasePath, concert.posters[0])} alt="" />
          </div>
          <div className="cm-txt">
            <b>{concert.title}</b>
            <span>
              {concert.date} · {concert.venue}
            </span>
          </div>
          <span className="cm-live">OPEN 08:20</span>
        </div>

        <div className="clock-wrap">
          <div className={`clock-digits${opened ? ' hot' : ''}${lagging && !opened ? ' lag' : ''}`}>
            <span className="clock-ghost" aria-hidden="true">
              <span>88:88:88</span>
              <span className="cs">.88</span>
            </span>
            <span data-testid="clock-main">{digits}</span>
            <span className="cs">.{centis}</span>
          </div>
          <div className={`clock-status${opened ? ' live' : ''}`}>
            {reaction ? (
              '예매 요청 접수 · 대기열 확인 중'
            ) : opened ? (
              <>
                <b>OPEN</b> — 예매가 시작되었습니다
              </>
            ) : lagging ? (
              <>
                <b className="lag">서버 지연</b> — 아직 열리지 않았어요
              </>
            ) : (
              <>
                예매 오픈까지 <b>{remainSec}</b>초
              </>
            )}
          </div>
          <div className="clock-bar">
            <i style={{ width: `${opened ? 100 : barPct}%` }} />
          </div>
        </div>

        <button
          type="button"
          className={btnClass}
          id="bookBtn"
          data-testid="book-btn"
          onPointerDown={(e) => {
            // 터치 반응을 빠르게: 클릭(손을 뗄 때)이 아니라 누르는 순간에 처리
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            e.preventDefault();
            onBookClick();
          }}
          onClick={(e) => {
            // 키보드(Enter/Space 포커스) 클릭만 여기서 처리 — 포인터는 위에서 이미 처리했다
            if (e.detail === 0 && performance.now() - kbdAt.current > 400) onBookClick();
          }}
          aria-live="polite"
        >
          <span className="bb-glow" aria-hidden="true" />
          <b>{btnLabel}</b>
          <small>{hint}</small>
        </button>

        <div className="penalty-slot">
          {penaltyLeft > 0 ? (
            <div className="penalty" role="status">
              <b>부정클릭 감지!</b>
              <span>
                3초 딜레이 <em>{penaltyLeft}</em>초
              </span>
            </div>
          ) : null}
        </div>

        <p className="tiny-note">※ 매크로·부정클릭 감지 시 3초 딜레이가 적용됩니다.</p>
      </div>

      {reaction ? (
        <div className="reaction-card" data-testid="reaction-card">
          <p className="rc-kicker">반응속도</p>
          <p className="rc-ms">
            <b>{(reaction.ms / 1000).toFixed(2)}</b>
            <span>초</span>
          </p>
          <p className="rc-label">{reaction.label}</p>
          <p className="rc-note">{reaction.note}</p>
        </div>
      ) : null}

      <div className="stage-tip">
        <span className="st-i">1</span>
        <span>
          <RichText html={STAGE_TIPS.clock ?? ''} />
        </span>
      </div>
    </section>
  );
}
