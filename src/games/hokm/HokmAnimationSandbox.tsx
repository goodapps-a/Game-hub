import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Crown,
  Film,
  Flame,
  Layers,
  RotateCcw,
  Shuffle,
  Sparkles,
  Spade,
  Wind,
  X,
} from 'lucide-react';
import { HokmTable, FlyingDealCard, TrickCollectPhase } from './components/HokmTable';
import { Card, HokmState, Seat, Suit, TeamId } from './engine/types';
import { createInitialMatchState } from './engine/gameEngine';
import { hokmSound } from './audio/soundEffects';
import { BASE_UNIVERSAL_ITEMS } from '../../platform/items/catalogData';
import { EquippedSlotsMap } from '../../platform/items/itemTypes';
import { PLATFORM_ASSETS } from '../../platform/data/assets';
import {
  AnimatedBannerOverlay,
  AnimatedBannerTheme,
} from '../../platform/components/profile/AnimatedBannerOverlay';

interface HokmAnimationSandboxProps {
  playerName: string;
  playerAvatarSrc?: string;
  tableSkinId?: string;
  deckId?: string;
  cardBackId?: string;
  gameEffectId?: string;
  ownedItemIds?: readonly string[];
  equippedSlots?: EquippedSlotsMap;
  onEquipItemById?: (itemId: string) => void;
  soundEnabled: boolean;
  reducedMotionPreference: boolean;
  onBackToGames: () => void;
}

const SANDBOX_SEATS: readonly Seat[] = ['south', 'east', 'north', 'west'];

const SEAT_LABELS: Record<Seat, string> = {
  south: 'من (جنوب)',
  east: 'حریف راست (شرق)',
  north: 'یار من (شمال)',
  west: 'حریف چپ (غرب)',
};

const BANNER_PREVIEW_OPTIONS: readonly {
  theme: AnimatedBannerTheme;
  title: string;
  imageSrc: string;
}[] = [
  {
    theme: 'persepolis_storm',
    title: 'تخت جمشید در طوفان شن',
    imageSrc: PLATFORM_ASSETS.bannerPersepolisStorm,
  },
  {
    theme: 'isfahan_night',
    title: 'شب‌های نقش‌جهان',
    imageSrc: PLATFORM_ASSETS.profileBannerRoyal,
  },
  {
    theme: 'damavand_snow',
    title: 'قله دماوند در بوران',
    imageSrc: PLATFORM_ASSETS.profileBannerGarden,
  },
  {
    theme: 'shiraz_petals',
    title: 'بهار نارنج شیراز',
    imageSrc: PLATFORM_ASSETS.profileBannerRuby,
  },
];

function buildFrozenSandboxState(handNumber = 1, hakem: Seat = 'south'): HokmState {
  const base = createInitialMatchState({ targetMatchScore: 3, initialHakem: hakem });
  const deck = [...base.deck];
  const southHand: Card[] = deck.slice(0, 13);
  const eastHand: Card[] = deck.slice(13, 26);
  const northHand: Card[] = deck.slice(26, 39);
  const westHand: Card[] = deck.slice(39, 52);

  return {
    ...base,
    handNumber,
    phase: 'PLAYING_TRICK',
    hakem,
    trumpSuit: 'spades',
    currentTurn: 'south',
    trickLeadSeat: 'south',
    deck: [],
    hands: {
      south: southHand,
      east: eastHand,
      north: northHand,
      west: westHand,
    },
    currentTrick: [],
    lastCompletedTrick: null,
    handOutcome: null,
  };
}

/**
 * Interactive Hokm Animation Test Sandbox:
 * - Renders the exact live HokmTable with 4 NFT-avatar bots where nobody plays automatically.
 * - Preserves card identities across triggers (never remounts hands mid-animation) and keeps
 *   the floating control dock layout-stable so triggering any animation has ZERO frame jump.
 * - Uses the exact same synchronous trump-cut detection & impact timing as live Hokm matches.
 */
