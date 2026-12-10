import { AuthUserSummary } from '../auth/authClient';
import { UserProfile } from '../types/platform';

export interface AvatarOptionMeta {
  readonly code: UserProfile['avatarCode'];
  readonly label: string;
  readonly caption: string;
  readonly collection: 'royal' | 'mythic' | 'urban';
  readonly isNft: true;
}

export const PROFILE_AVATAR_OPTIONS: readonly AvatarOptionMeta[] = [
  // Royal & Epic Persian NFT Collection (8)
  { code: 'nft_cyrus', label: 'کوروش بزرگ', caption: 'زره شاهنشاهی هخامنشی', collection: 'royal', isNft: true },
  { code: 'nft_anahita', label: 'آناهیتا', caption: 'تاج مروارید و فیروزه', collection: 'royal', isNft: true },
  { code: 'nft_rostam', label: 'رستم سایبری', caption: 'زره لاجوردی شاهنامه', collection: 'royal', isNft: true },
  { code: 'nft_queen', label: 'شهبانوی پارسه', caption: 'تاج فیروزه تخت‌جمشید', collection: 'royal', isNft: true },
  { code: 'nft_prince', label: 'شاهزاده صفوی', caption: 'مخمل و بته‌جقه زرین', collection: 'royal', isNft: true },
  { code: 'nft_falconer', label: 'شاهین‌بان ساسانی', caption: 'کلاه‌خود برنزی شاهنشاهی', collection: 'royal', isNft: true },
  { code: 'nft_parthian', label: 'سردار اشکانی', caption: 'کماندار زره برنزی', collection: 'royal', isNft: true },
  { code: 'nft_kaveh', label: 'کاوه آهنگر', caption: 'زره پولادین و شعله', collection: 'royal', isNft: true },
  // Mythic Iranian Legends NFT Collection (5)
  { code: 'nft_lion', label: 'شیر زرین ایران', caption: 'یال طلایی و طوق فیروزه', collection: 'mythic', isNft: true },
  { code: 'nft_homa', label: 'هما فرخنده', caption: 'پرنده طلایی سعادت', collection: 'mythic', isNft: true },
  { code: 'nft_simurgh', label: 'سیمرغ اسطوره‌ای', caption: 'افسانه قاف و فیروزه', collection: 'mythic', isNft: true },
  { code: 'nft_cheetah', label: 'یوزپلنگ سایبری', caption: 'نگهبان سریع ایران', collection: 'mythic', isNft: true },
  { code: 'nft_guardian', label: 'نگهبان پارسه', caption: 'گاو بالدار هخامنشی', collection: 'mythic', isNft: true },
  // Contemporary & Cultural Iranian NFT Collection (7)
  { code: 'nft_shirin', label: 'شیرین مدرن', caption: 'زمرد و بته‌جقه طلایی', collection: 'urban', isNft: true },
  { code: 'nft_pahlavan', label: 'پهلوان ایوان', caption: 'شجاعت و غیرت ایرانی', collection: 'urban', isNft: true },
  { code: 'nft_hafez', label: 'رند شیراز', caption: 'اسطرلاب طلایی و مخمل', collection: 'urban', isNft: true },
  { code: 'nft_tehran', label: 'هنرمند تهران', caption: 'استریت‌آرت بته‌جقه', collection: 'urban', isNft: true },
  { code: 'nft_poet', label: 'حکیم شیراز', caption: 'اسطرلاب برنزی و مخمل', collection: 'urban', isNft: true },
  { code: 'nft_darvish', label: 'درویش سایبری', caption: 'نگین درخشان فیروزه', collection: 'urban', isNft: true },
  { code: 'nft_qajar', label: 'بانوی نئوقاجار', caption: 'پاپ‌آرت مدرن ایرانی', collection: 'urban', isNft: true },
] as const;

const VALID_AVATAR_CODE_SET = new Set<string>(
  PROFILE_AVATAR_OPTIONS.map((opt) => opt.code)
);

const LEGACY_TO_NFT_AVATAR: Readonly<Record<string, UserProfile['avatarCode']>> = {
  portrait: 'nft_rostam',
  shamsa: 'nft_anahita',
  turquoise: 'nft_cyrus',
  jade: 'nft_kaveh',
  lapis: 'nft_parthian',
};

