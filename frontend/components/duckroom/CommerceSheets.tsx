'use client';

/* 덕포인트 시트 — 충전 · 결제 확인 · 선물/조르기 */

import { useState } from 'react';
import type { AvatarLook, ChargePack, IlchonFriend } from '../../data/duckroomData';
import { formatWon, josa } from '../../data/duckroomData';
import { DP_KRW_RATE, SHOP_ITEMS, SHOP_ITEM_MAP } from '../../data/shopCatalog';
import { Dp } from './Dp';
import { ShopPreview } from './ShopPreview';
import { Sheet } from './Sheet';
import type { SpendOutcome } from './useCommerce';
import { suggestPack } from './useCommerce';

/* ------------------------------ 충전 ------------------------------ */

const PAY_METHODS = ['카드', '휴대폰', '카카오페이', '토스페이'];

interface ChargeSheetProps {
  balance: number;
  packs: ChargePack[];
  /** 부족한 포인트 (있으면 맞는 상품을 미리 골라둠) */
  shortfall?: number;
  busy: boolean;
  demo: boolean;
  onCharge: (pack: ChargePack) => Promise<SpendOutcome | null>;
  onDone: () => void;
  onClose: () => void;
}

export function ChargeSheet({ balance, packs, shortfall, busy, demo, onCharge, onDone, onClose }: ChargeSheetProps) {
  const [packId, setPackId] = useState<string>(() => (shortfall ? suggestPack(packs, shortfall)?.id : packs[2]?.id) ?? packs[0].id);
  const [method, setMethod] = useState(PAY_METHODS[0]);
  const [error, setError] = useState('');
  const pack = packs.find((item) => item.id === packId) ?? packs[0];

  const submit = async (): Promise<void> => {
    setError('');
    const result = await onCharge(pack);
    if (!result) return;
    if (result.status === 'ok') onDone();
    else if (result.status === 'error') setError(result.message);
  };

  return (
    <Sheet
      title="덕포인트 충전"
      onClose={onClose}
      footer={
        <button type="button" className="dk-btn main block" onClick={submit} disabled={busy}>
          {busy ? '결제 중…' : `${formatWon(pack.krw)}원 결제하기`}
        </button>
      }
    >
      <div className="dk-wallet-now">
        <span>지금 잔액</span>
        <Dp value={balance} size={18} />
      </div>
      {shortfall ? <p className="dk-warn">{formatWon(shortfall)}P가 부족해요. 충전하면 바로 이어서 살 수 있어요.</p> : null}

      <div className="dk-packs" role="radiogroup" aria-label="충전 금액">
        {packs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={item.id === packId}
            className={`dk-pack${item.id === packId ? ' on' : ''}`}
            onClick={() => setPackId(item.id)}
          >
            <b>{formatWon(item.krw)}원</b>
            <span>
              <Dp value={item.points + item.bonus} />
            </span>
            {item.tag ? <em>{item.tag}</em> : null}
          </button>
        ))}
      </div>

      <div className="dk-paymethods" role="radiogroup" aria-label="결제 수단">
        {PAY_METHODS.map((item) => (
          <button key={item} type="button" role="radio" aria-checked={method === item} className={method === item ? 'on' : undefined} onClick={() => setMethod(item)}>
            {item}
          </button>
        ))}
      </div>

      <ul className="dk-fineprint">
        <li>1 덕포인트 = {DP_KRW_RATE}원 · 보너스 포인트는 이벤트성 무상 포인트예요.</li>
        <li>충전한 덕포인트의 환불·유효기간은 덕지 이용약관을 따릅니다.</li>
        {demo ? <li>지금은 데모라 실제 결제 없이 바로 적립돼요.</li> : null}
      </ul>
      {error ? <p className="dk-error">{error}</p> : null}
    </Sheet>
  );
}

/* ------------------------------ 결제 확인 ------------------------------ */

interface CheckoutSheetProps {
  title?: string;
  itemIds: string[];
  balance: number;
  owns: (itemId: string) => boolean;
  busy: boolean;
  assetBasePath: string;
  baseLook?: AvatarLook;
  onConfirm: () => Promise<SpendOutcome | null>;
  onNeedCharge: (shortfall: number) => void;
  /** 구매 후 바로 할 일 (예: 바로 적용) */
  successAction?: { label: string; run: () => void };
  onClose: () => void;
}

