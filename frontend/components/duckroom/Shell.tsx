'use client';

/* =====================================================================
   덕룸 화면 틀 (덕지 브랜드)
   · TopBar      : 버건디 헤더 — 덕룸 이름 · 방문 수 · BGM · 덕포인트 · 선물가게
   · NavPills    : 메뉴 알약 탭
   · ProfileCard : 덕캐 액자 · 기분 · 한마디 · 소개 · 덕력 지수 · 덕메 · 덕룸 투어
   ===================================================================== */

import { useState } from 'react';
import type { AvatarLook, BgmTrack, DuckroomOwner, IlchonFriend, TabId, ViewerMode } from '../../data/duckroomData';
import { formatWon } from '../../data/duckroomData';
import { Dp } from './Dp';
import { MinimiAvatar } from './MinimiAvatar';
import { MOODS } from './MinimiPane';

export interface HistoryLine {
  date: string;
  text: string;
}

export interface DuckStat {
  label: string;
  value: number;
  max: number;
}

/* ------------------------------ 헤더 ------------------------------ */

interface TopBarProps {
  viewer: ViewerMode;
  ownerName: string;
  handle: string;
  today: number;
  total: number;
  balance: number;
  track: BgmTrack | undefined;
  tracks: BgmTrack[];
  playing: boolean;
  begCount: number;
  onToggleBgm: () => void;
  onNextBgm: () => void;
  onOpenShop: () => void;
  onCharge: () => void;
  onGiftOwner: () => void;
  onApplyIlchon: () => void;
  onGuide: () => void;
  onToggleViewer?: () => void;
}

export function TopBar({
  viewer,
  ownerName,
  handle,
  today,
  total,
  balance,
  track,
  tracks,
  playing,
  begCount,
  onToggleBgm,
  onNextBgm,
  onOpenShop,
  onCharge,
  onGiftOwner,
  onApplyIlchon,
  onGuide,
  onToggleViewer,
}: TopBarProps) {
  const isOwner = viewer === 'owner';
  return (
    <header className="dk-top">
      <div className="dk-top-in">
        <div className="dk-brandmark" aria-label="덕룸">
          <span className="mk" aria-hidden="true">
            덕
          </span>
          <span className="wd">
            덕룸<small>DUCKROOM</small>
          </span>
        </div>
        <div className="dk-top-title">
          <h1>{ownerName}의 덕룸</h1>
          <p>
            <span className="url">duckji.com/{handle}</span>
            <span className="visits">
              오늘 <b>{formatWon(today)}</b> · 누적 <b>{formatWon(total)}</b>
            </span>
          </p>
        </div>

        <div className={`dk-top-bgm${playing ? ' playing' : ''}`}>
          <button type="button" className="ctl" onClick={onToggleBgm} aria-pressed={playing} aria-label={playing ? '배경음악 멈춤' : '배경음악 재생'} data-bgm-control="">
            {playing ? '❚❚' : '▶'}
          </button>
          <span className="t" title={track ? `${track.title} - ${track.artist}` : undefined}>
            <span className="run">{track ? `♪ ${track.title} — ${track.artist}` : '♪ BGM 없음'}</span>
          </span>
          <button type="button" className="ctl" onClick={onNextBgm} aria-label="다음 곡" disabled={tracks.length < 2} data-bgm-control="">
            ⏭
          </button>
        </div>

        <div className="dk-top-actions">
          {isOwner ? (
            <>
              <button type="button" className="dk-wallet" onClick={onCharge} aria-label={`덕포인트 ${formatWon(balance)}P, 충전하기`}>
                <Dp value={balance} />
                <span className="plus">충전</span>
              </button>
              <button type="button" className="dk-shopbtn" onClick={onOpenShop}>
                🎁 선물가게{begCount > 0 ? <em>{begCount}</em> : null}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="dk-shopbtn" onClick={onGiftOwner}>
                🎁 선물하기
              </button>
              <button type="button" className="dk-ghostbtn" onClick={onApplyIlchon}>
                ＋ 덕메 신청
              </button>
            </>
          )}
          <button type="button" className="dk-ghostbtn icon" onClick={onGuide} aria-label="사용법">
            ?
          </button>
        </div>
      </div>
      {onToggleViewer ? (
        <button type="button" className="dk-demo-toggle" onClick={onToggleViewer} title="데모 전용: 주인/방문자 화면 전환">
          {isOwner ? '👀 방문자 화면으로 보기' : '🏠 주인 화면으로 돌아가기'}
        </button>
      ) : null}
    </header>
  );
}

/* ------------------------------ 메뉴 ------------------------------ */

export const TAB_META: Record<TabId, { label: string; icon: string }> = {
  home: { label: '진열장', icon: '🏛' },
  goods: { label: '굿즈', icon: '🎁' },
  avatar: { label: '덕캐', icon: '🐥' },
  diary: { label: '덕질 일기', icon: '📔' },
  photos: { label: '사진', icon: '📷' },
  guest: { label: '방명록', icon: '💌' },
  admin: { label: '관리', icon: '⚙️' },
};

