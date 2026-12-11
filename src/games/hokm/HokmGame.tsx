import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Card,
  HOKM_CONFIG,
  HokmState,
  Seat,
  Suit,
  TeamId,
} from './engine/types';
import {
  chooseTrumpSuit,
  collectCompletedTrick,
  createInitialMatchState,
  dealInitialFive,
  dealRemainingEight,
  playCard,
  resetMatch,
  resolveNextHakem,
  startNextHand,
  startShufflingHand,
} from './engine/gameEngine';
import { pickRandomLegalCard, pickRandomTrumpSuit } from './engine/simulator';
import { pickRandomSeat } from './engine/turns';
import { hokmSound } from './audio/soundEffects';
import { preloadCardArtwork } from './components/PlayingCard';
import {
  DEFAULT_GLOBAL_CLASSIC_DECK_ID,
  deckRuntime,
} from '../../platform/decks';
import type { EquippedSlotsMap } from '../../platform/items/itemTypes';
import {
  FlyingDealCard,
  HokmTable,
  TrickCollectPhase,
} from './components/HokmTable';
import {
  ANIMATION_SPEED_FACTOR,
  AnimationSpeed,
} from '../../platform/theme/tokens';

interface HokmGameProps {
  playerName: string;
  playerAvatarSrc?: string;
  tableSkinId?: string;
  deckId?: string;
  cardBackId?: string;
  gameEffectId?: string;
  ownedItemIds?: readonly string[];
  equippedSlots?: EquippedSlotsMap;
  onEquipItemById?: (itemId: string) => void;
  targetMatchScore?: number;
  soundEnabled: boolean;
  animationSpeed: AnimationSpeed;
  reducedMotionPreference: boolean;
  onToggleSound: () => void;
  onChangeAnimationSpeed: (speed: AnimationSpeed) => void;
  onInspectSelf?: () => void;
  onBackToGames: () => void;
}

