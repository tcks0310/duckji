'use client';

/* 덕메 덕룸 투어 — 덕메의 진열장 구경 (읽기 전용) + 덕메 한마디 남기기 + 선물 */

import { useEffect, useState } from 'react';
import type { IlchonFriend } from '../../data/duckroomData';
import { FLOORS, WALLPAPERS } from '../../data/duckroomData';
import type { ShowroomState } from '../../data/showroomCatalog';
import type { Catalog } from './roomLogic';
import { ShowroomView } from './Showroom';

interface VisitOverlayProps {
  friend: IlchonFriend;
  showroom: ShowroomState;
  catalog: Catalog;
  onReview: (text: string) => void;
  onGift: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function VisitOverlay({ friend, showroom, catalog, onReview, onGift, onNext, onClose }: VisitOverlayProps) {
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    setText('');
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

  return (
    <div className="dk-visit" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dk-visit-card" role="dialog" aria-modal="true" aria-label={`${friend.name}의 진열장`}>
        <div className="dk-visit-head">
          <span className="wave" aria-hidden="true">
            🌊
          </span>
          <div>
            <b>{friend.name}의 덕룸</b>
            <small>
              {friend.handle} · 내 {friend.ilchonName}
            </small>
          </div>
          <button type="button" className="dk-btn sm" onClick={onNext}>
            다음 덕메 →
          </button>
          <button type="button" className="dk-x" onClick={onClose} aria-label="내 덕룸으로 돌아가기">
            ✕
          </button>
        </div>
        <ShowroomView
          state={showroom}
          catalog={catalog}
          mode="readonly"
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
        />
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
        <div className="dk-row">
          <button type="button" className="dk-btn" onClick={onGift}>
            🎁 {friend.name}에게 선물
          </button>
          <button type="button" className="dk-btn main" onClick={onClose}>
            내 덕룸으로
          </button>
        </div>
      </div>
    </div>
  );
}
