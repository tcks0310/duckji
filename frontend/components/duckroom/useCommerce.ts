'use client';

/* =====================================================================
   덕포인트 커머스 — 지갑 · 원장 · 구매 · 선물 · 조르기 · 이용료 차감
   ---------------------------------------------------------------------
   · handlers(서버)가 있으면 서버가 결과를 정합니다. 화면은 서버 응답의
     wallet/owned 를 그대로 반영합니다. (서버가 원장의 유일한 기준)
   · handlers가 없으면 데모 모드 — 브라우저 안에서 원장을 계산합니다.
   · 이미 가진 아이템은 다시 결제하지 않습니다. 기간제는 기간을 연장합니다.
   ===================================================================== */

import { useCallback, useMemo, useRef, useState } from 'react';
import type {
  BegRecord,
  ChargePack,
  GiftRecord,
  IlchonFriend,
  LedgerEntry,
  LedgerType,
  OwnedMap,
  WalletSnapshot,
} from '../../data/duckroomData';
import { formatWon, makeId } from '../../data/duckroomData';
import { SHOP_ITEM_MAP, isOwned } from '../../data/shopCatalog';
import type { DuckroomStorage } from './storage';
import { STORAGE_KEYS } from './storage';
import { usePersistedState } from './usePersistedState';

/* ------------------------------ 서버 계약 ------------------------------ */

export interface CommerceResult {
  ok: boolean;
  /** 실패 사유 (토스트로 보여줍니다) */
  message?: string;
  /** 서버 기준 최신 지갑 — 주면 화면이 그대로 따릅니다 */
  wallet?: WalletSnapshot;
  /** 서버 기준 최신 보유 목록 */
  owned?: OwnedMap;
}

export interface ChargeRequest {
  packId: string;
  krw: number;
  points: number;
  bonus: number;
}

export interface PurchaseRequest {
  itemIds: string[];
  total: number;
}

export interface GiftRequest {
  itemId: string;
  toFriendId: string;
  toName: string;
  message: string;
  price: number;
  /** 조르기에 응답하는 선물이면 그 id */
  begId?: string;
}

export interface BegRequest {
  itemId: string;
  toFriendId: string;
  toName: string;
  message: string;
}

export interface SpendRequest {
  reason: 'miniature';
  amount: number;
  memo: string;
  ref?: string;
}

export interface CommerceHandlers {
  /** 충전 — PG 결제 후 서버가 포인트를 적립하고 최신 wallet을 돌려줍니다 */
  onCharge?: (request: ChargeRequest) => Promise<CommerceResult>;
  onPurchase?: (request: PurchaseRequest) => Promise<CommerceResult>;
  onGift?: (request: GiftRequest) => Promise<CommerceResult>;
  onBeg?: (request: BegRequest) => Promise<{ ok: boolean; message?: string }>;
  /** 미니어처 변환 같은 이용료 차감 */
  onSpend?: (request: SpendRequest) => Promise<CommerceResult>;
  onBegDecline?: (begId: string) => void;
}

export type SpendOutcome = { status: 'ok' } | { status: 'insufficient'; shortfall: number } | { status: 'error'; message: string };

const LEDGER_LIMIT = 300;

/* ------------------------------ 순수 함수 ------------------------------ */

function appendLedger(
  wallet: WalletSnapshot,
  rows: { type: LedgerType; amount: number; memo: string; ref?: string }[],
  at: number,
): WalletSnapshot {
  let balance = wallet.balance;
  const entries: LedgerEntry[] = rows.map((row) => {
    balance += row.amount;
    return { id: makeId('lg'), at, type: row.type, amount: row.amount, balanceAfter: balance, memo: row.memo, ref: row.ref };
  });
  return { balance, ledger: [...entries.reverse(), ...wallet.ledger].slice(0, LEDGER_LIMIT) };
}

function grant(owned: OwnedMap, itemId: string, source: 'purchase' | 'gift' | 'reward', at: number): OwnedMap {
  const item = SHOP_ITEM_MAP[itemId];
  const previous = owned[itemId];
  if (item?.durationDays) {
    const base = previous?.expiresAt && previous.expiresAt > at ? previous.expiresAt : at;
    return { ...owned, [itemId]: { acquiredAt: at, expiresAt: base + item.durationDays * 86400000, source } };
  }
  return { ...owned, [itemId]: { acquiredAt: previous?.acquiredAt ?? at, source } };
}

function categoryLabel(itemId: string): string {
  const item = SHOP_ITEM_MAP[itemId];
  if (!item) return '아이템';
  switch (item.category) {
    case 'minimi':
      return '덕캐';
    case 'room':
      return '진열장';
    case 'figure':
      return '피규어';
    case 'bgm':
      return 'BGM';
    case 'skin':
      return '스킨';
    case 'prop':
      return '룸 소품';
    case 'light':
      return '조명';
    case 'wall':
      return '벽·바닥';
    case 'showcase':
      return '진열대';
    case 'audio':
      return '음악 가구';
    case 'bubble':
      return '말풍선';
    default:
      return '아이템';
  }
}

