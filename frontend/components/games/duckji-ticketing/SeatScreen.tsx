'use client';
/* ==========================================================================
   SeatScreen.tsx — 3단계: 포도알 좌석
   보라색 VIP 포도알이 실시간으로 회색(이선좌)으로 식습니다. 두 번 놓치면 강등.
   v2: · 난이도별로 한 번에 사라지는 좌석 수(stealBurst)와 동시 클릭 이선좌 확률(raceLoss)이 다르다.
       · 화면이 뜨고 0.35초 뒤부터 좌석이 사라지기 시작한다(화면 전환 중에 잃는 일 방지).
       · 좌석 크기를 화면(가로·세로)에 맞춰 계산해 휴대폰 가로 화면에서도 스크롤 없이 다 보인다.
       · 객석이 무대를 향해 살짝 휘어진 공연장 모양.
   ========================================================================== */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SEAT_SECTIONS, SECTION_LABEL, STAGE_TIPS, ZONE_LETTER } from './gameData';
import { useRaf, useTimers } from './hooks';
import { RichText, type Ui } from './ui';
import type { Concert, SeatSectionKey } from './types';

/** SSR 에서는 useEffect, 브라우저에서는 useLayoutEffect (좌석 크기를 첫 그림 전에 맞춘다) */
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const MAX_COLS = Math.max(...SEAT_SECTIONS.map((s) => s.cols));
const TOTAL_ROWS = SEAT_SECTIONS.reduce((a, s) => a + s.rows, 0);

interface Seat {
  id: string;
  sec: SeatSectionKey;
  row: number;
  col: number;
  label: string;
  taken: boolean;
}

export interface SeatScreenProps {
  concert: Concert;
  refreshCount: number;
  ui: Ui;
  onPick: (section: SeatSectionKey, label: string, seatMs: number, miss: number) => void;
  onDemote: (section: SeatSectionKey, label: string, seatMs: number, miss: number) => void;
  onTimeout: () => void;
}

function buildSeats(): Seat[] {
  const out: Seat[] = [];
  SEAT_SECTIONS.forEach((sec) => {
    for (let r = 1; r <= sec.rows; r += 1) {
      for (let n = 1; n <= sec.cols; n += 1) {
        out.push({
          id: `${sec.key}-${r}-${n}`,
          sec: sec.key,
          row: r,
          col: n,
          label: `${ZONE_LETTER[sec.key]}구역 ${r}열 ${n}번`,
          taken: false,
        });
      }
    }
  });
  return out;
}

