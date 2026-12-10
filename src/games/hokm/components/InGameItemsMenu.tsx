import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Layers, Palette, Sparkles, Spade, SquareStack, X } from 'lucide-react';
import {
  ClientUniversalItem,
  buildUnifiedUniversalCatalog,
  toDeckItemId,
} from '../../../platform/items/itemCatalog';
import { EquippedSlotsMap } from '../../../platform/items/itemTypes';
import { hokmSound } from '../audio/soundEffects';

type ItemsMenuTab = 'tables' | 'backs' | 'decks' | 'style';

interface InGameItemsMenuProps {
  ownedItemIds?: readonly string[];
  equippedSlots?: EquippedSlotsMap;
  activeTableSkinId?: string;
  activeDeckId?: string;
  activeCardBackId?: string;
  activeGameEffectId?: string;
  onEquipItemById?: (itemId: string) => void;
  reducedMotion: boolean;
}

const ITEMS_TABS: readonly {
  id: ItemsMenuTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'tables', label: 'میز', icon: Layers },
  { id: 'backs', label: 'پشت کارت', icon: SquareStack },
  { id: 'decks', label: 'ورق', icon: Spade },
  { id: 'style', label: 'جلوه', icon: Sparkles },
];

function matchesTab(item: ClientUniversalItem, tab: ItemsMenuTab): boolean {
  switch (tab) {
    case 'tables':
      return item.slot === 'table_skin';
    case 'backs':
      return item.slot === 'card_back';
    case 'decks':
      return item.slot === 'card_deck';
    case 'style':
      return (
        item.slot === 'game_effect' ||
        item.slot === 'avatar_frame' ||
        item.slot === 'profile_badge'
      );
  }
}

