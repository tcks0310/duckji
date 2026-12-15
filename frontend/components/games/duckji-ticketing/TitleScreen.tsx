'use client';
/* ==========================================================================
   TitleScreen.tsx — 공연 목록 · 금손 기운 · 최고 기록 · 티커
   ========================================================================== */
import React from 'react';
import { TICKER_LINES } from './gameData';
import type { Concert } from './types';
import type { LuckInfo } from './scoring';
import { assetUrl } from './ui';
import type { StoredRun } from './storage';

export interface TitleScreenProps {
  concerts: Concert[];
  assetBasePath: string;
  best: StoredRun | null;
  runsCount: number;
  luck: LuckInfo | null;
  todayLabel: string;
  onBook: (concertId: string) => void;
  onGuide: () => void;
  onRanking: () => void;
}

export function TitleScreen({
  concerts,
  assetBasePath,
  best,
  runsCount,
  luck,
  todayLabel,
  onBook,
  onGuide,
  onRanking,
}: TitleScreenProps): React.ReactElement {
  return (
    <section className="screen screen--title active" id="screen-title" aria-label="타이틀">
      <div className="hero">
        <span className="hero-holo" aria-hidden="true" />
        <span className="hero-ring" aria-hidden="true" />
        <p className="hero-kicker">오늘도 피 말리는 티켓팅</p>
        <h1 className="hero-title">
          <span className="ht-gold">광클</span>
          <span className="ht-line">티켓팅</span>
        </h1>
        <p className="hero-desc">
          오픈 0.1초 · 대기열 수천 명 · 사라지는 VIP 포도알 · 삐뚤빼뚤 보안문자
          <br />
          <b>30초</b> 안에 뚫으면 당신도 금손
        </p>
        <div className="hero-chips">
          <span>⏱ 한 판 30초</span>
          <span>🎯 5단계</span>
          <span>🔥 난이도 3단계</span>
          <span>🏆 등급 랭킹</span>
        </div>
        <div className="hero-actions">
          <button type="button" className="btn primary big" id="btnMethod" onClick={onGuide}>
            게임방법 먼저 보기
          </button>
          <button type="button" className="btn ghost" id="btnRank" onClick={onRanking}>
            랭킹
          </button>
        </div>
      </div>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {TICKER_LINES.concat(TICKER_LINES).map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </div>
      </div>

      {best ? (
        <div className="best-card">
          <span className="bc-grade">{best.grade}</span>
          <div className="bc-body">
            <b>내 최고 기록 · {best.headline}</b>
            <span>
              {best.concertTitle} · {best.seat || '좌석 없음'} · 총 {(best.totalMs / 1000).toFixed(2)}초 · {runsCount}
              판
            </span>
          </div>
          <button type="button" onClick={onRanking}>
            랭킹 보기
          </button>
        </div>
      ) : null}

      {luck ? (
        <div className="luck">
          <div className="lk-stars">
            <b>{'★'.repeat(luck.stars) + '☆'.repeat(Math.max(0, 5 - luck.stars))}</b>
            <span>상위 {luck.percentile}%</span>
          </div>
          <div className="lk-body">
            <b>
              오늘의 금손 기운 · {luck.label}
              {luck.fromSite ? ' · duckji 운세 연동' : ''}
            </b>
            <p>{luck.text}</p>
          </div>
        </div>
      ) : null}

      <div className="section-head">
        <h2>오늘 오픈하는 공연</h2>
        <span>{todayLabel}</span>
      </div>
      <p className="credit-line">* 덕지 세계관 가상 공연입니다. 실제 예매가 아닙니다.</p>

      <div className="concert-list" id="concertList">
        {concerts.map((c) => (
          <article className={`concert diff-${c.difficulty}`} key={c.id} style={{ ['--c' as string]: c.accent }}>
            <div className={`poster${c.posters.length > 1 ? ' duo' : ''}`} style={{ ['--c' as string]: c.accent }}>
              {c.posters.map((file, i) => (
                <img key={i} src={assetUrl(assetBasePath, file)} alt={`${c.title} 포스터`} loading="eager" />
              ))}
              <span className="pbadge">{c.badge}</span>
              <span className="pdiff" title="난이도">
                {'★'.repeat(c.difficulty)}
                {'☆'.repeat(5 - c.difficulty)}
              </span>
            </div>
            <div className="cinfo">
              <p className="ckicker">{c.kicker}</p>
              <div className="cdiff-row">
                <span className={`cdiff d${c.difficulty}`}>
                  난이도 <b>{c.diffLabel}</b>
                  <i>{'★'.repeat(c.difficulty)}</i>
                </span>
                <span className="cbonus">
                  {c.difficulty > 3 ? `점수 +${(c.difficulty - 3) * 3}` : c.difficulty < 3 ? `점수 −${(3 - c.difficulty) * 3}` : '점수 ±0'}
                </span>
              </div>
              <h3>{c.title}</h3>
              <p className="csub">{c.sub}</p>
              <dl className="cmeta">
                <div>
                  <dt>일시</dt>
                  <dd>{c.date}</dd>
                </div>
                <div>
                  <dt>장소</dt>
                  <dd>{c.venue}</dd>
                </div>
                <div>
                  <dt>가격</dt>
                  <dd>{c.price}</dd>
                </div>
              </dl>
              <ul className="ctraits">
                {c.rules.traits.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <div className="cheat">
                <span>{c.heat}</span>
                <span>
                  좌석 {c.seatTime}초 · 보안문자 {c.capTime}초
                </span>
              </div>
              <button
                type="button"
                className="btn book"
                data-book={c.id}
                data-testid={`book-${c.id}`}
                onClick={() => onBook(c.id)}
              >
                예매하기
              </button>
            </div>
          </article>
        ))}
      </div>

      <div className="title-foot">
        <p>덕지티켓 고객센터 1544-0000 · 평일 09:00~18:00</p>
        <p>본 게임의 등급은 좌석 등급·반응속도·실수로 결정됩니다.</p>
      </div>
    </section>
  );
}
