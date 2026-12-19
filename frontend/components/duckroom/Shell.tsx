'use client';

/* =====================================================================
   덕룸 화면 틀 (덕지 브랜드)
   · TopBar      : 버건디 헤더 — 덕룸 이름 · 레벨 뱃지 · 방문 수 · BGM 플레이어 · 덕포인트
   · NavPills    : 메뉴 알약 탭
   · ProfileCard : 덕캐 액자 · 덕지 레벨/덕력 · 대표 뱃지 · 덕력 지수 · 덕메 · 덕룸 투어
   ===================================================================== */

import { useState } from 'react';
import type { AvatarLook, BgmSource, BgmTrack, DuckroomOwner, IlchonFriend, TabId, ViewerMode } from '../../data/duckroomData';
import { formatWon } from '../../data/duckroomData';
import type { LevelBadgeDef } from '../../data/duckjiBadgeCatalog';
import { isBadgeSecretLocked, nextBadge } from '../../data/duckjiBadgeCatalog';
import { Dp } from './Dp';
import { MinimiAvatar } from './MinimiAvatar';
import { MOODS } from './MinimiPane';
import { BadgePin, badgeProgress } from './BadgePin';
import { BgmPlayer } from './BgmPlayer';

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

export interface TopBarBgmProps {
  source: BgmSource;
  track: BgmTrack | undefined;
  trackCount: number;
  playing: boolean;
  volume: number;
  ownsTrack: (id: string) => boolean;
  allowYoutube?: boolean;
  onToggle: () => void;
  onNext: () => void;
  onVolume: (volume: number) => void;
  onBuyTrack: (trackId: string) => void;
  onOpenStore: () => void;
  onOpenFurniture: () => void;
  onSourceChange: (source: BgmSource) => void;
  onToast: (message: string) => void;
  onReport?: (report: { kind: 'youtube'; id: string }) => void;
  onYoutubePlayingChange?: (playing: boolean) => void;
}

interface TopBarProps {
  viewer: ViewerMode;
  ownerName: string;
  handle: string;
  today: number;
  total: number;
  balance: number;
  begCount: number;
  /** 덕지 본 사이트 레벨 */
  level: number;
  levelTitle: string;
  /** 공식 캐릭터 이미지 기본 경로 */
  assetBasePath?: string;
  badge?: LevelBadgeDef;
  bgm: TopBarBgmProps;
  onOpenShop: () => void;
  onCharge: () => void;
  onGiftOwner: () => void;
  onApplyIlchon: () => void;
  onGuide: () => void;
  onCopyAddress: () => void;
  onShare: () => void;
  onOpenBadges: () => void;
  onToggleViewer?: () => void;
}