export const InGameItemsMenu: React.FC<InGameItemsMenuProps> = ({
  ownedItemIds = [],
  equippedSlots,
  activeTableSkinId = 'tt-traditional',
  activeDeckId,
  activeCardBackId,
  activeGameEffectId,
  onEquipItemById,
  reducedMotion,
}) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<ItemsMenuTab>('tables');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutsidePointer = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handleOutsidePointer, true);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointer, true);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const ownedItems = useMemo(() => {
    const catalog = buildUnifiedUniversalCatalog();
    const ownedSet = new Set(ownedItemIds);
    return catalog.filter(
      (item) =>
        item.isEquippable &&
        Boolean(item.slot) &&
        (item.isDefaultOwned || ownedSet.has(item.id))
    );
  }, [ownedItemIds]);

  const tabItems = useMemo(
    () => ownedItems.filter((item) => matchesTab(item, tab)),
    [ownedItems, tab]
  );

  const isEquipped = (item: ClientUniversalItem): boolean => {
    if (!item.slot) return false;
    if (equippedSlots && equippedSlots[item.slot]) {
      return equippedSlots[item.slot] === item.id;
    }
    if (item.slot === 'table_skin') return activeTableSkinId === item.id;
    if (item.slot === 'card_back') return (activeCardBackId ?? 'cb-shamsa') === item.id;
    if (item.slot === 'card_deck' && activeDeckId) {
      return toDeckItemId(activeDeckId) === item.id;
    }
    if (item.slot === 'game_effect') return activeGameEffectId === item.id;
    return false;
  };

  if (!onEquipItemById) return null;

  return (
    <div
      ref={containerRef}
      dir="rtl"
      className="fixed left-2.5 sm:left-4 bottom-[20%] sm:bottom-[22%] z-[38] pointer-events-auto"
    >
      {/* Solid high-contrast dark-emerald popover (no heavy backdrop-blur repaint jumps!) */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="items-popover"
            data-testid="ingame-items-popover"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={{ duration: reducedMotion ? 0.08 : 0.14, ease: 'easeOut' }}
            className="absolute bottom-[calc(100%+10px)] left-0 w-[286px] sm:w-[330px] rounded-2xl bg-[#061814] border-[1.5px] border-[#D4AE58]/55 shadow-[0_20px_50px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.16)] overflow-hidden"
          >
            {/* Header */}
            <div className="px-3.5 py-2.5 bg-[#04110E] border-b border-[#D4AE58]/25 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#F3D179]" />
                <span className="text-xs font-black text-[#FAF6EE]">
                  آیتم‌های من
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#9BC0B5]">
                تغییر سریع وسط بازی
              </span>
            </div>

            {/* 4 Category Tabs */}
            <div className="grid grid-cols-4 gap-1 p-1.5 bg-[#04110E] border-b border-white/12">
              {ITEMS_TABS.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`ingame-items-tab-${t.id}`}
                    onClick={() => setTab(t.id)}
                    className={`h-8 rounded-xl text-[10px] sm:text-[11px] font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      active
                        ? 'bg-gradient-to-b from-[#F3D179] to-[#C89B3C] text-[#0B1628]'
                        : 'bg-[#0B231E] text-[#D7EAE3] hover:bg-[#13352D]'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Owned Items List */}
            <div className="p-2 bg-[#061814] max-h-[272px] overflow-y-auto overscroll-contain space-y-1.5">
              {tabItems.length === 0 ? (
                <div className="py-7 px-3 text-center space-y-1">
                  <p className="text-xs font-extrabold text-[#DCEEE7]">
                    هنوز آیتمی در این دسته نداری
                  </p>
                  <p className="text-[11px] text-[#8EB0A6]">
                    می‌توانی از فروشگاه ایوان آیتم‌های جدید تهیه کنی.
                  </p>
                </div>
              ) : (
                tabItems.map((item) => {
                  const active = isEquipped(item);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`ingame-owned-item-${item.id}`}
                      data-equipped={active ? 'true' : 'false'}
                      onClick={() => {
                        hokmSound.playCardSelect();
                        onEquipItemById(item.id);
                      }}
                      className={`w-full p-2 rounded-xl border text-right flex items-center gap-2.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F3F38] border-[#34D399]/80 shadow-[0_0_0_1px_rgba(52,211,153,0.3)]'
                          : 'bg-[#0C2620] hover:bg-[#13352D] border-white/15 hover:border-[#D4AE58]/45'
                      }`}
                    >
                      {/* Thumbnail swatch */}
                      <div
                        className="w-12 h-9 rounded-lg overflow-hidden shrink-0 border border-[#D4AE58]/35 flex items-center justify-center"
                        style={{ backgroundColor: item.palette[0] }}
                      >
                        {item.imageSrc ? (
                          <img
                            src={item.imageSrc}
                            alt={item.name}
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span
                            className="w-4 h-4 rounded-full border border-white/40"
                            style={{ backgroundColor: item.palette[2] }}
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-[#FFFFFF] truncate">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-[#B8D4CA] truncate">
                          {item.subtitle}
                        </div>
                      </div>

                      {active ? (
                        <span className="shrink-0 w-6 h-6 rounded-full bg-[#10B981] text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      ) : (
                        <span className="shrink-0 text-[10px] font-black text-[#F5D98E]">
                          انتخاب
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed-anchor Trigger Button (Mirrors InGameReactionMenu on Left Side) */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        data-testid="ingame-items-trigger"
        data-open={open ? 'true' : 'false'}
        aria-label={open ? 'بستن آیتم‌های من' : 'تغییر آیتم‌های من'}
        aria-expanded={open}
        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full border flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.22)] transition-colors active:scale-95 cursor-pointer ${
          open
            ? 'bg-gradient-to-b from-[#F3D179] to-[#C89B3C] border-[#FFF3C4] text-[#0B1628]'
            : 'bg-[#081F1A]/92 hover:bg-[#0C2D26] border-[#F3D179]/55 text-[#FDE68A]'
        }`}
      >
        {open ? <X className="w-5 h-5" /> : <Palette className="w-5 h-5" />}
      </button>
    </div>
  );
};
