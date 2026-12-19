'use client';

/* 굿즈 — 내 굿즈(구매 인증 + 내가 만든 미니어처) · 미니어처 공방 · 컬렉션 */

import type { ReactNode } from 'react';
import type {
  CharacterRecord,
  GoldEggRecord,
  GoodsPost,
  GoodsRecord,
  LockedCollectionItem,
  MiniatureRecord,
  PilgrimageProgress,
  ViewerMode,
} from '../../data/duckroomData';
import { dateLabel, formatWon } from '../../data/duckroomData';
import { MINIATURE_STYLE_INFO } from '../../data/shopCatalog';
import type { Catalog } from './roomLogic';

export type GoodsSub = 'mine' | 'studio' | 'collection' | 'feed';

interface GoodsPaneProps {
  viewer: ViewerMode;
  sub: GoodsSub;
  onSubChange: (sub: GoodsSub) => void;
  goods: GoodsRecord[];
  miniatures: MiniatureRecord[];
  catalog: Catalog;
  /** 진열장에 놓여 있는지 */
  isPlaced: (itemId: string) => boolean;
  onTogglePlace: (itemId: string) => void;
  onOpenGoods: (goodsId: string) => void;
  onOpenMini: (miniId: string) => void;
  studio: ReactNode;
  /** 자랑 게시글 */
  posts?: GoodsPost[];
  onOpenPost?: (postId: string) => void;
  onStartStudio?: () => void;
  locked: LockedCollectionItem[];
  goldEggs: GoldEggRecord[];
  characters: CharacterRecord[];
  pilgrimage: PilgrimageProgress;
}

