import type { DeckCatalogEntry } from '../decks/types';
import {
  EquippedSlotsMap,
  ItemSlot,
  PublicAppearanceSnapshot,
  UniversalItemDefinition,
} from './itemTypes';

export const DEFAULT_EQUIPPED_SLOTS: Readonly<EquippedSlotsMap> = {
  card_deck: 'deck-public-domain-cc0',
  card_back: 'cb-shamsa',
  table_skin: 'tt-traditional',
  banner: 'af-banner-royal',
};

export const SLOT_FALLBACK_ITEMS: Readonly<Partial<Record<ItemSlot, string>>> = {
  card_deck: 'deck-public-domain-cc0',
  card_back: 'cb-shamsa',
  table_skin: 'tt-traditional',
  banner: 'af-banner-royal',
};

export function toDeckItemId(deckId: string): string {
  const clean = deckId.trim();
  return clean.startsWith('deck-') ? clean : `deck-${clean}`;
}

export function extractDeckIdFromItemId(itemId: string): string {
  return itemId.startsWith('deck-') ? itemId.slice(5) : itemId;
}

/**
 * Pure data-driven catalog items shared 1:1 between server (Cloudflare D1 / SQLite) and browser UI.
 * Contains ZERO Vite asset imports so Workers & Node runtimes execute directly without bundlers.
 */
