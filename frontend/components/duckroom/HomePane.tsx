'use client';

/* 진열장 아래 — 덕룸 소식 · 메뉴별 새 글 · 덕메 한마디 */

import { useEffect, useState } from 'react';
import type { IlchonReview, TabId, ViewerMode } from '../../data/duckroomData';
import { dateLabel } from '../../data/duckroomData';

export interface NewsItem {
  id: string;
  tab: TabId;
  label: string;
  title: string;
  at: number;
}

export interface MenuCount {
  tab: TabId;
  label: string;
  count: number;
  fresh: number;
}

interface HomePaneProps {
  viewer: ViewerMode;
  news: NewsItem[];
  counts: MenuCount[];
  reviews: IlchonReview[];
  viewerName: string;
  viewerIlchonName: string;
  onGoTab: (tab: TabId) => void;
  onPostReview: (text: string) => void;
  onDeleteReview: (id: string) => void;
  onReportReview?: (id: string) => void;
}

export function HomePane({ viewer, news, counts, reviews, viewerName, viewerIlchonName, onGoTab, onPostReview, onDeleteReview, onReportReview }: HomePaneProps) {
  const [text, setText] = useState('');
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  const isNew = (at: number): boolean => now > 0 && now - at < 86400000;

  return (
    <div className="dk-home">
      <section className="dk-card">
        <h3 className="dk-h3">덕룸 소식</h3>
        <div className="dk-counts" role="list" aria-label="메뉴별 새 글 / 전체">
          {counts.map((item) => (
            <button key={item.label} type="button" role="listitem" onClick={() => onGoTab(item.tab)} className={item.fresh > 0 ? 'fresh' : undefined}>
              <span className="n">{item.count}</span>
              <span className="nm">{item.label}</span>
              {item.fresh > 0 ? <em>+{item.fresh}</em> : null}
            </button>
          ))}
        </div>
        {news.length === 0 ? (
          <p className="dk-empty">아직 새 소식이 없어요.</p>
        ) : (
          <ul className="dk-news">
            {news.slice(0, 5).map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => onGoTab(item.tab)} title={`${item.label} · ${item.title}`}>
                  <span className="lb">{item.label}</span>
                  <span className="t">{item.title}</span>
                  {isNew(item.at) ? <i className="dk-new">N</i> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="dk-card">
        <h3 className="dk-h3">
          덕메 한마디 <small>{reviews.length}</small>
        </h3>
        {viewer === 'visitor' ? (
          <form
            className="dk-review-form"
            onSubmit={(event) => {
              event.preventDefault();
              const trimmed = text.trim();
              if (!trimmed) return;
              onPostReview(trimmed.slice(0, 50));
              setText('');
            }}
          >
            <span className="who">{viewerIlchonName}</span>
            <input value={text} maxLength={50} onChange={(event) => setText(event.target.value)} placeholder={`${viewerName}님의 한마디 (50자)`} aria-label="덕메 한마디" />
            <button type="submit" className="dk-mini-btn main">
              남기기
            </button>
          </form>
        ) : null}
        {reviews.length === 0 ? <p className="dk-empty">아직 덕메 한마디가 없어요.</p> : null}
        <ul className="dk-reviews">
          {reviews.map((review) => (
            <li key={review.id}>
              <p className="t">{review.text}</p>
              <span className="by">
                <b>{review.fromName}</b> · {review.ilchonName}
              </span>
              <time>{review.relativeLabel ?? (now ? dateLabel(review.at) : '')}</time>
              {viewer === 'owner' || review.mine ? (
                <button type="button" className="del" onClick={() => onDeleteReview(review.id)} aria-label={`${review.fromName}의 덕메 한마디 지우기`}>
                  ✕
                </button>
              ) : null}
              {onReportReview && !review.mine ? (
                <button type="button" className="del" onClick={() => onReportReview(review.id)} aria-label={`${review.fromName}의 덕메 한마디 신고`}>
                  신고
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
