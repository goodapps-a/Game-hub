import React from 'react';
import { Check } from 'lucide-react';
import { DeckRegistry } from '../../decks';
import {
  getItemCategoryLabel,
  resolveCatalogItemDefinition,
} from '../../items/itemCatalog';
import { toPersianDigits } from '../../theme/tokens';
import { ShopItem, ShopRarity } from '../../types/platform';
import {
  SHOP_RARITY_META,
  getEffectiveShopPriceBreakdown,
} from '../../utils/shopHelpers';
import { GoldCoinSvg, PurpleGemSvg } from '../TopBar';
import { ShopItemArtwork } from './ShopItemArtwork';

interface ShopProductCardProps {
  item: ShopItem;
  onSelect: (item: ShopItem) => void;
  isOwned?: boolean;
  isEquipped?: boolean;
  shopTestMode?: boolean;
}

const RARITY_BOTTOM_BAR: Record<ShopRarity, string> = {
  legendary: 'bg-gradient-to-l from-[#F7D774] via-[#D49B34] to-[#F5E0A3]',
  epic: 'bg-gradient-to-l from-[#C084FC] via-[#8B5CF6] to-[#E879F9]',
  rare: 'bg-gradient-to-l from-[#2DD4BF] via-[#0EA5E9] to-[#67E8F9]',
  common: 'bg-gradient-to-l from-[#94A3B8]/55 via-[#64748B]/45 to-[#94A3B8]/30',
};

const RARITY_HOVER_RING: Record<ShopRarity, string> = {
  legendary: 'hover:border-[#E8C56C]/70',
  epic: 'hover:border-[#A855F7]/65',
  rare: 'hover:border-[#2DD4BF]/65',
  common: 'hover:border-white/30',
};

/**
 * AAA Game Storefront Product Tile:
 * - Architectural sharp-cornered showcase (`rounded-xl`, zero puffy card clutter)
 * - Full-bleed edge-to-edge artwork stage with crisp zoom & dark velvet lower scrim
 * - Distinct bottom 3px rarity accent bar inspired by Riot / Supercell storefronts
 * - Compact single-row metadata and tabular price footer
 */
export const ShopProductCard: React.FC<ShopProductCardProps> = ({
  item,
  onSelect,
  isOwned = false,
  isEquipped = false,
  shopTestMode = false,
}) => {
  const rarity = SHOP_RARITY_META[item.rarity];
  const def = resolveCatalogItemDefinition(
    item.id,
    DeckRegistry.getAllCatalogEntries(false)
  );
  const categoryLabel = getItemCategoryLabel(def?.kind, item.section);
  const owned = Boolean(isOwned || item.isDefaultOwned);
  const priceBreakdown = getEffectiveShopPriceBreakdown(item, shopTestMode);

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      data-shop-item={item.id}
      data-owned={owned ? 'true' : 'false'}
      data-equipped={isEquipped ? 'true' : 'false'}
      className={`group relative eyvan-card rounded-xl overflow-hidden flex flex-col justify-between text-right h-full cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_rgba(0,0,0,0.34)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--eyvan-teal)] ${
        isEquipped
          ? 'border-[#19A2A2]/85 ring-1 ring-[#19A2A2]/40'
          : RARITY_HOVER_RING[item.rarity]
      }`}
    >
      {/* Full-bleed Artwork Stage */}
      <div className="w-full">
        <div className="relative overflow-hidden bg-[#07111E]">
          <div className="transition-transform duration-300 ease-out group-hover:scale-[1.045]">
            <ShopItemArtwork item={item} variant="card" />
          </div>

          {/* Subtle bottom art scrim for seamless grounding */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/55 to-transparent"
          />

          {isEquipped ? (
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#0D8A8A] text-white text-[10px] font-black inline-flex items-center gap-1 shadow">
              <Check className="w-2.5 h-2.5 stroke-[3]" />
              <span>فعال</span>
            </span>
          ) : item.badge ? (
            <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#08121E]/88 text-[#F5D98E] text-[10px] font-black border border-[#D4AE58]/35">
              {item.badge}
            </span>
          ) : null}
        </div>

        {/* Crisp Unboxed Editorial Copy */}
        <div className="px-3 pt-2.5 pb-2 space-y-0.5 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[10px]">
            <span className="font-bold theme-muted truncate">
              {categoryLabel}
            </span>
            <span className={`font-black shrink-0 ${rarity.textAccent}`}>
              {rarity.label}
            </span>
          </div>

          <h3 className="text-[13px] font-black theme-heading line-clamp-1 leading-snug pt-0.5">
            {item.name}
          </h3>
          <p className="text-[11px] theme-muted line-clamp-1 leading-relaxed opacity-85">
            {item.subtitle}
          </p>
        </div>
      </div>

      {/* Crisp Footer + Bottom Rarity Bar */}
      <div className="w-full">
        <div className="px-3 py-2 border-t border-[var(--eyvan-line)]/70 flex items-center justify-between gap-2 bg-black/[0.04]">
          {isEquipped ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-black theme-accent-teal">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>تجهیزشده</span>
            </span>
          ) : owned ? (
            <>
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold theme-win">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{item.isDefaultOwned ? 'پایه' : 'دارید'}</span>
              </span>
              <span className="text-[11px] font-black theme-accent-gold group-hover:underline">
                انتخاب
              </span>
            </>
          ) : priceBreakdown.isTestModeFree ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tabular-nums">
                <span className="line-through opacity-45 theme-muted text-[10px]">
                  {toPersianDigits(priceBreakdown.realPrice.toLocaleString())}
                </span>
                <span className="theme-accent-teal font-black">رایگان</span>
              </span>
              <span className="text-[11px] font-black theme-accent-teal">
                دریافت
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs font-black theme-heading tabular-nums">
                {item.currency === 'gems' ? (
                  <PurpleGemSvg size={14} />
                ) : (
                  <GoldCoinSvg size={14} />
                )}
                <span>
                  {priceBreakdown.realPrice === 0
                    ? 'رایگان'
                    : toPersianDigits(priceBreakdown.realPrice.toLocaleString())}
                </span>
              </span>
              <span className="text-[10px] font-extrabold theme-accent-gold opacity-80 group-hover:opacity-100">
                جزئیات
              </span>
            </>
          )}
        </div>

        {/* Bottom 3px AAA Rarity Accent Strip */}
        <div
          aria-hidden="true"
          className={`h-[3px] w-full ${RARITY_BOTTOM_BAR[item.rarity]}`}
        />
      </div>
    </button>
  );
};
