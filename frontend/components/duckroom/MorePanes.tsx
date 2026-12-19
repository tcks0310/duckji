'use client';

/* 프로필 · BGM · 관리 탭 */

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import type { AvatarLook, BgmTrack, DuckroomOwner, HompySkin, ViewerMode } from '../../data/duckroomData';
import { formatWon, trackLabel } from '../../data/duckroomData';
import { SHOP_ITEM_MAP, shopId } from '../../data/shopCatalog';
import { Dp } from './Dp';
import { MinimiAvatar } from './MinimiAvatar';
import type { HistoryLine } from './Shell';
import { ShopPreview } from './ShopPreview';

/* ------------------------------ 프로필 ------------------------------ */

interface ProfilePaneProps {
  viewer: ViewerMode;
  owner: DuckroomOwner;
  look: AvatarLook;
  mood: string;
  intro: string;
  facts: { label: string; value: ReactNode }[];
  history: HistoryLine[];
  editRequest: number;
  onSaveIntro: (text: string) => void;
}

export function ProfilePane({ viewer, owner, look, mood, intro, facts, history, editRequest, onSaveIntro }: ProfilePaneProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(intro);
  useEffect(() => {
    if (editRequest > 0) {
      setDraft(intro);
      setEditing(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editRequest]);

  return (
    <section className="dk-pane dk-profile-pane">
      <h3 className="dk-h3">
        프로필 <small>{owner.name}님</small>
      </h3>
      <div className="dk-prof-top">
        <div className="dk-prof-mini">
          <MinimiAvatar look={look} title={`${owner.name} 덕캐`} />
          <span className="mood">{mood}</span>
        </div>
        <dl className="dk-prof-facts">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="dk-prof-intro">
        <div className="dk-subhead">
          <b>소개글</b>
          {viewer === 'owner' && !editing ? (
            <button type="button" className="dk-mini-btn" onClick={() => {
              setDraft(intro);
              setEditing(true);
            }}>
              수정
            </button>
          ) : null}
        </div>
        {editing ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onSaveIntro(draft.trim().slice(0, 200));
              setEditing(false);
            }}
          >
            <textarea value={draft} maxLength={200} rows={4} onChange={(event) => setDraft(event.target.value)} aria-label="소개글" />
            <div className="dk-row end">
              <span className="tiny">{draft.length}/200</span>
              <button type="button" className="dk-mini-btn" onClick={() => setEditing(false)}>
                취소
              </button>
              <button type="submit" className="dk-mini-btn main">
                저장
              </button>
            </div>
          </form>
        ) : (
          <p className="dk-prof-text">{intro || '아직 소개글이 없어요.'}</p>
        )}
      </div>

      <div className="dk-prof-history">
        <div className="dk-subhead">
          <b>덕질 히스토리</b>
        </div>
        <ol>
          {history.map((line) => (
            <li key={`${line.date}-${line.text}`}>
              <time>{line.date}</time>
              <span>{line.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------ BGM ------------------------------ */

interface JukeboxPaneProps {
  viewer: ViewerMode;
  owned: BgmTrack[];
  current: BgmTrack | undefined;
  playing: boolean;
  onPlay: (trackId: string) => void;
  onOpenShop: () => void;
}

export function JukeboxPane({ viewer, owned, current, playing, onPlay, onOpenShop }: JukeboxPaneProps) {
  return (
    <section className="dk-pane dk-jukebox-pane">
      <h3 className="dk-h3">
        BGM <small>보유 {owned.length}곡</small>
      </h3>
      <table className="dk-table">
        <thead>
          <tr>
            <th scope="col">번호</th>
            <th scope="col">곡명</th>
            <th scope="col">아티스트</th>
            <th scope="col">
              <span className="sr-only">재생</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {owned.map((track, index) => {
            const isCurrent = current?.id === track.id;
            return (
              <tr key={track.id} className={isCurrent ? 'on' : undefined}>
                <td className="no">{index + 1}</td>
                <td>
                  {isCurrent ? <b className="now">{playing ? '♪ 재생 중' : '대표곡'}</b> : null} {track.title}
                </td>
                <td className="dim">
                  {track.artist} <em className={`dk-track-tag${track.aiGenerated ? ' ai' : ''}`}>{trackLabel(track)}</em>
                </td>
                <td className="act">
                  {viewer === 'owner' ? (
                    <button type="button" className="dk-mini-btn" onClick={() => onPlay(track.id)} disabled={isCurrent && playing}>
                      {isCurrent ? '재생' : '대표곡으로'}
                    </button>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {viewer === 'owner' ? (
        <p className="dk-row end">
          <button type="button" className="dk-arrow-link" onClick={onOpenShop}>
            선물가게에서 BGM 더 보기
          </button>
        </p>
      ) : null}
      <p className="dk-fineprint">BGM은 덕지 오리지널 곡이에요. 한 번 사면 계속 들을 수 있어요.</p>
    </section>
  );
}

/* ------------------------------ 관리 ------------------------------ */

export type AdminSub = 'skin' | 'profile' | 'bgm' | 'ilchon' | 'point';

const ADMIN_TABS: { id: AdminSub; label: string }[] = [
  { id: 'skin', label: '스킨' },
  { id: 'profile', label: '프로필' },
  { id: 'bgm', label: 'BGM' },
  { id: 'ilchon', label: '덕메' },
  { id: 'point', label: '덕포인트' },
];

interface AdminPaneProps {
  sub: AdminSub;
  onSubChange: (sub: AdminSub) => void;
  profile: ReactNode;
  bgm: ReactNode;
  skins: HompySkin[];
  activeSkin: string;
  owns: (shopItemId: string) => boolean;
  assetBasePath: string;
  friendsCount: number;
  requestCount: number;
  balance: number;
  shownCount: number;
  onApplySkin: (skinId: string) => void;
  onBuySkin: (skinId: string) => void;
  onEditRoom: () => void;
  onOpenIlchon: () => void;
  onCharge: () => void;
  onOpenLedger: () => void;
}

export function AdminPane({
  sub,
  onSubChange,
  profile,
  bgm,
  skins,
  activeSkin,
  owns,
  assetBasePath,
  friendsCount,
  requestCount,
  balance,
  shownCount,
  onApplySkin,
  onBuySkin,
  onEditRoom,
  onOpenIlchon,
  onCharge,
  onOpenLedger,
}: AdminPaneProps) {
  return (
    <section className="dk-pane dk-admin">
      <h3 className="dk-h3">
        관리 <small>내 덕룸 설정</small>
      </h3>
      <div className="dk-subtabs" role="tablist" aria-label="관리 메뉴">
        {ADMIN_TABS.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={sub === item.id} className={sub === item.id ? 'on' : undefined} onClick={() => onSubChange(item.id)}>
            {item.label}
            {item.id === 'ilchon' && requestCount > 0 ? <em>{requestCount}</em> : null}
          </button>
        ))}
      </div>

      <div className="dk-admin-quick">
        <button type="button" className="dk-btn sm main" onClick={onEditRoom}>
          🏛 진열장 꾸미기
        </button>
        <span className="tiny">진열 {shownCount}점 · 진열장·조명·벽은 진열장 화면에서 바꿔요</span>
      </div>

      {sub === 'profile' ? profile : null}
      {sub === 'bgm' ? bgm : null}

      {sub === 'skin' ? (
        <div className="dk-skin-grid">
          {skins.map((skin) => {
            const sid = shopId('skin', skin.id);
            const have = owns(sid);
            const item = SHOP_ITEM_MAP[sid];
            const active = activeSkin === skin.id;
            return (
              <div key={skin.id} className={`dk-skin-card${active ? ' on' : ''}`}>
                <ShopPreview itemId={sid} assetBasePath={assetBasePath} />
                <b>{skin.name}</b>
                <small>{skin.desc}</small>
                {active ? (
                  <span className="st">✓ 사용 중</span>
                ) : have ? (
                  <button type="button" className="dk-mini-btn" onClick={() => onApplySkin(skin.id)}>
                    적용하기
                  </button>
                ) : (
                  <button type="button" className="dk-mini-btn main" onClick={() => onBuySkin(skin.id)}>
                    <Dp value={item?.price ?? 0} />
                    {item?.durationDays ? ` · ${item.durationDays}일` : ''}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : null}

      {sub === 'ilchon' ? (
        <div className="dk-admin-card">
          <p>
            덕메 <b>{friendsCount}명</b>
            {requestCount > 0 ? (
              <>
                {' '}
                · 새 덕메 신청 <b className="hot">{requestCount}건</b>
              </>
            ) : null}
          </p>
          <button type="button" className="dk-btn sm main" onClick={onOpenIlchon}>
            덕메 관리 열기
          </button>
        </div>
      ) : null}

      {sub === 'point' ? (
        <div className="dk-admin-card">
          <p>
            덕포인트 <b>{formatWon(balance)}P</b> <span className="tiny">(1P = 1원)</span>
          </p>
          <div className="dk-row">
            <button type="button" className="dk-btn sm main" onClick={onCharge}>
              충전하기
            </button>
            <button type="button" className="dk-btn sm" onClick={onOpenLedger}>
              사용 내역
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