export const HokmAnimationSandbox: React.FC<HokmAnimationSandboxProps> = ({
  playerName,
  playerAvatarSrc,
  tableSkinId = 'tt-persian-carpet',
  deckId,
  cardBackId,
  gameEffectId,
  ownedItemIds = [],
  equippedSlots,
  onEquipItemById,
  soundEnabled,
  reducedMotionPreference,
  onBackToGames,
}) => {
  const [state, setState] = useState<HokmState>(() =>
    buildFrozenSandboxState(1, 'south')
  );
  const [localSkinId, setLocalSkinId] = useState<string>(tableSkinId);
  const [localCardBackId, setLocalCardBackId] = useState<string | undefined>(
    cardBackId
  );
  const [dockExpanded, setDockExpanded] = useState<boolean>(true);
  const [activeStatus, setActiveStatus] = useState<string>(
    'میز آماده تست — هیچ حرکتی خودکار انجام نمی‌شود'
  );

  const [isShufflingAnim, setIsShufflingAnim] = useState(false);
  const [isDealingAnim, setIsDealingAnim] = useState(false);
  const [flyingDealCards, setFlyingDealCards] = useState<FlyingDealCard[]>([]);
  const [dealCountsOverride, setDealCountsOverride] = useState<Record<
    Seat,
    number
  > | null>(null);
  const [trickCollectPhase, setTrickCollectPhase] =
    useState<TrickCollectPhase>('idle');
  const [collectingWinnerTeam, setCollectingWinnerTeam] =
    useState<TeamId | null>(null);
  const [collectingWinnerSeat, setCollectingWinnerSeat] =
    useState<Seat | null>(null);
  const [bannerPreviewIdx, setBannerPreviewIdx] = useState<number | null>(null);

  const timersRef = useRef<number[]>([]);
  const cutSeqRef = useRef<number>(1);
  const hakemIdxRef = useRef<number>(0);

  useEffect(() => {
    hokmSound.setEnabled(soundEnabled);
    hokmSound.prefetchRaw();
  }, [soundEnabled]);

  useEffect(() => {
    setLocalSkinId(tableSkinId);
  }, [tableSkinId]);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const sandboxOwnedIds = useMemo(() => {
    const allTablesAndBacks = BASE_UNIVERSAL_ITEMS.filter(
      (i) => i.slot === 'table_skin' || i.slot === 'card_back'
    ).map((i) => i.id);
    return Array.from(new Set([...ownedItemIds, ...allTablesAndBacks]));
  }, [ownedItemIds]);

  const sandboxEquippedSlots = useMemo<EquippedSlotsMap>(
    () => ({
      ...(equippedSlots ?? {}),
      table_skin: localSkinId,
      ...(localCardBackId ? { card_back: localCardBackId } : {}),
    }),
    [equippedSlots, localCardBackId, localSkinId]
  );

  const handleSandboxEquip = useCallback(
    (itemId: string) => {
      const def = BASE_UNIVERSAL_ITEMS.find((i) => i.id === itemId);
      if (def?.slot === 'table_skin') {
        setLocalSkinId(itemId);
      } else if (def?.slot === 'card_back') {
        setLocalCardBackId(itemId);
      }
      onEquipItemById?.(itemId);
    },
    [onEquipItemById]
  );

  const handleNoop = useCallback(() => {}, []);

  const resetSandboxTable = useCallback(() => {
    clearAllTimers();
    setIsShufflingAnim(false);
    setIsDealingAnim(false);
    setFlyingDealCards([]);
    setDealCountsOverride(null);
    setTrickCollectPhase('idle');
    setCollectingWinnerTeam(null);
    setCollectingWinnerSeat(null);
    setBannerPreviewIdx(null);
    setState((prev) => buildFrozenSandboxState(prev.handNumber + 1, prev.hakem));
    setActiveStatus('میز به حالت اولیه بازنشانی شد');
  }, [clearAllTimers]);

  // 1. Deal burst animation (keeps existing hands intact & animates visible counts 0 -> 13 cleanly — zero hand remount jump!)
  const triggerDealAnim = useCallback(() => {
    clearAllTimers();
    setTrickCollectPhase('idle');
    setCollectingWinnerTeam(null);
    setCollectingWinnerSeat(null);
    setIsShufflingAnim(true);
    setIsDealingAnim(true);
    setFlyingDealCards([]);
    setDealCountsOverride({ south: 0, east: 0, north: 0, west: 0 });
    setActiveStatus('پخش ورق و بر زدن دسته وسط میز');
    hokmSound.playShuffle();

    setState((prev) => ({
      ...prev,
      phase: 'SHUFFLING',
      currentTrick: [],
      handOutcome: null,
      deck: prev.hands.south.concat(prev.hands.east, prev.hands.north, prev.hands.west),
    }));

    schedule(() => {
      setIsShufflingAnim(false);
      let step = 0;
      const total = 16;
      const fireNext = () => {
        if (step >= total) {
          schedule(() => {
            setFlyingDealCards([]);
            setIsDealingAnim(false);
            setDealCountsOverride(null);
            setState((prev) => ({
              ...prev,
              phase: 'PLAYING_TRICK',
              deck: [],
            }));
          }, 340);
          return;
        }
        const targetSeat = SANDBOX_SEATS[step % 4];
        const cardId = `sandbox-deal-${Date.now()}-${step}`;
        hokmSound.playDealTick();
        setFlyingDealCards((cur) => [...cur.slice(-6), { id: cardId, targetSeat }]);
        setDealCountsOverride((prev) => {
          const base = prev ?? { south: 0, east: 0, north: 0, west: 0 };
          return {
            ...base,
            [targetSeat]: Math.min(13, base[targetSeat] + 4),
          };
        });
        step += 1;
        schedule(fireNext, 78);
      };
      fireNext();
    }, 580);
  }, [clearAllTimers, schedule]);

  // 2. Trump selection + flying emblem to scoreboard
  const triggerTrumpFlyAnim = useCallback(() => {
    clearAllTimers();
    setDealCountsOverride(null);
    setIsShufflingAnim(false);
    setIsDealingAnim(false);
    setFlyingDealCards([]);
    setActiveStatus('انتخاب خال حکم و پرواز نشان به اسکوربورد');
    setState((prev) => ({
      ...prev,
      phase: 'CHOOSING_TRUMP',
      hakem: 'south',
      trumpSuit: null,
      currentTrick: [],
      handOutcome: null,
    }));
  }, [clearAllTimers]);

  const handleSandboxChooseTrump = useCallback((suit: Suit) => {
    hokmSound.playTrumpChosen();
    setState((prev) => ({
      ...prev,
      phase: 'PLAYING_TRICK',
      trumpSuit: suit,
    }));
    setActiveStatus('نشان حکم به اسکوربورد پرواز کرد');
  }, []);

  // 3. Exact Live-Game Trump Cut ("بریدن") + synced under-card fracture + slam audio
  const triggerTrumpCutAnim = useCallback(() => {
    clearAllTimers();
    setDealCountsOverride(null);
    setIsShufflingAnim(false);
    setIsDealingAnim(false);
    setFlyingDealCards([]);
    setTrickCollectPhase('idle');
    setCollectingWinnerTeam(null);
    setCollectingWinnerSeat(null);
    cutSeqRef.current += 1;
    const seq = cutSeqRef.current;

    const leadCard: Card = {
      id: `sb-lead-${seq}`,
      suit: 'hearts',
      rank: 'A',
      power: 14,
    };
    const cutCard: Card = {
      id: `sb-cut-${seq}`,
      suit: 'spades',
      rank: 'K',
      power: 13,
    };

    // Beat 1: Opponent leads Ace of Hearts and settles cleanly before the trump cut lands
    setState((prev) => ({
      ...prev,
      phase: 'PLAYING_TRICK',
      trumpSuit: 'spades',
      handOutcome: null,
      currentTrick: [{ seat: 'east', card: leadCard }],
    }));
    hokmSound.playCardSnap();
    setActiveStatus('بریدن حکم (هماهنگ با بازی واقعی) + لرزش و شکست میز');

    // Beat 2: South cuts with Spades King -> HokmTable detects synchronously on frame 0!
    schedule(() => {
      setState((prev) => ({
        ...prev,
        currentTrick: [
          { seat: 'east', card: leadCard },
          { seat: 'south', card: cutCard },
        ],
      }));
      // Fire heavy wooden table impact audio right on the 0.21s card slam beat
      schedule(() => {
        hokmSound.playTrumpCut();
      }, 200);
    }, 420);
  }, [clearAllTimers, schedule]);

  // 4. Directional Trick Gather toward ANY exact seat (south / north / east / west)
  const triggerTrickGatherToSeat = useCallback(
    (winnerSeat: Seat) => {
      clearAllTimers();
      setDealCountsOverride(null);
      setIsShufflingAnim(false);
      setIsDealingAnim(false);
      setFlyingDealCards([]);
      const winnerTeam: TeamId =
        winnerSeat === 'south' || winnerSeat === 'north'
          ? 'myTeam'
          : 'opponentTeam';
      const seq = Date.now();
      const samplePlays = [
        {
          seat: 'south' as Seat,
          card: {
            id: `sb-g-s-${seq}`,
            suit: 'hearts' as Suit,
            rank: '10' as const,
            power: 10,
          },
        },
        {
          seat: 'east' as Seat,
          card: {
            id: `sb-g-e-${seq}`,
            suit: 'hearts' as Suit,
            rank: 'Q' as const,
            power: 12,
          },
        },
        {
          seat: 'north' as Seat,
          card: {
            id: `sb-g-n-${seq}`,
            suit: 'hearts' as Suit,
            rank: 'A' as const,
            power: 14,
          },
        },
        {
          seat: 'west' as Seat,
          card: {
            id: `sb-g-w-${seq}`,
            suit: 'hearts' as Suit,
            rank: '9' as const,
            power: 9,
          },
        },
      ];

      setTrickCollectPhase('idle');
      setCollectingWinnerTeam(null);
      setCollectingWinnerSeat(null);
      setActiveStatus(`جمع شدن ۴ کارت به سمت ${SEAT_LABELS[winnerSeat]}`);

      setState((prev) => ({
        ...prev,
        phase: 'TRICK_COMPLETE',
        handOutcome: null,
        currentTrick: samplePlays,
        lastCompletedTrick: {
          trickNumber: prev.completedTricksCount + 1,
          leadSeat: 'south',
          leadSuit: 'hearts',
          plays: samplePlays,
          winnerSeat,
          winnerTeam,
        },
      }));

      schedule(() => {
        setCollectingWinnerTeam(winnerTeam);
        setCollectingWinnerSeat(winnerSeat);
        setTrickCollectPhase('stacking');
        hokmSound.playTrickGather();

        schedule(() => {
          setTrickCollectPhase('sliding');
          hokmSound.playTrickWin(winnerTeam === 'myTeam');

          schedule(() => {
            setTrickCollectPhase('idle');
            setCollectingWinnerTeam(null);
            setCollectingWinnerSeat(null);
            setState((prev) => ({
              ...prev,
              phase: 'PLAYING_TRICK',
              currentTrick: [],
              trickCounts: {
                myTeam:
                  winnerTeam === 'myTeam'
                    ? (prev.trickCounts.myTeam % 7) + 1
                    : prev.trickCounts.myTeam,
                opponentTeam:
                  winnerTeam === 'opponentTeam'
                    ? (prev.trickCounts.opponentTeam % 7) + 1
                    : prev.trickCounts.opponentTeam,
              },
            }));
          }, 440);
        }, 300);
      }, 360);
    },
    [clearAllTimers, schedule]
  );

  // 5. Fast->Slow End-of-Hand Card Throw Physics (preserves hands so table never snaps!)
  const triggerHandThrowAnim = useCallback(() => {
    clearAllTimers();
    setDealCountsOverride(null);
    setIsShufflingAnim(false);
    setIsDealingAnim(false);
    setFlyingDealCards([]);
    setTrickCollectPhase('idle');
    setCollectingWinnerTeam(null);
    setCollectingWinnerSeat(null);
    setActiveStatus('ریختن کارت‌ها با فیزیک سریع←آهسته و جمع شدن دسته');
    hokmSound.playHandFinish(true, false);

    setState((prev) => ({
      ...prev,
      handNumber: prev.handNumber + 1,
      phase: 'HAND_COMPLETE',
      currentTrick: [],
      matchScores: {
        myTeam: (prev.matchScores.myTeam % 3) + 1,
        opponentTeam: prev.matchScores.opponentTeam,
      },
      handOutcome: {
        winningTeam: 'myTeam',
        winType: 'normal',
        pointsAwarded: 1,
        finalTricks: { myTeam: 7, opponentTeam: 3 },
        hakem: prev.hakem,
        hakemTeam:
          prev.hakem === 'south' || prev.hakem === 'north'
            ? 'myTeam'
            : 'opponentTeam',
        trumpSuit: prev.trumpSuit ?? 'spades',
      },
    }));

    schedule(() => {
      setState((prev) => ({
        ...prev,
        phase: 'PLAYING_TRICK',
        handOutcome: null,
      }));
    }, 3450);
  }, [clearAllTimers, schedule]);

  // 6. Luminous Score Orb Flight to Scoreboard Pip
  const triggerScoreOrbAnim = useCallback(() => {
    clearAllTimers();
    setDealCountsOverride(null);
    setActiveStatus('پرواز گوی نورانی امتیاز به اسکوربورد');
    setState((prev) => ({
      ...prev,
      phase: 'PLAYING_TRICK',
      handOutcome: null,
      trickCounts: {
        ...prev.trickCounts,
        myTeam: prev.trickCounts.myTeam >= 7 ? 1 : prev.trickCounts.myTeam + 1,
      },
    }));
  }, [clearAllTimers]);

  // 7. Hakem Crown Golden Sunburst Glow
  const triggerHakemCrownAnim = useCallback(() => {
    clearAllTimers();
    setDealCountsOverride(null);
    hakemIdxRef.current = (hakemIdxRef.current + 1) % SANDBOX_SEATS.length;
    const nextHakem = SANDBOX_SEATS[hakemIdxRef.current];
    hokmSound.playTrumpChosen();
    setActiveStatus(`درخشش تاج حاکم روی سر ${SEAT_LABELS[nextHakem]}`);
    setState((prev) => ({
      ...prev,
      phase: 'PLAYING_TRICK',
      handOutcome: null,
      hakem: nextHakem,
      handNumber: prev.handNumber + 1,
    }));
  }, [clearAllTimers]);

  const visibleHandCounts = useMemo<Record<Seat, number>>(
    () =>
      dealCountsOverride ?? {
        south: state.hands.south.length,
        east: state.hands.east.length,
        north: state.hands.north.length,
        west: state.hands.west.length,
      },
    [
      dealCountsOverride,
      state.hands.east.length,
      state.hands.north.length,
      state.hands.south.length,
      state.hands.west.length,
    ]
  );

  // Extensible animation triggers list — zero simultaneous dock reflows on click!
  const sandboxActions = useMemo(
    () =>
      [
        {
          id: 'deal',
          label: 'پخش ورق',
          icon: Shuffle,
          onClick: triggerDealAnim,
        },
        {
          id: 'trump_fly',
          label: 'انتخاب حکم',
          icon: Spade,
          onClick: triggerTrumpFlyAnim,
        },
        {
          id: 'trump_cut',
          label: 'بریدن و صدا',
          icon: Flame,
          onClick: triggerTrumpCutAnim,
        },
        {
          id: 'hand_throw',
          label: 'ریختن دست آخر',
          icon: Layers,
          onClick: triggerHandThrowAnim,
        },
        {
          id: 'score_orb',
          label: 'گوی امتیاز',
          icon: Sparkles,
          onClick: triggerScoreOrbAnim,
        },
        {
          id: 'hakem_crown',
          label: 'تاج حاکم',
          icon: Crown,
          onClick: triggerHakemCrownAnim,
        },
        {
          id: 'banner_preview',
          label: 'بنرهای متحرک',
          icon: Wind,
          onClick: () => {
            setBannerPreviewIdx(0);
            setActiveStatus('نمایش حلقه پیوسته بنرهای متحرک ایرانی');
          },
        },
      ] as const,
    [
      triggerDealAnim,
      triggerHakemCrownAnim,
      triggerHandThrowAnim,
      triggerScoreOrbAnim,
      triggerTrumpCutAnim,
      triggerTrumpFlyAnim,
    ]
  );

  const activeBannerPreview =
    bannerPreviewIdx !== null ? BANNER_PREVIEW_OPTIONS[bannerPreviewIdx] : null;

  return (
    <div
      className="relative h-[100svh] w-full overflow-hidden"
      data-testid="hokm-anim-sandbox"
    >
      <HokmTable
        state={state}
        visibleHandCounts={visibleHandCounts}
        flyingDealCards={flyingDealCards}
        isShufflingAnim={isShufflingAnim}
        isDealingAnim={isDealingAnim}
        showGameStartBanner={false}
        trickCollectPhase={trickCollectPhase}
        collectingWinnerTeam={collectingWinnerTeam}
        collectingWinnerSeat={collectingWinnerSeat}
        playerName={playerName}
        playerAvatarSrc={playerAvatarSrc}
        tableSkinId={localSkinId}
        deckId={deckId}
        cardBackId={localCardBackId}
        gameEffectId={gameEffectId}
        ownedItemIds={sandboxOwnedIds}
        equippedSlots={sandboxEquippedSlots}
        onEquipItemById={handleSandboxEquip}
        reducedMotion={reducedMotionPreference}
        canHumanPlay={false}
        exitConfirmOpen={false}
        deckCount={state.deck.length}
        onPlayCard={handleNoop}
        onChooseTrump={handleSandboxChooseTrump}
        onRequestExit={onBackToGames}
        onCancelExit={handleNoop}
        onConfirmExit={onBackToGames}
        onNewMatch={resetSandboxTable}
      />

      {/* Layout-Stable Collapsible Floating Animation Test Dock */}
      <aside
        dir="rtl"
        data-testid="anim-sandbox-dock"
        className="fixed top-[68px] sm:top-[80px] right-2.5 sm:right-4 z-[62] w-[248px] sm:w-[288px] rounded-2xl bg-[#061814] border-[1.5px] border-[#D4AE58]/60 shadow-[0_18px_46px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        {/* Dock Header */}
        <div className="px-3 py-2 bg-[#04110E] border-b border-[#D4AE58]/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Film className="w-3.5 h-3.5 text-[#F5D98E] shrink-0" />
            <span className="text-xs font-black text-[#FAF6EE] truncate">
              آزمایشگاه انیمیشن‌ها
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setDockExpanded((v) => !v)}
              aria-label={dockExpanded ? 'جمع کردن پنل تست' : 'باز کردن پنل تست'}
              data-testid="anim-sandbox-toggle"
              className="w-7 h-7 rounded-lg bg-[#0D2822] hover:bg-[#143B32] text-[#F5D98E] flex items-center justify-center cursor-pointer"
            >
              {dockExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onBackToGames}
              data-testid="anim-sandbox-exit-btn"
              className="h-7 px-2 rounded-lg bg-[#7F1D1D] hover:bg-[#991B1B] text-white text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <span>خروج</span>
              <ArrowLeft className="w-3 h-3" />
            </button>
          </div>
        </div>

        {dockExpanded && (
          <div className="p-2.5 space-y-2.5 max-h-[62svh] overflow-y-auto">
            <p className="text-[10px] font-bold text-[#9BD0C2] leading-relaxed bg-[#0B231E] rounded-lg px-2.5 py-1.5 border border-white/10">
              {activeStatus}
            </p>

            {/* Primary Animations Grid */}
            <div className="grid grid-cols-2 gap-1.5">
              {sandboxActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    data-testid={`sandbox-trigger-${act.id}`}
                    onClick={act.onClick}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#0D2822] hover:bg-[#143C33] border border-[#D4AE58]/30 hover:border-[#F5D98E]/70 text-[11px] font-extrabold text-[#FAF6EE] flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#F5D98E] shrink-0" />
                    <span className="truncate">{act.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="sandbox-trigger-reset"
                onClick={resetSandboxTable}
                className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#0B1E2A] hover:bg-[#123042] border border-white/18 text-[11px] font-extrabold text-[#CBD5E1] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#67E8F9] shrink-0" />
                <span>بازنشانی</span>
              </button>
            </div>

            {/* 4-Seat Exact Trick Gather Direction Tester */}
            <div className="space-y-1.5 pt-1 border-t border-white/10">
              <div className="text-[10px] font-black text-[#F5D98E]">
                تست جمع شدن دست به سمت برنده:
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SANDBOX_SEATS.map((seat) => (
                  <button
                    key={seat}
                    type="button"
                    data-testid={`sandbox-collect-${seat}`}
                    onClick={() => triggerTrickGatherToSeat(seat)}
                    className="min-h-[32px] px-2 rounded-lg bg-[#0A2F2A] hover:bg-[#10463E] border border-[#2DD4BF]/35 text-[10px] font-black text-[#CCFBF1] cursor-pointer transition-colors"
                  >
                    {SEAT_LABELS[seat]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Live Seamless Animated Banner Preview Overlay */}
      {activeBannerPreview && (
        <div
          dir="rtl"
          data-testid="sandbox-banner-preview-modal"
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/75"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#071916] border-[1.5px] border-[#D4AE58]/65 overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-[#04110E] border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-black text-[#FAF6EE]">
                {activeBannerPreview.title}
              </span>
              <button
                type="button"
                onClick={() => setBannerPreviewIdx(null)}
                aria-label="بستن پیش‌نمایش بنر"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative h-48 sm:h-56 w-full overflow-hidden">
              <img
                src={activeBannerPreview.imageSrc}
                alt={activeBannerPreview.title}
                className="w-full h-full object-cover"
              />
              <AnimatedBannerOverlay theme={activeBannerPreview.theme} />
            </div>

            <div className="p-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[#061814]">
              {BANNER_PREVIEW_OPTIONS.map((opt, idx) => (
                <button
                  key={opt.theme}
                  type="button"
                  onClick={() => setBannerPreviewIdx(idx)}
                  className={`min-h-[34px] px-2 rounded-lg text-[10px] font-black border cursor-pointer transition-colors ${
                    idx === bannerPreviewIdx
                      ? 'bg-[#F5D98E] text-[#08131E] border-[#F5D98E]'
                      : 'bg-[#0D2822] text-[#D7EAE3] border-white/15 hover:border-[#F5D98E]/50'
                  }`}
                >
                  {opt.title.split(' ')[0]} {opt.title.split(' ')[1] ?? ''}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
