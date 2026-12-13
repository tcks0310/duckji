/* =====================================================================
   저장소 어댑터 — SSR 안전한 키-값 저장소
   ---------------------------------------------------------------------
   · 서버(SSR)에서는 window가 없으므로 모든 함수가 조용히 null/false를 돌려줍니다.
   · 컴포넌트는 이 함수들을 useEffect · 이벤트 핸들러 안에서만 호출합니다.
   · DB만 쓸 때는 createMemoryStorage()를 넘기면 브라우저에 아무것도 남기지 않습니다.
   · ⚠ 덕포인트 잔액·보유 아이템을 localStorage에 두는 건 데모 전용입니다.
     실서비스에서는 반드시 서버(handlers.onPurchase 등)가 원장을 관리해야 합니다.
   ===================================================================== */

export interface DuckroomStorage {
  get<T>(name: string): T | null;
  /** 저장 성공 여부 (용량 초과 등으로 실패하면 false) */
  set(name: string, value: unknown): boolean;
  remove(name: string): void;
}

function canUseLocalStorage(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const probe = '__duckroom_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export interface LocalStorageOptions {
  /** 키 접두어. 방을 여러 개 두거나 테스트할 때 바꿉니다. */
  prefix?: string;
}

/** 브라우저 localStorage 기반 기본 어댑터 */
export function createLocalStorage(options: LocalStorageOptions = {}): DuckroomStorage {
  const prefix = options.prefix ?? 'duckroom';
  const key = (name: string): string => `${prefix}.${name}`;

  return {
    get<T>(name: string): T | null {
      if (!canUseLocalStorage()) return null;
      try {
        const raw = window.localStorage.getItem(key(name));
        if (raw === null) return null;
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },
    set(name: string, value: unknown): boolean {
      if (!canUseLocalStorage()) return false;
      try {
        window.localStorage.setItem(key(name), JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
    remove(name: string): void {
      if (!canUseLocalStorage()) return;
      try {
        window.localStorage.removeItem(key(name));
      } catch {
        /* ignore */
      }
    },
  };
}

/** 아무 데도 남기지 않는 메모리 어댑터 — 서버가 모든 상태를 관리할 때 */
export function createMemoryStorage(seed: Record<string, unknown> = {}): DuckroomStorage {
  const map = new Map<string, string>();
  Object.keys(seed).forEach((name) => map.set(name, JSON.stringify(seed[name])));
  return {
    get<T>(name: string): T | null {
      const raw = map.get(name);
      return raw === undefined ? null : (JSON.parse(raw) as T);
    },
    set(name: string, value: unknown): boolean {
      map.set(name, JSON.stringify(value));
      return true;
    },
    remove(name: string): void {
      map.delete(name);
    },
  };
}

/** 저장 키 이름 모음 (README 표와 같음) */
export const STORAGE_KEYS = {
  /** (구버전) 자리 배치 — 있으면 layout으로 옮겨 씀 */
  placement: 'placement',
  layout: 'room.layout',
  showroom: 'showroom',
  profile: 'profile',
  skin: 'skin',
  comments: 'comments',
  likes: 'likes',
  guestbook: 'guestbook',
  bgmOn: 'bgm',
  bgmTrack: 'bgm.track',
  guideSeen: 'guide.seen',
  visits: 'visits',
  look: 'minimi.look',
  bubble: 'minimi.bubble',
  status: 'minimi.status',
  hompySkin: 'hompy.skin',
  wallet: 'wallet',
  owned: 'owned',
  gifts: 'gifts',
  begs: 'begs',
  miniatures: 'miniatures',
  diary: 'diary',
  photos: 'photos',
  friends: 'ilchon.friends',
  requests: 'ilchon.requests',
  reviews: 'ilchon.reviews',
} as const;
