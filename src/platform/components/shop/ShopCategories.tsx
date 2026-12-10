import React from 'react';
import {
  Crown,
  Frame,
  Gem,
  Layers,
  LayoutGrid,
  Sparkles,
  Spade,
  SquareStack,
  Wallet,
} from 'lucide-react';
import { ShopSectionId, ShopSectionMeta } from '../../types/platform';
import { ShopCategoryFilter } from '../../utils/shopHelpers';

interface ShopCategoriesProps {
  sections: readonly ShopSectionMeta[];
  activeCategory: ShopCategoryFilter;
  onSelectCategory: (category: ShopCategoryFilter) => void;
}

const SECTION_ICONS: Record<
  ShopSectionId,
  React.ComponentType<{ className?: string }>
> = {
  toman_topup: Wallet,
  daily_deals: Sparkles,
  card_decks: Spade,
  card_backs: SquareStack,
  table_themes: Layers,
  avatars_frames: Frame,
  visual_effects: Crown,
  chests: Gem,
};

/**
 * Architectural editorial category rail with crisp active underline indicator.
 */
export const ShopCategories: React.FC<ShopCategoriesProps> = ({
  sections,
  activeCategory,
  onSelectCategory,
}) => {
  return (
    <nav
      aria-label="دسته‌بندی‌های فروشگاه"
      data-testid="shop-categories"
      className="flex items-center gap-x-1 sm:gap-x-1.5 gap-y-0.5 overflow-x-auto md:flex-wrap md:overflow-visible border-b border-[var(--eyvan-line)] no-scrollbar"
    >
      <button
        type="button"
        data-shop-category="all"
        aria-pressed={activeCategory === 'all'}
        onClick={() => onSelectCategory('all')}
        className={`relative min-h-[42px] px-3 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--eyvan-teal)] ${
          activeCategory === 'all'
            ? 'theme-heading'
            : 'theme-muted hover:theme-heading'
        }`}
      >
        <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
        <span>همه دسته‌ها</span>
        {activeCategory === 'all' && (
          <span className="absolute bottom-0 inset-x-1.5 h-[2.5px] rounded-t-full bg-[#D4AE58]" />
        )}
      </button>

      {sections.map((section) => {
        const active = activeCategory === section.id;
        const Icon = SECTION_ICONS[section.id];
        const barColor =
          section.id === 'toman_topup'
            ? 'bg-[#22C55E]'
            : section.id === 'daily_deals' || section.id === 'table_themes'
              ? 'bg-[#D4AE58]'
              : 'bg-[#19A2A2]';

        return (
          <button
            key={section.id}
            type="button"
            data-shop-category={section.id}
            aria-pressed={active}
            onClick={() => onSelectCategory(section.id)}
            className={`relative min-h-[42px] px-3 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--eyvan-teal)] ${
              active ? 'theme-heading' : 'theme-muted hover:theme-heading'
            }`}
          >
            <Icon
              className={`w-3.5 h-3.5 shrink-0 ${
                active ? 'theme-accent-gold' : 'opacity-75'
              }`}
            />
            <span>{section.title}</span>
            {active && (
              <span
                className={`absolute bottom-0 inset-x-1.5 h-[2.5px] rounded-t-full ${barColor}`}
              />
            )}
          </button>
        );
      })}
    </nav>
  );
};
