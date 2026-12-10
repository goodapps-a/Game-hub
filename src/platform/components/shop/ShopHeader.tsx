import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { CurrencyCapsule } from '../CurrencyBadges';

interface ShopHeaderProps {
  userCoins: number;
  userGems: number;
  activeCategoryTitle?: string | null;
  activeCategorySubtitle?: string | null;
  onBack?: () => void;
}

/**
 * Minimal architectural gallery header: zero boxed clutter, crisp typographic hierarchy,
 * and immediate access to wallet balances & navigation.
 */
export const ShopHeader: React.FC<ShopHeaderProps> = ({
  userCoins,
  userGems,
  activeCategoryTitle,
  activeCategorySubtitle,
  onBack,
}) => {
  return (
    <header
      className="pb-3.5 border-b border-[var(--eyvan-line)]/80"
      data-testid="shop-header"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-extrabold tracking-widest theme-accent-gold">
            <span className="w-5 h-[2px] bg-[#D4AE58] inline-block" />
            <span>خزانه و نگارخانه ایوان</span>
          </div>
          <h1 className="text-2xl sm:text-[30px] font-black theme-heading tracking-tight mt-0.5 truncate">
            {activeCategoryTitle ?? 'فروشگاه ایوان'}
          </h1>
          {activeCategorySubtitle && (
            <p className="text-xs theme-muted mt-0.5 max-w-xl leading-relaxed truncate">
              {activeCategorySubtitle}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
          <div
            className="flex items-center gap-2"
            aria-label="موجودی سکه و الماس شما"
          >
            <CurrencyCapsule
              kind="coins"
              amount={userCoins}
              size="md"
              ariaLabel="موجودی سکه"
            />
            <CurrencyCapsule
              kind="gems"
              amount={userGems}
              size="md"
              ariaLabel="موجودی الماس"
            />
          </div>

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              data-testid="shop-back-btn"
              aria-label="بازگشت به بازی‌ها"
              className="min-h-[38px] px-3 rounded-lg theme-btn-secondary border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <span>بازگشت</span>
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
