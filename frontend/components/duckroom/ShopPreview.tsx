'use client';

/* 상점 아이템 미리보기 — 종류에 맞는 그림을 그립니다. */

import type { AvatarLook, AvatarSlot } from '../../data/duckroomData';
import type { CSSProperties } from 'react';
import { DEMO_CHARACTERS, FLOORS, WALLPAPERS, characterImageUrl } from '../../data/duckroomData';
import { CABINET_MAP, LIGHT_MAP } from '../../data/showroomCatalog';
import { AVATAR_PART_MAP, DEFAULT_LOOK } from '../../data/avatarCatalog';
import { BGM_TRACKS, BUBBLE_STYLES, HOMPY_SKINS, splitShopId } from '../../data/shopCatalog';
import { AUDIO_FURNITURE_MAP } from '../../data/audioFurniture';
import { PROP_MAP, propImageUrl } from '../../data/propCatalog';
import { DecorArtwork } from './DecorArtwork';
import { MinimiAvatar, StickerIcon } from './MinimiAvatar';

/** 파츠 하나만 돋보이게 보여줄 기본 덕캐 (모자 미리보기에 옷이 방해되지 않게) */
const PREVIEW_BASE: AvatarLook = { ...DEFAULT_LOOK, outfit: 'outfit_none', mouth: 'mouth_basic' };

interface ShopPreviewProps {
  itemId: string;
  assetBasePath: string;
  /** 덕캐 파츠를 입혀볼 기본 모습 (없으면 기본 덕캐) */
  baseLook?: AvatarLook;
  /** 벽지 미리보기에 깔 바닥 / 바닥 미리보기에 깔 벽지 */
  /** (사용 안 함, 호환용) */
  wallpaperId?: string;
  floorId?: string;
}

export function ShopPreview({ itemId, assetBasePath, baseLook }: ShopPreviewProps) {
  const { prefix, id } = splitShopId(itemId);

  switch (prefix) {
    case 'av': {
      if (id.startsWith('st_')) {
        return (
          <div className="dk-pv dk-pv-av slot-sticker">
            <StickerIcon id={id} />
          </div>
        );
      }
      const part = AVATAR_PART_MAP[id];
      if (!part) return null;
      const look: AvatarLook = { ...(baseLook ?? PREVIEW_BASE), [part.slot as AvatarSlot]: id };
      return (
        <div className={`dk-pv dk-pv-av slot-${part.slot}`}>
          <MinimiAvatar look={look} animate={false} />
        </div>
      );
    }
    case 'wp':
      return <div className={`dk-pv dk-pv-wall wall-pv ${WALLPAPERS.find((item) => item.id === id)?.className ?? ''}`} />;
    case 'fl':
      return <div className={`dk-pv dk-pv-wall floor-pv ${FLOORS.find((item) => item.id === id)?.className ?? ''}`} />;
    case 'cb': {
      const cabinet = CABINET_MAP[id];
      return (
        <div className="dk-pv dk-pv-cab">
          <span className={`pv cab-pv cab-${cabinet?.kind ?? 'wood'}`}>
            <i />
          </span>
        </div>
      );
    }
    case 'lt': {
      const light = LIGHT_MAP[id];
      return (
        <div className="dk-pv dk-pv-cab">
          <span className={`pv light-pv light-${light?.kind ?? 'basic'}`} style={{ '--led': '#ffd15c' } as CSSProperties}>
            <i />
            <i />
          </span>
        </div>
      );
    }
    case 'ex':
      return (
        <div className="dk-pv dk-pv-cab">
          <span className="pv page-pv" aria-hidden="true">
            <i />
            <i />
            <i className="new">＋</i>
          </span>
        </div>
      );
    case 'dc':
      return (
        <div className="dk-pv dk-pv-art">
          <DecorArtwork id={id} />
        </div>
      );
    case 'ch': {
      const ch = DEMO_CHARACTERS.find((item) => item.id === id);
      return (
        <div className="dk-pv dk-pv-art">
          {ch ? <img src={characterImageUrl(assetBasePath, ch.image)} alt="" loading="lazy" draggable={false} /> : null}
        </div>
      );
    }
    case 'pr': {
      const prop = PROP_MAP[id];
      return (
        <div className="dk-pv dk-pv-art dk-pv-prop">
          {prop ? <img src={propImageUrl(assetBasePath, prop.image)} alt="" loading="lazy" draggable={false} /> : null}
        </div>
      );
    }
    case 'af': {
      const furniture = AUDIO_FURNITURE_MAP[id];
      return (
        <div className={`dk-pv dk-pv-audio af-${furniture?.kind ?? 'turntable'}`}>
          <span className="cab" aria-hidden="true">
            <i className="platter" />
            <i className="light" />
          </span>
          <small>{furniture?.name ?? '오디오 가구'}</small>
        </div>
      );
    }
    case 'bgm': {
      const track = BGM_TRACKS.find((item) => item.id === id);
      return (
        <div className="dk-pv dk-pv-bgm">
          <span className="lp" aria-hidden="true">
            <i />
          </span>
          <small>{track?.artist}</small>
        </div>
      );
    }
    case 'skin': {
      const skin = HOMPY_SKINS.find((item) => item.id === id);
      if (!skin) return null;
      const t = skin.tokens;
      return (
        <div className="dk-pv dk-pv-skin" style={{ backgroundColor: t.bg, backgroundImage: t.bgImage, backgroundSize: t.bgSize }}>
          <span className="hd" style={{ background: `linear-gradient(${t.brand},${t.brand2})` }}>
            <i style={{ background: t.accent }} />
          </span>
          <span className="cards">
            <i style={{ background: t.surface, borderColor: t.line }} />
            <i style={{ background: t.surface, borderColor: t.line }} />
          </span>
        </div>
      );
    }
    case 'bb': {
      const bubble = BUBBLE_STYLES.find((item) => item.id === id);
      return (
        <div className="dk-pv dk-pv-bubble">
          <span className={`dk-bubble static ${bubble?.className ?? ''}`}>덕질 중~♡</span>
        </div>
      );
    }
    default:
      return <div className="dk-pv" />;
  }
}