export const HokmGame: React.FC<HokmGameProps> = ({
  playerName,
  playerAvatarSrc,
  tableSkinId = 'tt-traditional',
  deckId = DEFAULT_GLOBAL_CLASSIC_DECK_ID,
  cardBackId,
  gameEffectId,
  ownedItemIds,
  equippedSlots,
  onEquipItemById,
  targetMatchScore = HOKM_CONFIG.DEFAULT_MATCH_TARGET_SCORE,
  soundEnabled,
  animationSpeed,
  reducedMotionPreference,
  onInspectSelf,
  onBackToGames,
}) => {
  const safeTargetScore = Math.max(
    1,
    Math.min(7, Math.floor(targetMatchScore) || HOKM_CONFIG.DEFAULT_MATCH_TARGET_SCORE)
  );
  const initialHakemRef = useRef<Seat>(pickRandomSeat());
  const [state, setState] = useState<HokmState>(() =>
    createInitialMatchState({
      initialHakem: initialHakemRef.current,
      targetMatchScore: safeTargetScore,
    })
  );

  // Dealt visible hand counts (only used during animated dealing; afterwards synced directly to state.hands)
  const [dealtCounts, setDealtCounts] = useState<Record<Seat, number>>({
    south: 0,
    east: 0,
    north: 0,
    west: 0,
  });
  const [flyingDealCards, setFlyingDealCards] = useState<FlyingDealCard[]>([]);
  const [remainingDeckCount, setRemainingDeckCount] = useState<number>(52);
  const [southDealCards, setSouthDealCards] = useState<Card[]>([]);
  const [southHandSorted, setSouthHandSorted] = useState(false);
  const [handGathered, setHandGathered] = useState(false);
  const [isShufflingAnim, setIsShufflingAnim] = useState(false);
  const [isDealingAnim, setIsDealingAnim] = useState(false);
  const [isSortingAnim, setIsSortingAnim] = useState(false);
  const [trickCollectPhase, setTrickCollectPhase] =
    useState<TrickCollectPhase>('idle');
  const [collectingWinnerTeam, setCollectingWinnerTeam] =
    useState<TeamId | null>(null);
  const [collectingWinnerSeat, setCollectingWinnerSeat] =
    useState<Seat | null>(null);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [showGameStartBanner, setShowGameStartBanner] = useState(false);

  const [osReducedMotion, setOsReducedMotion] = useState(false);
  useEffect(() => {
    preloadCardArtwork();
    void deckRuntime.ensureDeckReady(deckId);
    hokmSound.prefetchRaw();
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setOsReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [deckId]);

  const reducedMotion = reducedMotionPreference || osReducedMotion;

  useEffect(() => {
    hokmSound.setEnabled(soundEnabled);
  }, [soundEnabled]);

  const runIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const speedFactorRef = useRef(ANIMATION_SPEED_FACTOR[animationSpeed]);
  const reducedMotionRef = useRef(reducedMotion);
  const isExitingRef = useRef(false);
  const phaseRef = useRef(state.phase);
  const southDealCardsRef = useRef<Card[]>([]);

  useEffect(() => {
    phaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    speedFactorRef.current = ANIMATION_SPEED_FACTOR[animationSpeed];
  }, [animationSpeed]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  // Intercept mobile/browser Back button (popstate) & Escape key to open Forfeit Confirmation
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Push a history guard entry so pressing the phone/browser Back button fires popstate
    try {
      window.history.pushState(
        { eyvanHokmGuard: true },
        '',
        window.location.href
      );
    } catch {
      // Ignore history API restrictions in embedded frames
    }

    const handlePopState = () => {
      if (isExitingRef.current) return;
      if (phaseRef.current === 'MATCH_COMPLETE') {
        isExitingRef.current = true;
        onBackToGames();
        return;
      }
      // Keep user on the Hokm table and show forfeit confirmation warning
      try {
        window.history.pushState(
          { eyvanHokmGuard: true },
          '',
          window.location.href
        );
      } catch {
        // Ignore history API restrictions
      }
      hokmSound.playWarning();
      setExitConfirmOpen(true);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (phaseRef.current === 'MATCH_COMPLETE') {
          isExitingRef.current = true;
          onBackToGames();
        } else {
          setExitConfirmOpen((prev) => {
            if (!prev) hokmSound.playWarning();
            return !prev;
          });
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onBackToGames]);

  const handleRequestExit = useCallback(() => {
    if (phaseRef.current === 'MATCH_COMPLETE') {
      isExitingRef.current = true;
      onBackToGames();
      return;
    }
    hokmSound.playWarning();
    setExitConfirmOpen(true);
  }, [onBackToGames]);

  const handleConfirmForfeitExit = useCallback(() => {
    isExitingRef.current = true;
    setExitConfirmOpen(false);
    onBackToGames();
  }, [onBackToGames]);

  const handleCancelExit = useCallback(() => {
    setExitConfirmOpen(false);
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback(
    (fn: () => void, baseMs: number, expectedRunId: number): number => {
      const scaled = reducedMotionRef.current
        ? Math.min(baseMs, 45)
        : Math.max(30, Math.round(baseMs * speedFactorRef.current));
      const id = window.setTimeout(() => {
        if (runIdRef.current === expectedRunId) {
          fn();
        }
      }, scaled);
      timersRef.current.push(id);
      return id;
    },
    []
  );

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      clearAllTimers();
    };
  }, [clearAllTimers]);

  /**
   * Calm, rhythmic dealing animation with authentic real physical card slide sounds.
   * Appends South cards strictly in raw arrival order (never sorting mid-deal).
   */
  const runDealWaveAnimation = useCallback(
    (
      dealSequence: Array<{ seat: Seat; card: Card }>,
      startingCounts: Record<Seat, number>,
      startingSouthCards: readonly Card[],
      startingDeckCount: number,
      waveTag: string,
      expectedRunId: number,
      onComplete: (finalCounts: Record<Seat, number>) => void
    ) => {
      setIsDealingAnim(true);
      const stepDelay = reducedMotionRef.current ? 12 : 102;
      const flyDuration = reducedMotionRef.current ? 50 : 285;
      const runningCounts: Record<Seat, number> = { ...startingCounts };
      const runningSouthCards: Card[] = [...startingSouthCards];
      let runningDeck = startingDeckCount;
      setRemainingDeckCount(runningDeck);
      southDealCardsRef.current = runningSouthCards;
      setSouthDealCards([...runningSouthCards]);

      dealSequence.forEach((entry, idx) => {
        schedule(
          () => {
            const flyId = `deal-${expectedRunId}-${waveTag}-${idx}-${entry.seat}`;
            const baseDir =
              entry.seat === 'south' || entry.seat === 'east' ? 1 : -1;
            const spinDeg = baseDir * (175 + ((idx % 3) - 1) * 18);
            runningDeck = Math.max(0, runningDeck - 1);
            setRemainingDeckCount(runningDeck);
            setFlyingDealCards((prev) => [
              ...prev.slice(-8),
              { id: flyId, targetSeat: entry.seat, spinDeg },
            ]);
            hokmSound.playDealTick();

            // Card lands into recipient's hand right as the flying card reaches the seat
            // (so the very last card flies solidly all the way into the last player's hand!)
            const landDelay = Math.max(20, Math.round(flyDuration * 0.78));
            schedule(
              () => {
                runningCounts[entry.seat] += 1;
                setDealtCounts({ ...runningCounts });
                if (entry.seat === 'south') {
                  runningSouthCards.push(entry.card);
                  southDealCardsRef.current = [...runningSouthCards];
                  setSouthDealCards([...runningSouthCards]);
                }
              },
              landDelay,
              expectedRunId
            );

            schedule(
              () => {
                setFlyingDealCards((prev) => prev.filter((c) => c.id !== flyId));
              },
              flyDuration + 18,
              expectedRunId
            );
          },
          idx * stepDelay,
          expectedRunId
        );
      });

      const lastLaunch = Math.max(0, dealSequence.length - 1) * stepDelay;
      schedule(
        () => {
          setFlyingDealCards([]);
          setRemainingDeckCount(Math.max(0, startingDeckCount - dealSequence.length));
          onComplete({ ...runningCounts });
        },
        lastLaunch + flyDuration + 45,
        expectedRunId
      );
    },
    [schedule]
  );

  /**
   * Smoothly gathers the full 13-card hand to a tight stack, applies the sorted suit order
   * (Hearts -> Spades -> Diamonds -> Clubs), and fans the hand back open fluidly.
   */
  const runGatherAndSortAnimation = useCallback(
    (
      sortedSouthHand: readonly Card[],
      expectedRunId: number,
      onSortedOpen: () => void
    ) => {
      setIsSortingAnim(true);
      setHandGathered(true);
      hokmSound.playCardSelect();

      schedule(
        () => {
          const nextSorted = [...sortedSouthHand];
          southDealCardsRef.current = nextSorted;
          setSouthDealCards(nextSorted);
          schedule(
            () => {
              setHandGathered(false);
              schedule(
                () => {
                  setIsSortingAnim(false);
                  onSortedOpen();
                },
                440,
                expectedRunId
              );
            },
            130,
            expectedRunId
          );
        },
        380,
        expectedRunId
      );
    },
    [schedule]
  );

  /**
   * Phase 1 of dealing: Shuffle -> Deal 5 cards in raw arrival order (NO sorting yet) -> Wait for Trump.
   */
  const beginShuffleAndInitialDeal = useCallback(
    (shufflingState: HokmState) => {
      runIdRef.current += 1;
      const runId = runIdRef.current;
      clearAllTimers();

      setTrickCollectPhase('idle');
      setCollectingWinnerTeam(null);
      setFlyingDealCards([]);
      setRemainingDeckCount(52);
      southDealCardsRef.current = [];
      setSouthDealCards([]);
      setSouthHandSorted(false);
      setHandGathered(false);
      setIsSortingAnim(false);
      setShowGameStartBanner(false);
      setDealtCounts({ south: 0, east: 0, north: 0, west: 0 });
      setState(shufflingState);
      setIsShufflingAnim(true);
      hokmSound.playShuffle();

      schedule(
        () => {
          setIsShufflingAnim(false);
          const { state: dealt5State, dealSequence } =
            dealInitialFive(shufflingState);
          setState(dealt5State);
          runDealWaveAnimation(
            dealSequence,
            { south: 0, east: 0, north: 0, west: 0 },
            [],
            52,
            'init5',
            runId,
            () => {
              setDealtCounts({
                south: dealt5State.hands.south.length,
                east: dealt5State.hands.east.length,
                north: dealt5State.hands.north.length,
                west: dealt5State.hands.west.length,
              });
              // Collapse & reopen initial 5 cards into sorted order ONLY for Hakem (when South chooses trump)!
              if (dealt5State.hakem === 'south') {
                setIsDealingAnim(false);
                runGatherAndSortAnimation(
                  dealt5State.hands.south,
                  runId,
                  () => {
                    // Ready for Hakem's Trump Selector
                  }
                );
              } else {
                setIsDealingAnim(false);
              }
            }
          );
        },
        880,
        runId
      );
    },
    [clearAllTimers, runDealWaveAnimation, runGatherAndSortAnimation, schedule]
  );

  useEffect(() => {
    const firstHakem = initialHakemRef.current;
    const initial = createInitialMatchState({
      initialHakem: firstHakem,
      targetMatchScore: safeTargetScore,
    });
    const shuffling = startShufflingHand(initial, firstHakem);
    beginShuffleAndInitialDeal(shuffling);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Phase 2 of dealing (4 + 4 in ONE seamless continuous stream — NO mid-deal sorting!):
   * Appends the 8 newly dealt South cards in raw arrival order, THEN gathers & fans open sorted once.
   */
  const handleChooseTrump = useCallback(
    (suit: Suit) => {
      if (state.phase !== 'CHOOSING_TRUMP' || isDealingAnim || isSortingAnim) {
        return;
      }
      const runId = runIdRef.current;

      const afterTrump = chooseTrumpSuit(state, suit, state.hakem);
      hokmSound.playTrumpChosen();
      setState(afterTrump);

      schedule(
        () => {
          const {
            state: dealt13State,
            wave1Sequence,
            wave2Sequence,
          } = dealRemainingEight(afterTrump);
          setState(dealt13State);

          // Continuous 4+4 stream with ZERO pause between waves, keeping initial 5 cards unsorted
          const continuousEightSequence = [...wave1Sequence, ...wave2Sequence];
          const existingUnsortedFive =
            southDealCardsRef.current.length > 0
              ? southDealCardsRef.current
              : afterTrump.hands.south;

          runDealWaveAnimation(
            continuousEightSequence,
            { south: 5, east: 5, north: 5, west: 5 },
            existingUnsortedFive,
            32,
            'wave8',
            runId,
            () => {
              setDealtCounts({
                south: dealt13State.hands.south.length,
                east: dealt13State.hands.east.length,
                north: dealt13State.hands.north.length,
                west: dealt13State.hands.west.length,
              });
              runGatherAndSortAnimation(dealt13State.hands.south, runId, () => {
                setSouthHandSorted(true);
                setIsDealingAnim(false);
                hokmSound.playGameStart();
              });
            }
          );
        },
        320,
        runId
      );
    },
    [
      isDealingAnim,
      isSortingAnim,
      runDealWaveAnimation,
      runGatherAndSortAnimation,
      schedule,
      state,
    ]
  );

  // Automated Hakem picks trump when human is not Hakem
  useEffect(() => {
    if (
      state.phase === 'CHOOSING_TRUMP' &&
      state.hakem !== 'south' &&
      !isDealingAnim &&
      !isShufflingAnim &&
      !isSortingAnim
    ) {
      const runId = runIdRef.current;
      const timerId = schedule(
        () => {
          const randomSuit = pickRandomTrumpSuit();
          handleChooseTrump(randomSuit);
        },
        720,
        runId
      );
      return () => window.clearTimeout(timerId);
    }
  }, [
    handleChooseTrump,
    isDealingAnim,
    isShufflingAnim,
    isSortingAnim,
    schedule,
    state.hakem,
    state.phase,
  ]);

  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  const executeCardPlay = useCallback((seat: Seat, cardId: string) => {
    const cur = latestStateRef.current;
    if (cur.phase !== 'PLAYING_TRICK' || cur.currentTurn !== seat) {
      return;
    }
    const cardObj = cur.hands[seat].find((c) => c.id === cardId);
    const wasTrumpCut = Boolean(
      cur.trumpSuit &&
        cardObj &&
        cur.currentTrick.length >= 1 &&
        cur.currentTrick[0].card.suit !== cur.trumpSuit &&
        cardObj.suit === cur.trumpSuit
    );

    setState((prev) => {
      if (prev.phase !== 'PLAYING_TRICK' || prev.currentTurn !== seat) {
        return prev;
      }
      return playCard(prev, seat, cardId);
    });
    if (wasTrumpCut) {
      hokmSound.playTrumpCut();
    } else {
      hokmSound.playCardSnap();
    }
    if (seat === 'south') {
      setShowGameStartBanner(false);
    }
  }, []);

  // Simulated seats play legal cards automatically (with a dramatic beat after a trump cut)
  useEffect(() => {
    if (
      state.phase !== 'PLAYING_TRICK' ||
      isDealingAnim ||
      isShufflingAnim ||
      isSortingAnim ||
      trickCollectPhase !== 'idle' ||
      state.currentTurn === 'south'
    ) {
      return;
    }

    const latestTrickPlay = state.currentTrick[state.currentTrick.length - 1];
    const latestWasTrumpCut = Boolean(
      state.trumpSuit &&
        state.currentTrick.length >= 2 &&
        state.currentTrick[0].card.suit !== state.trumpSuit &&
        latestTrickPlay?.card.suit === state.trumpSuit
    );

    const runId = runIdRef.current;
    const seat = state.currentTurn;
    const timerId = schedule(
      () => {
        const chosen = pickRandomLegalCard(
          state.hands[seat],
          state.currentTrick
        );
        executeCardPlay(seat, chosen.id);
      },
      latestWasTrumpCut ? 1140 : 560,
      runId
    );
    return () => window.clearTimeout(timerId);
  }, [
    executeCardPlay,
    isDealingAnim,
    isShufflingAnim,
    isSortingAnim,
    schedule,
    state.currentTrick,
    state.currentTurn,
    state.hands,
    state.phase,
    state.trumpSuit,
    trickCollectPhase,
  ]);

  // 3-stage smooth team-based trick collection:
  // 1) Highlight winning card (520ms)
  // 2) Stack all 4 cards neatly on top of each other at center (270ms)
  // 3) Slide stacked 4-card packet to team pile (myTeam -> South, opponentTeam -> East)
  useEffect(() => {
    if (state.phase !== 'TRICK_COMPLETE' || !state.lastCompletedTrick) {
      return;
    }

    const runId = runIdRef.current;
    const { winnerTeam, winnerSeat } = state.lastCompletedTrick;
    const lastPlayed = state.currentTrick[state.currentTrick.length - 1];
    const endedWithTrumpCut = Boolean(
      state.trumpSuit &&
        state.currentTrick.length >= 2 &&
        state.currentTrick[0].card.suit !== state.trumpSuit &&
        lastPlayed?.card.suit === state.trumpSuit
    );

    schedule(
      () => {
        setCollectingWinnerTeam(winnerTeam);
        setCollectingWinnerSeat(winnerSeat);
        setTrickCollectPhase('stacking');
        hokmSound.playTrickGather();

        schedule(
          () => {
            setTrickCollectPhase('sliding');
            hokmSound.playTrickWin(winnerTeam === 'myTeam');

            schedule(
              () => {
                setTrickCollectPhase('idle');
                setCollectingWinnerTeam(null);
                setCollectingWinnerSeat(null);
                setState((prev) => {
                  if (prev.phase !== 'TRICK_COMPLETE') return prev;
                  const collected = collectCompletedTrick(prev);
                  if (collected.phase === 'MATCH_COMPLETE') {
                    if (collected.matchWinner === 'myTeam') {
                      hokmSound.playMatchVictory();
                    } else {
                      hokmSound.playMatchDefeat();
                    }
                  } else if (collected.phase === 'HAND_COMPLETE') {
                    const isKot =
                      collected.handOutcome?.winType === 'kot' ||
                      collected.handOutcome?.winType === 'hakem_kot';
                    hokmSound.playHandFinish(
                      collected.handOutcome?.winningTeam === 'myTeam',
                      Boolean(isKot)
                    );
                  }
                  return collected;
                });
              },
              400,
              runId
            );
          },
          270,
          runId
        );
      },
      endedWithTrumpCut ? 1220 : 520,
      runId
    );
  }, [schedule, state.currentTrick, state.lastCompletedTrick, state.phase, state.trumpSuit]);

  // Seamless auto-next-hand after unhurried staggered card throw -> table rest -> sweeping gather & riffle shuffle
  useEffect(() => {
    if (state.phase !== 'HAND_COMPLETE') return;
    const runId = runIdRef.current;
    const timerId = schedule(
      () => {
        const nextHakem = resolveNextHakem(state);
        const next = startNextHand(state, nextHakem);
        beginShuffleAndInitialDeal(next);
      },
      3450,
      runId
    );
    return () => window.clearTimeout(timerId);
  }, [beginShuffleAndInitialDeal, schedule, state]);

  const visibleHandCounts: Record<Seat, number> =
    isDealingAnim || isShufflingAnim || isSortingAnim
      ? dealtCounts
      : {
          south: state.hands.south.length,
          east: state.hands.east.length,
          north: state.hands.north.length,
          west: state.hands.west.length,
        };

  const canHumanPlay =
    southHandSorted &&
    state.phase === 'PLAYING_TRICK' &&
    state.currentTurn === 'south' &&
    !isDealingAnim &&
    !isShufflingAnim &&
    !isSortingAnim &&
    !handGathered &&
    trickCollectPhase === 'idle';

  const handleHumanPlayCard = useCallback(
    (cardId: string) => {
      if (!canHumanPlay) return;
      executeCardPlay('south', cardId);
    },
    [canHumanPlay, executeCardPlay]
  );

  const handleStartNewMatch = useCallback(() => {
    const nextHakem = pickRandomSeat();
    initialHakemRef.current = nextHakem;
    const fresh = resetMatch(safeTargetScore, nextHakem);
    beginShuffleAndInitialDeal(fresh);
  }, [beginShuffleAndInitialDeal, safeTargetScore]);

  return (
    <HokmTable
      state={state}
      visibleHandCounts={visibleHandCounts}
      flyingDealCards={flyingDealCards}
      isShufflingAnim={isShufflingAnim}
      isDealingAnim={isDealingAnim}
      southHandOverride={
        isDealingAnim || isSortingAnim || handGathered || !southHandSorted
          ? southDealCards
          : undefined
      }
      handGathered={handGathered}
      showGameStartBanner={showGameStartBanner}
      trickCollectPhase={trickCollectPhase}
      collectingWinnerTeam={collectingWinnerTeam}
      collectingWinnerSeat={collectingWinnerSeat}
      playerName={playerName}
      playerAvatarSrc={playerAvatarSrc}
      tableSkinId={tableSkinId}
      deckId={deckId}
      cardBackId={cardBackId}
      gameEffectId={gameEffectId}
      ownedItemIds={ownedItemIds}
      equippedSlots={equippedSlots}
      onEquipItemById={onEquipItemById}
      reducedMotion={reducedMotion}
      canHumanPlay={canHumanPlay}
      exitConfirmOpen={exitConfirmOpen}
      deckCount={remainingDeckCount}
      onInspectSelf={onInspectSelf}
      onPlayCard={handleHumanPlayCard}
      onChooseTrump={handleChooseTrump}
      onRequestExit={handleRequestExit}
      onCancelExit={handleCancelExit}
      onConfirmExit={handleConfirmForfeitExit}
      onNewMatch={handleStartNewMatch}
    />
  );
};
