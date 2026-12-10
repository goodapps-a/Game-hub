import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Play,
  Plus,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import { createOnlineRoom } from '../../../games/hokm/online/client';
import { resolveAvatarImageSrc } from '../../data/assets';
import {
  fetchFriendGroupsRequest,
  fetchFriendsRequest,
  FriendGroupSummary,
  FriendListItem,
  sendGroupMessageApi,
} from '../../social/socialClient';
import { toPersianDigits } from '../../theme/tokens';
import { GameId, ThemeMode } from '../../types/platform';
import {
  getPlayWithFriendsEligibility,
  PlayWithFriendsEligibility,
} from './playWithFriendsRules';

export { getPlayWithFriendsEligibility };
export type { PlayWithFriendsEligibility };

interface PlayWithFriendsModalProps {
  isOpen: boolean;
  gameId: GameId;
  themeMode?: ThemeMode;
  isAuthenticated: boolean;
  playerUsername: string;
  playerAvatarCode?: string;
  onClose: () => void;
  onRequireAuth?: () => void;
  onOpenFriendGroups?: () => void;
  onCreateCodeRoom: () => void;
  onJoinCodeRoom: (roomCode: string, autoJoin?: boolean) => void;
}

export const PlayWithFriendsModal: React.FC<PlayWithFriendsModalProps> = ({
  isOpen,
  gameId,
  themeMode = 'dark',
  isAuthenticated,
  playerUsername,
  playerAvatarCode,
  onClose,
  onRequireAuth,
  onOpenFriendGroups,
  onCreateCodeRoom,
  onJoinCodeRoom,
}) => {
  const isLight = themeMode === 'light';
  const eligibility = useMemo(
    () => getPlayWithFriendsEligibility(gameId),
    [gameId]
  );

  const [groups, setGroups] = useState<FriendGroupSummary[]>([]);
  const [friends, setFriends] = useState<FriendListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [launchingGroupId, setLaunchingGroupId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [roomCodeError, setRoomCodeError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActionError(null);
    setRoomCodeError(null);
    if (!isAuthenticated) {
      setGroups([]);
      setFriends([]);
      setLoading(false);
      setLoadError(null);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setLoadError(null);

    void Promise.all([
      fetchFriendGroupsRequest(controller.signal),
      fetchFriendsRequest(controller.signal),
    ])
      .then(([groupsRes, friendsRes]) => {
        if (!active) return;
        setGroups(groupsRes.ok && groupsRes.groups ? groupsRes.groups : []);
        setFriends(friendsRes.ok && friendsRes.friends ? friendsRes.friends : []);
        if (!groupsRes.ok && !friendsRes.ok) {
          setLoadError(
            groupsRes.message ||
              friendsRes.message ||
              'خطا در دریافت لیست دوستان و گروه‌ها.'
          );
        }
      })
      .catch((err) => {
        if (!active || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        setLoadError('اتصال به سرور برای دریافت لیست دوستان برقرار نشد.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isAuthenticated, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return groups;
    return groups.filter((g) => g.name.toLowerCase().includes(normalizedQuery));
  }, [groups, normalizedQuery]);

  const filteredFriends = useMemo(() => {
    if (!normalizedQuery) return friends;
    return friends.filter(
      (f) =>
        f.displayName.toLowerCase().includes(normalizedQuery) ||
        f.username.toLowerCase().includes(normalizedQuery)
    );
  }, [friends, normalizedQuery]);

  if (!isOpen) return null;

  const handleLaunchWithGroup = async (group: FriendGroupSummary) => {
    if (launchingGroupId || !eligibility.groupsEnabled) return;
    setLaunchingGroupId(group.groupId);
    setActionError(null);
    try {
      const created = await createOnlineRoom({
        username: playerUsername || 'بازیکن ایوان',
        avatarCode: playerAvatarCode || 'nft_rostam',
        targetMatchScore: 3,
        isPublic: false,
      });
      const createdCode = created.roomCode;
      await sendGroupMessageApi(group.groupId, {
        kind: 'game_invite',
        gameId: 'hokm',
        roomCode: createdCode,
        body: `دعوت به بازی حکم ۴ نفره — کد اتاق: ${createdCode}`,
      });
      onClose();
      onJoinCodeRoom(createdCode, true);
    } catch (err) {
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : 'خطا در ساخت اتاق گروهی. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setLaunchingGroupId(null);
    }
  };

  const handleJoinCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 4) {
      setRoomCodeError('کد اتاق باید حداقل ۴ کاراکتر باشد.');
      return;
    }
    setRoomCodeError(null);
    onClose();
    onJoinCodeRoom(cleaned, false);
  };

  const totalCount = groups.length + friends.length;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="play-with-friends-title"
      data-testid="play-with-friends-modal"
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-lg max-h-[88svh] flex flex-col rounded-2xl border overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.65)] ${
          isLight
            ? 'bg-white border-[#CBD5E1] text-[#0F172A]'
            : 'bg-[#091529] border-[#D4AE58]/40 text-[#F5EFE4]'
        }`}
      >
        {/* Header */}
        <header
          className={`px-4 sm:px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0 ${
            isLight
              ? 'bg-[#F8FAFC] border-[#E2E8F0]'
              : 'bg-[#061020] border-white/10'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isLight
                  ? 'bg-[#0D8A8A]/12 text-[#0D8A8A]'
                  : 'bg-[#0D8A8A]/25 text-[#5EEAD4]'
              }`}
            >
              <Users className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="play-with-friends-title"
                className="text-base font-black leading-tight truncate"
              >
                بازی با دوستان و گروه‌ها
              </h2>
              <p
                className={`text-[11px] font-bold mt-0.5 truncate ${
                  isLight ? 'text-[#475569]' : 'text-[#9FB4CF]'
                }`}
              >
                حکم بازی {toPersianDigits(eligibility.requiredPlayers)} نفره است · انتخاب گروه برای شروع سریع
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره بازی با دوستان"
            data-testid="play-with-friends-close-btn"
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              isLight
                ? 'bg-[#E2E8F0]/70 hover:bg-[#CBD5E1] text-[#334155]'
                : 'bg-white/10 hover:bg-white/18 text-[#E2E8F0]'
            }`}
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {actionError && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/12 px-3.5 py-2.5 text-xs font-bold text-red-400">
              {actionError}
            </div>
          )}

          {!isAuthenticated ? (
            <div
              data-testid="play-with-friends-guest-notice"
              className={`rounded-2xl border p-4 text-center space-y-3 ${
                isLight
                  ? 'bg-[#F8FAFC] border-[#CBD5E1]'
                  : 'bg-[#0D1E38]/80 border-white/12'
              }`}
            >
              <p className="text-sm font-black">
                برای نمایش لیست دوستان و گروه‌های شما وارد حساب شوید
              </p>
              <p
                className={`text-xs font-medium leading-relaxed ${
                  isLight ? 'text-[#475569]' : 'text-[#9BB0CC]'
                }`}
              >
                پس از ورود می‌توانید هر گروه را انتخاب کرده و بلافاصله دعوت بازی حکم ۴ نفره ارسال کنید.
              </p>
              {onRequireAuth && (
                <button
                  type="button"
                  data-testid="play-with-friends-login-btn"
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="min-h-[42px] px-5 rounded-xl bg-gradient-to-b from-[#F5D98E] to-[#C89634] text-[#0B1528] text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>ورود به حساب کاربری</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {totalCount > 4 && (
                <div className="relative">
                  <Search
                    className={`w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                      isLight ? 'text-[#64748B]' : 'text-[#8FA4C2]'
                    }`}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="جستجوی نام گروه یا دوست..."
                    className={`w-full min-h-[40px] pr-9 pl-3 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2CC5BE] ${
                      isLight
                        ? 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F172A] placeholder:text-[#94A3B8]'
                        : 'bg-[#071224] border-white/15 text-white placeholder:text-[#7E92AE]'
                    }`}
                  />
                </div>
              )}

              {loading ? (
                <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-xs font-bold opacity-75">
                  <Loader2 className="w-6 h-6 animate-spin text-[#2DD4BF]" />
                  <span>در حال بارگذاری گروه‌ها و دوستان...</span>
                </div>
              ) : loadError ? (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs font-bold text-amber-300">
                  {loadError}
                </div>
              ) : (
                <>
                  {/* SECTION 1: GROUPS (ACTIVE FOR 4-PLAYER HOKM) */}
                  <section
                    aria-label="گروه‌های دوستان"
                    data-testid="play-with-friends-groups-section"
                    className="space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#2DD4BF]" />
                        <h3 className="text-xs sm:text-[13px] font-black">
                          گروه‌های شما ({toPersianDigits(filteredGroups.length)})
                        </h3>
                      </div>
                      <span
                        className={`text-[10px] font-extrabold ${
                          isLight ? 'text-[#0D8A8A]' : 'text-[#5EEAD4]'
                        }`}
                      >
                        فعال برای حکم ۴ نفره
                      </span>
                    </div>

                    {filteredGroups.length === 0 ? (
                      <div
                        className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isLight
                            ? 'bg-[#F8FAFC] border-[#E2E8F0]'
                            : 'bg-[#0C1C34]/70 border-white/10'
                        }`}
                      >
                        <div className="text-xs font-bold leading-relaxed opacity-85">
                          هنوز گروهی ندارید. یک گروه ۴ نفره بسازید تا دوستانتان را مستقیم به میز حکم دعوت کنید.
                        </div>
                        {onOpenFriendGroups && (
                          <button
                            type="button"
                            data-testid="play-with-friends-create-group-btn"
                            onClick={() => {
                              onClose();
                              onOpenFriendGroups();
                            }}
                            className="min-h-[38px] px-3.5 rounded-xl bg-[#0D8A8A] hover:bg-[#10A0A0] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>ساخت گروه</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {filteredGroups.map((group) => {
                          const isBusy = launchingGroupId === group.groupId;
                          return (
                            <button
                              key={group.groupId}
                              type="button"
                              disabled={Boolean(launchingGroupId)}
                              data-testid={`play-with-friends-group-${group.groupId}`}
                              onClick={() => void handleLaunchWithGroup(group)}
                              className={`w-full p-3 rounded-xl border text-right flex items-center justify-between gap-3 cursor-pointer transition-all disabled:opacity-60 ${
                                isLight
                                  ? 'bg-[#F8FAFC] hover:bg-[#E6F7F7] border-[#CBD5E1] hover:border-[#0D8A8A]'
                                  : 'bg-[#0D1E38] hover:bg-[#132C4E] border-[#2DD4BF]/30 hover:border-[#5EEAD4]/75'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0D8A8A] to-[#0B4F64] text-white font-black text-sm flex items-center justify-center shrink-0">
                                  <Users className="w-4.5 h-4.5" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-sm font-black truncate">
                                    {group.name}
                                  </div>
                                  <div
                                    className={`text-[11px] font-bold mt-0.5 ${
                                      isLight
                                        ? 'text-[#475569]'
                                        : 'text-[#9BB0CC]'
                                    }`}
                                  >
                                    {toPersianDigits(group.memberCount)} عضو
                                    {group.members.length > 0
                                      ? ` · ${group.members
                                          .slice(0, 3)
                                          .map((m) => m.displayName || m.username)
                                          .join('، ')}`
                                      : ''}
                                  </div>
                                </div>
                              </div>

                              <span className="min-h-[34px] px-3 rounded-lg bg-gradient-to-b from-[#F5D98E] to-[#C89634] text-[#0B1528] text-[11px] font-black inline-flex items-center gap-1.5 shrink-0">
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Play className="w-3 h-3 fill-current" />
                                )}
                                <span>{isBusy ? 'در حال ساخت...' : 'شروع بازی'}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* SECTION 2: INDIVIDUAL FRIENDS (SHOWN CLEARLY, DISABLED FOR 4-PLAYER HOKM) */}
                  <section
                    aria-label="فهرست دوستان"
                    data-testid="play-with-friends-friends-section"
                    className={`space-y-2.5 pt-3 border-t ${
                      isLight ? 'border-[#E2E8F0]' : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 opacity-70" />
                        <h3 className="text-xs sm:text-[13px] font-black">
                          دوستان شما ({toPersianDigits(filteredFriends.length)})
                        </h3>
                      </div>
                      {!eligibility.individualFriendsEnabled && (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-extrabold ${
                            isLight ? 'text-[#64748B]' : 'text-[#94A3B8]'
                          }`}
                        >
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>فقط برای بازی‌های ۲ نفره</span>
                        </span>
                      )}
                    </div>

                    {eligibility.individualDisabledReason && (
                      <p
                        data-testid="play-with-friends-hokm-group-rule"
                        className={`text-[11px] font-bold rounded-xl px-3 py-2 border ${
                          isLight
                            ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                            : 'bg-white/5 border-white/10 text-[#9FB4CF]'
                        }`}
                      >
                        {eligibility.individualDisabledReason}
                      </p>
                    )}

                    {filteredFriends.length === 0 ? (
                      <p className="text-xs font-bold opacity-70 py-1">
                        هیچ دوستی در فهرست شما یافت نشد.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {filteredFriends.map((friend) => {
                          const disabled = !eligibility.individualFriendsEnabled;
                          const avatarSrc =
                            friend.avatarUrl ||
                            resolveAvatarImageSrc(friend.avatarCode);
                          return (
                            <button
                              key={friend.userId}
                              type="button"
                              disabled={disabled}
                              aria-disabled={disabled}
                              data-testid={`play-with-friends-friend-${friend.userId}`}
                              className={`w-full p-2.5 rounded-xl border text-right flex items-center justify-between gap-3 transition-colors ${
                                disabled
                                  ? isLight
                                    ? 'bg-[#F8FAFC]/80 border-[#E2E8F0] opacity-65 cursor-not-allowed'
                                    : 'bg-[#0B172B]/65 border-white/8 opacity-60 cursor-not-allowed'
                                  : isLight
                                    ? 'bg-white hover:bg-[#F1F5F9] border-[#CBD5E1] cursor-pointer'
                                    : 'bg-[#0D1E38] hover:bg-[#132C4E] border-white/14 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="relative shrink-0">
                                  <img
                                    src={avatarSrc}
                                    alt={friend.displayName}
                                    loading="lazy"
                                    className="w-9 h-9 rounded-full object-cover border border-white/15"
                                  />
                                  <span
                                    aria-hidden="true"
                                    className={`absolute -bottom-0.5 -left-0.5 w-2.5 h-2.5 rounded-full border-2 ${
                                      isLight
                                        ? 'border-white'
                                        : 'border-[#091529]'
                                    } ${
                                      friend.onlineStatus === 'online'
                                        ? 'bg-emerald-400'
                                        : 'bg-slate-500'
                                    }`}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs sm:text-sm font-extrabold truncate">
                                    {friend.displayName}
                                  </div>
                                  <div
                                    dir="ltr"
                                    className={`text-[10px] font-mono truncate text-right ${
                                      isLight
                                        ? 'text-[#64748B]'
                                        : 'text-[#8EA4C2]'
                                    }`}
                                  >
                                    @{friend.username}
                                  </div>
                                </div>
                              </div>

                              <span
                                className={`text-[10px] font-extrabold shrink-0 inline-flex items-center gap-1 ${
                                  isLight ? 'text-[#64748B]' : 'text-[#94A3B8]'
                                }`}
                              >
                                <Lock className="w-3 h-3" />
                                <span>غیرفعال (۴ نفره)</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </>
              )}
            </>
          )}
        </div>

        {/* Footer: Quick Private Room Code Creation / Join */}
        <footer
          className={`px-4 sm:px-5 py-3.5 border-t space-y-2.5 shrink-0 ${
            isLight
              ? 'bg-[#F8FAFC] border-[#E2E8F0]'
              : 'bg-[#061020] border-white/10'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="hokm-play-friends-create-btn"
              onClick={() => {
                onClose();
                onCreateCodeRoom();
              }}
              className="flex-1 min-w-[160px] min-h-[40px] px-3.5 rounded-xl bg-[#0D8A8A] hover:bg-[#10A0A0] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>ساخت میز جدید با کد دعوت</span>
            </button>

            {onOpenFriendGroups && (
              <button
                type="button"
                data-testid="hokm-open-friend-groups-btn"
                onClick={() => {
                  onClose();
                  onOpenFriendGroups();
                }}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-white hover:bg-[#F1F5F9] border-[#CBD5E1] text-[#0F172A]'
                    : 'bg-white/8 hover:bg-white/14 border-white/15 text-[#E2E8F0]'
                }`}
              >
                <Plus className="w-3.5 h-3.5 text-[#2DD4BF]" />
                <span>مدیریت گروه‌ها</span>
              </button>
            )}
          </div>

          <form
            onSubmit={handleJoinCodeSubmit}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1 min-w-0">
              <KeyRound
                className={`w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                  isLight ? 'text-[#64748B]' : 'text-[#9FB2CC]'
                }`}
              />
              <input
                type="text"
                dir={roomCode.length > 0 ? 'ltr' : 'rtl'}
                maxLength={8}
                value={roomCode}
                onChange={(e) => {
                  setRoomCode(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                  );
                  if (roomCodeError) setRoomCodeError(null);
                }}
                placeholder="ورود با کد اتاق (مثلاً K7P2M9)"
                aria-label="کد اتاق دوستانه"
                data-testid="hokm-friend-code-input"
                className={`w-full min-h-[40px] pr-9 pl-3 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#2CC5BE] ${
                  isLight
                    ? 'bg-white border-[#CBD5E1] text-[#0F172A] placeholder:text-[#94A3B8]'
                    : 'bg-[#071222] border-white/15 text-white placeholder:text-[#7E92AE]'
                } ${
                  roomCode.length > 0
                    ? 'font-mono tracking-wider uppercase text-left'
                    : 'text-right'
                }`}
              />
            </div>
            <button
              type="submit"
              data-testid="hokm-friend-code-join-btn"
              className="min-h-[40px] px-4 rounded-xl bg-[#F3D179] hover:bg-[#F9DE96] text-[#0B1628] text-xs font-black whitespace-nowrap shrink-0 cursor-pointer"
            >
              ورود
            </button>
          </form>
          {roomCodeError && (
            <p className="text-[11px] font-bold text-[#EF4444]">
              {roomCodeError}
            </p>
          )}
        </footer>
      </div>
    </div>
  );
};