export interface XpProgressMetrics {
  readonly currentXp: number;
  readonly targetXp: number;
  readonly percent: number;
  readonly remainingXp: number;
}

/**
 * Safely computes level progress percentage, clamping invalid, zero, or negative
 * denominators cleanly to [0, 100].
 */
export function computeXpProgress(
  xp: number,
  xpToNextLevel: number
): XpProgressMetrics {
  const safeCurrent = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0;
  const safeTarget =
    Number.isFinite(xpToNextLevel) && xpToNextLevel > 0
      ? Math.floor(xpToNextLevel)
      : 100;

  const rawPct = Math.round((safeCurrent / safeTarget) * 100);
  const percent = Math.max(0, Math.min(100, rawPct));
  const remainingXp = Math.max(0, safeTarget - safeCurrent);

  return {
    currentXp: safeCurrent,
    targetXp: safeTarget,
    percent,
    remainingXp,
  };
}

export interface WinRateSummary {
  readonly hasGames: boolean;
  readonly gamesPlayed: number;
  readonly wins: number;
  readonly losses: number;
  readonly rating: number;
  readonly winRatePct: number | null;
  readonly emptyLabel: string | null;
}

/**
 * Computes real match summary without inventing a misleading 0% win rate when zero
 * games have been played.
 */
export function computeWinRateSummary(
  stats: UserProfile['stats']
): WinRateSummary {
  const gamesPlayed =
    Number.isFinite(stats.gamesPlayed) && stats.gamesPlayed > 0
      ? Math.floor(stats.gamesPlayed)
      : 0;
  const wins =
    Number.isFinite(stats.wins) && stats.wins > 0
      ? Math.min(gamesPlayed, Math.floor(stats.wins))
      : 0;
  const losses =
    Number.isFinite(stats.losses) && stats.losses > 0
      ? Math.floor(stats.losses)
      : 0;
  const rating = Number.isFinite(stats.rating) ? Math.round(stats.rating) : 1000;

  if (gamesPlayed === 0) {
    return {
      hasGames: false,
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      rating,
      winRatePct: null,
      emptyLabel: 'هنوز بازی‌ای ثبت نشده',
    };
  }

  const winRatePct = Math.max(
    0,
    Math.min(100, Math.round((wins / gamesPlayed) * 100))
  );

  return {
    hasGames: true,
    gamesPlayed,
    wins,
    losses,
    rating,
    winRatePct,
    emptyLabel: null,
  };
}

export function normalizeAvatarCode(
  code: string | undefined | null
): UserProfile['avatarCode'] {
  if (typeof code === 'string') {
    if (VALID_AVATAR_CODE_SET.has(code)) {
      return code as UserProfile['avatarCode'];
    }
    if (LEGACY_TO_NFT_AVATAR[code]) {
      return LEGACY_TO_NFT_AVATAR[code];
    }
  }
  return 'nft_rostam';
}

/**
 * Updates guest/local display username & avatar while keeping the persistent `id`
 * strictly immutable (username and persistent user ID are never conflated).
 */
export function applyLocalProfileEdit(
  prev: UserProfile,
  nextUsername: string,
  nextAvatarCode: UserProfile['avatarCode'],
  nextBio?: string
): UserProfile {
  return {
    ...prev,
    id: prev.id,
    username: nextUsername.trim(),
    avatarCode: normalizeAvatarCode(nextAvatarCode),
    ...(nextBio !== undefined ? { bio: nextBio.trim() } : {}),
  };
}

/**
 * Hydrates UI profile state from a server-verified central user record without
 * mutating `userId`.
 */
export function applyServerProfileUpdate(
  prev: UserProfile,
  serverUser: AuthUserSummary
): UserProfile {
  return {
    ...prev,
    id: serverUser.userId,
    accountCode: serverUser.accountCode ?? prev.accountCode ?? null,
    username: serverUser.username,
    bio: typeof serverUser.bio === 'string' ? serverUser.bio : prev.bio ?? '',
    avatarCode: normalizeAvatarCode(serverUser.avatarCode),
  };
}