export const BASE_UNIVERSAL_ITEMS: readonly UniversalItemDefinition[] = [
  // Built-in & Default Card Decks
  {
    id: 'deck-eyvan-classic',
    kind: 'card_deck',
    slot: 'card_deck',
    visibilityScope: 'public_gameplay',
    section: 'card_decks',
    gameId: 'hokm',
    deckId: 'eyvan-classic',
    name: 'ایوان کلاسیک (اصیل)',
    subtitle: 'مجموعه اصیل و همیشه آماده آفلاین',
    description:
      'مجموعه استاندارد و سبک ایوان با کارت‌های چهره حکاکی‌شده و پشت کارت شمسه و گره‌چینی لاجوردی.',
    price: 0,
    currency: 'coins',
    rarity: 'common',
    palette: ['#13294B', '#148A8A', '#D6B46A'],
    motif: 'shamsa',
    badge: 'داخلی · آفلاین',
    isDefaultOwned: true,
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      deckId: 'eyvan-classic',
      deckBytes: 0,
      deckCardCount: 52,
      deckAuthor: 'تیم طراحی ایوان',
      deckLicense: 'Proprietary / Built-in Eyvan',
      deckRenderMode: 'builtin_classic',
    },
    tags: ['deck', 'hokm', 'classic', 'builtin'],
  },
  {
    id: 'deck-public-domain-cc0',
    kind: 'card_deck',
    slot: 'card_deck',
    visibilityScope: 'public_gameplay',
    section: 'card_decks',
    gameId: 'hokm',
    deckId: 'public-domain-cc0',
    name: 'کلاسیک جهانی (CC0)',
    subtitle: 'طراحی مصور بین‌المللی · ۵۲ برگ کامل + پشت آبی کلاسیک',
    description:
      'دست ورق کلاسیک بین‌المللی با کارت‌های چهره مصور، خال‌های برداری تیز و پشت کارت توری آبی. به‌صورت خودکار دریافت و به‌طور کامل آفلاین در حافظه دستگاه ذخیره می‌شود.',
    price: 0,
    currency: 'coins',
    rarity: 'rare',
    palette: ['#13294B', '#19A2A2', '#F3D179'],
    motif: 'kashi',
    badge: 'پیش‌فرض · ۵۲ برگ',
    isDefaultOwned: true,
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      deckId: 'public-domain-cc0',
      deckBytes: 1175770,
      deckCardCount: 52,
      deckAuthor: 'AustinGabriel (Public Domain / CC0)',
      deckLicense: 'CC0-1.0 (Public Domain)',
      deckRenderMode: 'full_card',
    },
    tags: ['deck', 'hokm', 'cc0', 'svg'],
  },

  // 1. Daily Deals
  {
    id: 'dd-gold-chest',
    kind: 'chest',
    slot: null,
    visibilityScope: 'owner_only',
    section: 'daily_deals',
    gameId: 'platform',
    name: 'صندوق گنج فیروزه‌ای',
    subtitle: '۵٬۰۰۰ سکه مجازی',
    description:
      'بسته ویژه امروز شامل ۵٬۰۰۰ سکه مجازی برای گسترش کلکسیون ایوان.',
    price: 120,
    currency: 'gems',
    rarity: 'legendary',
    palette: ['#13294B', '#148A8A', '#F3D179'],
    motif: 'chest',
    badge: '۳۰٪ تخفیف',
    isEquippable: false,
    isClaimable: true,
    rewardPayload: { coins: 5000 },
    tags: ['chest', 'coins', 'daily'],
  },
  {
    id: 'dd-ruby-shamsa',
    kind: 'card_back',
    slot: 'card_back',
    visibilityScope: 'public_gameplay',
    section: 'daily_deals',
    gameId: 'hokm',
    name: 'پشت کارت یاقوت صفوی',
    subtitle: 'طرح کمیاب روزانه',
    description:
      'نقش شمسه زرین بر بستر مخمل یاقوتی عمیق با حاشیه ظریف تذهیب.',
    price: 890,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#6B1628', '#B83232', '#F3D179'],
    motif: 'shamsa',
    badge: 'پرفروش',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { cardBackAccent: '#B83232' },
    tags: ['card_back', 'hokm', 'daily'],
  },
  {
    id: 'dd-gem-coffer',
    kind: 'chest',
    slot: null,
    visibilityScope: 'owner_only',
    section: 'daily_deals',
    gameId: 'platform',
    name: 'جعبه‌جواهر الماس شبستان',
    subtitle: '۱۸۰ الماس ارغوانی',
    description:
      'صندوقچه ملیله‌دوزی‌شده حاوی ۱۸۰ الماس درخشان برای باز کردن آیتم‌های افسانه‌ای.',
    price: 2400,
    currency: 'coins',
    rarity: 'legendary',
    palette: ['#241247', '#7E3AF2', '#F3D179'],
    motif: 'chest',
    badge: 'محدود',
    imageCropScale: true,
    isEquippable: false,
    isClaimable: true,
    rewardPayload: { gems: 180 },
    tags: ['chest', 'gems', 'daily'],
  },
  {
    id: 'dd-kot-aura',
    kind: 'game_effect',
    slot: 'game_effect',
    visibilityScope: 'public_gameplay',
    section: 'daily_deals',
    gameId: 'hokm',
    name: 'هاله زرین حاکم‌کُت',
    subtitle: 'افکت ویژه پیروزی ۷-۰',
    description:
      'جلوه درخشش طلایی هنگام ثبت پیروزی قاطع کُت یا حاکم‌کُت در پایان دست.',
    price: 1150,
    currency: 'coins',
    rarity: 'rare',
    palette: ['#13294B', '#B88B36', '#F3D179'],
    motif: 'star',
    badge: 'جدید',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { effectAccent: '#F3D179' },
    tags: ['effect', 'hokm', 'daily'],
  },

  // 2. Card Backs
  {
    id: 'cb-shamsa',
    kind: 'card_back',
    slot: 'card_back',
    visibilityScope: 'public_gameplay',
    section: 'card_backs',
    gameId: 'hokm',
    name: 'شمسه لاجوردی',
    subtitle: 'طرح کلاسیک ایوان',
    description:
      'ترکیب لاجورد عمیق، فیروزه و گره‌چینی هندسی هشت‌پر در مرکز کارت.',
    price: 0,
    currency: 'coins',
    rarity: 'common',
    palette: ['#13294B', '#148A8A', '#D6B46A'],
    motif: 'shamsa',
    isDefaultOwned: true,
    isEquippable: true,
    isClaimable: true,
    visualMeta: { cardBackAccent: '#148A8A' },
    tags: ['card_back', 'hokm', 'default'],
  },
  {
    id: 'cb-kashan',
    kind: 'card_back',
    slot: 'card_back',
    visibilityScope: 'public_gameplay',
    section: 'card_backs',
    gameId: 'hokm',
    name: 'کاشی هفت‌رنگ کاشان',
    subtitle: 'گره‌چینی فیروزه و یشم',
    description:
      'نقش هندسی متقارن الهام‌گرفته از کاشی‌کاری هفت‌رنگ با بافت مات.',
    price: 950,
    currency: 'coins',
    rarity: 'rare',
    palette: ['#0F5A5A', '#13294B', '#E5C67E'],
    motif: 'kashi',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { cardBackAccent: '#0F5A5A' },
    tags: ['card_back', 'hokm'],
  },
  {
    id: 'cb-isfahan-gold',
    kind: 'card_back',
    slot: 'card_back',
    visibilityScope: 'public_gameplay',
    section: 'card_backs',
    gameId: 'hokm',
    name: 'تذهیب طلایی اصفهان',
    subtitle: 'خطوط زرین روی سرمه‌ای',
    description:
      'قاب‌گذاری تذهیب‌دار با تقارن اسلیمی و جلوه فاخر هنگام پخش کارت.',
    price: 1650,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#0C1D3A', '#B88B36', '#F8DF95'],
    motif: 'arch',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { cardBackAccent: '#B88B36' },
    tags: ['card_back', 'hokm'],
  },
  {
    id: 'cb-shiraz-cypress',
    kind: 'card_back',
    slot: 'card_back',
    visibilityScope: 'public_gameplay',
    section: 'card_backs',
    gameId: 'hokm',
    name: 'سرو گلستان شیراز',
    subtitle: 'عنابی و عاجی اصیل',
    description:
      'نقش سرو سنتی در حاشیه طلایی با کنتراست ملایم و کلاسیک.',
    price: 1200,
    currency: 'coins',
    rarity: 'rare',
    palette: ['#5A1A22', '#155947', '#E5C67E'],
    motif: 'cypress',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { cardBackAccent: '#5A1A22' },
    tags: ['card_back', 'hokm'],
  },
  {
    id: 'cb-royal-peacock',
    kind: 'card_back',
    slot: 'card_back',
    visibilityScope: 'public_gameplay',
    section: 'card_backs',
    gameId: 'hokm',
    name: 'پر طاووس سلطنتی',
    subtitle: 'طرح افسانه‌ای درخشنده',
    description:
      'طرح کلکسیونی با طیف فیروزه‌ای و طلایی ویژه بازیکنان حرفه‌ای حکم.',
    price: 90,
    currency: 'gems',
    rarity: 'legendary',
    palette: ['#0A3B49', '#19A2A2', '#F3D179'],
    motif: 'shamsa',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { cardBackAccent: '#19A2A2' },
    tags: ['card_back', 'hokm', 'legendary'],
  },
  {
    id: 'cb-yazd-termeh',
    kind: 'card_back',
    slot: 'card_back',
    visibilityScope: 'public_gameplay',
    section: 'card_backs',
    gameId: 'hokm',
    name: 'ترمه زرین یزد',
    subtitle: 'نقش بته‌جقه سنتی',
    description:
      'پشت کارت بافت‌دار با نقش بته‌جقه اصیل یزد بر زمینه لاجوردی و طلاکوب.',
    price: 1100,
    currency: 'coins',
    rarity: 'rare',
    palette: ['#18294A', '#9E2B3B', '#E5C67E'],
    motif: 'cypress',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { cardBackAccent: '#9E2B3B' },
    tags: ['card_back', 'hokm'],
  },

  // 3. Table Skins (STRICTLY OWNER ONLY)
  {
    id: 'tt-traditional',
    kind: 'table_skin',
    slot: 'table_skin',
    visibilityScope: 'owner_only',
    section: 'table_themes',
    gameId: 'hokm',
    name: 'مخمل زمردی شاهی',
    subtitle: 'میز اصلی با قاب گردو و طلا',
    description:
      'پوسته استاندارد و شفاف میز حکم با مخمل سبز زمردی، ترنج محو مرکزی و حاشیه چوب گردو.',
    price: 0,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#0E4234', '#082920', '#D4AE58'],
    motif: 'carpet',
    isDefaultOwned: true,
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      tableSkinImageKey: 'hokmTableTraditional',
      tableVignette:
        'radial-gradient(ellipse at 50% 48%, rgba(7, 46, 33, 0.08) 0%, rgba(4, 28, 20, 0.40) 72%, rgba(2, 16, 12, 0.76) 100%)',
      tableRailAccent: 'border-[#D4AE58]/42',
    },
    tags: ['table', 'hokm', 'owner_only', 'default'],
  },
  {
    id: 'tt-lapis',
    kind: 'table_skin',
    slot: 'table_skin',
    visibilityScope: 'owner_only',
    section: 'table_themes',
    gameId: 'hokm',
    name: 'مخمل لاجوردی شبستان',
    subtitle: 'سرمه‌ای عمیق با قاب طلاکوب',
    description:
      'پوسته لاجوردی آرام و رسمی با کنتراست عالی برای ورق‌ها و رگه‌های ظریف فیروزه.',
    price: 1800,
    currency: 'coins',
    rarity: 'rare',
    palette: ['#13294B', '#0B1A33', '#19A2A2'],
    motif: 'arch',
    badge: 'محبوب',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      tableSkinImageKey: 'hokmTableLapis',
      tableVignette:
        'radial-gradient(ellipse at 50% 48%, rgba(8, 30, 62, 0.10) 0%, rgba(5, 19, 44, 0.42) 72%, rgba(3, 10, 26, 0.78) 100%)',
      tableRailAccent: 'border-[#67D5E8]/45',
    },
    tags: ['table', 'hokm', 'owner_only'],
  },
  {
    id: 'tt-tabriz',
    kind: 'table_skin',
    slot: 'table_skin',
    visibilityScope: 'owner_only',
    section: 'table_themes',
    gameId: 'hokm',
    name: 'مخمل یاقوتی صفوی',
    subtitle: 'عنابی شاهی با حاشیه زرین',
    description:
      'پوسته مخمل یاقوتی عمیق با حاشیه آبنوس و طلا برای تجربه‌ای باشکوه در بازی حکم.',
    price: 2200,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#5C1A1B', '#2E0D10', '#E5C67E'],
    motif: 'carpet',
    badge: 'جدید',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      tableSkinImageKey: 'hokmTableRuby',
      tableVignette:
        'radial-gradient(ellipse at 50% 48%, rgba(58, 12, 24, 0.10) 0%, rgba(36, 7, 15, 0.42) 72%, rgba(20, 4, 9, 0.78) 100%)',
      tableRailAccent: 'border-[#F3D179]/48',
    },
    tags: ['table', 'hokm', 'owner_only'],
  },
  {
    id: 'tt-persepolis',
    kind: 'table_skin',
    slot: 'table_skin',
    visibilityScope: 'owner_only',
    section: 'table_themes',
    gameId: 'hokm',
    name: 'تخت جمشید زرین',
    subtitle: 'سنگ‌تراش هخامنشی و مخمل زمرد شب',
    description:
      'میز کلکسیونی الهام‌گرفته از نقش‌برجسته‌های پارسه؛ حاشیه سنگی و برنج کهن با نقش گل نیلوفر و شیر بالدار پیرامون مخمل زمردی.',
    price: 2600,
    currency: 'coins',
    rarity: 'legendary',
    palette: ['#0E241C', '#1F1B16', '#D4AE58'],
    motif: 'arch',
    badge: 'ایران باستان',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      tableSkinImageKey: 'hokmTablePersepolis',
      tableVignette:
        'radial-gradient(ellipse at 50% 48%, rgba(10, 32, 24, 0.06) 0%, rgba(7, 20, 15, 0.36) 72%, rgba(3, 10, 8, 0.74) 100%)',
      tableRailAccent: 'border-[#D4AE58]/55',
    },
    tags: ['table', 'hokm', 'owner_only', 'ancient', 'legendary'],
  },
  {
    id: 'tt-neyshabur-dome',
    kind: 'table_skin',
    slot: 'table_skin',
    visibilityScope: 'owner_only',
    section: 'table_themes',
    gameId: 'hokm',
    name: 'ایوان فیروزه نیشابور',
    subtitle: 'معرق فیروزه و لاجورد با شمسه محو',
    description:
      'میز باستانی با حاشیه کاشی معرق فیروزه نیشابور، لاجورد اصیل و زه‌وار طلایی گرداگرد مخمل فیروزه‌ای عمیق.',
    price: 2300,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#094B5C', '#0B2F44', '#2CD3E1'],
    motif: 'kashi',
    badge: 'کلکسیونی',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      tableSkinImageKey: 'hokmTableNeyshabur',
      tableVignette:
        'radial-gradient(ellipse at 50% 48%, rgba(6, 48, 60, 0.06) 0%, rgba(4, 28, 38, 0.38) 72%, rgba(2, 14, 20, 0.74) 100%)',
      tableRailAccent: 'border-[#38BDF8]/55',
    },
    tags: ['table', 'hokm', 'owner_only', 'ancient', 'epic'],
  },
  {
    id: 'tt-sassanid',
    kind: 'table_skin',
    slot: 'table_skin',
    visibilityScope: 'owner_only',
    section: 'table_themes',
    gameId: 'hokm',
    name: 'کاخ شاپور ساسانی',
    subtitle: 'مخمل اناری شاهنشاهی و برنز چکش‌خورده',
    description:
      'میز شاهانه ساسانی با قاب چوب گردو و برنز حکاکی‌شده مزین به مدالیون‌های مرواریدباف و مخمل اناری عمیق.',
    price: 110,
    currency: 'gems',
    rarity: 'legendary',
    palette: ['#5A0F1F', '#290910', '#D9A74A'],
    motif: 'carpet',
    badge: 'شاهنشاهی',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      tableSkinImageKey: 'hokmTableSassanid',
      tableVignette:
        'radial-gradient(ellipse at 50% 48%, rgba(56, 8, 20, 0.06) 0%, rgba(30, 5, 12, 0.38) 72%, rgba(14, 2, 6, 0.76) 100%)',
      tableRailAccent: 'border-[#E6C167]/55',
    },
    tags: ['table', 'hokm', 'owner_only', 'ancient', 'legendary'],
  },
  {
    id: 'tt-turquoise-palace',
    kind: 'table_skin',
    slot: 'table_skin',
    visibilityScope: 'owner_only',
    section: 'table_themes',
    gameId: 'hokm',
    name: 'ایوان لاجورد و فیروزه',
    subtitle: 'تم ویژه مسابقات',
    description:
      'پوسته کلکسیونی لاجوردی با درخشش طلایی ویژه میزهای دوستانه و رقابتی.',
    price: 90,
    currency: 'gems',
    rarity: 'legendary',
    palette: ['#0D5C63', '#09383E', '#F3D179'],
    motif: 'kashi',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      tableSkinImageKey: 'hokmTableLapis',
      tableVignette:
        'radial-gradient(ellipse at 50% 48%, rgba(9, 56, 62, 0.10) 0%, rgba(5, 32, 38, 0.44) 72%, rgba(2, 14, 18, 0.78) 100%)',
      tableRailAccent: 'border-[#F3D179]/50',
    },
    tags: ['table', 'hokm', 'owner_only', 'legendary'],
  },
  {
    id: 'tt-persian-carpet',
    kind: 'table_skin',
    slot: 'table_skin',
    visibilityScope: 'owner_only',
    section: 'table_themes',
    gameId: 'hokm',
    name: 'فرش ابریشمی شاه‌عباسی',
    subtitle: 'قالی دستباف لاکی و ترنج طلایی اصفهان',
    description:
      'میز حکم با بافت واقعی فرش ابریشمی دستباف ایرانی، ترنج میانی ظریف و حاشیه گل شاه‌عباسی روی زمینه لاکی و سرمه‌ای اصیل.',
    price: 3200,
    currency: 'coins',
    rarity: 'legendary',
    palette: ['#7C121D', '#10243E', '#E8C56C'],
    motif: 'carpet',
    badge: 'فرش ایرانی',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      tableSkinImageKey: 'hokmTableCarpet',
      tableVignette:
        'radial-gradient(ellipse at 50% 48%, rgba(74, 10, 18, 0.05) 0%, rgba(32, 6, 12, 0.34) 72%, rgba(12, 3, 6, 0.72) 100%)',
      tableRailAccent: 'border-[#E8C56C]/60',
    },
    tags: ['table', 'hokm', 'owner_only', 'carpet', 'legendary'],
  },
  {
    id: 'tt-khatam-shiraz',
    kind: 'table_skin',
    slot: 'table_skin',
    visibilityScope: 'owner_only',
    section: 'table_themes',
    gameId: 'hokm',
    name: 'میز خاتم‌کاری شیراز',
    subtitle: 'چوب گردوی کهنه با معرق استخوان و برنج',
    description:
      'سطح چوبی اصیل و متفاوت با حاشیه خاتم‌کاری ستاره‌ای شیراز، قاب برنجی درخشان و گره‌های طبیعی چوب گردوی صیقل‌خورده.',
    price: 2600,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#4E2A14', '#8A5628', '#F2D07A'],
    motif: 'shamsa',
    badge: 'دست‌ساز',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      tableSkinImageKey: 'hokmTableKhatam',
      tableVignette:
        'radial-gradient(ellipse at 50% 48%, rgba(52, 26, 10, 0.05) 0%, rgba(28, 14, 6, 0.35) 72%, rgba(12, 6, 3, 0.74) 100%)',
      tableRailAccent: 'border-[#D9A74A]/60',
    },
    tags: ['table', 'hokm', 'owner_only', 'khatam', 'epic'],
  },
  {
    id: 'tt-fin-garden',
    kind: 'table_skin',
    slot: 'table_skin',
    visibilityScope: 'owner_only',
    section: 'table_themes',
    gameId: 'hokm',
    name: 'حوض فیروزه باغ فین',
    subtitle: 'کاشی آبی باغ ایرانی، مرمر سفید و آب زلال',
    description:
      'میز استثنایی با الهام از حوض‌های فیروزه‌ای باغ فین کاشان؛ حاشیه سنگ مرمر سفید، موج‌های آرام آب زلال و گلبرگ‌های شناور.',
    price: 120,
    currency: 'gems',
    rarity: 'legendary',
    palette: ['#0A7E8C', '#14B8A6', '#F5EFE4'],
    motif: 'kashi',
    badge: 'خاص',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      tableSkinImageKey: 'hokmTableFinGarden',
      tableVignette:
        'radial-gradient(ellipse at 50% 48%, rgba(8, 78, 92, 0.04) 0%, rgba(5, 42, 54, 0.32) 72%, rgba(2, 18, 26, 0.72) 100%)',
      tableRailAccent: 'border-[#5EEAD4]/60',
    },
    tags: ['table', 'hokm', 'owner_only', 'garden', 'legendary'],
  },

  // 4. Public Profile Banners, Avatars, Frames & Badges
  {
    id: 'af-banner-royal',
    kind: 'banner',
    slot: 'banner',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'بنر پروفایل ایوان شاهی',
    subtitle: 'بنر پیش‌فرض طاق زرین اصفهان',
    description:
      'پس‌زمینه باشکوه طاق و شمسه زرین ایوان که به‌صورت پیش‌فرض روی پروفایل شما فعال است.',
    price: 0,
    currency: 'coins',
    rarity: 'common',
    palette: ['#0E1E3B', '#D4AE58', '#19A2A2'],
    motif: 'arch',
    isDefaultOwned: true,
    isEquippable: true,
    isClaimable: true,
    visualMeta: { bannerCode: 'royal' },
    tags: ['banner', 'profile', 'default'],
  },
  {
    id: 'af-banner-garden',
    kind: 'banner',
    slot: 'banner',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'بنر پروفایل باغ فیروزه',
    subtitle: 'حیاط کاشی‌کاری و حوض زمردی',
    description:
      'بنر اختصاصی پشت پروفایل با طراحی حوض فیروزه‌ای، سروهای شبانه و فانوس‌های گرم ایرانی.',
    price: 1200,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#0B3D42', '#19A2A2', '#F3D179'],
    motif: 'kashi',
    badge: 'بنر جدید',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { bannerCode: 'garden' },
    tags: ['banner', 'profile'],
  },
  {
    id: 'af-banner-ruby',
    kind: 'banner',
    slot: 'banner',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'بنر پروفایل تالار یاقوت',
    subtitle: 'مخمل یاقوتی و زربافت صفوی',
    description:
      'بنر کلکسیونی و مجلل با نقش زربافت صفوی برای نمایش متمایز پشت کارت پروفایل شما.',
    price: 85,
    currency: 'gems',
    rarity: 'legendary',
    palette: ['#5A0E1B', '#9E1B32', '#F3D179'],
    motif: 'carpet',
    badge: 'ویژه',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { bannerCode: 'ruby' },
    tags: ['banner', 'profile', 'legendary'],
  },
  {
    id: 'af-banner-persepolis-storm',
    kind: 'banner',
    slot: 'banner',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'تخت جمشید در طوفان شن',
    subtitle: 'بنر متحرک پیوسته · ستون‌های پارسه در غروب طوفانی',
    description:
      'بنر متحرک و بدون‌پرش تخت جمشید با جریان لایه‌به‌لایه طوفان شن طلایی و نور زنده غروب هخامنشی روی پروفایل شما.',
    price: 95,
    currency: 'gems',
    rarity: 'legendary',
    palette: ['#6E3B15', '#C98332', '#F9D68A'],
    motif: 'arch',
    badge: 'بنر متحرک',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { bannerCode: 'persepolis_storm' },
    tags: ['banner', 'animated', 'profile', 'legendary'],
  },
  {
    id: 'af-banner-isfahan-night',
    kind: 'banner',
    slot: 'banner',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'شب‌های نقش‌جهان',
    subtitle: 'بنر متحرک پیوسته · فانوس‌های زرین شبانه',
    description:
      'بنر متحرک شب‌های اصفهان با درخشش پیوسته و روان فانوس‌های گرم روی طاق‌های لاجوردی و فیروزه‌ای.',
    price: 1650,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#0B1E3D', '#19A2A2', '#FDE68A'],
    motif: 'kashi',
    badge: 'بنر متحرک',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { bannerCode: 'isfahan_night' },
    tags: ['banner', 'animated', 'profile', 'epic'],
  },
  {
    id: 'af-banner-damavand-snow',
    kind: 'banner',
    slot: 'banner',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'قله دماوند در بوران',
    subtitle: 'بنر متحرک پیوسته · بارش برف و باد کوهستان',
    description:
      'بنر متحرک با حس سرد و باشکوه قله دماوند و بارش روان دانه‌های برف بدون هیچ پرشی در حلقه تکرار.',
    price: 1550,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#0F2744', '#2563EB', '#E0F2FE'],
    motif: 'star',
    badge: 'بنر متحرک',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { bannerCode: 'damavand_snow' },
    tags: ['banner', 'animated', 'profile', 'epic'],
  },
  {
    id: 'af-banner-shiraz-petals',
    kind: 'banner',
    slot: 'banner',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'بهار نارنج شیراز',
    subtitle: 'بنر متحرک پیوسته · رقص گلبرگ‌های بهاری',
    description:
      'بنر متحرک باغ‌های شیراز با عبور نرم و پیوسته گلبرگ‌های زرین و ارغوانی در نسیم بهار نارنج.',
    price: 1450,
    currency: 'coins',
    rarity: 'rare',
    palette: ['#4C0E26', '#BE185D', '#FDE68A'],
    motif: 'cypress',
    badge: 'بنر متحرک',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { bannerCode: 'shiraz_petals' },
    tags: ['banner', 'animated', 'profile', 'rare'],
  },
  {
    id: 'af-gold-arch',
    kind: 'avatar_frame',
    slot: 'avatar_frame',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'قاب طاق زرین',
    subtitle: 'حاشیه معماری طلایی',
    description:
      'قاب ظریف با خطوط معماری ایرانی و درخشش متعادل طلایی دور آواتار.',
    price: 750,
    currency: 'coins',
    rarity: 'rare',
    palette: ['#13294B', '#B88B36', '#F6F3EC'],
    motif: 'arch',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      frameRingColor: '#E5BA58',
      frameGlowColor: 'rgba(229, 186, 88, 0.45)',
    },
    tags: ['frame', 'profile'],
  },
  {
    id: 'af-crown-frame',
    kind: 'avatar_frame',
    slot: 'avatar_frame',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'قاب تاج حاکم',
    subtitle: 'ویژه برندگان حکم',
    description:
      'قاب زرین مزین به تاج سلطنتی و نگین‌های فیروزه‌ای برای پروفایل شما.',
    price: 75,
    currency: 'gems',
    rarity: 'legendary',
    palette: ['#181036', '#D4AE58', '#F8DF95'],
    motif: 'shamsa',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      frameRingColor: '#F3D179',
      frameGlowColor: 'rgba(243, 209, 121, 0.55)',
    },
    tags: ['frame', 'profile', 'legendary'],
  },
  {
    id: 'af-cypress-seal',
    kind: 'profile_badge',
    slot: 'profile_badge',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'مُهر سرو جاودان',
    subtitle: 'نشان افتخار کنار نام کاربری',
    description:
      'نماد کلاسیک سرو ایرانی با طراحی مدرن برای نمایش در میز بازی.',
    price: 500,
    currency: 'coins',
    rarity: 'common',
    palette: ['#148A8A', '#155947', '#B88B36'],
    motif: 'cypress',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      badgeSymbol: 'سرو',
      badgeColor: '#19A2A2',
    },
    tags: ['badge', 'profile'],
  },
  {
    id: 'af-hakem-seal',
    kind: 'profile_badge',
    slot: 'profile_badge',
    visibilityScope: 'public_profile',
    section: 'avatars_frames',
    gameId: 'platform',
    name: 'نشان حاکم ایوان',
    subtitle: 'نشان تاج طلایی پروفایل',
    description:
      'نشان ویژه حاکم که در کنار نام کاربری شما در میز بازی و فهرست دوستان نمایش داده می‌شود.',
    price: 850,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#18122B', '#C89B3C', '#F3D179'],
    motif: 'shamsa',
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      badgeSymbol: 'حاکم',
      badgeColor: '#D4AE58',
    },
    tags: ['badge', 'profile'],
  },

  // 5. Visual Effects (Public Gameplay)
  {
    id: 've-gold-sweep',
    kind: 'game_effect',
    slot: 'game_effect',
    visibilityScope: 'public_gameplay',
    section: 'visual_effects',
    gameId: 'hokm',
    name: 'رد طلایی جمع‌آوری دست',
    subtitle: 'افکت هنگام بردن هر دور',
    description:
      'رد حرکت ملایم طلایی هنگام جمع شدن ۴ کارت و حرکت آن‌ها به سمت تیم برنده.',
    price: 1100,
    currency: 'coins',
    rarity: 'rare',
    palette: ['#B88B36', '#155947', '#FCFBF8'],
    motif: 'star',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { effectAccent: '#E5BA58' },
    tags: ['effect', 'hokm'],
  },
  {
    id: 've-kot-seal',
    kind: 'game_effect',
    slot: 'game_effect',
    visibilityScope: 'public_gameplay',
    section: 'visual_effects',
    gameId: 'hokm',
    name: 'مُهر افتخار کُت',
    subtitle: 'انیمیشن پایان دست ۷ بر ۰',
    description:
      'نشان هندسی ویژه برای ثبت پیروزی‌های قاطع ۷–۰ در پایان دست حکم.',
    price: 1450,
    currency: 'coins',
    rarity: 'epic',
    palette: ['#B83232', '#C59B43', '#13294B'],
    motif: 'shamsa',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { effectAccent: '#E04D66' },
    tags: ['effect', 'hokm'],
  },
  {
    id: 've-turquoise-trump',
    kind: 'game_effect',
    slot: 'game_effect',
    visibilityScope: 'public_gameplay',
    section: 'visual_effects',
    gameId: 'hokm',
    name: 'درخشش فیروزه‌ای بُرش',
    subtitle: 'جلوه ویژه هنگام بُریدن با حکم',
    description:
      'نورپردازی فیروزه‌ای کوتاه هنگام بازی کردن کارت حکم روی خال زمینه.',
    price: 65,
    currency: 'gems',
    rarity: 'legendary',
    palette: ['#0B3844', '#19A2A2', '#F3D179'],
    motif: 'kashi',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { effectAccent: '#19A2A2' },
    tags: ['effect', 'hokm'],
  },
  {
    id: 've-silk-deal',
    kind: 'game_effect',
    slot: 'game_effect',
    visibilityScope: 'public_gameplay',
    section: 'visual_effects',
    gameId: 'hokm',
    name: 'پخش ابریشمی ورق‌ها',
    subtitle: 'جلوه نرم حرکت کارت',
    description:
      'افکت لطیف سایه طلایی هنگام توزیع ۵، ۴ و ۴ کارتی در ابتدای هر دست.',
    price: 850,
    currency: 'coins',
    rarity: 'common',
    palette: ['#155947', '#C59B43', '#F6F3EC'],
    motif: 'cypress',
    isEquippable: true,
    isClaimable: true,
    visualMeta: { effectAccent: '#C59B43' },
    tags: ['effect', 'hokm'],
  },

  // 6. Chests & Currency
  {
    id: 'ch-small-gold',
    kind: 'chest',
    slot: null,
    visibilityScope: 'owner_only',
    section: 'chests',
    gameId: 'platform',
    name: 'صندوقچه سکه کاروان',
    subtitle: '۳٬۰۰۰ سکه مجازی',
    description:
      'بسته استاندارد سکه برای آزادسازی پشت‌کارت‌ها و افکت‌های متنوع فروشگاه.',
    price: 45,
    currency: 'gems',
    rarity: 'rare',
    palette: ['#13294B', '#C89431', '#F8DF95'],
    motif: 'chest',
    isEquippable: false,
    isClaimable: true,
    rewardPayload: { coins: 3000 },
    tags: ['chest', 'coins'],
  },
  {
    id: 'ch-royal-gem',
    kind: 'chest',
    slot: null,
    visibilityScope: 'owner_only',
    section: 'chests',
    gameId: 'platform',
    name: 'گنجینه الماس سلطنتی',
    subtitle: '۵۰۰ الماس درخشان',
    description:
      'بسته کلکسیونی الماس ایوان برای دسترسی به کمیاب‌ترین آیتم‌های فصلی.',
    price: 4900,
    currency: 'coins',
    rarity: 'legendary',
    palette: ['#241247', '#8E3CE0', '#F3D179'],
    motif: 'chest',
    imageCropScale: true,
    isEquippable: false,
    isClaimable: true,
    rewardPayload: { gems: 500 },
    tags: ['chest', 'gems'],
  },
  {
    id: 'ch-grand-gold',
    kind: 'chest',
    slot: null,
    visibilityScope: 'owner_only',
    section: 'chests',
    gameId: 'platform',
    name: 'صندوق بزرگ گنج ایوان',
    subtitle: '۱۲٬۰۰۰ سکه مجازی',
    description:
      'پربارترین صندوق سکه فروشگاه با نشان ویژه کلکسیونرها.',
    price: 150,
    currency: 'gems',
    rarity: 'epic',
    palette: ['#0E3A3D', '#D4AE58', '#FFF2BE'],
    motif: 'chest',
    isEquippable: false,
    isClaimable: true,
    rewardPayload: { coins: 12000 },
    tags: ['chest', 'coins'],
  },
  {
    id: 'ch-starter-gem',
    kind: 'chest',
    slot: null,
    visibilityScope: 'owner_only',
    section: 'chests',
    gameId: 'platform',
    name: 'بسته الماس شمسه',
    subtitle: '۱۲۰ الماس مجازی',
    description:
      'بسته جمع‌وجور الماس برای پیشنهادهای روزانه فروشگاه.',
    price: 1400,
    currency: 'coins',
    rarity: 'rare',
    palette: ['#1B1440', '#6D28D9', '#E3B8FF'],
    motif: 'chest',
    imageCropScale: true,
    isEquippable: false,
    isClaimable: true,
    rewardPayload: { gems: 120 },
    tags: ['chest', 'gems'],
  },
];

