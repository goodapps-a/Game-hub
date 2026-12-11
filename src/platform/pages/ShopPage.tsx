import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  FlaskConical,
  LogIn,
  PackageOpen,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { SHOP_SECTIONS } from '../data/shopCatalog';
import { DEFAULT_GLOBAL_CLASSIC_DECK_ID } from '../decks';
import {
  ClientUniversalItem,
  buildUnifiedUniversalCatalog,
  toDeckItemId,
  toShopItem,
} from '../items/itemCatalog';
import { EquippedSlotsMap, ItemSlot, ServerInventoryState } from '../items/itemTypes';
import { toPersianDigits } from '../theme/tokens';
import { ShopItem } from '../types/platform';
import {
  ShopCategoryFilter,
  ShopOwnershipFilter,
  ShopRarityFilter,
  filterCatalogItems,
  getFeaturedShopItems,
  getShopItemsByCategory,
  paginateCatalogItems,
} from '../utils/shopHelpers';
import {
  AnimatedBannerOverlay,
  resolveAnimatedBannerTheme,
} from '../components/profile/AnimatedBannerOverlay';
import { GoldCoinSvg, PurpleGemSvg } from '../components/TopBar';
import { ShopCategories } from '../components/shop/ShopCategories';
import { ShopHeader } from '../components/shop/ShopHeader';
import { ShopProductCard } from '../components/shop/ShopProductCard';
import { ShopProductDetails } from '../components/shop/ShopProductDetails';
import { DeckCatalogSection } from '../components/shop/DeckCatalogSection';
import { TomanTopUpSection } from '../components/shop/TomanTopUpSection';

interface ShopPageProps {
  userCoins: number;
  userGems: number;
  isAuthenticated?: boolean;
  ownedItemIds?: readonly string[];
  equippedSlots?: EquippedSlotsMap;
  equippedTableSkinId?: string;
  equippedBannerCode?: string;
  equippedDeckId?: string;
  shopTestMode?: boolean;
  shopNotice?: string | null;
  onPurchaseItem?: (item: ShopItem) => void;
  onEquipItem?: (item: ShopItem) => void;
  onUnequipSlot?: (slot: ItemSlot) => void;
  onSelectDeck?: (deckId: string) => void | Promise<void>;
  onRequireAuth?: () => void;
  onOpenTopUpShop?: () => void;
  onInventorySync?: (inventory: ServerInventoryState) => void;
  pendingTomanOrderId?: string | null;
  onClearPendingTomanOrder?: () => void;
  initialCategory?: ShopCategoryFilter;
  onBack?: () => void;
}

const ITEMS_PER_PAGE = 24;

const SPOTLIGHT_TABLE_IDS = [
  'tt-persian-carpet',
  'tt-khatam-shiraz',
  'tt-fin-garden',
  'tt-persepolis',
] as const;

const SPOTLIGHT_BANNER_IDS = [
  'af-banner-persepolis-storm',
  'af-banner-isfahan-night',
  'af-banner-damavand-snow',
  'af-banner-shiraz-petals',
] as const;

