'use client';
/* ==========================================================================
   DuckjiTicketingGame.tsx — 덕지 광클 티켓팅 (duckji.com 탑재용 메인 컴포넌트)

   · 'use client' / SSR 안전 (window·document·localStorage 는 effect·이벤트 안에서만)
   · 모든 스타일은 duckji-ticketing.css 의 .duckji-ticketing-root 아래로 격리
   · duckji.com 연동: onGameStart / onStageComplete / onTicketIssued
                     initialFortuneLuck / externalRankings
   · 5단계: 오픈 광클 → 대기열 → 포도알 좌석 → 보안문자 → 발권
   ========================================================================== */
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import './duckji-ticketing.css';

import { CaptchaScreen } from './CaptchaScreen';
import { ClockScreen } from './ClockScreen';
import { GuideSheet } from './GuideSheet';
import { QueueScreen } from './QueueScreen';
import { RankingScreen } from './RankingScreen';
import { ResultScreen } from './ResultScreen';
import { Rail, Stepper } from './Rail';
import { SeatScreen } from './SeatScreen';
import { TitleScreen } from './TitleScreen';
import { Confetti, Flash, Toasts } from './Overlays';
import { CONCERTS, RIVALS as RANK_RIVALS, TIPS, findConcert } from './gameData';
import { useTimers } from './hooks';
import { TicketingSound } from './sound';
import { downloadTicketImage } from './ticketImage';
import { computeDpReward, computeResult, luckFor, makeTicketNo, seatZoneText, sectionLabel, type LuckInfo } from './scoring';
import {
  loadBest,
  loadRuns,
  loadSound,
  runsToRanking,
  saveBest,
  saveRun,
  saveSound,
  type StoredRun,
} from './storage';
import type {
  Concert,
  DuckjiTicketingGameHandle,
  DuckjiTicketingGameProps,
  FailReason,
  RankingEntry,
  RunStats,
  ScreenName,
  SeatSectionKey,
  TicketResult,
} from './types';
import type { FlashKind, ToastItem, ToastKind, Ui } from './ui';

const RANK_SOURCE_VIRTUAL = 'virtual' as const;

function emptyStats(concertId: string): RunStats {
  return {
    concertId,
    reactionMs: 0,
    earlyClicks: 0,
    queueMs: 0,
    queueTaps: 0,
    refreshCount: 0,
    seatMs: 0,
    seatSection: null,
    seatLabel: null,
    seatMiss: 0,
    captchaMs: 0,
    captchaErrors: 0,
    demoted: false,
  };
}

function sortRuns(list: StoredRun[]): StoredRun[] {
  return [...list].sort((a, b) => b.score - a.score || a.totalMs - b.totalMs);
}

