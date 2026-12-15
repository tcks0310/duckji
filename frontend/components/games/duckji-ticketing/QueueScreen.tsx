'use client';
/* ==========================================================================
   QueueScreen.tsx — 2단계: 예매 대기열
   화면 연타로 대기열을 당기고, 새로고침을 누르면 대기열이 다시 쌓입니다.
   v2: 멈춤 간격 · 멈춤 길이 · 탭 위력이 난이도마다 다르다 (concert.rules).
       연타 버튼을 누르면 한 번에 두 번 줄던 문제 수정(패널 pointerdown 과 버튼 click 이 겹쳤다).
       PC 는 스페이스바 / Enter 로 연타할 수 있다 (자동 반복은 무시).
   ========================================================================== */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { STAGE_TIPS } from './gameData';
import { clamp, fmtNum } from './scoring';
import { useRaf, useTimers } from './hooks';
import { assetUrl, RichText, type Ui } from './ui';
import type { Concert } from './types';

export interface QueueScreenProps {
  concert: Concert;
  /** v2: 진행 막대 위 캐릭터 그림 경로 */
  assetBasePath?: string;
  reactionMs: number;
  refreshCount: number;
  ui: Ui;
  onClear: (queueMs: number, taps: number) => void;
  onFail: () => void;
  /** 새로고침 누적 횟수를 부모(점수 계산)로 알린다 */
  onRefreshCountChange?: (count: number) => void;
}

interface FloatFx {
  id: number;
  x: number;
  y: number;
  cut: number;
}

