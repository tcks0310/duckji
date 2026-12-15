'use client';
/* ==========================================================================
   Rail.tsx — 진행 스테퍼(모바일) + 우측 레일(와이드 980px 이상)
   ========================================================================== */
import React from 'react';
import { STEP_NAMES } from './gameData';
import { RichText, assetUrl } from './ui';
import type { Concert, RankingEntry, ScreenName } from './types';

const STEPS: ScreenName[] = ['clock', 'queue', 'seat', 'captcha', 'result'];

export function Stepper({ screen }: { screen: ScreenName }): React.ReactElement | null {
  const active = STEPS.indexOf(screen);
  if (active < 0) return null;
  return (
    <nav className="stepper show" aria-label="진행 단계" data-testid="stepper">
      {STEP_NAMES.map((name, i) => (
        <div
          className={`step${i === active ? ' on' : ''}${active > i ? ' done' : ''}`}
          data-step={STEPS[i]}
          key={name}
        >
          <i>{i + 1}</i>
          <span>{name}</span>
        </div>
      ))}
    </nav>
  );
}

export interface RailProps {
  concert: Concert;
  screen: ScreenName;
  entries: RankingEntry[];
  tip: string;
  assetBasePath: string;
}

export function Rail({ concert, screen, entries, tip, assetBasePath }: RailProps): React.ReactElement {
  const idx = STEPS.indexOf(screen);
  const current = idx < 0 ? -1 : idx;
  return (
    <aside className="rail" aria-hidden="true">
      <div className="rail-card">
        <h3>
          지금 공연 <span>{concert.diffLabel}</span>
        </h3>
        <div className="rail-poster">
          <div className="rp-img">
            <img src={assetUrl(assetBasePath, concert.posters[0])} alt="" />
          </div>
          <div className="rp-txt">
            <b>{concert.title}</b>
            <span>{concert.date}</span>
            <span>{concert.venue}</span>
          </div>
        </div>
      </div>

      <div className="rail-card">
        <h3>
          진행 단계 <span>{current < 0 ? '대기' : `${current + 1}/5`}</span>
        </h3>
        <div className="rail-steps">
          {STEP_NAMES.map((name, i) => (
            <div className={`rail-step${i === current ? ' on' : current > i ? ' done' : ''}`} key={name}>
              <i>{current > i ? '✓' : i + 1}</i>
              {name}
            </div>
          ))}
        </div>
      </div>

      <div className="rail-card">
        <h3>
          오늘의 랭킹 <span>TOP 5</span>
        </h3>
        <div className="rail-rank">
          {entries.slice(0, 5).map((r, i) => (
            <div className="rr" key={r.id ?? `${r.name}-${i}`}>
              <b>{i + 1}</b>
              <span className="rrg">{r.grade}</span>
              <span className="rrn">{r.name}</span>
              <span className="rrt">{(r.totalMs / 1000).toFixed(1)}초</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rail-card">
        <h3>
          실전 팁 <span>∞</span>
        </h3>
        <div className="rail-tip-text">
          <RichText html={tip} />
        </div>
      </div>
    </aside>
  );
}
