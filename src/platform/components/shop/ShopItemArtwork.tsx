import React from 'react';
import { ClassicCardBackSvg } from '../../../games/hokm/components/CardBackSvg';
import { PLATFORM_ASSETS } from '../../data/assets';
import { DeckRegistry } from '../../decks';
import { extractDeckIdFromItemId } from '../../items/catalogData';
import { ShopItem } from '../../types/platform';
import {
  AnimatedBannerOverlay,
  resolveAnimatedBannerTheme,
} from '../profile/AnimatedBannerOverlay';
import { DeckPreviewArtwork } from './DeckDetailsModal';

interface ShopItemArtworkProps {
  item: ShopItem;
  variant?: 'card' | 'detail';
}

function isCardBackShopItem(item: ShopItem): boolean {
  return (
    item.section === 'card_backs' ||
    item.id.startsWith('cb-') ||
    item.id === 'dd-ruby-shamsa'
  );
}

/**
 * Museum-grade showcase container for shop items:
 * - Card decks: crisp 3-card fan preview (`DeckPreviewArtwork`)
 * - Card backs: studio-lit 3D fanned playing card display using the real `ClassicCardBackSvg`
 * - All banners, tables, frames, badges, effects, and chests: bespoke raster artworks
 */
export const ShopItemArtwork: React.FC<ShopItemArtworkProps> = ({
  item,
  variant = 'card',
}) => {
  const [c1, c2, c3] = item.palette;
  const aspectClass =
    variant === 'detail' ? 'w-full h-full rounded-none' : 'w-full aspect-[16/10]';
  const animatedBannerTheme = resolveAnimatedBannerTheme(item.id);

  if (item.section === 'card_decks') {
    const deckEntry = DeckRegistry.getCatalogEntry(extractDeckIdFromItemId(item.id));
    if (deckEntry) {
      return (
        <div className={`${aspectClass} overflow-hidden relative`}>
          <DeckPreviewArtwork entry={deckEntry} />
        </div>
      );
    }
  }

  if (isCardBackShopItem(item)) {
    const cardHeightClass = variant === 'detail' ? 'h-[76%]' : 'h-[78%]';
    return (
      <div
        className={`${aspectClass} overflow-hidden relative flex items-center justify-center select-none`}
        style={{
          background: `radial-gradient(ellipse at 50% 38%, ${c2}55 0%, ${c1} 58%, #070C17 100%)`,
        }}
      >
        {/* Subtle studio rim light and satin floor sheen */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at 50% 18%, ${c3}30 0%, transparent 56%)`,
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 via-black/15 to-transparent pointer-events-none" />

        {/* Studio-lit 3D fanned playing card showcase */}
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Left fanned card */}
          <div
            className={`absolute ${cardHeightClass} aspect-[100/144] rounded-[7px] overflow-hidden shadow-[0_14px_28px_rgba(0,0,0,0.62)] ring-1 ring-white/15`}
            style={{
              transform: 'translateX(-28%) translateY(6%) rotate(-12deg) scale(0.92)',
              filter: 'brightness(0.86)',
            }}
          >
            <ClassicCardBackSvg cardBackId={item.id} />
          </div>

          {/* Right fanned card */}
          <div
            className={`absolute ${cardHeightClass} aspect-[100/144] rounded-[7px] overflow-hidden shadow-[0_14px_28px_rgba(0,0,0,0.62)] ring-1 ring-white/15`}
            style={{
              transform: 'translateX(28%) translateY(6%) rotate(12deg) scale(0.92)',
              filter: 'brightness(0.86)',
            }}
          >
            <ClassicCardBackSvg cardBackId={item.id} />
          </div>

          {/* Center hero card with subtle gold rim highlight */}
          <div
            className={`relative z-10 ${cardHeightClass} aspect-[100/144] rounded-[8px] overflow-hidden shadow-[0_20px_38px_rgba(0,0,0,0.75)] ring-1 ring-[#F3D179]/45`}
            style={{
              transform: 'translateY(-2%)',
            }}
          >
            <ClassicCardBackSvg cardBackId={item.id} />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, transparent 38%, rgba(0,0,0,0.18) 100%)',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  const resolvedSrc = item.imageSrc ?? PLATFORM_ASSETS.shopBadgeHakem;

  return (
    <div className={`${aspectClass} overflow-hidden relative bg-[#0B172C]`}>
      <img
        src={resolvedSrc}
        alt={item.name}
        decoding={variant === 'detail' ? 'sync' : 'async'}
        loading="eager"
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover object-center ${
          item.imageCropScale ? 'scale-[1.12]' : ''
        }`}
      />
      {animatedBannerTheme && (
        <AnimatedBannerOverlay theme={animatedBannerTheme} />
      )}
    </div>
  );
};