/** 부족한 만큼 채우는 가장 작은 충전 상품 */
export function suggestPack(packs: ChargePack[], shortfall: number): ChargePack | undefined {
  return packs.find((pack) => pack.points + pack.bonus >= shortfall) ?? packs[packs.length - 1];
}

/* ------------------------------ 훅 ------------------------------ */

export interface CommerceOptions {
  storage: DuckroomStorage;
  initialWallet: WalletSnapshot;
  initialOwned: OwnedMap;
  initialGifts: GiftRecord[];
  initialBegs: BegRecord[];
  /** 황금알 획득 등으로 자동 해금된 상점 id */
  rewardIds: string[];
  handlers?: CommerceHandlers;
  onSaveError?: (name: string) => void;
}

export function useCommerce(options: CommerceOptions) {
  const { storage, handlers, rewardIds, onSaveError } = options;
  const [wallet, setWallet] = usePersistedState<WalletSnapshot>(storage, STORAGE_KEYS.wallet, options.initialWallet, { onSaveError });
  const [owned, setOwned] = usePersistedState<OwnedMap>(storage, STORAGE_KEYS.owned, options.initialOwned, { onSaveError });
  const [gifts, setGifts] = usePersistedState<GiftRecord[]>(storage, STORAGE_KEYS.gifts, options.initialGifts, { onSaveError });
  const [begs, setBegs] = usePersistedState<BegRecord[]>(storage, STORAGE_KEYS.begs, options.initialBegs, { onSaveError });
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  /** 렌더 시점 시각 — 하이드레이션 안전을 위해 0으로 시작 (0이면 만료 검사 생략) */
  const [now, setNow] = useState(0);

  const rewardSet = useMemo(() => new Set(rewardIds), [rewardIds]);

  const owns = useCallback(
    (itemId: string): boolean => rewardSet.has(itemId) || isOwned(owned, itemId, now),
    [owned, rewardSet, now],
  );

  const applyServer = (result: CommerceResult): void => {
    if (result.wallet) setWallet(result.wallet);
    if (result.owned) setOwned(result.owned);
  };

  const run = async <T,>(task: () => Promise<T>): Promise<T | null> => {
    if (busyRef.current) return null;
    busyRef.current = true;
    setBusy(true);
    try {
      return await task();
    } finally {
      busyRef.current = false;
      setBusy(false);
      setNow(Date.now());
    }
  };

  /** 충전 */
  const charge = useCallback(
    (pack: ChargePack): Promise<SpendOutcome | null> =>
      run(async () => {
        if (handlers?.onCharge) {
          const result = await handlers.onCharge({ packId: pack.id, krw: pack.krw, points: pack.points, bonus: pack.bonus });
          if (!result.ok) return { status: 'error', message: result.message ?? '결제가 완료되지 않았어요' };
          applyServer(result);
          if (!result.wallet) {
            setWallet((prev) => appendLedger(prev, chargeRows(pack), Date.now()));
          }
          return { status: 'ok' };
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
        setWallet((prev) => appendLedger(prev, chargeRows(pack), Date.now()));
        return { status: 'ok' };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handlers],
  );

  /** 구매 (이미 가진 건 빼고 결제) */
  const purchase = useCallback(
    (itemIds: string[]): Promise<SpendOutcome | null> =>
      run(async () => {
        const at = Date.now();
        const toBuy = itemIds.filter((id) => {
          const item = SHOP_ITEM_MAP[id];
          if (!item) return false;
          if (item.durationDays) return true;
          return !owns(id);
        });
        const total = toBuy.reduce((sum, id) => sum + (SHOP_ITEM_MAP[id]?.price ?? 0), 0);
        if (toBuy.length === 0) return { status: 'ok' };
        if (total > wallet.balance) return { status: 'insufficient', shortfall: total - wallet.balance };

        const rows = toBuy.map((id) => ({
          type: 'purchase' as const,
          amount: -(SHOP_ITEM_MAP[id]?.price ?? 0),
          memo: `${categoryLabel(id)} · ${SHOP_ITEM_MAP[id]?.name ?? id}`,
          ref: id,
        }));
        let serverWallet: WalletSnapshot | undefined;
        let serverOwned: OwnedMap | undefined;
        if (handlers?.onPurchase) {
          const result = await handlers.onPurchase({ itemIds: toBuy, total });
          if (!result.ok) return { status: 'error', message: result.message ?? '구매하지 못했어요' };
          serverWallet = result.wallet;
          serverOwned = result.owned;
        }
        if (serverWallet) setWallet(serverWallet);
        else setWallet((prev) => appendLedger(prev, rows, at));
        if (serverOwned) setOwned(serverOwned);
        else setOwned((prev) => toBuy.reduce((map, id) => grant(map, id, 'purchase', at), prev));
        return { status: 'ok' };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handlers, owns, wallet.balance],
  );

  /** 덕메에게 선물 */
  const gift = useCallback(
    (itemId: string, friend: Pick<IlchonFriend, 'id' | 'name'>, message: string, begId?: string): Promise<SpendOutcome | null> =>
      run(async () => {
        const item = SHOP_ITEM_MAP[itemId];
        if (!item) return { status: 'error', message: '없는 아이템이에요' };
        if (item.giftable === false) return { status: 'error', message: '선물할 수 없는 아이템이에요' };
        if (item.price > wallet.balance) return { status: 'insufficient', shortfall: item.price - wallet.balance };
        const at = Date.now();

        if (handlers?.onGift) {
          const result = await handlers.onGift({ itemId, toFriendId: friend.id, toName: friend.name, message, price: item.price, begId });
          if (!result.ok) return { status: 'error', message: result.message ?? '선물을 보내지 못했어요' };
          applyServer(result);
          if (!result.wallet) {
            setWallet((prev) => appendLedger(prev, [giftRow(item.name, item.price, friend.name, itemId)], at));
          }
        } else {
          setWallet((prev) => appendLedger(prev, [giftRow(item.name, item.price, friend.name, itemId)], at));
        }
        setGifts((prev) => [{ id: makeId('gf'), itemId, direction: 'out', counterpart: friend.name, message, at }, ...prev]);
        if (begId) {
          setBegs((prev) => prev.map((beg) => (beg.id === begId ? { ...beg, status: 'gifted' } : beg)));
        }
        return { status: 'ok' };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handlers, wallet.balance],
  );

  /** 조르기 */
  const beg = useCallback(
    (itemId: string, friend: Pick<IlchonFriend, 'id' | 'name'>, message: string): Promise<SpendOutcome | null> =>
      run(async () => {
        if (handlers?.onBeg) {
          const result = await handlers.onBeg({ itemId, toFriendId: friend.id, toName: friend.name, message });
          if (!result.ok) return { status: 'error', message: result.message ?? '조르기를 보내지 못했어요' };
        }
        setBegs((prev) => [
          { id: makeId('bg'), itemId, direction: 'out', counterpart: friend.name, counterpartId: friend.id, message, at: Date.now(), status: 'pending' },
          ...prev,
        ]);
        return { status: 'ok' };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handlers],
  );

  /** 이용료 차감 (미니어처 변환 등) */
  const spend = useCallback(
    (amount: number, memo: string, ref?: string): Promise<SpendOutcome | null> =>
      run(async () => {
        if (amount <= 0) return { status: 'ok' };
        if (amount > wallet.balance) return { status: 'insufficient', shortfall: amount - wallet.balance };
        if (handlers?.onSpend) {
          const result = await handlers.onSpend({ reason: 'miniature', amount, memo, ref });
          if (!result.ok) return { status: 'error', message: result.message ?? '포인트를 쓰지 못했어요' };
          applyServer(result);
          if (result.wallet) return { status: 'ok' };
        }
        setWallet((prev) => appendLedger(prev, [{ type: 'convert', amount: -amount, memo, ref }], Date.now()));
        return { status: 'ok' };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handlers, wallet.balance],
  );

  /** 조르기 거절 */
  const declineBeg = useCallback(
    (begId: string): void => {
      setBegs((prev) => prev.map((item) => (item.id === begId ? { ...item, status: 'declined' } : item)));
      handlers?.onBegDecline?.(begId);
    },
    [setBegs, handlers],
  );

  const refreshNow = useCallback(() => setNow(Date.now()), []);

  /** 서버가 따로 돌려준 최신 지갑을 그대로 반영 (3D 변환 등) */
  const syncWallet = useCallback((snapshot: WalletSnapshot): void => setWallet(snapshot), [setWallet]);

  return {
    balance: wallet.balance,
    ledger: wallet.ledger,
    owned,
    gifts,
    begs,
    busy,
    owns,
    charge,
    purchase,
    gift,
    beg,
    spend,
    declineBeg,
    refreshNow,
    syncWallet,
  };
}

export type Commerce = ReturnType<typeof useCommerce>;

/* ------------------------------ 내부 도우미 ------------------------------ */

function chargeRows(pack: ChargePack): { type: LedgerType; amount: number; memo: string; ref?: string }[] {
  const rows: { type: LedgerType; amount: number; memo: string; ref?: string }[] = [
    { type: 'charge', amount: pack.points, memo: `덕포인트 충전 ${formatWon(pack.krw)}원`, ref: pack.id },
  ];
  if (pack.bonus > 0) rows.push({ type: 'bonus', amount: pack.bonus, memo: `충전 보너스 (${pack.tag ?? '+'})`, ref: pack.id });
  return rows;
}

function giftRow(name: string, price: number, toName: string, itemId: string): { type: LedgerType; amount: number; memo: string; ref?: string } {
  return { type: 'gift_send', amount: -price, memo: `${toName}님에게 선물 · ${name}`, ref: itemId };
}