const BASE_ITEM_BY_ID = new Map<string, UniversalItemDefinition>(
  BASE_UNIVERSAL_ITEMS.map((item) => [item.id, item])
);

export function getBaseUniversalCatalogItem(
  itemId: string
): UniversalItemDefinition | undefined {
  return BASE_ITEM_BY_ID.get(itemId);
}

export function deckEntryToUniversalItem(
  entry: DeckCatalogEntry
): UniversalItemDefinition {
  const itemId = toDeckItemId(entry.id);
  const existing = BASE_ITEM_BY_ID.get(itemId);
  if (existing) {
    return existing;
  }
  const isBuiltin = entry.pricing.access === 'builtin' || entry.id === 'eyvan-classic';
  return {
    id: itemId,
    kind: 'card_deck',
    slot: 'card_deck',
    visibilityScope: 'public_gameplay',
    section: 'card_decks',
    gameId: 'hokm',
    deckId: entry.id,
    name: entry.name,
    subtitle: entry.subtitle,
    description: entry.description,
    price: entry.pricing.price,
    currency: entry.pricing.currency,
    rarity: entry.pricing.rarity,
    palette: ['#13294B', '#19A2A2', '#F3D179'],
    motif: 'kashi',
    badge: entry.pricing.badge,
    isDefaultOwned: isBuiltin,
    isEquippable: true,
    isClaimable: true,
    visualMeta: {
      deckId: entry.id,
      deckBytes: entry.totalBytes,
      deckCardCount: entry.cardCount,
      deckAuthor: entry.author,
      deckLicense: entry.license,
      deckRenderMode: entry.renderMode,
    },
    tags: ['deck', 'hokm', entry.format],
  };
}