export const DuckjiTicketingGame = forwardRef<DuckjiTicketingGameHandle, DuckjiTicketingGameProps>(
  function DuckjiTicketingGame(props, ref) {
    const {
      initialConcertId,
      initialFortuneLuck,
      fortuneDateLabel,
      externalRankings,
      totalParticipants = 2491,
      myNickname = '내 기록',
      assetBasePath = '/images/ticketing',
      persistProgress = true,
      initialSoundEnabled = true,
      scrollOnStageChange = true,
      onRankingOpen,
      debug = false,
      className,
      style,
      onGameStart,
      onStageComplete,
      onTicketIssued,
    } = props;

    const timers = useTimers();
    const rootRef = useRef<HTMLDivElement | null>(null);
    const soundRef = useRef<TicketingSound>(null as unknown as TicketingSound);
    if (!soundRef.current) soundRef.current = new TicketingSound();

    const [screen, setScreen] = useState<ScreenName>('title');
    const screenRef = useRef<ScreenName>('title');
    screenRef.current = screen;

    const [concert, setConcert] = useState<Concert>(() => findConcert(initialConcertId));
    const concertRef = useRef<Concert>(concert);
    concertRef.current = concert;

    const [sheetOpen, setSheetOpen] = useState(false);
    const [soundOn, setSoundOn] = useState(initialSoundEnabled);
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const [flashState, setFlashState] = useState<{ kind: FlashKind; id: number } | null>(null);
    const [confettiToken, setConfettiToken] = useState(0);
    const [shaking, setShaking] = useState(false);
    const [runs, setRuns] = useState<StoredRun[]>([]);
    const [best, setBest] = useState<StoredRun | null>(null);
    const [result, setResult] = useState<TicketResult | null>(null);
    const [luck, setLuck] = useState<LuckInfo | null>(null);
    const [todayLabel, setTodayLabel] = useState('');
    const [tipIndex, setTipIndex] = useState(0);

    const toastId = useRef(0);
    const flashId = useRef(0);
    const statsRef = useRef<RunStats>(emptyStats(concert.id));
    const stageStart = useRef(0);
    const stageElapsed = useRef<number[]>([]);
    const runGuard = useRef(false);
    const captchaApi = useRef<{ code: () => string; enter: (text: string) => void } | null>(null);

    /* ------------------------------ UI helpers ------------------------------ */
    const toast = useCallback(
      (msg: string, kind: ToastKind = '', ms = 1800) => {
        toastId.current += 1;
        const id = toastId.current;
        setToasts((prev) => [...prev.slice(-3), { id, msg, kind }]);
        window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), ms);
      },
      [],
    );

    const flash = useCallback((kind: FlashKind = '') => {
      flashId.current += 1;
      const id = flashId.current;
      setFlashState({ kind, id });
      window.setTimeout(() => setFlashState((cur) => (cur && cur.id === id ? null : cur)), 480);
    }, []);

    const shake = useCallback(() => {
      setShaking(false);
      window.requestAnimationFrame(() => {
        setShaking(true);
        window.setTimeout(() => setShaking(false), 280);
      });
    }, []);

    const buzz = useCallback((pattern: number | number[]) => {
      if (!soundRef.current.on) return;
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
      try {
        navigator.vibrate(pattern);
      } catch {
        /* noop */
      }
    }, []);

    const ui = useMemo<Ui>(() => ({ sound: soundRef.current, toast, flash, shake, buzz }), [toast, flash, shake, buzz]);

    const scrollToGame = useCallback(() => {
      if (!scrollOnStageChange) return;
      const el = rootRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight) {
        el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    }, [scrollOnStageChange]);

    const go = useCallback(
      (next: ScreenName) => {
        stageStart.current = performance.now();
        setScreen(next);
        scrollToGame();
      },
      [scrollToGame],
    );

    /* ------------------------------ 초기화 ------------------------------ */
    useEffect(() => {
      const stored = loadSound(persistProgress);
      if (stored !== null) setSoundOn(stored);
      if (persistProgress) {
        setRuns(loadRuns(true));
        setBest(loadBest(true));
      }
      const now = new Date();
      setLuck(luckFor(now, initialFortuneLuck));
      setTodayLabel(
        fortuneDateLabel ??
          `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`,
      );
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      soundRef.current.on = soundOn;
    }, [soundOn]);

    useEffect(() => () => soundRef.current.dispose(), []);

    // 실전 팁 로테이션
    useEffect(() => {
      const id = window.setInterval(() => setTipIndex((i) => i + 1), 8000);
      return () => window.clearInterval(id);
    }, []);

    /* ------------------------------ 판 진행 ------------------------------ */
    const completeStage = useCallback(
      (stage: 1 | 2 | 3 | 4 | 5, stageId: 'clock' | 'queue' | 'seat' | 'captcha' | 'result', elapsedMs: number) => {
        stageElapsed.current[stage] = elapsedMs;
        if (!onStageComplete) return;
        const totalElapsedMs = stageElapsed.current.slice(1, stage + 1).reduce((a, b) => a + (b || 0), 0);
        onStageComplete(stage, elapsedMs, { stage, stageId, elapsedMs, totalElapsedMs });
      },
      [onStageComplete],
    );

    const startConcert = useCallback(
      (concertId: string) => {
        const c = findConcert(concertId);
        soundRef.current.ensure();
        soundRef.current.coin();
        setConcert(c);
        concertRef.current = c;
        statsRef.current = emptyStats(c.id);
        stageElapsed.current = [];
        runGuard.current = false;
        setResult(null);
        setSheetOpen(false);
        onGameStart?.(c.id);
        go('clock');
      },
      [go, onGameStart],
    );

    const finishRun = useCallback(
      (failReason: FailReason | null) => {
        if (runGuard.current) return;
        runGuard.current = true;
        const c = concertRef.current;
        const stats = statsRef.current;
        const totalMs = stats.reactionMs + stats.queueMs + stats.seatMs + stats.captchaMs;
        const computed = computeResult(stats, c, failReason);
        const dpReward = computeDpReward({
          grade: computed.grade,
          difficulty: c.difficulty,
          totalMs,
          seatMiss: stats.seatMiss,
          earlyClicks: stats.earlyClicks,
          refreshCount: stats.refreshCount,
          captchaErrors: stats.captchaErrors,
        });
        const ticketNo = makeTicketNo();
        const payload: TicketResult = {
          concertId: c.id,
          concertTitle: c.title,
          concertDate: c.date,
          venue: c.venue,
          difficulty: c.difficulty,
          diffLabel: c.diffLabel,
          grade: computed.grade,
          score: computed.score,
          headline: computed.headline,
          desc: computed.desc,
          failReason,
          totalMs,
          reactionMs: stats.reactionMs,
          queueMs: stats.queueMs,
          seatMs: stats.seatMs,
          captchaMs: stats.captchaMs,
          seatSection: stats.seatSection,
          seatSectionLabel: stats.seatSection ? sectionLabel(stats.seatSection) : null,
          seatLabel: stats.seatLabel,
          seatZone: seatZoneText(stats.seatSection, stats.seatLabel),
          seatMiss: stats.seatMiss,
          earlyClicks: stats.earlyClicks,
          refreshCount: stats.refreshCount,
          captchaErrors: stats.captchaErrors,
          queueTaps: stats.queueTaps,
          demoted: stats.demoted,
          ticketNo,
          issuedAt: new Date().toISOString(),
          dpReward,
          fortuneLuck: typeof initialFortuneLuck === 'number' ? initialFortuneLuck : null,
          rankScore: computed.score,
        };
        setResult(payload);

        if (persistProgress) {
          const rec: StoredRun = {
            id: Date.now(),
            at: payload.issuedAt,
            concert: c.id,
            concertTitle: c.title,
            grade: computed.grade,
            score: computed.score,
            totalMs,
            seat: stats.seatLabel ?? '매진',
            section: stats.seatSection ?? '매진',
            headline: computed.headline,
            reaction: stats.reactionMs,
            queueMs: stats.queueMs,
            seatMs: stats.seatMs,
            capMs: stats.captchaMs,
            diff: c.diffLabel,
          };
          saveRun(true, rec);
          setRuns((prev) => sortRuns([rec, ...prev]).slice(0, 40));
          const prevBest = loadBest(true);
          if (!prevBest || rec.score > prevBest.score || (rec.score === prevBest.score && rec.totalMs < prevBest.totalMs)) {
            saveBest(true, rec);
            setBest(rec);
          } else {
            setBest(prevBest);
          }
        }

        setScreen('result');
        scrollToGame();

        if (!failReason) {
          if (computed.grade === 'S' || computed.grade === 'A') {
            soundRef.current.fanfare();
            setConfettiToken((n) => n + 1);
            window.setTimeout(() => setConfettiToken(0), 3600);
          } else {
            soundRef.current.coin();
          }
        } else {
          soundRef.current.fail();
        }

        completeStage(5, 'result', totalMs);
        onTicketIssued?.(payload);
      },
      [completeStage, initialFortuneLuck, onTicketIssued, persistProgress, scrollToGame],
    );

    /* ------------------------------ 스테이지 콜백 ------------------------------ */
    const onClockFinish = useCallback(
      (reactionMs: number, earlyClicks: number) => {
        statsRef.current.reactionMs = reactionMs;
        statsRef.current.earlyClicks = earlyClicks;
        completeStage(1, 'clock', reactionMs);
        go('queue');
      },
      [completeStage, go],
    );

    const onQueueClear = useCallback(
      (queueMs: number, taps: number) => {
        statsRef.current.queueMs = queueMs;
        statsRef.current.queueTaps = taps;
        completeStage(2, 'queue', queueMs);
        go('seat');
      },
      [completeStage, go],
    );

    const onQueueFail = useCallback(() => finishRun('queue'), [finishRun]);

    const onSeatPick = useCallback(
      (section: SeatSectionKey, label: string, seatMs: number, miss: number) => {
        statsRef.current.seatSection = section;
        statsRef.current.seatLabel = label;
        statsRef.current.seatMs = seatMs;
        statsRef.current.seatMiss = miss;
        completeStage(3, 'seat', seatMs);
        go('captcha');
      },
      [completeStage, go],
    );

    const onSeatDemote = useCallback(
      (section: SeatSectionKey, label: string, seatMs: number, miss: number) => {
        statsRef.current.seatSection = section;
        statsRef.current.seatLabel = label;
        statsRef.current.seatMs = seatMs;
        statsRef.current.seatMiss = miss;
        statsRef.current.demoted = true;
        completeStage(3, 'seat', seatMs);
        go('captcha');
      },
      [completeStage, go],
    );

    const onSeatTimeout = useCallback(() => finishRun('seattime'), [finishRun]);

    const onCaptchaSuccess = useCallback(
      (captchaMs: number, errors: number) => {
        statsRef.current.captchaMs = captchaMs;
        statsRef.current.captchaErrors = errors;
        completeStage(4, 'captcha', captchaMs);
        finishRun(null);
      },
      [completeStage, finishRun],
    );

    const onCaptchaTimeout = useCallback(() => finishRun('captcha'), [finishRun]);

    /* ------------------------------ 랭킹 ------------------------------ */
    const baseRankings: RankingEntry[] = useMemo(
      () => (externalRankings && externalRankings.length ? externalRankings : RANK_RIVALS),
      [externalRankings],
    );

    const entries = useMemo<RankingEntry[]>(() => {
      const mine = persistProgress ? runsToRanking(runs, myNickname) : [];
      return [...baseRankings, ...mine].sort((a, b) => b.score - a.score || a.totalMs - b.totalMs);
    }, [baseRankings, myNickname, persistProgress, runs]);

    const myRank = useMemo(() => {
      if (!best) return 0;
      const idx = entries.findIndex((e) => e.isMe && e.score === best.score && e.totalMs === best.totalMs);
      return idx < 0 ? 0 : idx + 1;
    }, [best, entries]);

    const openRanking = useCallback(
      () => {
        setScreen('ranking');
        onRankingOpen?.();
        scrollToGame();
      },
      [onRankingOpen, scrollToGame],
    );

    const goHome = useCallback(() => {
      setResult(null);
      setScreen('title');
      scrollToGame();
    }, [scrollToGame]);

    const retry = useCallback(() => startConcert(concertRef.current.id), [startConcert]);

    const toggleSound = useCallback(() => {
      setSoundOn((prev) => {
        const next = !prev;
        soundRef.current.on = next;
        saveSound(persistProgress, next);
        if (next) {
          soundRef.current.ensure();
          soundRef.current.coin();
        }
        toast(next ? '효과음 켜짐' : '효과음 꺼짐', '', 1200);
        return next;
      });
    }, [persistProgress, toast]);

    const openGuide = useCallback(() => {
      soundRef.current.tap();
      setSheetOpen(true);
    }, []);

    const onCaptchaDebugApi = useCallback(
      (api: { code: () => string; enter: (text: string) => void } | null) => {
        captchaApi.current = api;
      },
      [],
    );

    const helpClick = useCallback(() => {
      if (screenRef.current === 'seat' || screenRef.current === 'captcha') {
        toast('지금은 손이 바빠요! 게임방법은 판이 끝난 뒤에 봐요', 'warn', 1800);
        return;
      }
      openGuide();
    }, [openGuide, toast]);

    const onSaveTicket = useCallback(() => {
      if (!result) return;
      const ok = downloadTicketImage(result, concertRef.current);
      toast(ok ? '티켓 이미지를 저장했습니다' : '이미지 저장을 지원하지 않는 환경입니다', ok ? 'good' : 'warn');
    }, [result, toast]);

    const brandClick = useCallback(() => {
      if (screenRef.current === 'title') {
        rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      goHome();
    }, [goHome]);

    /* ------------------------------ 명령형 API ------------------------------ */
    useImperativeHandle(
      ref,
      () => ({
        goHome,
        openGuide,
        openRanking: () => openRanking(),
        startConcert,
        setSoundEnabled: (on: boolean) => setSoundOn(on),
        getScreen: () => screenRef.current,
      }),
      [goHome, openGuide, openRanking, startConcert],
    );

    /* ------------------------------ QA 훅 ------------------------------ */
    useEffect(() => {
      if (!debug || typeof window === 'undefined') return undefined;
      const w = window as unknown as Record<string, unknown>;
      w.__duckjiTicketing = {
        screen: () => screenRef.current,
        captchaCode: () => captchaApi.current?.code() ?? null,
        enterCaptcha: (text: string) => captchaApi.current?.enter(text),
        state: () => ({ screen: screenRef.current, concert: concertRef.current.id, stats: statsRef.current, result }),
      };
      return () => {
        delete w.__duckjiTicketing;
      };
    }, [debug, result]);

    /* ------------------------------ 렌더 ------------------------------ */
    const railTip = TIPS[tipIndex % TIPS.length];
    const playing = screen === 'clock' || screen === 'queue' || screen === 'seat' || screen === 'captcha';
    const rootClass = `duckji-ticketing-root${playing ? ' dk-play' : ''}${className ? ` ${className}` : ''}`;

    return (
      <div className={rootClass} style={style} ref={rootRef} data-dk-screen={screen}>
        <div className={`app${shaking ? ' shake' : ''}`}>
          <header className="topbar">
            <button type="button" className="brand" id="brandHome" aria-label="처음으로" onClick={brandClick}>
              <span className="brand-mark">🎫</span>
              <span className="brand-txt">
                <b>덕지티켓</b>
                <i>DUCKJI TICKET</i>
              </span>
            </button>
            <div className="tb-right">
              <span className="server-chip">
                <i className="dot" />
                <b>서버 0.004초</b>
              </span>
              <button
                type="button"
                className="icon-btn"
                id="soundBtn"
                aria-label="효과음 켜기/끄기"
                aria-pressed={soundOn}
                onClick={toggleSound}
              >
                <span>{soundOn ? '🔊' : '🔇'}</span>
              </button>
              <button type="button" className="icon-btn q" id="helpBtn" aria-label="게임 방법 보기" onClick={helpClick}>
                ?
              </button>
            </div>
          </header>

          <main className="layout">
            <div className="stage-col">
              <Stepper screen={screen} />

              {screen === 'title' ? (
                <TitleScreen
                  concerts={CONCERTS}
                  assetBasePath={assetBasePath}
                  best={best}
                  runsCount={runs.length}
                  luck={luck}
                  todayLabel={todayLabel}
                  onBook={startConcert}
                  onGuide={openGuide}
                  onRanking={() => openRanking()}
                />
              ) : null}

              {screen === 'clock' ? (
                <ClockScreen
                  concert={concert}
                  assetBasePath={assetBasePath}
                  ui={ui}
                  onFinish={onClockFinish}
                />
              ) : null}

              {screen === 'queue' ? (
                <QueueScreen
                  concert={concert}
                  assetBasePath={assetBasePath}
                  reactionMs={statsRef.current.reactionMs}
                  refreshCount={statsRef.current.refreshCount}
                  ui={ui}
                  onClear={onQueueClear}
                  onFail={onQueueFail}
                  onRefreshCountChange={(n) => {
                    statsRef.current.refreshCount = n;
                  }}
                />
              ) : null}

              {screen === 'seat' ? (
                <SeatScreen
                  concert={concert}
                  refreshCount={statsRef.current.refreshCount}
                  ui={ui}
                  onPick={onSeatPick}
                  onDemote={onSeatDemote}
                  onTimeout={onSeatTimeout}
                />
              ) : null}

              {screen === 'captcha' ? (
                <CaptchaScreen
                  concert={concert}
                  ui={ui}
                  onSuccess={onCaptchaSuccess}
                  onTimeout={onCaptchaTimeout}
                  onDebugApi={onCaptchaDebugApi}
                />
              ) : null}

              {screen === 'result' && result ? (
                <ResultScreen
                  concert={concert}
                  result={result}
                  onRetry={retry}
                  onRanking={() => openRanking()}
                  onSave={onSaveTicket}
                />
              ) : null}

              {screen === 'ranking' ? (
                <RankingScreen
                  entries={entries}
                  myRank={myRank}
                  myBest={best}
                  runsCount={runs.length}
                  totalParticipants={totalParticipants}
                  source={externalRankings && externalRankings.length ? 'server' : RANK_SOURCE_VIRTUAL}
                  dateLabel={todayLabel.slice(-5) || '12.15'}
                  onRetry={retry}
                  onHome={goHome}
                />
              ) : null}
            </div>

            <Rail
              concert={concert}
              screen={screen}
              entries={entries}
              tip={railTip}
              assetBasePath={assetBasePath}
            />
          </main>
        </div>

        <GuideSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          onStart={() => {
            setSheetOpen(false);
            if (screenRef.current === 'title') {
              document.getElementById('concertList')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }}
          sound={() => soundRef.current.tap()}
        />

        <Toasts items={toasts} />
        <Flash state={flashState} />
        <Confetti token={confettiToken} />
      </div>
    );
  },
);

/** 공연 목록 상수 참조 (타이틀 렌더용) */
export default DuckjiTicketingGame;