export function TopBar({
  viewer,
  ownerName,
  handle,
  today,
  total,
  balance,
  begCount,
  level,
  levelTitle,
  assetBasePath,
  badge,
  bgm,
  onOpenShop,
  onCharge,
  onGiftOwner,
  onApplyIlchon,
  onGuide,
  onCopyAddress,
  onShare,
  onOpenBadges,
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
          <h1>
            {ownerName}의 덕룸
            <button type="button" className="dk-level-chip" onClick={onOpenBadges} title="덕지 레벨 · 캐릭터 뱃지 도감">
              <BadgePin badge={badge} size={22} assetBasePath={assetBasePath} level={level} />
              <b>Lv.{level}</b>
              <span>{levelTitle}</span>
            </button>
          </h1>
          <p>
            <button type="button" className="url" onClick={onCopyAddress} title="내 덕룸 주소 복사">
              duckji.com/{handle}
              <i aria-hidden="true">⧉</i>
            </button>
            <button type="button" className="share" onClick={onShare} title="덕룸 공유 카드">
              🔗 공유
            </button>
            <span className="visits">
              오늘 <b>{formatWon(today)}</b> · 누적 <b>{formatWon(total)}</b>
            </span>
          </p>
        </div>

        <BgmPlayer viewer={viewer} {...bgm} />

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
  badges: { label: '뱃지', icon: '🎖️' },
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
  /** 공식 캐릭터 이미지 기본 경로 */
  assetBasePath?: string;
  /** 덕지 본 사이트 레벨·덕력 */
  level: number;
  exp: number;
  nextExp: number;
  levelTitle: string;
  /** 덕지 덕력 포인트 */
  points: number;
  badge?: LevelBadgeDef;
  badgeCount: number;
  onMoodChange: (mood: string) => void;
  onEditAvatar: () => void;
  onEditProfile: () => void;
  onOpenIlchon: () => void;
  onApplyIlchon: () => void;
  onVisitFriend: (friendId: string) => void;
  onRandom: () => void;
  onOpenBadges: () => void;
  onCopyAddress: () => void;
  onShare: () => void;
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
  assetBasePath,
  level,
  exp,
  nextExp,
  levelTitle,
  points,
  badge,
  badgeCount,
  onMoodChange,
  onEditAvatar,
  onEditProfile,
  onOpenIlchon,
  onApplyIlchon,
  onVisitFriend,
  onRandom,
  onOpenBadges,
  onCopyAddress,
  onShare,
}: ProfileCardProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const isOwner = viewer === 'owner';
  const moods = MOODS.includes(mood) ? MOODS : [mood, ...MOODS];
  const progress = badgeProgress(level);
  const upcoming = nextBadge(level);
  const expPercent = nextExp > 0 ? Math.min(100, Math.round((exp / nextExp) * 100)) : 100;

  return (
    <div className="dk-card dk-profile">
      <div className="dk-frame">
        <MinimiAvatar look={look} title={`${owner.name} 덕캐`} assetBasePath={assetBasePath} />
        {badge ? (
          <button type="button" className="dk-frame-badge" onClick={onOpenBadges} title={`${badge.name} · ${badge.material}`}>
            <BadgePin badge={badge} size={40} assetBasePath={assetBasePath} level={level} />
            <i>{badge.name}</i>
          </button>
        ) : null}
        {isOwner ? (
          <button type="button" className="edit" onClick={onEditAvatar}>
            덕캐 꾸미기
          </button>
        ) : null}
      </div>

      <div className="dk-id">
        <b>{owner.name}</b>
        <span className="lv">Lv.{level}</span>
        <span className="dk-level-title">{levelTitle}</span>
      </div>
      {statusText ? <p className="dk-say">“{statusText}”</p> : null}

      <div className="dk-levelbar" role="group" aria-label="덕지 레벨 진행">
        <div className="dk-levelbar-head">
          <span>덕지 레벨 {level} · 덕력 {formatWon(points)}P</span>
          <small>{nextExp > 0 ? `${formatWon(exp)} / ${formatWon(nextExp)} EXP` : 'MAX'}</small>
        </div>
        <span className="dk-levelbar-track">
          <i style={{ width: `${expPercent}%` }} />
        </span>
        <div className="dk-levelbar-foot">
          {upcoming ? (
            <button type="button" className="dk-textlink" onClick={onOpenBadges}>
              다음 뱃지 · {isBadgeSecretLocked(upcoming, level) ? '시크릿 뱃지' : upcoming.name} (Lv.{upcoming.level})
            </button>
          ) : (
            <span className="tiny">모든 캐릭터 뱃지를 모았어요 👑</span>
          )}
          <button type="button" className="dk-badgecount" onClick={onOpenBadges}>
            <BadgePin badge={badge} size={18} assetBasePath={assetBasePath} level={level} /> 뱃지 {badgeCount}
          </button>
        </div>
        {progress.next ? <span className="dk-levelbar-next">{progress.percent}%</span> : null}
      </div>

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

      <div className="dk-share-address">
        <button type="button" className="dk-mini-btn" onClick={onCopyAddress} title="duckji.com/@handle/duckroom">
          ⧉ 덕룸 주소 복사
        </button>
        <button type="button" className="dk-mini-btn" onClick={onShare}>
          🔗 공유 카드
        </button>
      </div>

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