export function NavPills({ tabs, active, onChange, badges = {} }: { tabs: TabId[]; active: TabId; onChange: (tab: TabId) => void; badges?: Partial<Record<TabId, number>> }) {
  return (
    <nav className="dk-nav" aria-label="덕룸 메뉴">
      {tabs.map((tab) => (
        <button key={tab} type="button" className={active === tab ? 'on' : undefined} aria-current={active === tab ? 'page' : undefined} onClick={() => onChange(tab)}>
          <span aria-hidden="true">{TAB_META[tab].icon}</span>
          {TAB_META[tab].label}
          {badges[tab] ? <em aria-label={`새 소식 ${badges[tab]}개`}>{badges[tab]}</em> : null}
        </button>
      ))}
    </nav>
  );
}

/* ------------------------------ 프로필 카드 ------------------------------ */

interface ProfileCardProps {
  owner: DuckroomOwner;
  viewer: ViewerMode;
  look: AvatarLook;
  mood: string;
  statusText: string;
  intro: string;
  stats: DuckStat[];
  history: HistoryLine[];
  friends: IlchonFriend[];
  requestCount: number;
  onMoodChange: (mood: string) => void;
  onEditAvatar: () => void;
  onEditProfile: () => void;
  onOpenIlchon: () => void;
  onApplyIlchon: () => void;
  onVisitFriend: (friendId: string) => void;
  onRandom: () => void;
}

export function ProfileCard({
  owner,
  viewer,
  look,
  mood,
  statusText,
  intro,
  stats,
  history,
  friends,
  requestCount,
  onMoodChange,
  onEditAvatar,
  onEditProfile,
  onOpenIlchon,
  onApplyIlchon,
  onVisitFriend,
  onRandom,
}: ProfileCardProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const isOwner = viewer === 'owner';
  const moods = MOODS.includes(mood) ? MOODS : [mood, ...MOODS];

  return (
    <div className="dk-card dk-profile">
      <div className="dk-frame">
        <MinimiAvatar look={look} title={`${owner.name} 덕캐`} />
        {isOwner ? (
          <button type="button" className="edit" onClick={onEditAvatar}>
            덕캐 꾸미기
          </button>
        ) : null}
      </div>

      <div className="dk-id">
        <b>{owner.name}</b>
        <span className="lv">Lv.{owner.level}</span>
      </div>
      {statusText ? <p className="dk-say">“{statusText}”</p> : null}

      <div className="dk-mood">
        <span>오늘 기분</span>
        {isOwner ? (
          <select value={mood} onChange={(event) => onMoodChange(event.target.value)} aria-label="오늘 기분">
            {moods.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        ) : (
          <b>{mood}</b>
        )}
      </div>

      <div className="dk-intro">
        <p>{intro || (isOwner ? '소개글을 써 보세요' : '')}</p>
        {isOwner ? (
          <button type="button" className="dk-textlink" onClick={onEditProfile}>
            소개 수정
          </button>
        ) : null}
      </div>

      <ul className="dk-stats" aria-label="덕력 지수">
        {stats.map((stat) => (
          <li key={stat.label}>
            <span className="nm">{stat.label}</span>
            <span className="bar" aria-hidden="true">
              <i style={{ width: `${Math.min(100, Math.round((stat.value / Math.max(1, stat.max)) * 100))}%` }} />
            </span>
            <b>{stat.value}</b>
          </li>
        ))}
      </ul>

      <div className="dk-history">
        <button type="button" className="hd" aria-expanded={historyOpen} onClick={() => setHistoryOpen((value) => !value)}>
          덕질 히스토리 <i aria-hidden="true">{historyOpen ? '접기' : '펼치기'}</i>
        </button>
        {historyOpen ? (
          <ol>
            {history.map((line) => (
              <li key={`${line.date}-${line.text}`}>
                <time>{line.date}</time> {line.text}
              </li>
            ))}
          </ol>
        ) : null}
      </div>

      <div className="dk-mates">
        {isOwner ? (
          <button type="button" className="dk-textlink strong" onClick={onOpenIlchon}>
            덕메 {friends.length}명{requestCount > 0 ? <em>신청 {requestCount}</em> : null}
          </button>
        ) : (
          <button type="button" className="dk-mini-btn" onClick={onApplyIlchon}>
            ＋ 덕메 신청
          </button>
        )}
        <div className="dk-tour">
          <select
            value=""
            onChange={(event) => {
              if (event.target.value) onVisitFriend(event.target.value);
            }}
            aria-label="덕메의 덕룸 구경 가기"
          >
            <option value="">🚶 덕룸 투어 — 덕메 진열장 구경</option>
            {friends.map((friend) => (
              <option key={friend.id} value={friend.id}>
                {friend.name} ({friend.ilchonName})
              </option>
            ))}
          </select>
          <button type="button" className="dk-mini-btn" onClick={onRandom} title="아무 덕룸이나 구경 가기">
            🎲
          </button>
        </div>
      </div>
    </div>
  );
}
