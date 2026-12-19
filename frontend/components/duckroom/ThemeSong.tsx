'use client';

/* =====================================================================
   방 테마곡 — 음원을 틀지 않고 각자의 스트리밍 앱으로 '듣기' 링크를 보냅니다.
   · 방문자는 자기 앱·자기 이용권으로 들으니 덕지가 음원을 송출하지 않습니다.
   · 허용된 서비스(멜론·지니·플로·벅스·바이브·유튜브 뮤직·애플 뮤직·스포티파이)의 https 링크만 저장.
   ===================================================================== */

import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';
import type { BgmTrack, ThemeSong, ViewerMode } from '../../data/duckroomData';
import { formatWon, trackLabel } from '../../data/duckroomData';
import { THEME_SERVICES, THEME_SERVICE_MAP, detectThemeService, sanitizeThemeSong } from '../../data/musicProviders';

export function ThemeSongCard({ song, viewer, onEdit }: { song: ThemeSong | null; viewer: ViewerMode; onEdit?: () => void }) {
  if (!song) {
    if (viewer !== 'owner' || !onEdit) return null;
    return (
      <section className="dk-card dk-theme-song empty">
        <span className="ic" aria-hidden="true">
          🎵
        </span>
        <p>
          <b>이 방의 테마곡</b>을 정해 보세요. 방문자가 멜론·지니 같은 자기 앱에서 바로 들을 수 있어요.
        </p>
        <button type="button" className="dk-mini-btn main" onClick={onEdit}>
          테마곡 정하기
        </button>
      </section>
    );
  }
  const services = THEME_SERVICES.filter((service) => song.links[service.id]);
  return (
    <section className="dk-card dk-theme-song" aria-label="이 방의 테마곡">
      <span className="ic" aria-hidden="true">
        🎵
      </span>
      <div className="info">
        <small>이 방의 테마곡</small>
        <b>{song.title}</b>
        <span>{song.artist}</span>
        {song.note ? <em>“{song.note}”</em> : null}
      </div>
      <div className="links">
        {services.map((service) => (
          <a
            key={service.id}
            href={song.links[service.id]}
            target="_blank"
            rel="noopener noreferrer"
            className="dk-listen"
            style={{ '--svc': service.color } as CSSProperties}
          >
            {service.name}에서 듣기
          </a>
        ))}
        {viewer === 'owner' && onEdit ? (
          <button type="button" className="dk-mini-btn ghost" onClick={onEdit}>
            바꾸기
          </button>
        ) : null}
      </div>
    </section>
  );
}

