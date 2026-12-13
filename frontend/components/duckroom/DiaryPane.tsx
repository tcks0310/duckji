'use client';

/* 다이어리 — 달력 + 날짜별 일기 (기분·날씨·공개범위) */

import { useEffect, useMemo, useState } from 'react';
import type { DiaryEntry, DiaryVisibility, ViewerMode } from '../../data/duckroomData';
import { isoDate } from '../../data/duckroomData';

const MOODS = ['😆', '🥰', '🤩', '😌', '😴', '😭', '😡', '🤔'];
const WEATHERS = ['☀️', '⛅', '☁️', '🌧️', '❄️', '🌙'];
const VIS_LABEL: Record<DiaryVisibility, string> = { all: '전체공개', ilchon: '덕메공개', me: '비공개' };
const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

interface DiaryPaneProps {
  viewer: ViewerMode;
  /** 방문자가 덕메면 덕메공개 글도 보입니다 */
  viewerIsIlchon: boolean;
  entries: DiaryEntry[];
  onAdd: (entry: Omit<DiaryEntry, 'id' | 'createdAt'>) => void;
  onDelete: (id: string) => void;
}

function parseYm(date: string): { y: number; m: number } {
  const [y, m] = date.split('-').map(Number);
  return { y, m };
}

export function DiaryPane({ viewer, viewerIsIlchon, entries, onAdd, onDelete }: DiaryPaneProps) {
  const visible = useMemo(
    () =>
      entries
        .filter((entry) => viewer === 'owner' || entry.visibility === 'all' || (entry.visibility === 'ilchon' && viewerIsIlchon))
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt)),
    [entries, viewer, viewerIsIlchon],
  );

  const [ym, setYm] = useState(() => parseYm(visible[0]?.date ?? '2026-12-01'));
  const [day, setDay] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [today, setToday] = useState('');
  const [form, setForm] = useState({ date: '', mood: MOODS[0], weather: WEATHERS[0], text: '', visibility: 'all' as DiaryVisibility });

  useEffect(() => {
    const value = isoDate(new Date());
    setToday(value);
    setForm((prev) => ({ ...prev, date: prev.date || value }));
  }, []);

  const monthKey = `${ym.y}-${String(ym.m).padStart(2, '0')}`;
  const daysWith = new Set(visible.filter((entry) => entry.date.startsWith(monthKey)).map((entry) => entry.date));
  const firstDow = new Date(ym.y, ym.m - 1, 1).getDay();
  const daysInMonth = new Date(ym.y, ym.m, 0).getDate();
  const cells: (number | null)[] = [...Array.from({ length: firstDow }, () => null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const list = visible.filter((entry) => (day ? entry.date === day : entry.date.startsWith(monthKey)));

  const moveMonth = (delta: number): void => {
    setDay(null);
    setYm((prev) => {
      const m = prev.m + delta;
      if (m < 1) return { y: prev.y - 1, m: 12 };
      if (m > 12) return { y: prev.y + 1, m: 1 };
      return { y: prev.y, m };
    });
  };

  const submit = (): void => {
    const text = form.text.trim();
    if (!text || !form.date) return;
    onAdd({ date: form.date, mood: form.mood, weather: form.weather, text: text.slice(0, 1000), visibility: form.visibility });
    setForm((prev) => ({ ...prev, text: '' }));
    setWriting(false);
    setYm(parseYm(form.date));
    setDay(form.date);
  };

  return (
    <section className="dk-pane">
      <header className="dk-pane-head row">
        <h2>다이어리</h2>
        {viewer === 'owner' ? (
          <button type="button" className={`dk-btn sm${writing ? '' : ' main'}`} onClick={() => setWriting((value) => !value)}>
            {writing ? '닫기' : '✏️ 오늘 일기 쓰기'}
          </button>
        ) : null}
      </header>

      {writing ? (
        <div className="dk-diary-form">
          <div className="dk-row wrap">
            <label className="dk-field inline">
              <span>날짜</span>
              <input type="date" value={form.date} max={today || undefined} onChange={(event) => setForm({ ...form, date: event.target.value })} />
            </label>
            <div className="dk-emoji-pick" role="radiogroup" aria-label="기분">
              {MOODS.map((mood) => (
                <button key={mood} type="button" role="radio" aria-checked={form.mood === mood} className={form.mood === mood ? 'on' : undefined} onClick={() => setForm({ ...form, mood })}>
                  {mood}
                </button>
              ))}
            </div>
            <div className="dk-emoji-pick" role="radiogroup" aria-label="날씨">
              {WEATHERS.map((weather) => (
                <button key={weather} type="button" role="radio" aria-checked={form.weather === weather} className={form.weather === weather ? 'on' : undefined} onClick={() => setForm({ ...form, weather })}>
                  {weather}
                </button>
              ))}
            </div>
          </div>
          <textarea value={form.text} maxLength={1000} rows={5} placeholder="오늘의 덕질 기록" onChange={(event) => setForm({ ...form, text: event.target.value })} aria-label="일기 내용" />
          <div className="dk-row">
            <div className="dk-seg" role="radiogroup" aria-label="공개 범위">
              {(Object.keys(VIS_LABEL) as DiaryVisibility[]).map((key) => (
                <button key={key} type="button" role="radio" aria-checked={form.visibility === key} className={form.visibility === key ? 'on' : undefined} onClick={() => setForm({ ...form, visibility: key })}>
                  {VIS_LABEL[key]}
                </button>
              ))}
            </div>
            <button type="button" className="dk-btn main" onClick={submit} disabled={!form.text.trim()}>
              저장
            </button>
          </div>
        </div>
      ) : null}

      <div className="dk-diary">
        <div className="dk-cal">
          <div className="dk-cal-head">
            <button type="button" onClick={() => moveMonth(-1)} aria-label="이전 달">
              ‹
            </button>
            <b>
              {ym.y}.{String(ym.m).padStart(2, '0')}
            </b>
            <button type="button" onClick={() => moveMonth(1)} aria-label="다음 달">
              ›
            </button>
          </div>
          <div className="dk-cal-grid">
            {DAY_NAMES.map((name, index) => (
              <span key={name} className={`dow${index === 0 ? ' sun' : index === 6 ? ' sat' : ''}`}>
                {name}
              </span>
            ))}
            {cells.map((cell, index) => {
              if (cell === null) return <span key={`e${index}`} />;
              const key = `${monthKey}-${String(cell).padStart(2, '0')}`;
              const has = daysWith.has(key);
              return (
                <button
                  key={key}
                  type="button"
                  className={['d', has ? 'has' : '', day === key ? 'on' : '', key === today ? 'today' : '', index % 7 === 0 ? 'sun' : ''].filter(Boolean).join(' ')}
                  onClick={() => setDay(day === key ? null : key)}
                  aria-label={`${cell}일${has ? ', 일기 있음' : ''}`}
                  aria-pressed={day === key}
                >
                  {cell}
                </button>
              );
            })}
          </div>
          {day ? (
            <button type="button" className="dk-btn sm block" onClick={() => setDay(null)}>
              {ym.m}월 전체 보기
            </button>
          ) : null}
        </div>

        <div className="dk-diary-list">
          {list.length === 0 ? (
            <p className="dk-empty">{day ? '이 날은 일기가 없어요.' : '이 달에는 일기가 없어요.'}</p>
          ) : (
            list.map((entry) => {
              const date = new Date(`${entry.date}T00:00:00`);
              return (
                <article key={entry.id} className="dk-diary-entry">
                  <header>
                    <b>
                      {entry.date.replace(/-/g, '.')} ({DAY_NAMES[date.getDay()]})
                    </b>
                    <span className="mw">
                      {entry.mood} {entry.weather}
                    </span>
                    <em className={`vis v-${entry.visibility}`}>{VIS_LABEL[entry.visibility]}</em>
                    {viewer === 'owner' ? (
                      <button type="button" className="del" onClick={() => onDelete(entry.id)} aria-label="일기 지우기">
                        삭제
                      </button>
                    ) : null}
                  </header>
                  <p>{entry.text}</p>
                </article>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