export function CheckoutSheet({
  title = '구매하기',
  itemIds,
  balance,
  owns,
  busy,
  assetBasePath,
  baseLook,
  onConfirm,
  onNeedCharge,
  successAction,
  onClose,
}: CheckoutSheetProps) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const items = itemIds.map((id) => SHOP_ITEM_MAP[id]).filter(Boolean);
  const payable = items.filter((item) => item.durationDays || !owns(item.id));
  const total = payable.reduce((sum, item) => sum + item.price, 0);
  const shortfall = Math.max(0, total - balance);

  const confirm = async (): Promise<void> => {
    setError('');
    const result = await onConfirm();
    if (!result) return;
    if (result.status === 'ok') setDone(true);
    else if (result.status === 'insufficient') onNeedCharge(result.shortfall);
    else setError(result.message);
  };

  if (done) {
    return (
      <Sheet
        title="구매 완료!"
        onClose={onClose}
        footer={
          <div className="dk-row">
            <button type="button" className="dk-btn" onClick={onClose}>
              닫기
            </button>
            {successAction ? (
              <button
                type="button"
                className="dk-btn main"
                onClick={() => {
                  successAction.run();
                  onClose();
                }}
              >
                {successAction.label}
              </button>
            ) : null}
          </div>
        }
      >
        <div className="dk-done">
          <span className="burst" aria-hidden="true">
            🎉
          </span>
          <p>
            <b>{josa(items.length === 1 ? items[0].name : `아이템 ${items.length}개`, '이/가')}</b> 내 보관함에 들어왔어요.
          </p>
          <p className="tiny">
            남은 덕포인트 <Dp value={balance} />
          </p>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        shortfall > 0 ? (
          <button type="button" className="dk-btn gold block" onClick={() => onNeedCharge(shortfall)}>
            {formatWon(shortfall)}P 충전하고 계속
          </button>
        ) : (
          <button type="button" className="dk-btn main block" onClick={confirm} disabled={busy}>
            {busy ? '처리 중…' : total === 0 ? '받기' : `${formatWon(total)}P 결제`}
          </button>
        )
      }
    >
      <ul className="dk-checkout">
        {items.map((item) => {
          const already = !item.durationDays && owns(item.id);
          return (
            <li key={item.id} className={already ? 'owned' : undefined}>
              <ShopPreview itemId={item.id} assetBasePath={assetBasePath} baseLook={baseLook} />
              <div className="nm">
                <b>{item.name}</b>
                <small>{item.desc}</small>
              </div>
              <div className="pr">{already ? <span className="tag">보유중</span> : <Dp value={item.price} free />}</div>
            </li>
          );
        })}
      </ul>
      <dl className="dk-sum">
        <div>
          <dt>결제 포인트</dt>
          <dd>
            <Dp value={total} />
          </dd>
        </div>
        <div>
          <dt>지금 잔액</dt>
          <dd>
            <Dp value={balance} />
          </dd>
        </div>
        <div className={shortfall > 0 ? 'neg' : undefined}>
          <dt>결제 후</dt>
          <dd>{shortfall > 0 ? `${formatWon(shortfall)}P 부족` : <Dp value={balance - total} />}</dd>
        </div>
      </dl>
      {error ? <p className="dk-error">{error}</p> : null}
    </Sheet>
  );
}

/* ------------------------------ 선물 · 조르기 ------------------------------ */

interface GiftSheetProps {
  mode: 'gift' | 'beg';
  /** 없으면 아이템부터 고릅니다 (방문자가 주인에게 선물할 때) */
  itemId?: string;
  friends: Pick<IlchonFriend, 'id' | 'name' | 'ilchonName'>[];
  /** 받는 사람을 고정 (조르기에 응답할 때 등) */
  fixedFriendId?: string;
  balance: number;
  busy: boolean;
  assetBasePath: string;
  onSubmit: (itemId: string, friendId: string, message: string) => Promise<SpendOutcome | null>;
  onNeedCharge: (shortfall: number) => void;
  onClose: () => void;
}

