'use client';

import type { CatalogItem } from '../../data/duckroomData';
import { DecorArtwork } from './DecorArtwork';

interface ItemArtworkProps {
  item: CatalogItem;
  lazy?: boolean;
}

/** 굿즈·캐릭터·미니어처는 이미지, 소품은 SVG */
export function ItemArtwork({ item, lazy = true }: ItemArtworkProps) {
  if (item.kind === 'decor') return <DecorArtwork id={item.id} />;
  if (!item.image) return null;
  return (
    <img
      src={item.image}
      alt={item.name}
      loading={lazy ? 'lazy' : undefined}
      draggable={false}
      className={item.kind === 'mini' ? 'is-mini' : item.kind === 'badge' ? 'is-badge' : undefined}
    />
  );
}