export function GoodsPane({
  viewer,
  sub,
  onSubChange,
  goods,
  miniatures,
  catalog,
  isPlaced,
  onTogglePlace,
  onOpenGoods,
  onOpenMini,
  studio,
  posts = [],
  onOpenPost,
  onStartStudio,
  locked,
  goldEggs,
  characters,
  pilgrimage,
}: GoodsPaneProps) {
  const spend = goods.reduce((sum, item) => sum + item.price, 0);
  const totalItems = goods.length + locked.length;
  const completeness = totalItems > 0 ? Math.round((goods.length / totalItems) * 100) : 0;
  const acquired = goldEggs.filter((egg) => egg.acquired).length;
  const progress = pilgrimage.total > 0 ? Math.min(100, (pilgrimage.done / pilgrimage.total) * 100) : 0;
  const subs: { id: GoodsSub; label: string }[] =
    viewer === 'owner'
      ? [
          { id: 'mine', label: '내 굿즈' },
          { id: 'studio', label: '📸 미니어처 공방' },
          { id: 'feed', label: `✨ 자랑 피드 ${posts.length}` },
          { id: 'collection', label: '컬렉션' },
        ]
      : [
          { id: 'mine', label: '굿즈' },
          { id: 'feed', label: '자랑 피드' },
          { id: 'collection', label: '컬렉션' },
        ];

  return (
    <section className="dk-pane">
      <header className="dk-pane-head">
        <h2>굿즈</h2>
        <div className="dk-seg wide" role="tablist" aria-label="굿즈 메뉴">
          {subs.map((item) => (
            <button key={item.id} type="button" role="tab" aria-selected={sub === item.id} className={sub === item.id ? 'on' : undefined} onClick={() => onSubChange(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {sub === 'mine' ? (
        <>
          <div className="dk-pills">
            <span>
              구매 인증 <b>{goods.length}</b>종
            </span>
            <span>
              내가 만든 미니어처 <b>{miniatures.length}</b>개
            </span>
            <span>
              총 지출 <b>{formatWon(spend)}</b>원
            </span>
          </div>
          <div className="dk-goods-grid">
            {goods.map((item) => {
              const slotId = isPlaced(item.id);
              return (
                <article key={item.id} className="dk-gcard">
                  <button type="button" className="thumb" onClick={() => onOpenGoods(item.id)} aria-label={`${item.name} 자세히`}>
                    <span className={`state${slotId ? '' : ' off'}`}>{slotId ? '진열 중' : '안 올림'}</span>
                    {catalog[item.id]?.image ? <img src={catalog[item.id].image} alt="" loading="lazy" /> : null}
                    <span className="seal">✔ 정품</span>
                  </button>
                  <div className="body">
                    <b className="nm">{item.name}</b>
                    <small>
                      {item.series} · {formatWon(item.price)}원
                    </small>
                    {viewer === 'owner' ? (
                      <button type="button" className={`dk-btn sm${slotId ? '' : ' main'}`} onClick={() => onTogglePlace(item.id)}>
                        {slotId ? '진열에서 내리기' : '진열장에 올리기'}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
            {miniatures.map((item) => {
              const slotId = isPlaced(item.id);
              return (
                <article key={item.id} className="dk-gcard mini">
                  <button type="button" className="thumb" onClick={() => onOpenMini(item.id)} aria-label={`${item.name} 자세히`}>
                    <span className={`state${slotId ? '' : ' off'}`}>{slotId ? '진열 중' : '안 올림'}</span>
                    <img src={item.image} alt="" loading="lazy" className={item.style === 'pixel' ? 'pixelated' : undefined} />
                    <span className="seal mine">내가 만든</span>
                  </button>
                  <div className="body">
                    <b className="nm">{item.name}</b>
                    <small>{MINIATURE_STYLE_INFO[item.style].name} 미니어처</small>
                    {viewer === 'owner' ? (
                      <button type="button" className={`dk-btn sm${slotId ? '' : ' main'}`} onClick={() => onTogglePlace(item.id)}>
                        {slotId ? '진열에서 내리기' : '진열장에 올리기'}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
            {viewer === 'owner' ? (
              <button type="button" className="dk-gcard add" onClick={() => (onStartStudio ? onStartStudio() : onSubChange('studio'))}>
                <span className="ic" aria-hidden="true">
                  ＋
                </span>
                <b>사진으로 미니어처 만들기</b>
                <small>찍어 올리면 AI 누끼 → 자랑 글 → 진열까지 한 번에</small>
              </button>
            ) : null}
          </div>
        </>
      ) : null}

      {sub === 'feed' ? (
        <div className="dk-feed">
          <div className="dk-pills">
            <span>
              자랑 글 <b>{posts.length}</b>개
            </span>
            <span>
              덕지 갤러리 공유 <b>{posts.filter((post) => post.shareToGallery).length}</b>건
            </span>
          </div>
          {posts.length === 0 ? (
            <div className="dk-empty">
              <b>아직 자랑 글이 없어요</b>
              <br />
              [미니어처 공방]에서 굿즈 사진을 올리면 AI 누끼 → 자랑 글 → 진열장 배치까지 한 번에 끝나요.
            </div>
          ) : (
            <div className="dk-feed-grid">
              {posts.map((post) => (
                <article key={post.id} className="dk-post-card">
                  <button type="button" className="art" onClick={() => onOpenPost?.(post.id)} aria-label={`${post.title} 자랑 글 열기`}>
                    {post.image ? <img src={post.image} alt="" loading="lazy" /> : <span className="ph">🧸</span>}
                    {post.shareToGallery ? <span className="badge-gallery">덕지 갤러리</span> : null}
                  </button>
                  <div className="tx">
                    <b>{post.title}</b>
                    {post.source ? <small>{post.source}</small> : null}
                    {post.story ? <p>“{post.story}”</p> : null}
                    <div className="dk-tags">
                      {post.tags.map((tag) => (
                        <span key={tag}>#{tag}</span>
                      ))}
                    </div>
                    <span className="tiny">{dateLabel(post.createdAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {sub === 'studio' && viewer === 'owner' ? studio : null}

      {sub === 'collection' ? (
        <div className="dk-collection">
          <div className="dk-pills">
            <span>
              보유 <b>{goods.length}</b>종
            </span>
            <span>
              도감 완성도 <b>{completeness}</b>%
            </span>
          </div>
          <h3 className="dk-h3">보유 굿즈 도감</h3>
          <div className="dk-dex">
            {goods.map((item) => (
              <div key={item.id} className="dk-dcard">
                <span className="box">{catalog[item.id]?.image ? <img src={catalog[item.id].image} alt="" loading="lazy" /> : null}</span>
                <b>{item.name}</b>
                <small>{formatWon(item.price)}원 · 보유</small>
              </div>
            ))}
            {locked.map((item) => (
              <div key={item.id} className="dk-dcard locked">
                <span className="box">?</span>
                <b>{item.name}</b>
                <small>미보유 · {formatWon(item.price)}원</small>
              </div>
            ))}
          </div>

          <h3 className="dk-h3">
            8황금알 수문장 배지 <small>{`${acquired} / ${goldEggs.length} · 획득하면 피규어 해금`}</small>
          </h3>
          <div className="dk-badges">
            {goldEggs.map((egg) => {
              const character = characters.find((item) => item.id === egg.id);
              const image = character ? catalog[character.id]?.image : undefined;
              return (
                <div key={egg.id} className={`dk-badge ${egg.acquired ? 'got' : 'locked'}`}>
                  <span className="img">{image ? <img src={image} alt="" loading="lazy" /> : null}</span>
                  <b>{egg.name}</b>
                  <small>{egg.acquired ? egg.acquiredAt ?? '획득' : '미획득'}</small>
                </div>
              );
            })}
          </div>

          <h3 className="dk-h3">
            덕지순례길 스탬프 <small>{`${pilgrimage.total}곳 중 ${pilgrimage.done}곳`}</small>
          </h3>
          <div className="dk-progress" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${progress}%` }} />
          </div>
          <div className="dk-stamps">
            {pilgrimage.stamps.map((stamp) => (
              <span key={stamp.id} className={stamp.stamped ? 'on' : undefined}>
                {stamp.stamped ? '✔ ' : ''}
                {stamp.name}
              </span>
            ))}
          </div>
          {pilgrimage.note ? <p className="tiny">{pilgrimage.note}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
