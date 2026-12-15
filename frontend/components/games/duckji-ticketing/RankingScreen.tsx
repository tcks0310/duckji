'use client';
/* ==========================================================================
   RankingScreen.tsx — 오늘의 티켓팅 랭킹 (가상 NPC 또는 서버 랭킹)
   ========================================================================== */
import React from 'react';
import type { RankingEntry } from './types';
import type { StoredRun } from './storage';

export interface RankingScreenProps {
  entries: RankingEntry[];
  myRank: number;
  myBest: StoredRun | null;
  runsCount: number;
  totalParticipants: number;
  source: 'virtual' | 'server';
  dateLabel: string;
  onRetry: () => void;
  onHome: () => void;
}

export function RankingScreen({
  entries,
  myRank,
  myBest,
  runsCount,
  totalParticipants,
  source,
  dateLabel,
  onRetry,
  onHome,
}: RankingScreenProps): React.ReactElement {
  const top = entries.slice(0, 10);
  return (
    <section className="screen screen--ranking active" id="screen-ranking" aria-label="랭킹">
      <div className="panel rank-panel">
        <div className="p-head">
          <span className="live-dot" />
          <span>{source === 'server' ? '오늘의 티켓팅 랭킹 · 서버' : '오늘의 티켓팅 랭킹'}</span>
          <span className="p-tag">{dateLabel}</span>
        </div>
        <p className="rank-sub">
          {source === 'server'
            ? 'duckji.com 서버 랭킹 · 내 기록은 이 기기에도 저장됩니다'
            : '가상 랭킹 · 내 기록은 이 기기에 저장됩니다'}
        </p>

        <ol className="rank-list" data-testid="rank-list">
          {top.map((r, i) => {
            const rank = r.rank ?? i + 1;
            const cls = `rank-row${rank === 1 ? ' top1' : rank === 2 ? ' top2' : rank === 3 ? ' top3' : ''}${
              r.isMe ? ' me' : ''
            }`;
            return (
              <li className={cls} key={r.id ?? `${r.name}-${i}`}>
                <span className="rank-no">{rank}</span>
                <span className={`rank-grade g-${r.grade}`}>{r.grade}</span>
                <span className="rank-body">
                  <b>{r.name}</b>
                  <span>
                    {(r.seat ?? '') + (r.isMe && r.concertTitle ? ` · ${r.concertTitle}` : '')}
                  </span>
                </span>
                <span className="rank-time">{r.totalMs ? `${(r.totalMs / 1000).toFixed(2)}초` : '—'}</span>
              </li>
            );
          })}
        </ol>

        <div className="my-best" data-testid="my-best">
          {myBest ? (
            <>
              내 최고 기록 <b>{`${myBest.grade} · ${myBest.headline}`}</b>
              <br />
              {myBest.concertTitle} · {myBest.seat} · {(myBest.totalMs / 1000).toFixed(2)}초 · 총 {runsCount}판 ·{' '}
              {myRank > 0 ? `${myRank}위` : '순위 집계 중'} / {totalParticipants.toLocaleString('en-US')}명
            </>
          ) : (
            '첫 판을 뛰면 여기에 내 기록이 남습니다.'
          )}
        </div>

        <div className="res-actions">
          <button type="button" className="btn primary" id="btnRankRetry" onClick={onRetry}>
            한 판 더
          </button>
          <button type="button" className="btn ghost" id="btnRankHome" onClick={onHome}>
            공연 고르기
          </button>
        </div>
      </div>
    </section>
  );
}