/**
 * Resolves a dynamic/arbitrary item ID cleanly for catalog + inventory lookup,
 * including dynamically registered Multi-Deck packs (`deck-<id>`).
 */
export function resolveCatalogItemDefinition(
  itemId: string,
  extraDecks?: readonly DeckCatalogEntry[]
): UniversalItemDefinition | undefined {
  const direct = BASE_ITEM_BY_ID.get(itemId);
  if (direct) return direct;
  const deckDirect = BASE_ITEM_BY_ID.get(toDeckItemId(itemId));
  if (deckDirect) return deckDirect;
  if (extraDecks) {
    const cleanDeckId = extractDeckIdFromItemId(itemId);
    const match = extraDecks.find(
      (d) => d.id === itemId || d.id === cleanDeckId || toDeckItemId(d.id) === itemId
    );
    if (match) return deckEntryToUniversalItem(match);
  }
  return undefined;
}

/**
 * Strips ALL `owner_only` slots (`table_skin`, `table_background`, etc.)
 * and returns strictly safe public appearance fields for social profiles, friends, and game rooms.
 */
export function buildPublicAppearanceFromSlots(
  equippedSlots: EquippedSlotsMap,
  customBannerNone = false
): PublicAppearanceSnapshot {
  const resolveVerifiedSlotItem = (
    slot: ItemSlot,
    rawItemId: string | undefined
  ): UniversalItemDefinition | undefined => {
    if (!rawItemId) return undefined;
    const def = resolveCatalogItemDefinition(rawItemId);
    if (!def || def.visibilityScope === 'owner_only' || def.slot !== slot) {
      return undefined;
    }
    return def;
  };

  const bannerDef = customBannerNone
    ? undefined
    : resolveVerifiedSlotItem('banner', equippedSlots.banner) ??
      BASE_ITEM_BY_ID.get('af-banner-royal');
  const bannerItemId = customBannerNone ? null : bannerDef?.id ?? 'af-banner-royal';
  const bannerCode = customBannerNone
    ? 'none'
    : bannerDef?.visualMeta?.bannerCode ?? 'royal';

  const deckDef =
    resolveVerifiedSlotItem('card_deck', equippedSlots.card_deck) ??
    BASE_ITEM_BY_ID.get('deck-public-domain-cc0');
  const deckItemId = deckDef?.id ?? 'deck-public-domain-cc0';
  const deckId = deckDef?.deckId ?? extractDeckIdFromItemId(deckItemId);

  const cardBackDef =
    resolveVerifiedSlotItem('card_back', equippedSlots.card_back) ??
    BASE_ITEM_BY_ID.get('cb-shamsa');

  const avatarDef = resolveVerifiedSlotItem('avatar', equippedSlots.avatar);
  const frameDef = resolveVerifiedSlotItem('avatar_frame', equippedSlots.avatar_frame);
  const badgeDef = resolveVerifiedSlotItem('profile_badge', equippedSlots.profile_badge);
  const nameplateDef = resolveVerifiedSlotItem('nameplate', equippedSlots.nameplate);
  const effectDef = resolveVerifiedSlotItem('game_effect', equippedSlots.game_effect);

  return {
    bannerItemId,
    bannerCode,
    avatarItemId: avatarDef?.id ?? null,
    avatarFrameId: frameDef?.id ?? null,
    badgeId: badgeDef?.id ?? null,
    nameplateId: nameplateDef?.id ?? null,
    deckId: deckId || 'public-domain-cc0',
    cardBackId: cardBackDef?.id ?? 'cb-shamsa',
    gameEffectId: effectDef?.id ?? null,
  };
}

