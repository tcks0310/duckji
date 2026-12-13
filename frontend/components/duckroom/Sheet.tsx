'use client';

import type { ReactNode } from 'react';
import { useEffect, useId, useRef } from 'react';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** 하단 고정 버튼 영역 */
  footer?: ReactNode;
  size?: 'md' | 'lg';
}

/** 바텀시트(모바일) / 가운데 모달(데스크톱). ESC · 배경 클릭으로 닫힙니다. */
export function Sheet({ title, onClose, children, footer, size = 'md' }: SheetProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const previousFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className="dk-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`dk-sheet${size === 'lg' ? ' lg' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="dk-sheet-grab" aria-hidden="true" />
        <div className="dk-sheet-head">
          <h3 id={titleId}>{title}</h3>
          <button ref={closeRef} type="button" className="dk-x" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <div className="dk-sheet-body">{children}</div>
        {footer ? <div className="dk-sheet-foot">{footer}</div> : null}
      </div>
    </div>
  );
}
