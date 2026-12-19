'use client';

/* 선물가게 — 덕포인트 지갑 · 상품 · 선물함(선물/조르기) · 이용 내역 */

import { useEffect, useMemo, useState } from 'react';
import type { AvatarLook, BegRecord, GiftRecord, LedgerEntry, SeasonalKey, ShopCategory } from '../../data/duckroomData';
import { SEASONAL_INFO, dateLabel, formatWon, isSeasonActive } from '../../data/duckroomData';
import { SHOP_CATEGORIES, SHOP_ITEMS, SHOP_ITEM_MAP } from '../../data/shopCatalog';
import { Dp, DpCoin } from './Dp';
import { ShopPreview } from './ShopPreview';
import { propImageUrl } from '../../data/propCatalog';

export type ShopSub = 'items' | 'gifts' | 'ledger';

const LEDGER_LABEL: Record<LedgerEntry['type'], string> = {
  charge: '충전',
  bonus: '보너스',
  purchase: '구매',
  gift_send: '선물',
  gift_receive: '받은 선물',
  convert: '미니어처',
  refund: '환불',
  adjust: '조정',
};

interface ShopPaneProps {
  sub: ShopSub;
  onSubChange: (sub: ShopSub) => void;
  balance: number;
  ledger: LedgerEntry[];
  gifts: GiftRecord[];
  begs: BegRecord[];
  owns: (itemId: string) => boolean;
  assetBasePath: string;
  look: AvatarLook;
  wallpaperId: string;
  floorId: string;
  /** 적용 중인지 (스킨·BGM·말풍선·벽지·바닥) */
  isApplied: (itemId: string) => boolean;
  onBuy: (itemId: string) => void;
  onApply: (itemId: string) => void;
  onGift: (itemId: string) => void;
  onBeg: (itemId: string) => void;
  onCharge: () => void;
  onGiftBack: (beg: BegRecord) => void;
  onDeclineBeg: (begId: string) => void;
  onPreviewBgm: (trackId: string) => void;
  /** 처음 열 때 고를 분류 (예: BGM에서 들어오면 'bgm') */
  initialCategory?: ShopCategory | 'all';
}