export function SeatScreen({ concert, refreshCount, ui, onPick, onDemote, onTimeout }: SeatScreenProps): React.ReactElement {
  const timers = useTimers();
  const [seats, setSeats] = useState<Seat[]>(() => buildSeats());
  const [mineId, setMineId] = useState<string | null>(null);
  const [goneIds, setGoneIds] = useState<ReadonlySet<string>>(() => new Set());
  const [badId, setBadId] = useState<string | null>(null);
  const [miss, setMiss] = useState(0);
  const [left, setLeft] = useState(concert.seatTime);
  const [status, setStatus] = useState<React.ReactNode>(<><b>보라색 VIP 포도알</b>을 노리세요</>);
  const [tagText, setTagText] = useState(`잔여 ${SEAT_SECTIONS.reduce((a, s) => a + s.rows * s.cols, 0)}석`);

  const t0 = useRef(0);
  const deadline = useRef(0);
  const duration = useRef(concert.seatTime * 1000);
  const done = useRef(false);
  const missRef = useRef(0);
  const seatsRef = useRef(seats);
  seatsRef.current = seats;

  useEffect(() => {
    const now = performance.now();
    t0.current = now;
    duration.current = concert.seatTime * 1000;
    deadline.current = now + duration.current;
  }, [concert.seatTime]);

  const seatMsNow = (): number => Math.round(performance.now() - t0.current);

  const steal = useCallback(() => {
    if (done.current) return;
    const prev = seatsRef.current;
    const pool: Record<SeatSectionKey, string[]> = { VIP: [], R: [], S: [], VIEW: [] };
    prev.forEach((s) => {
      if (!s.taken) pool[s.sec].push(s.id);
    });
    const [bMin, bMax] = concert.rules.stealBurst;
    const count = bMin + Math.floor(Math.random() * (bMax - bMin + 1));
    const picked = new Set<string>();
    for (let k = 0; k < count; k += 1) {
      const r = Math.random();
      let target: string[] = [];
      if (pool.VIP.length && r < 0.6) target = pool.VIP;
      else if (pool.R.length && r < 0.88) target = pool.R;
      else if (pool.S.length) target = pool.S;
      else if (pool.VIP.length) target = pool.VIP;
      else if (pool.R.length) target = pool.R;
      if (!target.length) break;
      const idx = Math.floor(Math.random() * target.length);
      picked.add(target[idx]);
      target.splice(idx, 1);
    }
    if (!picked.size) return;
    setGoneIds((cur) => {
      const next = new Set(cur);
      picked.forEach((id) => next.add(id));
      return next;
    });
    timers.later(
      () =>
        setGoneIds((cur) => {
          const next = new Set(cur);
          picked.forEach((id) => next.delete(id));
          return next;
        }),
      420,
    );
    const nextSeats = prev.map((s) => (picked.has(s.id) ? { ...s, taken: true } : s));
    seatsRef.current = nextSeats;
    setSeats(nextSeats);
  }, [concert.rules.stealBurst, timers]);

  useEffect(() => {
    const every = refreshCount > 0 ? Math.round(concert.steal * 0.82) : concert.steal;
    let id = 0;
    const startId = window.setTimeout(() => {
      id = window.setInterval(steal, every);
    }, 350);
    return () => {
      window.clearTimeout(startId);
      window.clearInterval(id);
    };
  }, [concert.steal, refreshCount, steal]);

  // 남은 좌석 수 / 구역별 카운트
  useEffect(() => {
    if (done.current) return;
    const free = seats.filter((s) => !s.taken).length;
    setTagText(`잔여 ${free}석`);
  }, [seats]);

  const finishPick = useCallback(
    (seat: Seat) => {
      done.current = true;
      setMineId(seat.id);
      setStatus(
        <>
          <b>{SECTION_LABEL[seat.sec]}</b> {seat.label} 확보!
        </>,
      );
      setTagText('확보!');
      ui.sound.coin();
      ui.flash('green');
      ui.buzz(20);
      ui.toast(`${SECTION_LABEL[seat.sec]} ${seat.label} 확보!`, 'good', 1500);
      timers.later(() => onPick(seat.sec, seat.label, seatMsNow(), missRef.current), 900);
    },
    [onPick, timers, ui],
  );

  const demote = useCallback(() => {
    if (done.current) return;
    const all = seatsRef.current;
    const pickFrom = (sec: SeatSectionKey): Seat[] => all.filter((s) => !s.taken && s.sec === sec);
    const pool = pickFrom('VIEW').length ? pickFrom('VIEW') : pickFrom('S');
    if (!pool.length) {
      done.current = true;
      ui.sound.fail();
      ui.flash('red');
      onTimeout();
      return;
    }
    const seat = pool[Math.floor(Math.random() * pool.length)];
    done.current = true;
    setMineId(seat.id);
    setTagText('강등 배정');
    setStatus(
      <>
        이선좌 2회 — <b>{SECTION_LABEL[seat.sec]}</b>으로 밀렸습니다
      </>,
    );
    ui.sound.error();
    ui.flash('red');
    ui.toast('이선좌 2회! 3층 시야제한석으로 배정됩니다', 'danger', 2200);
    timers.later(() => onDemote(seat.sec, seat.label, seatMsNow(), missRef.current), 1400);
  }, [onDemote, onTimeout, timers, ui]);

  const onSeatClick = (seat: Seat): void => {
    if (done.current) return;
    // v2: 극상 · 헬 — 빈 VIP 좌석을 눌러도 같은 순간 누른 사람에게 질 수 있다
    const lostRace = !seat.taken && seat.sec === 'VIP' && Math.random() < concert.rules.raceLoss;
    if (seat.taken || lostRace) {
      if (lostRace) {
        const nextSeats = seatsRef.current.map((s) => (s.id === seat.id ? { ...s, taken: true } : s));
        seatsRef.current = nextSeats;
        setSeats(nextSeats);
      }
      missRef.current += 1;
      setMiss(missRef.current);
      setBadId(seat.id);
      timers.later(() => setBadId((cur) => (cur === seat.id ? null : cur)), 320);
      ui.sound.error();
      ui.flash('red');
      ui.shake();
      ui.buzz([45, 35, 45]);
      ui.toast(lostRace ? '동시 클릭에 졌어요 — 이선좌!' : '이미 선택된 좌석입니다 — 이선좌!', 'danger', 1400);
      if (missRef.current >= 2) demote();
      return;
    }
    finishPick(seat);
  };

  useRaf(() => {
    if (done.current) return;
    const remain = Math.max(0, deadline.current - performance.now());
    setLeft(remain / 1000);
    if (remain <= 0) {
      done.current = true;
      ui.sound.fail();
      ui.flash('red');
      onTimeout();
    }
  });

  const groups = useMemo(() => SEAT_SECTIONS, []);

  // v2: 좌석 지름을 사용할 수 있는 가로 · 세로에 맞춘다
  const fitRef = useRef<HTMLDivElement | null>(null);
  const [seatPx, setSeatPx] = useState(0);
  useIsoLayoutEffect(() => {
    const el = fitRef.current;
    if (!el) return undefined;
    const measure = (): void => {
      const cs = window.getComputedStyle(el);
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const fixedH = cs.getPropertyValue('--fit-h').trim() === '1';
      const gap = 0.14; // 좌석 지름 대비 간격
      const rnoVar = parseFloat(cs.getPropertyValue('--rno-w'));
      const rnoW = Number.isFinite(rnoVar) ? rnoVar : 17;
      const byW = (w - rnoW) / (MAX_COLS + gap * (MAX_COLS - 1));
      let d = byW;
      if (fixedH && h > 0) {
        // 구역 이름 줄 높이(px) — 휴대폰 가로 화면에서는 이름을 숨겨 3px
        const labelVar = parseFloat(cs.getPropertyValue('--sect-label-h'));
        const labelH = Number.isFinite(labelVar) ? labelVar - 6 : 15;
        const sectGap = 6;
        const arc = 0.3; // 휘어진 줄이 차지하는 여유
        const byH = (h - SEAT_SECTIONS.length * (labelH + sectGap)) / (TOTAL_ROWS * (1 + gap) + arc * SEAT_SECTIONS.length);
        d = Math.min(byW, byH);
      }
      d = Math.max(12, Math.min(46, Math.floor(d)));
      setSeatPx((cur) => (cur === d ? cur : d));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <section className="screen screen--seat active" id="screen-seat" aria-label="3단계 좌석 선택">
      <div className="panel seat-panel">
        <div className="p-head">
          <span className="live-dot" />
          <span>좌석 선택</span>
          <span className="p-tag" data-testid="seat-tag">
            {tagText}
          </span>
        </div>

        <div className={`seat-timer${left < 3 ? ' urgent' : ''}`}>
          <i style={{ transform: `scaleX(${Math.max(0, left / (duration.current / 1000 || 1))})` }} />
          <b data-testid="seat-timer">{left.toFixed(1)}</b>
          <small>초</small>
        </div>

        <div className="stage-bar">
          <span>STAGE</span>
        </div>

        <div className="seat-fit" ref={fitRef}>
        <div
          className="seat-bowl"
          id="seatMap"
          data-testid="seat-map"
          style={seatPx ? ({ ['--seat' as string]: `${seatPx}px` } as React.CSSProperties) : undefined}
        >
          {groups.map((sec) => {
            const free = seats.filter((s) => s.sec === sec.key && !s.taken).length;
            const rows = Array.from({ length: sec.rows }, (_, i) => i + 1);
            return (
              <div className={`sect ${sec.cls}`} data-sec={sec.key} key={sec.key}>
                <div className="sect-label">
                  <b>{sec.label}</b>
                  <span>{sec.note}</span>
                  <span className="sect-count">{free}석</span>
                </div>
                {rows.map((row) => (
                  <div className="srow" key={row}>
                    <span className="rno">{row}</span>
                    <div className="seats" style={{ gridTemplateColumns: `repeat(${sec.cols},var(--seat,1fr))` }}>
                      {seats
                        .filter((s) => s.sec === sec.key && s.row === row)
                        .map((seat) => {
                          const cls = [
                            'seat',
                            seat.taken ? 'taken' : '',
                            goneIds.has(seat.id) ? 'gone' : '',
                            seat.id === mineId ? 'mine' : '',
                            seat.id === badId ? 'bad' : '',
                            sec.key === 'VIP' && !seat.taken ? 'blink' : '',
                          ]
                            .filter(Boolean)
                            .join(' ');
                          return (
                            <button
                              type="button"
                              key={seat.id}
                              className={cls}
                              data-id={seat.id}
                              data-sec={seat.sec}
                              data-testid={`seat-${seat.id}`}
                              aria-label={`${sec.label} ${seat.row}열 ${seat.col}번${seat.taken ? ' (이선좌)' : ''}`}
                              aria-pressed={seat.id === mineId}
                              style={{ ['--dx' as string]: ((seat.col - (sec.cols + 1) / 2) / ((sec.cols - 1) / 2)).toFixed(3) } as React.CSSProperties}
                              onPointerDown={(e) => {
                                // 누르는 순간 바로 판정 (손을 뗄 때까지 기다리면 그사이 좌석이 사라진다)
                                if (e.pointerType === 'mouse' && e.button !== 0) return;
                                onSeatClick(seat);
                              }}
                              onClick={(e) => {
                                if (e.detail === 0) onSeatClick(seat);
                              }}
                            />
                          );
                        })}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        </div>

        <div className="seat-legend">
          <span>
            <i className="sw vip" />
            VIP
          </span>
          <span>
            <i className="sw r" />
            R석
          </span>
          <span>
            <i className="sw s" />
            S석
          </span>
          <span>
            <i className="sw view" />
            시야제한
          </span>
          <span>
            <i className="sw taken" />
            이선좌
          </span>
        </div>

        <div className="seat-status" data-testid="seat-status">
          {status}
        </div>
        <div className="seat-miss">
          이선좌 <b>{miss}</b>/2
        </div>
      </div>

      <div className="stage-tip">
        <span className="st-i">3</span>
        <span>
          <RichText html={STAGE_TIPS.seat ?? ''} />
        </span>
      </div>
    </section>
  );
}
