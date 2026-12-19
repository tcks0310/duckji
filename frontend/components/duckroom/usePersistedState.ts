'use client';

/* =====================================================================
   usePersistedState — props 초기값 + 저장소 복원 + 변경 시 저장
   ---------------------------------------------------------------------
   · 첫 렌더는 항상 props 초기값(=서버와 같은 값) → 하이드레이션 불일치 없음
   · 마운트 직후 저장소 값으로 덮어쓰고, 그 뒤 바뀔 때마다 저장합니다.
   · 서버가 새 props(다른 객체)를 내려주면 그 값으로 교체합니다.
   ===================================================================== */

import type { Dispatch, SetStateAction } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { DuckroomStorage } from './storage';

export function usePersistedState<T>(
  storage: DuckroomStorage,
  name: string,
  initial: T,
  options: {
    /** 저장된 값을 쓰기 전에 검증/정리 */
    revive?: (stored: T) => T;
    /** 저장 실패(용량 초과 등) 알림 */
    onSaveError?: (name: string) => void;
  } = {},
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const firstInitial = useRef(initial);
  const reviveRef = useRef(options.revive);
  const errorRef = useRef(options.onSaveError);
  reviveRef.current = options.revive;
  errorRef.current = options.onSaveError;

  /* 복원 (클라이언트에서 한 번) */
  useEffect(() => {
    const stored = storage.get<T>(name);
    if (stored !== null) {
      setValue(reviveRef.current ? reviveRef.current(stored) : stored);
    }
    setReady(true);
  }, [storage, name]);

  /* 서버가 '내용이 다른' 새 초기값을 내려주면 교체.
     부모가 다시 그려지며 같은 내용의 새 객체를 넘긴 경우는 무시합니다 — 그렇지 않으면
     사용자가 방금 적용한 진열장·조명 등이 초기값으로 되돌아가 "사라져" 보입니다. */
  useEffect(() => {
    if (firstInitial.current === initial) return;
    const before = toJson(firstInitial.current);
    firstInitial.current = initial;
    if (before !== null && before === toJson(initial)) return;
    setValue(initial);
  }, [initial]);

  /* 저장 */
  useEffect(() => {
    if (!ready) return;
    const ok = storage.set(name, value);
    if (!ok) errorRef.current?.(name);
  }, [ready, storage, name, value]);

  return [value, setValue, ready];
}

function toJson(value: unknown): string | null {
  try {
    return JSON.stringify(value) ?? null;
  } catch {
    return null;
  }
}
