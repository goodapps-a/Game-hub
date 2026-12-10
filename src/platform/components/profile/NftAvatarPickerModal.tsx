import React, { useState } from 'react';
import { Check, Sparkles, Upload, X } from 'lucide-react';
import { resolveAvatarImageSrc } from '../../data/assets';
import { toPersianDigits } from '../../theme/tokens';
import { UserProfile } from '../../types/platform';
import { PROFILE_AVATAR_OPTIONS } from '../../utils/profileMetrics';

type NftCollectionTab = 'all' | 'royal' | 'mythic' | 'urban';

const COLLECTION_TABS: readonly { id: NftCollectionTab; label: string }[] = [
  { id: 'all', label: 'همه آواتارها' },
  { id: 'royal', label: 'شاهنشاهی' },
  { id: 'mythic', label: 'اسطوره‌ای' },
  { id: 'urban', label: 'مدرن ایرانی' },
];

interface NftAvatarPickerModalProps {
  isOpen: boolean;
  selectedAvatarCode: UserProfile['avatarCode'];
  hasCustomAvatar?: boolean;
  onSelectAvatar: (code: UserProfile['avatarCode']) => void;
  onUploadCustom?: () => void;
  onClose: () => void;
}

export const NftAvatarPickerModal: React.FC<NftAvatarPickerModalProps> = ({
  isOpen,
  selectedAvatarCode,
  hasCustomAvatar = false,
  onSelectAvatar,
  onUploadCustom,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<NftCollectionTab>('all');

  if (!isOpen) return null;

  const visibleOptions =
    activeTab === 'all'
      ? PROFILE_AVATAR_OPTIONS
      : PROFILE_AVATAR_OPTIONS.filter((opt) => opt.collection === activeTab);

  return (
    <div
      data-testid="avatar-picker-modal"
      role="dialog"
      aria-modal="true"
      aria-label="گالری آواتارهای NFT ایرانی"
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-black/80"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[86svh] flex flex-col rounded-[24px] theme-drawer border border-[var(--eyvan-gold-border)] shadow-[0_24px_70px_rgba(0,0,0,0.7)] overflow-hidden"
      >
        <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[var(--eyvan-line)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-black theme-heading flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 theme-accent-gold" />
                <span>
                  گالری آواتارهای ایرانی ({toPersianDigits(PROFILE_AVATAR_OPTIONS.length)})
                </span>
              </h3>
              <p className="text-[11px] theme-muted mt-0.5">
                رایگان و بدون نیاز به ورود — با یک لمس روی پروفایل و میز بازی فعال می‌شود.
              </p>
            </div>
            <button
              type="button"
              data-testid="close-avatar-picker-btn"
              onClick={onClose}
              aria-label="بستن انتخاب آواتار"
              className="w-9 h-9 rounded-xl theme-btn-secondary border flex items-center justify-center theme-heading cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {COLLECTION_TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[32px] px-3 rounded-lg text-[11px] font-extrabold shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#D4AE58] text-[#091310]'
                        : 'theme-btn-secondary border theme-muted hover:theme-heading'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {onUploadCustom && (
              <button
                type="button"
                data-testid="profile-avatar-upload-btn"
                onClick={onUploadCustom}
                className="min-h-[32px] px-2.5 rounded-lg theme-btn-secondary border text-[11px] font-bold theme-heading hover:border-[var(--eyvan-teal)]/60 inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>آپلود تصویر</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {visibleOptions.map((option) => {
              const selected = !hasCustomAvatar && selectedAvatarCode === option.code;
              const imgSrc = resolveAvatarImageSrc(option.code);
              return (
                <button
                  key={option.code}
                  type="button"
                  data-testid={`avatar-option-${option.code}`}
                  onClick={() => onSelectAvatar(option.code)}
                  className={`group relative rounded-2xl p-1.5 text-right border transition-all cursor-pointer ${
                    selected
                      ? 'border-[#D4AE58] bg-[#D4AE58]/14 ring-2 ring-[#D4AE58]/35'
                      : 'theme-subcard border hover:border-[var(--eyvan-teal)]/60'
                  }`}
                >
                  <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#0E1E36]">
                    <img
                      src={imgSrc}
                      alt={option.label}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.05]"
                    />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/75 text-[#F6D582] text-[8.5px] font-black tracking-wider">
                      NFT
                    </span>
                    {selected && (
                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#D4AE58] text-[#091310] flex items-center justify-center shadow">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 px-0.5">
                    <div className="text-[11px] font-black theme-heading truncate">
                      {option.label}
                    </div>
                    <div className="text-[9.5px] theme-muted truncate">
                      {option.caption}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
