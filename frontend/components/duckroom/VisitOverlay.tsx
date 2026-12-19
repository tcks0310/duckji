'use client';

/* =====================================================================
   덕룸 투어 (싸이월드 감성) — 친구 덕룸 찾아가기 & 파도타기
   · 상단 파도타기 바: 덕메 방을 연달아 넘나들기
   · 친구 진열실 안에 내 덕캐가 실제로 놀러와 서 있고, 말풍선 인사
   · 방명록 · 리액션(부럽다/갓생덕후) · 선물/조르기 · 주소 복사·공유
   ===================================================================== */

import { useEffect, useState } from 'react';
import type { AvatarLook, GuestbookEntry, IlchonFriend, LikeKind, LikeState } from '../../data/duckroomData';
import { FLOORS, WALLPAPERS, hasLiked } from '../../data/duckroomData';
import type { ShowroomAudio, ShowroomState } from '../../data/showroomCatalog';
import type { Catalog } from './roomLogic';
import { MinimiAvatar } from './MinimiAvatar';
import { ShowroomView } from './Showroom';

interface VisitOverlayProps {
  friend: IlchonFriend;
  friends: IlchonFriend[];
  showroom: ShowroomState;
  audio?: ShowroomAudio;
  catalog: Catalog;
  /** 룸 소품 그림 경로 기준 */
  assetBasePath?: string;
  viewerName: string;
  viewerLook: AvatarLook;
  reactions: LikeState;
  guestbook: GuestbookEntry[];
  onReact: (kind: LikeKind) => void;
  onGuestbook: (text: string, secret: boolean) => void;
  onReview: (text: string) => void;
  onGift: () => void;
  onBeg: () => void;
  onNext: () => void;
  onSurf: (friendId: string) => void;
  onCopyAddress: () => void;
  onShare: () => void;
  onClose: () => void;
}

export function VisitOverlay({
  friend,
  friends,
  showroom,
  audio,
  catalog,
  assetBasePath,
  viewerName,
  viewerLook,
  reactions,
  guestbook,
  onReact,
  onGuestbook,
  onReview,
  onGift,
  onBeg,
  onNext,
  onSurf,
  onCopyAddress,
  onShare,
  onClose,
}: VisitOverlayProps) {
  const [text, setText] = useState('');
  const [guestText, setGuestText] = useState('');
  const [secret, setSecret] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    setText('');
    setGuestText('');
    setSecret(false);
    setSent(false);
  }, [friend.id]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const friendsHere = friends.filter((item) => item.id !== friend.id).slice(0, 6);

  return (
    <div className="dk-visit" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dk-visit-card" role="dialog" aria-modal="true" aria-label={`${friend.name}의 진열장`}>
        <div className="dk-wave-bar" role="group" aria-label="파도타기">
          <span className="wave-title">🏄 파도타기</span>
          <span className="dk-wave-chips">
            {friendsHere.map((item) => (
              <button key={item.id} type="button" onClick={() => onSurf(item.id)} title={`${item.name}의 덕룸으로`}>
                <span className="av">
                  <MinimiAvatar look={item.look} animate={false} />
                </span>
                {item.name}
              </button>
            ))}
          </span>
          <button type="button" className="dk-mini-btn main" onClick={onNext}>
            다음 덕메 →
          </button>
        </div>

        <div className="dk-visit-head">
          <span className="wave" aria-hidden="true">
            🌊
          </span>
          <div>
            <b>{friend.name}의 덕룸</b>
            <small>
              {friend.handle} · 내 {friend.ilchonName} · {friend.since}부터
            </small>
          </div>
          <button type="button" className="dk-mini-btn" onClick={onCopyAddress}>
            ⧉ 주소
          </button>
          <button type="button" className="dk-mini-btn" onClick={onShare}>
            🔗 공유
          </button>
          <button type="button" className="dk-x" onClick={onClose} aria-label="내 덕룸으로 돌아가기">
            ✕
          </button>
        </div>

        <ShowroomView
          state={showroom}
          catalog={catalog}
          assetBasePath={assetBasePath}
          mode="readonly"
          audio={audio}
          emptyHint={
            <>
              <b>아직 진열한 굿즈가 없어요</b>
              <p>{friend.name}님의 첫 진열을 기다리는 중이에요.</p>
            </>
          }
          wallClass={(WALLPAPERS.find((item) => item.id === friend.room.wallpaperId) ?? WALLPAPERS[0]).className}
          floorClass={(FLOORS.find((item) => item.id === friend.room.floorId) ?? FLOORS[0]).className}
          plaque={`${friend.name}의 진열장`}
          avatar={{ look: friend.look, bubbleText: friend.statusText, bubbleStyle: 'basic', name: friend.name }}
          visitor={{ look: viewerLook, bubbleText: `${friend.name}님 덕룸 놀러왔어요! 👋`, bubbleStyle: 'cloud', name: viewerName }}
        />

        <div className="dk-visit-reacts">
          <button type="button" className={hasLiked(reactions, 'envy') ? 'on' : undefined} aria-pressed={hasLiked(reactions, 'envy')} onClick={() => onReact('envy')}>
            😲 굿즈 부럽다 <b>{reactions.envy}</b>
          </button>
          <button type="button" className={hasLiked(reactions, 'god') ? 'on' : undefined} aria-pressed={hasLiked(reactions, 'god')} onClick={() => onReact('god')}>
            🔥 갓생덕후 <b>{reactions.god}</b>
          </button>
          <button type="button" onClick={onGift}>
            🎁 선물
          </button>
          <button type="button" onClick={onBeg}>
            🥺 조르기
          </button>
        </div>

        <form
          className="dk-review-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!text.trim()) return;
            onReview(text.trim().slice(0, 50));
            setText('');
            setSent(true);
          }}
        >
          <span className="who">덕메 한마디</span>
          <input value={text} maxLength={50} onChange={(event) => setText(event.target.value)} placeholder={sent ? '남겼어요! 하나 더?' : `${friend.name}에게 한 줄 남기기`} aria-label="덕메 한마디" />
          <button type="submit" className="dk-btn sm main">
            남기기
          </button>
        </form>

        <div className="dk-visit-guest">
          <span className="dk-label">방명록</span>
          {guestbook.length === 0 ? <p className="tiny">첫 방명록을 남겨 보세요.</p> : null}
          <ul className="dk-visit-gb-list">
            {guestbook.slice(0, 3).map((entry) => (
              <li key={entry.id}>
                <b>{entry.name}</b>
                <span>{entry.secret ? '🔒 비밀글' : entry.text}</span>
              </li>
            ))}
          </ul>
          <div className="dk-row">
            <input value={guestText} maxLength={120} onChange={(event) => setGuestText(event.target.value)} placeholder="방명록 남기기 (120자)" aria-label="방명록" />
            <label className="dk-check">
              <input type="checkbox" checked={secret} onChange={(event) => setSecret(event.target.checked)} />
              비밀글
            </label>
            <button
              type="button"
              className="dk-btn sm"
              onClick={() => {
                if (!guestText.trim()) return;
                onGuestbook(guestText.trim().slice(0, 120), secret);
                setGuestText('');
                setSecret(false);
              }}
            >
              남기기
            </button>
          </div>
        </div>

        <div className="dk-row">
          <span className="tiny">미니어처는 개인 소장·전시용이라 거래할 수 없어요</span>
          <button type="button" className="dk-btn" onClick={onNext}>
            🏄 다음 덕메 방으로
          </button>
          <button type="button" className="dk-btn main" onClick={onClose}>
            내 덕룸으로
          </button>
        </div>
      </div>
    </div>
  );
}