/**
 * Returns the canonical safe default public appearance (zero paid or owner_only items).
 * Used whenever an authenticated user's DB lookup fails or is unavailable.
 */
export function getDefaultPublicAppearance(): PublicAppearanceSnapshot {
  return buildPublicAppearanceFromSlots({});
}

/**
 * Sanitizes client-supplied appearance JSON for unauthenticated Guest players.
 * Strictly restricts guests to default-owned public items only — preventing spoofing
 * of unowned, paid, legendary, or owner_only items via raw HTTP payloads.
 */
export function sanitizeGuestSeatAppearance(
  raw: unknown
): PublicAppearanceSnapshot {
  const defaults = getDefaultPublicAppearance();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }
  const obj = raw as Record<string, unknown>;

  const allowDefaultOwnedSlotItem = (
    slot: ItemSlot,
    candidateId: unknown
  ): UniversalItemDefinition | undefined => {
    if (typeof candidateId !== 'string') return undefined;
    const trimmed = candidateId.trim();
    if (!trimmed) return undefined;
    const def = resolveCatalogItemDefinition(trimmed);
    if (
      !def ||
      !def.isDefaultOwned ||
      def.visibilityScope === 'owner_only' ||
      def.slot !== slot
    ) {
      return undefined;
    }
    return def;
  };

  let bannerItemId: string | null = defaults.bannerItemId;
  let bannerCode: PublicAppearanceSnapshot['bannerCode'] = defaults.bannerCode;
  if (obj.bannerCode === 'none' || obj.bannerItemId === null) {
    bannerItemId = null;
    bannerCode = 'none';
  } else {
    const allowedBanner = allowDefaultOwnedSlotItem('banner', obj.bannerItemId);
    if (allowedBanner) {
      bannerItemId = allowedBanner.id;
      bannerCode = allowedBanner.visualMeta?.bannerCode ?? defaults.bannerCode;
    }
  }

  const allowedDeck = allowDefaultOwnedSlotItem(
    'card_deck',
    typeof obj.deckId === 'string' ? toDeckItemId(obj.deckId) : undefined
  );
  const allowedCardBack = allowDefaultOwnedSlotItem('card_back', obj.cardBackId);
  const allowedAvatar = allowDefaultOwnedSlotItem('avatar', obj.avatarItemId);
  const allowedFrame = allowDefaultOwnedSlotItem('avatar_frame', obj.avatarFrameId);
  const allowedBadge = allowDefaultOwnedSlotItem('profile_badge', obj.badgeId);
  const allowedNameplate = allowDefaultOwnedSlotItem('nameplate', obj.nameplateId);
  const allowedEffect = allowDefaultOwnedSlotItem('game_effect', obj.gameEffectId);

  return {
    bannerItemId,
    bannerCode,
    avatarItemId: allowedAvatar?.id ?? null,
    avatarFrameId: allowedFrame?.id ?? null,
    badgeId: allowedBadge?.id ?? null,
    nameplateId: allowedNameplate?.id ?? null,
    deckId: allowedDeck?.deckId ?? defaults.deckId,
    cardBackId: allowedCardBack?.id ?? defaults.cardBackId,
    gameEffectId: allowedEffect?.id ?? null,
  };
}