export const ShopPage: React.FC<ShopPageProps> = ({
  userCoins,
  userGems,
  isAuthenticated = false,
  ownedItemIds = [],
  equippedSlots,
  equippedTableSkinId = 'tt-traditional',
  equippedBannerCode = 'royal',
  equippedDeckId = DEFAULT_GLOBAL_CLASSIC_DECK_ID,
  shopTestMode = false,
  shopNotice = null,
  onPurchaseItem,
  onEquipItem,
  onUnequipSlot,
  onSelectDeck,
  onRequireAuth,
  onOpenTopUpShop,
  onInventorySync,
  pendingTomanOrderId = null,
  onClearPendingOrderId,
  onClearPendingTomanOrder,
  initialCategory = 'all',
  onBack,
}: ShopPageProps & { onClearPendingOrderId?: () => void }) => {
  const [activeCategory, setActiveCategory] =
    useState<ShopCategoryFilter>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [ownershipFilter, setOwnershipFilter] =
    useState<ShopOwnershipFilter>('all');
  const [rarityFilter, setRarityFilter] = useState<ShopRarityFilter>('all');
  const [page, setPage] = useState(1);
  const [selectedItem, setSelectedItem] = useState<ShopItem | null>(null);
  const [heroTableIndex, setHeroTableIndex] = useState(0);
  const [heroBannerIndex, setHeroBannerIndex] = useState(0);

  useEffect(() => {
    setActiveCategory(initialCategory);
    setSelectedItem(null);
    setPage(1);
    if (initialCategory === 'toman_topup') {
      setSearchQuery('');
      setOwnershipFilter('all');
      setRarityFilter('all');
    }
  }, [initialCategory]);

  useEffect(() => {
    setPage(1);
  }, [activeCategory, searchQuery, ownershipFilter, rarityFilter]);

  const handleOpenTopUp = () => {
    setSelectedItem(null);
    setSearchQuery('');
    setOwnershipFilter('all');
    setRarityFilter('all');
    setActiveCategory('toman_topup');
    onOpenTopUpShop?.();
  };

  const clearPendingOrder = onClearPendingTomanOrder ?? onClearPendingOrderId;

  const universalCatalog = useMemo<ClientUniversalItem[]>(
    () => buildUnifiedUniversalCatalog(),
    []
  );

  const universalShopItems = useMemo<ShopItem[]>(
    () => universalCatalog.map(toShopItem),
    [universalCatalog]
  );

  const universalById = useMemo(
    () => new Map(universalCatalog.map((u) => [u.id, u])),
    [universalCatalog]
  );

  const ownedSet = useMemo(() => new Set(ownedItemIds), [ownedItemIds]);

  const isItemEquipped = (itemId: string): boolean => {
    const def = universalById.get(itemId);
    if (!def?.slot || !def.isEquippable) return false;
    if (equippedSlots && def.slot in equippedSlots) {
      return equippedSlots[def.slot] === itemId;
    }
    if (def.slot === 'table_skin') return equippedTableSkinId === itemId;
    if (def.slot === 'card_deck') {
      return toDeckItemId(equippedDeckId) === itemId;
    }
    if (def.slot === 'banner' && def.visualMeta?.bannerCode) {
      return equippedBannerCode === def.visualMeta.bannerCode;
    }
    return false;
  };

  const activeSectionMeta = useMemo(
    () =>
      activeCategory === 'all'
        ? null
        : SHOP_SECTIONS.find((s) => s.id === activeCategory) ?? null,
    [activeCategory]
  );

  const hasActiveSearchOrFilters =
    searchQuery.trim().length > 0 ||
    ownershipFilter !== 'all' ||
    rarityFilter !== 'all';

  const featuredItems = useMemo(
    () => getFeaturedShopItems(universalShopItems),
    [universalShopItems]
  );

  const filteredCatalogDefs = useMemo(
    () =>
      filterCatalogItems({
        items: universalCatalog,
        searchQuery,
        category: activeCategory,
        rarity: rarityFilter,
        ownershipFilter,
        ownedItemIds: ownedSet,
      }),
    [universalCatalog, searchQuery, activeCategory, rarityFilter, ownershipFilter, ownedSet]
  );

  const paginatedFiltered = useMemo(
    () => paginateCatalogItems(filteredCatalogDefs, page, ITEMS_PER_PAGE),
    [filteredCatalogDefs, page]
  );

  const categoryItems = useMemo(
    () => getShopItemsByCategory(universalShopItems, activeCategory),
    [universalShopItems, activeCategory]
  );

  const handleOpenProduct = (item: ShopItem) => {
    setSelectedItem(item);
  };

  const handleCloseProduct = () => {
    setSelectedItem(null);
  };

  const selectedItemSection = selectedItem
    ? SHOP_SECTIONS.find((s) => s.id === selectedItem.section)
    : undefined;

  const spotlightTables = useMemo(
    () =>
      SPOTLIGHT_TABLE_IDS.map((id) =>
        universalShopItems.find((item) => item.id === id)
      ).filter((item): item is ShopItem => Boolean(item)),
    [universalShopItems]
  );

  const spotlightBanners = useMemo(
    () =>
      SPOTLIGHT_BANNER_IDS.map((id) =>
        universalShopItems.find((item) => item.id === id)
      ).filter((item): item is ShopItem => Boolean(item)),
    [universalShopItems]
  );

  const activeHeroTable =
    spotlightTables[heroTableIndex] ?? spotlightTables[0] ?? null;
  const activeHeroBanner =
    spotlightBanners[heroBannerIndex] ?? spotlightBanners[0] ?? null;
  const activeHeroBannerTheme = activeHeroBanner
    ? resolveAnimatedBannerTheme(activeHeroBanner.id)
    : null;

  return (
    <div
      className="space-y-5 sm:space-y-6 max-w-6xl mx-auto"
      data-testid="shop-page"
    >
      <ShopHeader
        userCoins={userCoins}
        userGems={userGems}
        activeCategoryTitle={activeSectionMeta?.title ?? null}
        activeCategorySubtitle={activeSectionMeta?.subtitle ?? null}
        onBack={onBack}
      />

      {/* Quiet slim top notifications (no heavy stacked AI banner boxes) */}
      {(shopTestMode || shopNotice || (!isAuthenticated && onRequireAuth)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {shopTestMode && (
              <span
                data-testid="shop-test-mode-banner"
                className="inline-flex items-center gap-1.5 font-bold theme-accent-teal"
              >
                <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                <span>حالت آزمایشی رایگان فعال است</span>
              </span>
            )}
            {shopNotice && (
              <span
                role="status"
                data-testid="shop-notice-banner"
                className="font-extrabold theme-accent-gold"
              >
                {shopNotice}
              </span>
            )}
          </div>

          {!isAuthenticated && onRequireAuth && (
            <div
              data-testid="shop-guest-banner"
              className="inline-flex items-center gap-2.5"
            >
              <span className="text-[11px] theme-muted hidden sm:inline">
                برای ذخیره دائمی خریدها وارد حساب شوید
              </span>
              <button
                type="button"
                onClick={onRequireAuth}
                data-testid="shop-banner-auth-btn"
                className="min-h-[32px] px-3 rounded-lg bg-[#D4AE58] hover:bg-[#E2BE68] text-[#08131E] text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>ورود به حساب</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Floating Compact Product Modal Overlay */}
      {selectedItem && (
        <ShopProductDetails
          item={selectedItem}
          sectionMeta={selectedItemSection}
          userCoins={userCoins}
          userGems={userGems}
          isAuthenticated={isAuthenticated}
          ownedItemIds={ownedItemIds}
          equippedSlots={equippedSlots}
          equippedTableSkinId={equippedTableSkinId}
          equippedBannerCode={equippedBannerCode}
          shopTestMode={shopTestMode}
          onPurchaseItem={onPurchaseItem}
          onEquipItem={onEquipItem}
          onUnequipSlot={onUnequipSlot}
          onRequireAuth={onRequireAuth}
          onOpenTopUpShop={handleOpenTopUp}
          onInventorySync={onInventorySync}
          onBack={handleCloseProduct}
        />
      )}

      {/* Architectural Category Navigation + Inline Filter Strip */}
      <div className="space-y-3">
        <ShopCategories
          sections={SHOP_SECTIONS}
          activeCategory={activeCategory}
          onSelectCategory={(cat) => {
            setActiveCategory(cat);
            if (cat === 'toman_topup') {
              setSearchQuery('');
              setOwnershipFilter('all');
              setRarityFilter('all');
            }
          }}
        />

        {activeCategory !== 'toman_topup' && (
          <div
            data-testid="shop-filter-toolbar"
            className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2"
          >
            <div className="relative flex-1 min-w-0 max-w-sm">
              <Search className="w-3.5 h-3.5 theme-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو در نگارخانه..."
                aria-label="جستجو در فروشگاه"
                data-testid="shop-search-input"
                className="w-full min-h-[38px] pr-8 pl-7 rounded-lg theme-subcard border text-xs font-bold theme-heading placeholder:theme-muted focus:outline-none focus:ring-2 focus:ring-[var(--eyvan-teal)]"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="پاک کردن جستجو"
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center theme-muted hover:theme-heading cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="فیلتر وضعیت مالکیت"
                data-testid="shop-ownership-filter"
                value={ownershipFilter}
                onChange={(e) =>
                  setOwnershipFilter(e.target.value as ShopOwnershipFilter)
                }
                className="min-h-[38px] px-2.5 rounded-lg theme-subcard border text-xs font-bold theme-heading cursor-pointer"
              >
                <option value="all">همه وضعیت‌ها</option>
                <option value="owned">در اختیار من</option>
                <option value="unowned">تهیه‌نشده</option>
              </select>

              <select
                aria-label="فیلتر کمیابی"
                data-testid="shop-rarity-filter"
                value={rarityFilter}
                onChange={(e) =>
                  setRarityFilter(e.target.value as ShopRarityFilter)
                }
                className="min-h-[38px] px-2.5 rounded-lg theme-subcard border text-xs font-bold theme-heading cursor-pointer"
              >
                <option value="all">همه کمیابی‌ها</option>
                <option value="common">معمولی</option>
                <option value="rare">کمیاب</option>
                <option value="epic">حماسی</option>
                <option value="legendary">افسانه‌ای</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Filtered / Searched Grid OR Showcase Shelves */}
      {activeCategory !== 'toman_topup' && hasActiveSearchOrFilters ? (
        paginatedFiltered.totalCount === 0 ? (
          <section
            data-testid="shop-empty-category"
            className="eyvan-card rounded-xl p-10 text-center space-y-2.5"
          >
            <PackageOpen className="w-8 h-8 theme-muted mx-auto" />
            <div className="text-sm font-extrabold theme-heading">
              آیتمی مطابق جستجو یا فیلتر شما یافت نشد
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setOwnershipFilter('all');
                setRarityFilter('all');
              }}
              className="min-h-[36px] px-4 rounded-lg theme-btn-secondary border text-xs font-bold cursor-pointer mt-1"
            >
              نمایش همه آیتم‌ها
            </button>
          </section>
        ) : (
          <section
            data-testid="shop-filtered-results"
            className="space-y-4"
          >
            <div className="flex items-center justify-between text-xs theme-muted px-0.5">
              <span className="font-bold">
                نتایج یافت‌شده: {toPersianDigits(paginatedFiltered.totalCount)} مورد
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {paginatedFiltered.visibleItems.map((def) => {
                const shopItem = toShopItem(def);
                return (
                  <ShopProductCard
                    key={def.id}
                    item={shopItem}
                    isOwned={Boolean(def.isDefaultOwned || ownedSet.has(def.id))}
                    isEquipped={isItemEquipped(def.id)}
                    shopTestMode={shopTestMode}
                    onSelect={handleOpenProduct}
                  />
                );
              })}
            </div>
            {paginatedFiltered.hasMore && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  data-testid="shop-load-more-btn"
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[40px] px-6 rounded-lg theme-btn-secondary border text-xs font-extrabold cursor-pointer"
                >
                  مشاهده موارد بیشتر
                </button>
              </div>
            )}
          </section>
        )
      ) : activeCategory === 'all' ? (
        <div className="space-y-9">
          {/* Asymmetric 60/40 AAA Flagship Gallery Showcase:
              Primary full-bleed Persian Carpet / Khatam / Fin Garden table stage
              + Secondary LIVE seamless animated Persepolis Sandstorm banner showcase */}
          {activeHeroTable && (
            <section
              aria-label="ویترین اختصاصی میزهای اصیل و بنرهای متحرک ایرانی"
              data-testid="shop-ancient-tables-hero"
              className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4"
            >
              {/* Primary 7-col Full-Bleed Iconic Table Showcase */}
              <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-[#D4AE58]/40 bg-[#0A111A] min-h-[290px] sm:min-h-[340px] flex flex-col justify-between shadow-[0_22px_52px_rgba(0,0,0,0.44)]">
                {activeHeroTable.imageSrc && (
                  <img
                    src={activeHeroTable.imageSrc}
                    alt={activeHeroTable.name}
                    loading="eager"
                    className="absolute inset-0 w-full h-full object-cover object-center transition-all duration-500"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#050A11] via-[#050A11]/55 to-black/15"
                />

                {/* Top minimal editorial tag */}
                <div className="relative z-10 p-4 sm:p-5 flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded bg-[#07111C]/82 border border-[#D4AE58]/45 text-[10px] font-black text-[#F5D98E] tracking-wide">
                    کلکسیون میزهای دست‌ساز ایرانی
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveCategory('table_themes')}
                    className="text-[11px] font-extrabold text-[#FAF6EE]/85 hover:text-[#F5D98E] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>همه میزها</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Bottom title + direct inspect action + interactive table switcher rail */}
                <div className="relative z-10 p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-xl sm:text-2xl font-black text-[#FAF6EE] leading-tight drop-shadow">
                        {activeHeroTable.name}
                      </h2>
                      <p className="text-xs text-[#D5E1DC] line-clamp-1">
                        {activeHeroTable.subtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenProduct(activeHeroTable)}
                      data-testid="shop-hero-table-cta"
                      className="min-h-[40px] px-4 rounded-lg bg-[#E5BC5E] hover:bg-[#F2CB70] text-[#09131E] text-xs font-black inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors shadow-[0_8px_22px_rgba(229,188,94,0.35)]"
                    >
                      <span>بررسی و انتخاب</span>
                      {!shopTestMode && activeHeroTable.price > 0 && (
                        <span className="inline-flex items-center gap-1 border-r border-[#09131E]/25 pr-2 tabular-nums">
                          {activeHeroTable.currency === 'gems' ? (
                            <PurpleGemSvg size={13} />
                          ) : (
                            <GoldCoinSvg size={13} />
                          )}
                          <span>
                            {toPersianDigits(activeHeroTable.price.toLocaleString())}
                          </span>
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Interactive 4-table selector strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                    {spotlightTables.map((tbl, idx) => {
                      const active = idx === heroTableIndex;
                      const shortLabel =
                        tbl.id === 'tt-persian-carpet'
                          ? 'فرش ابریشمی'
                          : tbl.id === 'tt-khatam-shiraz'
                            ? 'خاتم‌کاری شیراز'
                            : tbl.id === 'tt-fin-garden'
                              ? 'حوض باغ فین'
                              : tbl.id === 'tt-persepolis'
                                ? 'تخت جمشید زرین'
                                : tbl.name;
                      return (
                        <button
                          key={tbl.id}
                          type="button"
                          onClick={() => setHeroTableIndex(idx)}
                          data-testid={`shop-hero-table-tab-${tbl.id}`}
                          className={`px-2.5 py-2 rounded-lg text-center transition-all cursor-pointer border ${
                            active
                              ? 'bg-[#0C1D24]/92 border-[#E5BC5E] text-[#FAF6EE]'
                              : 'bg-black/48 border-white/15 text-white/75 hover:border-white/40 hover:text-white'
                          }`}
                        >
                          <div className="text-[11px] font-black truncate">
                            {shortLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Secondary 5-col LIVE Seamless Animated Iranian Banner Showcase */}
              {activeHeroBanner && (
                <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#E5BC5E]/35 bg-[#120D0A] min-h-[260px] sm:min-h-[340px] flex flex-col justify-between shadow-[0_22px_52px_rgba(0,0,0,0.44)]">
                  {activeHeroBanner.imageSrc && (
                    <img
                      src={activeHeroBanner.imageSrc}
                      alt={activeHeroBanner.name}
                      loading="eager"
                      className="absolute inset-0 w-full h-full object-cover object-center"
                    />
                  )}
                  {activeHeroBannerTheme && (
                    <AnimatedBannerOverlay theme={activeHeroBannerTheme} />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#090705] via-[#090705]/45 to-black/20"
                  />

                  <div className="relative z-10 p-4 flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded bg-black/75 border border-[#F5D98E]/40 text-[10px] font-black text-[#F9D68A]">
                      بنرهای متحرک پیوسته
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCategory('avatars_frames')}
                      className="text-[11px] font-extrabold text-white/85 hover:text-[#F5D98E] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>پروفایل و بنر</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="relative z-10 p-4 space-y-3">
                    <div>
                      <h3 className="text-lg sm:text-xl font-black text-[#FAF6EE] leading-snug drop-shadow">
                        {activeHeroBanner.name}
                      </h3>
                      <p className="text-[11px] text-[#F1DFC2]/90 mt-0.5 line-clamp-1">
                        {activeHeroBanner.subtitle}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 flex-wrap">
                        {spotlightBanners.map((bn, idx) => (
                          <button
                            key={bn.id}
                            type="button"
                            onClick={() => setHeroBannerIndex(idx)}
                            data-testid={`shop-hero-banner-tab-${bn.id}`}
                            className={`px-2 py-1 rounded text-[10px] font-black cursor-pointer border transition-colors ${
                              idx === heroBannerIndex
                                ? 'bg-[#F5D98E] text-[#0B1420] border-[#F5D98E]'
                                : 'bg-black/55 text-white/80 border-white/20 hover:border-white/45'
                            }`}
                          >
                            {idx === 0
                              ? 'تخت جمشید'
                              : idx === 1
                                ? 'نقش‌جهان'
                                : idx === 2
                                  ? 'دماوند'
                                  : 'شیراز'}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenProduct(activeHeroBanner)}
                        data-testid="shop-hero-banner-cta"
                        className="min-h-[34px] px-3 rounded-lg bg-white/14 hover:bg-white/22 border border-white/30 text-white text-[11px] font-black shrink-0 cursor-pointer transition-colors"
                      >
                        مشاهده
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Curated Highlight Row */}
          {featuredItems.length > 0 && (
            <section
              data-shop-section="daily_deals"
              aria-label="پیشنهادهای ویژه امروز"
              className="space-y-3.5"
            >
              <div className="flex items-end justify-between gap-2 pb-2 border-b border-[var(--eyvan-line)]/70">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 theme-accent-gold shrink-0" />
                  <h2 className="text-base sm:text-lg font-black theme-heading truncate">
                    برگزیده‌های امروز
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveCategory('daily_deals')}
                  data-testid="shop-more-daily_deals"
                  className="text-xs font-extrabold theme-accent-teal hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer py-1"
                >
                  <span>مشاهده همه</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {featuredItems.map((item) => (
                  <ShopProductCard
                    key={item.id}
                    item={item}
                    isOwned={Boolean(item.isDefaultOwned || ownedSet.has(item.id))}
                    isEquipped={isItemEquipped(item.id)}
                    shopTestMode={shopTestMode}
                    onSelect={handleOpenProduct}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Structured Category Shelves */}
          {SHOP_SECTIONS.filter((s) => s.id !== 'daily_deals').map((section) => {
            if (section.id === 'toman_topup') {
              return (
                <TomanTopUpSection
                  key={section.id}
                  isAuthenticated={isAuthenticated}
                  onRequireAuth={onRequireAuth}
                  onInventorySync={onInventorySync}
                  pendingOrderIdFromUrl={pendingTomanOrderId}
                  onClearPendingOrderId={clearPendingOrder}
                />
              );
            }
            if (section.id === 'card_decks') {
              return (
                <DeckCatalogSection
                  key={section.id}
                  equippedDeckId={equippedDeckId}
                  ownedItemIds={ownedItemIds}
                  userCoins={userCoins}
                  userGems={userGems}
                  shopTestMode={shopTestMode}
                  isAuthenticated={isAuthenticated}
                  onSelectDeck={(deckId) => onSelectDeck?.(deckId)}
                  onClaimDeckItem={(deckId) => {
                    const deckItem = universalShopItems.find(
                      (i) => i.id === toDeckItemId(deckId)
                    );
                    if (deckItem) {
                      onPurchaseItem?.(deckItem);
                    }
                  }}
                  onRequireAuth={onRequireAuth}
                  onOpenTopUpShop={handleOpenTopUp}
                  onInventorySync={onInventorySync}
                />
              );
            }
            const sectionItems = getShopItemsByCategory(
              universalShopItems,
              section.id
            );
            return (
              <section
                key={section.id}
                data-shop-section={section.id}
                className="space-y-3.5"
              >
                <div className="flex items-end justify-between gap-2 pb-2 border-b border-[var(--eyvan-line)]/65">
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-black theme-heading truncate">
                      {section.title}
                    </h2>
                    <p className="text-[11px] theme-muted truncate mt-0.5">
                      {section.subtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveCategory(section.id)}
                    data-testid={`shop-more-${section.id}`}
                    className="text-xs font-extrabold theme-accent-teal hover:underline inline-flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer py-1"
                  >
                    <span>
                      همه ({toPersianDigits(sectionItems.length)})
                    </span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                  {sectionItems.slice(0, ITEMS_PER_PAGE).map((item) => (
                    <ShopProductCard
                      key={item.id}
                      item={item}
                      isOwned={Boolean(item.isDefaultOwned || ownedSet.has(item.id))}
                      isEquipped={isItemEquipped(item.id)}
                      shopTestMode={shopTestMode}
                      onSelect={handleOpenProduct}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : activeCategory === 'toman_topup' ? (
        <TomanTopUpSection
          isAuthenticated={isAuthenticated}
          onRequireAuth={onRequireAuth}
          onInventorySync={onInventorySync}
          pendingOrderIdFromUrl={pendingTomanOrderId}
          onClearPendingOrderId={clearPendingOrder}
          compactHeader
        />
      ) : activeCategory === 'card_decks' ? (
        <DeckCatalogSection
          equippedDeckId={equippedDeckId}
          ownedItemIds={ownedItemIds}
          userCoins={userCoins}
          userGems={userGems}
          shopTestMode={shopTestMode}
          isAuthenticated={isAuthenticated}
          onSelectDeck={(deckId) => onSelectDeck?.(deckId)}
          onClaimDeckItem={(deckId) => {
            const deckItem = universalShopItems.find(
              (i) => i.id === toDeckItemId(deckId)
            );
            if (deckItem) {
              onPurchaseItem?.(deckItem);
            }
          }}
          onRequireAuth={onRequireAuth}
          onOpenTopUpShop={handleOpenTopUp}
          onInventorySync={onInventorySync}
        />
      ) : categoryItems.length === 0 ? (
        <section
          data-testid="shop-empty-category"
          className="eyvan-card rounded-xl p-8 text-center space-y-2"
        >
          <PackageOpen className="w-8 h-8 theme-muted mx-auto" />
          <div className="text-sm font-extrabold theme-heading">
            در این دسته‌بندی فعلاً آیتمی وجود ندارد
          </div>
          <p className="text-xs theme-muted">
            می‌توانید سایر دسته‌های فروشگاه را بررسی کنید.
          </p>
        </section>
      ) : (
        <section
          aria-label={activeSectionMeta?.title ?? 'محصولات'}
          data-testid={`shop-category-view-${activeCategory}`}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {paginateCatalogItems(categoryItems, page, ITEMS_PER_PAGE).visibleItems.map(
              (item) => (
                <ShopProductCard
                  key={item.id}
                  item={item}
                  isOwned={Boolean(item.isDefaultOwned || ownedSet.has(item.id))}
                  isEquipped={isItemEquipped(item.id)}
                  shopTestMode={shopTestMode}
                  onSelect={handleOpenProduct}
                />
              )
            )}
          </div>
          {paginateCatalogItems(categoryItems, page, ITEMS_PER_PAGE).hasMore && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                data-testid="shop-load-more-btn"
                onClick={() => setPage((p) => p + 1)}
                className="min-h-[40px] px-6 rounded-lg theme-btn-secondary border text-xs font-extrabold cursor-pointer"
              >
                مشاهده موارد بیشتر
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
