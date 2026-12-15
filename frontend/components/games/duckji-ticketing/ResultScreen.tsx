'use client';
/* ==========================================================================
   ResultScreen.tsx — 5단계: 발권 결과 (등급 티켓 + 판정 + 스플릿 + 포인트)
   ========================================================================== */
import React, { useMemo } from 'react';
import { reactionTier, sectionLabel, seatZoneText } from './scoring';
import { makeBarcode } from './scoring';
import type { Concert, TicketResult } from './types';

export interface ResultScreenProps {
  concert: Concert;
  result: TicketResult;
  onRetry: () => void;
  onRanking: () => void;
  onSave: () => void;
}

function SplitCard({ label, value, unit, sub }: { label: string; value: string; unit: string; sub: string }) {
  return (
    <div className="split">
      <p className="sp-label">{label}</p>
      <p className="sp-val">
        {value}
        <span style={{ fontSize: 10, color: 'var(--muted-2)' }}> {unit}</span>
      </p>
      <p className="sp-sub">{sub}</p>
    </div>
  );
}

export function ResultScreen({ concert, result, onRetry, onRanking, onSave }: ResultScreenProps): React.ReactElement {
  const barcode = useMemo(() => makeBarcode(), []);
  const failed = result.failReason != null;

  const splits = [
    {
      label: '광클',
      value: result.reactionMs ? (result.reactionMs / 1000).toFixed(2) : '—',
      unit: result.reactionMs ? '초' : '',
      sub: result.earlyClicks
        ? `부정클릭 ${result.earlyClicks}회`
        : reactionTier(result.reactionMs || 0).label,
    },
    {
      label: '대기열',
      value: result.queueMs ? (result.queueMs / 1000).toFixed(1) : '—',
      unit: result.queueMs ? '초' : '',
      sub: result.queueTaps
        ? `연타 ${result.queueTaps}회`
        : result.failReason === 'queue'
          ? '시간 초과'
          : '',
    },
    {
      label: '좌석',
      value: result.seatMs && result.seatSection ? (result.seatMs / 1000).toFixed(1) : '—',
      unit: result.seatMs && result.seatSection ? '초' : '',
      sub: result.seatSection ? sectionLabel(result.seatSection) : '확보 실패',
    },
    {
      label: '보안문자',
      value: result.captchaMs && !failed ? (result.captchaMs / 1000).toFixed(1) : '—',
      unit: result.captchaMs && !failed ? '초' : '',
      sub: result.captchaErrors
        ? `${result.captchaErrors}회 실패`
        : result.failReason === 'captcha'
          ? '시간 초과'
          : '한 번에 통과',
    },
  ];

  const points: { text: string; minus: boolean }[] = [];
  if (!failed) {
    if (result.seatMiss === 0) points.push({ text: '이선좌 0회 — 좌석 판단이 정확했습니다', minus: false });
    if (result.earlyClicks === 0) points.push({ text: '부정클릭 없이 정확한 오픈 타이밍', minus: false });
    if (result.refreshCount === 0) points.push({ text: '새로고침 유혹을 참아냈습니다', minus: false });
    if (result.captchaErrors === 0) points.push({ text: '보안문자 한 번에 통과', minus: false });
    if (concert.difficulty > 3)
      points.push({
        text: `난이도 보너스 +${(concert.difficulty - 3) * 3}점 (${concert.diffLabel})`,
        minus: false,
      });
    points.push({
      text: `총 소요 ${(result.totalMs / 1000).toFixed(2)}초 · 점수 ${result.score.toFixed(1)}점`,
      minus: false,
    });
  } else {
    points.push({ text: `예매 실패 — ${result.headline}`, minus: false });
  }
  if (!failed && concert.difficulty < 3)
    points.push({ text: `난이도 보정 −${(3 - concert.difficulty) * 3}점 (${concert.diffLabel} · 입문)`, minus: true });
  if (result.seatMiss > 0) points.push({ text: `이선좌 ${result.seatMiss}회 (−${result.seatMiss * 5}점)`, minus: true });
  if (result.refreshCount > 0)
    points.push({ text: `새로고침 ${result.refreshCount}회 (−${result.refreshCount * 12}점)`, minus: true });
  if (result.earlyClicks > 0)
    points.push({ text: `부정클릭 ${result.earlyClicks}회 (−${result.earlyClicks * 10}점)`, minus: true });

  return (
    <section className="screen screen--result active" id="screen-result" aria-label="5단계 발권 결과">
      <div className="result">
        <div className={`ticket${failed ? ' void' : ''}`} id="ticket" data-testid="ticket">
          <div className="tk-head">
            <span className="tk-brand">🎫 덕지티켓</span>
            <span className="tk-kind">E-TICKET</span>
          </div>
          <div className="tk-body">
            <p className="tk-kicker">{concert.kicker}</p>
            <h2>{concert.title}</h2>
            <p className="tk-meta">
              {concert.date} · {concert.venue}
            </p>
            <div className="tk-seat">
              <span className="tk-sec">{failed ? '전석 매진' : sectionLabel(result.seatSection)}</span>
              <b>{result.seatLabel ?? '좌석 없음'}</b>
            </div>
          </div>
          <div className="tk-perf" aria-hidden="true" />
          <div className="tk-stub">
            <div className="stub-left">
              <p className="stub-label">ZONE / ROW / SEAT</p>
              <p className="stub-zone">{seatZoneText(result.seatSection, result.seatLabel)}</p>
              <p className="stub-no">{result.ticketNo}</p>
              <div className="barcode" style={{ background: barcode }} />
            </div>
            <div className={`stub-grade g-${result.grade}`} data-testid="ticket-grade">
              {result.grade}
            </div>
          </div>
          <div className="tk-stamp">{result.headline}</div>
        </div>

        <div className="res-head">
          <p className="res-kicker">예매 결과</p>
          <h2 data-testid="result-headline">{result.headline}</h2>
          <p className="res-desc">{result.desc}</p>
        </div>

        <div className="splits">
          {splits.map((s) => (
            <SplitCard key={s.label} label={s.label} value={s.value} unit={s.unit} sub={s.sub} />
          ))}
        </div>

        <div className="res-points">
          {points.map((p, i) => (
            <p className={`pt${p.minus ? ' minus' : ''}`} key={i}>
              {p.text}
            </p>
          ))}
          <p className="pt" data-testid="dp-reward">
            덕포인트 +{result.dpReward} DP · 로그인하면 적립돼요
          </p>
        </div>

        <div className="res-actions">
          <button type="button" className="btn primary" id="btnRetry" onClick={onRetry}>
            다시 도전
          </button>
          <button type="button" className="btn ghost" id="btnRankGo" onClick={onRanking}>
            랭킹 보기
          </button>
          <button type="button" className="btn ghost" id="btnSave" onClick={onSave}>
            티켓 저장
          </button>
        </div>
      </div>
    </section>
  );
}
