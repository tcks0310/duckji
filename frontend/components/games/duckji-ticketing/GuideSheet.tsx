'use client';
/* ==========================================================================
   GuideSheet.tsx — 게임 방법 시트 (진행 순서 / 등급표 / 실전 팁)
   ========================================================================== */
import React, { useState } from 'react';
import { CONCERTS, GRADES, GUIDE_STEPS, TIPS } from './gameData';
import { GuideIcon } from './GuideIcons';
import { RichText } from './ui';
import type { GuideTab } from './types';

export interface GuideSheetProps {
  open: boolean;
  onClose: () => void;
  onStart: () => void;
  sound?: () => void;
}

export function GuideSheet({ open, onClose, onStart, sound }: GuideSheetProps): React.ReactElement | null {
  const [tab, setTab] = useState<GuideTab>('steps');
  if (!open) return null;

  const pick = (t: GuideTab): void => {
    setTab(t);
    sound?.();
  };

  return (
    <div className="sheet" role="presentation" data-testid="guide-sheet">
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet-panel" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">
        <header className="sheet-head">
          <div>
            <p className="sh-kicker">30초 실전 티켓팅</p>
            <h2 id="sheetTitle">게임 방법</h2>
          </div>
          <button type="button" className="icon-btn" aria-label="닫기" onClick={onClose}>
            ✕
          </button>
        </header>

        <div className="sheet-tabs">
          <button type="button" className={`tab${tab === 'steps' ? ' active' : ''}`} onClick={() => pick('steps')}>
            ① 진행 순서
          </button>
          <button type="button" className={`tab${tab === 'grades' ? ' active' : ''}`} onClick={() => pick('grades')}>
            ② 등급표
          </button>
          <button type="button" className={`tab${tab === 'tips' ? ' active' : ''}`} onClick={() => pick('tips')}>
            ③ 실전 팁
          </button>
        </div>

        <div className="sheet-body">
          <div className={`pane${tab === 'steps' ? ' active' : ''}`}>
            <div className="guide">
              {GUIDE_STEPS.map((s) => (
                <div className="guide-step" key={s.n}>
                  <div className="gs-ico">
                    <GuideIcon name={s.icon} />
                  </div>
                  <div>
                    <h4>
                      <em>{s.n}</em>
                      {s.title}
                    </h4>
                    <p>
                      <RichText html={s.body} />
                    </p>
                    <p className="gs-warn">{s.warn}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={`pane${tab === 'grades' ? ' active' : ''}`}>
            <table className="gtable">
              <thead>
                <tr>
                  <th>등급</th>
                  <th>판정</th>
                  <th>조건</th>
                </tr>
              </thead>
              <tbody>
                {GRADES.map((g) => (
                  <tr key={g.key}>
                    <td className={`g ${g.className.replace('g-', 'g')}`}>{g.key}</td>
                    <td className="tt">{g.title}</td>
                    <td>
                      {g.cond}
                      <br />
                      <span style={{ opacity: 0.6 }}>예: {g.sample}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={{ fontSize: 10.5, color: 'var(--muted-2)', lineHeight: 1.7, marginTop: 8 }}>
              점수는 100점에서 시작해 좌석 등급·반응속도·대기열 소요·이선좌·새로고침·보안문자 실수만큼 깎입니다. 어려운
              공연은 난이도 보너스가 붙습니다.
            </p>
            <h4 className="diff-h">공연별 난이도</h4>
            <div className="diff-table">
              {CONCERTS.map((c) => (
                <div className={`diff-row d${c.difficulty}`} key={c.id}>
                  <div className="dr-head">
                    <b>{c.diffLabel}</b>
                    <span className="dr-stars">{'★'.repeat(c.difficulty)}</span>
                    <span className="dr-bonus">
                      {c.difficulty === 3 ? '±0' : c.difficulty > 3 ? `+${(c.difficulty - 3) * 3}` : `−${(3 - c.difficulty) * 3}`}점
                    </span>
                  </div>
                  <p className="dr-title">{c.title}</p>
                  <ul>
                    {c.rules.traits.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                    <li>
                      좌석 {c.seatTime}초 · 보안문자 {c.capTime}초
                    </li>
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className={`pane${tab === 'tips' ? ' active' : ''}`}>
            <div className="tips">
              {TIPS.map((t, i) => (
                <div className="tip" key={i}>
                  <span className="n">{i + 1}</span>
                  <p>
                    <RichText html={t} />
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <footer className="sheet-foot">
          <button type="button" className="btn primary" onClick={onStart} data-testid="guide-start">
            알겠어, 예매 시작
          </button>
        </footer>
      </div>
    </div>
  );
}