export function ShopPane({
  sub,
  onSubChange,
  balance,
  ledger,
  gifts,
  begs,
  owns,
  assetBasePath,
  look,
  wallpaperId,
  floorId,
  isApplied,
  onBuy,
  onApply,
  onGift,
  onBeg,
  onCharge,
  onGiftBack,
  onDeclineBeg,
  onPreviewBgm,
  initialCategory = 'all',
}: ShopPaneProps) {
  const [category, setCategory] = useState<ShopCategory | 'all'>(initialCategory);
  const [hideOwned, setHideOwned] = useState(false);
  const [sort, setSort] = useState<'hot' | 'low' | 'high'>('hot');
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);

  /** 지금 진행 중인 시즌 (now 가 정해지기 전 서버 렌더에서는 없음) */
  const liveSeason = useMemo<SeasonalKey | null>(() => {
    if (!now) return null;
    const keys = Object.keys(SEASONAL_INFO) as SeasonalKey[];
    return keys.find((key) => SEASONAL_INFO[key].start && isSeasonActive(key, now)) ?? null;
  }, [now]);
  const liveCount = useMemo(() => (liveSeason ? SHOP_ITEMS.filter((item) => item.price > 0 && item.season === liveSeason).length : 0), [liveSeason]);

  const items = useMemo(() => {
    const badgeRank = (badge?: string): number => (badge === '한정' ? 0 : badge === 'HOT' ? 1 : badge === 'NEW' ? 2 : 3);
    /* 추천순: 진행 중인 시즌 상품이 맨 앞, 지난 시즌 상품은 뒤로 */
    const seasonRank = (season?: SeasonalKey): number => (!season ? 1 : season === liveSeason ? 0 : now && !isSeasonActive(season, now) ? 2 : 1);
    return SHOP_ITEMS.filter((item) => item.price > 0)
      .filter((item) => category === 'all' || item.category === category || (category === 'season' && Boolean(item.season)))
      .filter((item) => !hideOwned || !owns(item.id))
      .sort((a, b) =>
        sort === 'low'
          ? a.price - b.price
          : sort === 'high'
            ? b.price - a.price
            : seasonRank(a.season) - seasonRank(b.season) || badgeRank(a.badge) - badgeRank(b.badge) || b.price - a.price,
      );
  }, [category, hideOwned, owns, sort, liveSeason, now]);

  const pendingBegs = begs.filter((beg) => beg.direction === 'in' && beg.status === 'pending');
  const spentThisMonth = ledger
    .filter((row) => row.amount < 0 && now > 0 && new Date(row.at).getMonth() === new Date(now).getMonth() && new Date(row.at).getFullYear() === new Date(now).getFullYear())
    .reduce((sum, row) => sum - row.amount, 0);

  return (
    <section className="dk-pane dk-shop">
      <div className="dk-wallet-card">
        <div className="bal">
          <DpCoin size={34} />
          <div>
            <span>내 덕포인트</span>
            <b>
              {formatWon(balance)}
              <small>P</small>
            </b>
          </div>
        </div>
        <div className="meta">
          <span>이번 달 사용 {formatWon(spentThisMonth)}P</span>
          <button type="button" className="dk-btn gold" onClick={onCharge}>
            + 충전하기
          </button>
        </div>
      </div>

      <div className="dk-seg wide" role="tablist" aria-label="선물가게 메뉴">
        <button type="button" role="tab" aria-selected={sub === 'items'} className={sub === 'items' ? 'on' : undefined} onClick={() => onSubChange('items')}>
          상품
        </button>
        <button type="button" role="tab" aria-selected={sub === 'gifts'} className={sub === 'gifts' ? 'on' : undefined} onClick={() => onSubChange('gifts')}>
          선물함 {pendingBegs.length > 0 ? <em className="dot">{pendingBegs.length}</em> : null}
        </button>
        <button type="button" role="tab" aria-selected={sub === 'ledger'} className={sub === 'ledger' ? 'on' : undefined} onClick={() => onSubChange('ledger')}>
          이용 내역
        </button>
      </div>

      {sub === 'items' ? (
        <>
          {liveSeason && category !== 'season' ? (
            <button type="button" className={`dk-season-banner s-${liveSeason}`} onClick={() => setCategory('season')}>
              <span className="art" aria-hidden="true">
                {liveSeason === 'winter2026' ? <img src={propImageUrl(assetBasePath, 'minitree.svg')} alt="" /> : null}
              </span>
              <span className="txt">
                <b>{SEASONAL_INFO[liveSeason].banner ?? `${SEASONAL_INFO[liveSeason].name} 시즌`}</b>
                <small>
                  {SEASONAL_INFO[liveSeason].name} 한정 {liveCount}종 · {SEASONAL_INFO[liveSeason].period}
                </small>
              </span>
              <span className="go">구경하기</span>
            </button>
          ) : null}
          <div className="dk-shop-filters">
            <div className="dk-chips scroll" role="tablist" aria-label="카테고리">
              {SHOP_CATEGORIES.map((item) => (
                <button key={item.id} type="button" role="tab" aria-selected={category === item.id} className={category === item.id ? 'on' : undefined} onClick={() => setCategory(item.id)}>
                  {item.label}
                </button>
              ))}
            </div>
            <div className="dk-row">
              <select value={sort} onChange={(event) => setSort(event.target.value as 'hot' | 'low' | 'high')} aria-label="정렬">
                <option value="hot">추천순</option>
                <option value="low">낮은 가격순</option>
                <option value="high">높은 가격순</option>
              </select>
              <label className="dk-toggle">
                <input type="checkbox" checked={hideOwned} onChange={(event) => setHideOwned(event.target.checked)} />
                보유 숨기기
              </label>
            </div>
          </div>

          <div className="dk-shop-grid">
            {items.map((item) => {
              const have = owns(item.id);
              const applied = have && isApplied(item.id);
              const giftable = item.giftable !== false;
              return (
                <article key={item.id} className={`dk-scard${have ? ' have' : ''}`}>
                  {item.badge ? <em className={`badge b-${item.badge}`}>{item.badge}</em> : null}
                  <div className="pv-wrap">
                    <ShopPreview itemId={item.id} assetBasePath={assetBasePath} baseLook={item.category === 'minimi' ? look : undefined} wallpaperId={wallpaperId} floorId={floorId} />
                    {item.category === 'bgm' ? (
                      <button type="button" className="listen" onClick={() => onPreviewBgm(item.id.slice(4))} aria-label={`${item.name} 미리듣기`} data-bgm-control="">
                        ▶ 미리듣기
                      </button>
                    ) : null}
                  </div>
                  <div className="info">
                    <b>{item.name}</b>
                    <small>{item.desc}</small>
                    <Dp value={item.price} />
                  </div>
                  <div className="acts">
                    {have && !item.durationDays ? (
                      <button type="button" className={`dk-btn sm${applied ? '' : ' main'}`} onClick={() => onApply(item.id)} disabled={applied}>
                        {applied ? '✓ 사용중' : '쓰기'}
                      </button>
                    ) : (
                      <button type="button" className="dk-btn sm gold" onClick={() => onBuy(item.id)}>
                        {have ? '기간 연장' : '구매'}
                      </button>
                    )}
                    {giftable ? (
                      <>
                        <button type="button" className="dk-icon-btn" onClick={() => onGift(item.id)} aria-label={`${item.name} 선물하기`} title="선물하기">
                          🎁
                        </button>
                        {!have ? (
                          <button type="button" className="dk-icon-btn" onClick={() => onBeg(item.id)} aria-label={`${item.name} 조르기`} title="조르기">
                            🥺
                          </button>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : null}

      {sub === 'gifts' ? (
        <div className="dk-giftbox">
          <h3 className="dk-h3">
            받은 조르기 <small>{pendingBegs.length}건 대기</small>
          </h3>
          {begs.filter((beg) => beg.direction === 'in').length === 0 ? <p className="dk-empty">받은 조르기가 없어요.</p> : null}
          <ul className="dk-gift-list">
            {begs
              .filter((beg) => beg.direction === 'in')
              .map((beg) => (
                <li key={beg.id}>
                  <ShopPreview itemId={beg.itemId} assetBasePath={assetBasePath} />
                  <div className="tx">
                    <b>
                      {beg.counterpart} · {SHOP_ITEM_MAP[beg.itemId]?.name}
                    </b>
                    <p>“{beg.message}”</p>
                    <small>{dateLabel(beg.at)}</small>
                  </div>
                  {beg.status === 'pending' ? (
                    <div className="acts">
                      <button type="button" className="dk-btn sm main" onClick={() => onGiftBack(beg)}>
                        선물하기
                      </button>
                      <button type="button" className="dk-btn sm" onClick={() => onDeclineBeg(beg.id)}>
                        거절
                      </button>
                    </div>
                  ) : (
                    <em className={`st s-${beg.status}`}>{beg.status === 'gifted' ? '선물 보냄' : '거절함'}</em>
                  )}
                </li>
              ))}
          </ul>

          <h3 className="dk-h3">받은 선물</h3>
          <ul className="dk-gift-list">
            {gifts
              .filter((gift) => gift.direction === 'in')
              .map((gift) => (
                <li key={gift.id}>
                  <ShopPreview itemId={gift.itemId} assetBasePath={assetBasePath} />
                  <div className="tx">
                    <b>
                      {gift.counterpart} → 나 · {SHOP_ITEM_MAP[gift.itemId]?.name}
                    </b>
                    <p>“{gift.message}”</p>
                    <small>{dateLabel(gift.at)}</small>
                  </div>
                  <button type="button" className="dk-btn sm" onClick={() => onApply(gift.itemId)}>
                    쓰기
                  </button>
                </li>
              ))}
          </ul>

          <h3 className="dk-h3">보낸 선물 · 조르기</h3>
          {gifts.filter((gift) => gift.direction === 'out').length + begs.filter((beg) => beg.direction === 'out').length === 0 ? (
            <p className="dk-empty">아직 보낸 게 없어요. 상품의 🎁 · 🥺 버튼을 눌러보세요.</p>
          ) : null}
          <ul className="dk-gift-list compact">
            {gifts
              .filter((gift) => gift.direction === 'out')
              .map((gift) => (
                <li key={gift.id}>
                  <span className="ic">🎁</span>
                  <div className="tx">
                    <b>
                      {gift.counterpart}님에게 · {SHOP_ITEM_MAP[gift.itemId]?.name}
                    </b>
                    <small>{dateLabel(gift.at)}</small>
                  </div>
                </li>
              ))}
            {begs
              .filter((beg) => beg.direction === 'out')
              .map((beg) => (
                <li key={beg.id}>
                  <span className="ic">🥺</span>
                  <div className="tx">
                    <b>
                      {beg.counterpart}님에게 조름 · {SHOP_ITEM_MAP[beg.itemId]?.name}
                    </b>
                    <small>
                      {dateLabel(beg.at)} · {beg.status === 'pending' ? '기다리는 중' : beg.status === 'gifted' ? '선물 받음' : '거절됨'}
                    </small>
                  </div>
                </li>
              ))}
          </ul>
        </div>
      ) : null}

      {sub === 'ledger' ? (
        <div className="dk-ledger">
          <table>
            <thead>
              <tr>
                <th>날짜</th>
                <th>구분</th>
                <th>내용</th>
                <th className="r">포인트</th>
                <th className="r">잔액</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((row) => (
                <tr key={row.id}>
                  <td>{dateLabel(row.at)}</td>
                  <td>
                    <em className={`lt t-${row.type}`}>{LEDGER_LABEL[row.type]}</em>
                  </td>
                  <td className="memo">{row.memo}</td>
                  <td className={`r ${row.amount > 0 ? 'plus' : row.amount < 0 ? 'minus' : ''}`}>
                    {row.amount > 0 ? '+' : ''}
                    {formatWon(row.amount)}
                  </td>
                  <td className="r">{formatWon(row.balanceAfter)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {ledger.length === 0 ? <p className="dk-empty">아직 내역이 없어요.</p> : null}
        </div>
      ) : null}
    </section>
  );
}