export function QueueScreen({
  concert,
  assetBasePath = '/images/ticketing',
  reactionMs,
  refreshCount,
  ui,
  onClear,
  onFail,
  onRefreshCountChange,
}: QueueScreenProps): React.ReactElement {
  const timers = useTimers();
  const [num, setNum] = useState(0);
  const [pct, setPct] = useState(100);
  const [eta, setEta] = useState(0);
  const [barPct, setBarPct] = useState(0);
  const [frozen, setFrozen] = useState(false);
  const [gate, setGate] = useState(false);
  const [warnCount, setWarnCount] = useState(refreshCount);
  const [fx, setFx] = useState<FloatFx[]>([]);
  const [hit, setHit] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const total = useRef(0);
  const remain = useRef(0);
  const drain = useRef(1);
  const t0 = useRef(0);
  const lastT = useRef(0);
  const freezeUntil = useRef(0);
  const nextFreeze = useRef(0);
  const taps = useRef(0);
  const done = useRef(false);
  const fxId = useRef(0);
  const hardTimer = useRef(0);
  const refreshRef = useRef(refreshCount);

  useEffect(() => {
    const factor = clamp(0.55 + clamp(reactionMs, 120, 3200) / 2400, 0.55, 1.9);
    const sum = Math.round((concert.queueBase * factor) / 10) * 10;
    const now = performance.now();
    total.current = sum;
    remain.current = sum;
    drain.current = sum / 12.5;
    t0.current = now;
    lastT.current = now;
    nextFreeze.current = now + concert.rules.freezeGap[0];
    setNum(sum);
    setEta(Math.ceil(sum / drain.current));
    hardTimer.current = timers.later(() => {
      if (done.current) return;
      done.current = true;
      ui.sound.fail();
      ui.flash('red');
      onFail();
    }, concert.queueTimeout);
    return () => timers.clear(hardTimer.current);
    // 최초 1회만 초기화
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = useCallback(
    (cleared: boolean) => {
      const elapsed = Math.round(performance.now() - t0.current);
      if (cleared) {
        setGate(true);
        setNum(0);
        setBarPct(100);
        setPct(0);
        ui.sound.gate();
        ui.flash('green');
        timers.later(() => onClear(elapsed, taps.current), 1100);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onClear, ui],
  );

  useRaf((now) => {
    if (done.current) return;
    const dt = Math.min(0.06, (now - lastT.current) / 1000);
    lastT.current = now;
    const isFrozen = now < freezeUntil.current;
    setFrozen(isFrozen);

    if (!isFrozen) {
      remain.current -= drain.current * dt;
      if (now > nextFreeze.current) {
        const R = concert.rules;
        freezeUntil.current = now + R.freezeMs;
        nextFreeze.current = now + R.freezeMs + R.freezeGap[0] + Math.random() * (R.freezeGap[1] - R.freezeGap[0]);
        setFrozen(true);
        ui.buzz(12);
      }
    }

    if (remain.current <= 0) {
      remain.current = 0;
      done.current = true;
      timers.clear(hardTimer.current);
      finish(true);
      return;
    }
    setNum(remain.current);
    setBarPct(100 - (remain.current / total.current) * 100);
    setPct(Math.max(0, Math.round((remain.current / total.current) * 100)));
    setEta(Math.max(0, Math.ceil(remain.current / drain.current)));
  });

  const tap = (clientX?: number, clientY?: number): void => {
    if (done.current) return;
    const now = performance.now();
    if (now < freezeUntil.current) return;
    const cut = Math.round((clamp(total.current * 0.008, 12, 90) + Math.random() * 20) * concert.rules.tapPower);
    remain.current = Math.max(0, remain.current - cut);
    taps.current += 1;
    ui.sound.pop();
    ui.buzz(8);
    setHit(true);
    window.setTimeout(() => setHit(false), 90);

    const rect = panelRef.current?.getBoundingClientRect();
    const x = clientX != null && rect ? clientX - rect.left : (rect?.width ?? 0) / 2;
    const y = clientY != null && rect ? clientY - rect.top : (rect?.height ?? 0) / 2;
    fxId.current += 1;
    const id = fxId.current;
    setFx((prev) => [...prev.slice(-6), { id, x, y, cut }]);
    window.setTimeout(() => setFx((prev) => prev.filter((f) => f.id !== id)), 900);
  };

  // v2: PC 스페이스바 / Enter 연타
  const tapRef = useRef<() => void>(() => undefined);
  tapRef.current = () => tap();
  const kbdAt = useRef(-1e9);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (t && t.closest && t.closest('#qRefresh')) return;
      e.preventDefault();
      if (e.repeat) return;
      kbdAt.current = performance.now();
      tapRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onRefresh = (): void => {
    if (done.current) return;
    const now = performance.now();
    remain.current = Math.min(total.current, Math.round(remain.current * 1.28) + Math.round(total.current * 0.12));
    freezeUntil.current = now + 2000;
    setFrozen(true);
    refreshRef.current += 1;
    setWarnCount(refreshRef.current);
    onRefreshCountChange?.(refreshRef.current);
    ui.sound.error();
    ui.flash('red');
    ui.shake();
    ui.buzz([50, 40, 50]);
    ui.toast('새로고침 금지!! 대기열이 다시 쌓였습니다 (+2초)', 'danger', 2200);
  };

  return (
    <section className="screen screen--queue active" id="screen-queue" aria-label="2단계 대기열">
      <div
        className="panel queue-panel"
        id="queuePanel"
        ref={panelRef}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('#qRefresh')) return;
          tap(e.clientX, e.clientY);
        }}
      >
        <div className="p-head">
          <span className="live-dot" />
          <span>예매 대기열</span>
          <span className="p-tag danger">{warnCount > 0 ? `경고 ${warnCount}회` : '실시간'}</span>
        </div>

        <div className="q-top">
          <p className="q-cap">내 앞 대기자</p>
          <p className="q-num" data-testid="queue-num">
            {fmtNum(num)}
          </p>
          <p className="q-eta">
            예상 대기시간 <b>{eta}</b>초 · 남은 인원 <b>{pct}</b>%
          </p>
        </div>

        <div className="q-bar">
          <i style={{ width: `${barPct.toFixed(1)}%` }} />
          <span className={`q-runner${frozen && !gate ? ' frozen' : ''}`} style={{ left: `${barPct.toFixed(1)}%` }} aria-hidden="true">
            <img src={assetUrl(assetBasePath, concert.posters[0])} alt="" />
          </span>
          <span className="q-goal" aria-hidden="true">
            GATE
          </span>
        </div>
        <div className="q-dots">
          {Array.from({ length: 26 }, (_, i) => (
            <i key={i} className={i < Math.round((barPct / 100) * 26) ? 'on' : ''} />
          ))}
        </div>

        <p className="q-tap-hint">화면을 빠르게 탭하면 대기열이 당겨집니다 👆</p>

        <div className="q-actions">
          <button
            type="button"
            className={`tap-btn${hit ? ' hit' : ''}`}
            id="qTap"
            data-testid="queue-tap"
            onClick={(e) => {
              e.stopPropagation();
              // 포인터 탭은 패널 pointerdown 에서 이미 셌다 — 키보드 클릭(detail 0)만 센다
              if (e.detail === 0 && performance.now() - kbdAt.current > 120) tap();
            }}
          >
            <b>연타해서 뚫기</b>
            <small>탭할 때마다 대기열 −</small>
          </button>
          <button
            type="button"
            className="refresh-btn"
            id="qRefresh"
            aria-label="새로고침"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRefresh();
            }}
          >
            <span className="rf-ico">🔄</span>
            <span>새로고침</span>
          </button>
        </div>

        <p className="q-warn">⚠ 새로고침 버튼은 누르지 마세요. 대기열이 다시 쌓입니다.</p>

        {frozen && !gate ? (
          <div className="q-freeze" role="status">
            <b>잠시 후 자동으로 이동됩니다…</b>
            <span>다른 창을 열지 마세요</span>
          </div>
        ) : null}
        {gate ? (
          <div className="q-gate" data-testid="queue-gate">
            <b>입장 성공!</b>
            <span>좌석 선택 화면으로 이동합니다</span>
          </div>
        ) : null}

        {fx.map((f) => (
          <React.Fragment key={f.id}>
            <span className="q-float" style={{ left: f.x, top: f.y }}>
              -{f.cut}
            </span>
            <span className="q-ripple" style={{ left: f.x, top: f.y }} />
          </React.Fragment>
        ))}
      </div>

      <div className="stage-tip">
        <span className="st-i">2</span>
        <span>
          <RichText html={STAGE_TIPS.queue ?? ''} />
        </span>
      </div>
    </section>
  );
}