export function ThemeSongEditor({ song, onSave, onToast }: { song: ThemeSong | null; onSave: (song: ThemeSong | null) => void; onToast: (message: string) => void }) {
  const [title, setTitle] = useState(song?.title ?? '');
  const [artist, setArtist] = useState(song?.artist ?? '');
  const [note, setNote] = useState(song?.note ?? '');
  const [links, setLinks] = useState<Partial<Record<string, string>>>(song?.links ?? {});
  const [paste, setPaste] = useState('');
  useEffect(() => {
    setTitle(song?.title ?? '');
    setArtist(song?.artist ?? '');
    setNote(song?.note ?? '');
    setLinks(song?.links ?? {});
  }, [song]);

  const addLink = (): void => {
    const value = paste.trim();
    const service = detectThemeService(value);
    if (!service) {
      onToast('멜론·지니·플로·벅스·바이브·유튜브 뮤직·애플 뮤직·스포티파이의 https 곡 링크만 넣을 수 있어요');
      return;
    }
    setLinks((prev) => ({ ...prev, [service]: value }));
    setPaste('');
    onToast(`${THEME_SERVICE_MAP[service].name} 링크를 넣었어요`);
  };

  const save = (): void => {
    const clean = sanitizeThemeSong({ title, artist, note, links });
    if (!clean) {
      onToast('곡 제목을 적어 주세요');
      return;
    }
    if (Object.keys(clean.links).length === 0) {
      onToast('듣기 링크를 하나 이상 넣어 주세요');
      return;
    }
    onSave(clean);
    onToast('테마곡을 정했어요 🎵');
  };

  return (
    <section className="dk-pane dk-theme-editor">
      <h3 className="dk-h3">
        방 테마곡 <small>음원은 틀지 않고, 방문자를 각자의 앱으로 보내요</small>
      </h3>
      <div className="grid">
        <label>
          곡 제목
          <input value={title} maxLength={40} onChange={(event) => setTitle(event.target.value)} placeholder="예) Y (Please Tell Me Why)" />
        </label>
        <label>
          가수
          <input value={artist} maxLength={30} onChange={(event) => setArtist(event.target.value)} placeholder="예) 프리스타일" />
        </label>
        <label className="wide">
          한 줄 (선택)
          <input value={note} maxLength={50} onChange={(event) => setNote(event.target.value)} placeholder="예) 이 노래 들으면서 피규어 닦아요" />
        </label>
      </div>
      <div className="dk-player-row">
        <input value={paste} onChange={(event) => setPaste(event.target.value)} placeholder="스트리밍 앱의 곡 링크 붙여넣기 (https://…)" aria-label="곡 링크" />
        <button type="button" className="dk-mini-btn main" onClick={addLink}>
          링크 넣기
        </button>
      </div>
      <ul className="dk-theme-links">
        {THEME_SERVICES.filter((service) => links[service.id]).map((service) => (
          <li key={service.id}>
            <b style={{ color: service.color }}>{service.name}</b>
            <span>{links[service.id]}</span>
            <button
              type="button"
              className="dk-mini-btn ghost"
              onClick={() =>
                setLinks((prev) => {
                  const next = { ...prev };
                  delete next[service.id];
                  return next;
                })
              }
            >
              빼기
            </button>
          </li>
        ))}
      </ul>
      <p className="tiny">곡 링크는 각 앱에서 [공유 → 링크 복사]로 얻을 수 있어요. 방문자는 자기 계정·이용권으로 듣습니다.</p>
      <div className="dk-row end">
        {song ? (
          <button
            type="button"
            className="dk-mini-btn ghost"
            onClick={() => {
              onSave(null);
              onToast('테마곡을 내렸어요');
            }}
          >
            테마곡 내리기
          </button>
        ) : null}
        <button type="button" className="dk-mini-btn main" onClick={save}>
          저장
        </button>
      </div>
    </section>
  );
}

/**
 * 이 방의 BGM — 테마곡 링크가 꺼져 있을 때(기본) 홈에 보여 주는 카드.
 * 바깥 음원 앱으로 보내지 않고, 덕룸 오리지널 BGM을 듣고 바로 사게 합니다.
 */
export function RoomBgmCard({
  track,
  viewer,
  playing,
  owned,
  price,
  onToggle,
  onBuy,
  onChange,
  onShop,
}: {
  track: BgmTrack;
  viewer: ViewerMode;
  playing: boolean;
  /** 보고 있는 사람이 이 곡을 가졌는지 */
  owned: boolean;
  price: number;
  onToggle: () => void;
  onBuy: () => void;
  /** 주인: BGM 바꾸기 (관리 › BGM) */
  onChange?: () => void;
  onShop: () => void;
}) {
  const label = trackLabel(track);
  return (
    <section className={`dk-card dk-room-bgm${playing ? ' playing' : ''}`} aria-label="이 방의 BGM">
      <button type="button" className="lp" onClick={onToggle} aria-label={playing ? 'BGM 멈추기' : 'BGM 듣기'} data-bgm-control="">
        <i aria-hidden="true" />
        <span className="state" aria-hidden="true">
          {playing ? '❚❚' : '▶'}
        </span>
      </button>
      <div className="info">
        <small>
          이 방의 BGM <em className={`dk-track-tag${track.aiGenerated ? ' ai' : ''}`}>{label}</em>
        </small>
        <b>{track.title}</b>
        <span>
          {track.artist}
          {track.mood ? ` · ${track.mood}` : ''}
        </span>
      </div>
      <div className="acts">
        {viewer === 'owner' ? (
          <>
            {onChange ? (
              <button type="button" className="dk-mini-btn" onClick={onChange}>
                BGM 바꾸기
              </button>
            ) : null}
            <button type="button" className="dk-mini-btn main" onClick={onShop}>
              BGM 상점
            </button>
          </>
        ) : owned || price <= 0 ? (
          <span className="have">✓ 내 보관함에 있어요</span>
        ) : (
          <button type="button" className="dk-mini-btn gold" onClick={onBuy}>
            🎁 이 BGM 나도 사기 · {formatWon(price)}P
          </button>
        )}
      </div>
    </section>
  );
}