const GIFT_PICKS = ['av:hat_cap', 'av:hand_lightstick', 'av:st_crown', 'av:effect_hearts', 'lt:led', 'wp:night', 'bgm:arcade', 'bb:heart', 'ch:c_peter'];

export function GiftSheet({ mode, itemId: fixedItem, friends, fixedFriendId, balance, busy, assetBasePath, onSubmit, onNeedCharge, onClose }: GiftSheetProps) {
  const [itemId, setItemId] = useState(fixedItem ?? '');
  const [friendId, setFriendId] = useState(fixedFriendId ?? friends[0]?.id ?? '');
  const [message, setMessage] = useState(mode === 'gift' ? '선물이야! 덕질 화이팅 🎁' : '이거 하나만… 부탁해 🥺');
  const [error, setError] = useState('');
  const item = itemId ? SHOP_ITEM_MAP[itemId] : undefined;
  const picks = SHOP_ITEMS.filter((shopItem) => GIFT_PICKS.includes(shopItem.id));
  const shortfall = mode === 'gift' && item ? Math.max(0, item.price - balance) : 0;

  const submit = async (): Promise<void> => {
    if (!item || !friendId) return;
    setError('');
    const result = await onSubmit(item.id, friendId, message.trim().slice(0, 60));
    if (!result) return;
    if (result.status === 'insufficient') onNeedCharge(result.shortfall);
    else if (result.status === 'error') setError(result.message);
  };

  return (
    <Sheet
      title={mode === 'gift' ? '🎁 선물하기' : '🥺 조르기'}
      onClose={onClose}
      footer={
        shortfall > 0 ? (
          <button type="button" className="dk-btn gold block" onClick={() => onNeedCharge(shortfall)}>
            {formatWon(shortfall)}P 충전하기
          </button>
        ) : (
          <button type="button" className="dk-btn main block" onClick={submit} disabled={busy || !item || !friendId}>
            {busy ? '보내는 중…' : mode === 'gift' ? `${item ? formatWon(item.price) : 0}P로 선물 보내기` : '조르기 보내기'}
          </button>
        )
      }
    >
      {!fixedItem ? (
        <>
          <p className="dk-label">무엇을 보낼까요?</p>
          <div className="dk-gift-picks">
            {picks.map((pick) => (
              <button key={pick.id} type="button" className={pick.id === itemId ? 'on' : undefined} onClick={() => setItemId(pick.id)}>
                <ShopPreview itemId={pick.id} assetBasePath={assetBasePath} />
                <span>{pick.name}</span>
                <Dp value={pick.price} />
              </button>
            ))}
          </div>
        </>
      ) : item ? (
        <div className="dk-gift-item">
          <ShopPreview itemId={item.id} assetBasePath={assetBasePath} />
          <div>
            <b>{item.name}</b>
            <small>{item.desc}</small>
            <Dp value={item.price} />
          </div>
        </div>
      ) : null}

      {!fixedFriendId ? (
        <>
          <p className="dk-label">{mode === 'gift' ? '누구에게 보낼까요?' : '누구에게 조를까요?'}</p>
          <div className="dk-chips" role="radiogroup" aria-label="받는 덕메">
            {friends.map((friend) => (
              <button key={friend.id} type="button" role="radio" aria-checked={friend.id === friendId} className={friend.id === friendId ? 'on' : undefined} onClick={() => setFriendId(friend.id)}>
                {friend.name}
                <small> ({friend.ilchonName})</small>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="dk-label">
          받는 사람 · <b>{friends.find((friend) => friend.id === fixedFriendId)?.name}</b>
        </p>
      )}

      <label className="dk-field">
        <span>한마디 ({message.length}/60)</span>
        <input value={message} maxLength={60} onChange={(event) => setMessage(event.target.value)} />
      </label>
      {mode === 'beg' ? <p className="tiny">조르기는 덕포인트가 들지 않아요. 덕메가 선물하면 내 보관함에 들어와요.</p> : null}
      {error ? <p className="dk-error">{error}</p> : null}
    </Sheet>
  );
}
