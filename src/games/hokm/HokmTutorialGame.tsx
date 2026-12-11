import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toPersianDigits } from '../../platform/theme/tokens';
import { Card, HokmState, Seat, Suit, TeamId } from './engine/types';
import {
  chooseTrumpSuit,
  collectCompletedTrick,
  createInitialMatchState,
  dealInitialFive,
  dealRemainingEight,
  playCard,
  startShufflingHand,
} from './engine/gameEngine';
import { hokmSound } from './audio/soundEffects';
import { preloadCardArtwork } from './components/PlayingCard';
import { DEFAULT_GLOBAL_CLASSIC_DECK_ID, deckRuntime } from '../../platform/decks';
import { PLATFORM_ASSETS } from '../../platform/data/assets';
import {
  FlyingDealCard,
  HokmTable,
  HokmTutorialTableConfig,
  OnlineSeatPlayerMeta,
  TrickCollectPhase,
} from './components/HokmTable';
import {
  CoachLineSpec,
  TUTORIAL_CARD_WRONG_STRIKE_2,
  TUTORIAL_CARD_WRONG_STRIKE_3,
  TUTORIAL_COACH_LINE_BY_ID,
  TUTORIAL_HAKEM_SEAT,
  TUTORIAL_INTRO_BEATS,
  TUTORIAL_SCRIPTED_TRICKS,
  TUTORIAL_TRUMP_PROMPT_BEATS,
  TUTORIAL_TRUMP_SUIT,
  TUTORIAL_TRUMP_WRONG_STRIKES,
  TutorialPointerMode,
  createTutorialDeterministicDeck,
} from './tutorial/tutorialScenario';
import { tutorialCoachVoice } from './tutorial/coachVoiceManager';
import {
  CoachBubbleMood,
  CoachSpeechBubble,
  ParvinVoiceRing,
  TutorialPointerGuide,
  TutorialVictoryModal,
} from './tutorial/TutorialCoachOverlay';

interface HokmTutorialGameProps {
  playerName: string;
  playerAvatarSrc?: string;
  tableSkinId?: string;
  deckId?: string;
  cardBackId?: string;
  gameEffectId?: string;
  soundEnabled: boolean;
  reducedMotionPreference: boolean;
  onStartOfflineGame: () => void;
  onBackToGames: () => void;
}

interface NudgeOverride {
  lineId: string;
  mood: CoachBubbleMood;
}

interface TutorialCheckpoint {
  readonly key: string;
  readonly state: HokmState;
  readonly southHandSorted: boolean;
  readonly remainingDeckCount: number;
  readonly promptLineIds: readonly string[];
}

const CROWN_ROTATION_ORDER: readonly Seat[] = ['south', 'east', 'north', 'west'];

function computeMinBeatDurationMs(lineId: string): number {
  if (lineId === 'intro_03_hakem_rotate') {
    // Keep rotating Hakem crown visible long enough for 4 full settled flights across all seats
    return 4450;
  }
  const spec = TUTORIAL_COACH_LINE_BY_ID.get(lineId);
  const len = spec?.displayText.length ?? 36;
  return Math.max(1900, Math.min(3400, len * 46));
}

export const HokmTutorialGame: React.FC<HokmTutorialGameProps> = ({
  playerName,
  playerAvatarSrc,
  tableSkinId = 'tt-traditional',
  deckId = DEFAULT_GLOBAL_CLASSIC_DECK_ID,
  cardBackId,
  gameEffectId,
  soundEnabled,
  reducedMotionPreference,
  onStartOfflineGame,
  onBackToGames,
}) => {
  const [state, setState] = useState<HokmState>(() =>
    createInitialMatchState({
      initialHakem: TUTORIAL_HAKEM_SEAT,
      targetMatchScore: 1,
    })
  );

  // Fullscreen black preloader for bundled static compressed tutorial MP3s (0% -> 100%)
  const [audioReady, setAudioReady] = useState(false);
  const [audioLoadPercent, setAudioLoadPercent] = useState(0);

  // Interactive auto-advancing intro before the first deal
  const [introActive, setIntroActive] = useState(true);
  const [introBeatIndex, setIntroBeatIndex] = useState(0);
  const [rotatingCrownSeat, setRotatingCrownSeat] = useState<Seat>('south');

  // Dealing / sorting / trick collection visual state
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
  const [collectingWinnerSeat, setCollectingWinnerSeat] = useState<Seat | null>(
    null
  );
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

  // Synchronized dialogue & checkpoint state (voice + game state always stay 100% locked together)
  const [activeStageLines, setActiveStageLines] = useState<readonly string[]>([]);
  const [stageBeatIndex, setStageBeatIndex] = useState<number>(0);
  const [nudgeOverride, setNudgeOverride] = useState<NudgeOverride | null>(null);
  const [narrativePauseLineId, setNarrativePauseLineId] = useState<
    string | null
  >(null);
  const [checkpointCount, setCheckpointCount] = useState<number>(0);

  const [isCoachSpeaking, setIsCoachSpeaking] = useState(false);
  const [isLineDelivering, setIsLineDelivering] = useState(false);
  const [isCoachMuted, setIsCoachMuted] = useState(!soundEnabled);
  const [isDraggingCard, setIsDraggingCard] = useState(false);

  const [osReducedMotion, setOsReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setOsReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const reducedMotion = reducedMotionPreference || osReducedMotion;

  useEffect(() => {
    hokmSound.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    tutorialCoachVoice.setMuted(isCoachMuted);
  }, [isCoachMuted]);

  useEffect(() => {
    const unsub = tutorialCoachVoice.subscribeSpeaking(setIsCoachSpeaking);
    return () => {
      unsub();
      tutorialCoachVoice.stop();
    };
  }, []);

  // Preload ALL tutorial assets (37 static voice MP3s + deck + SFX + card artwork) up front.
  // Reaches 100% ONLY after every single network download finishes so mobile devices perform
  // zero background downloading once inside the tutorial.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    tutorialCoachVoice.unlockAudio();

    // True weighted progress across all 4 asset groups (sums cleanly to 100%)
    const weights = { audio: 75, deck: 15, sfx: 5, art: 5 };
    const progress = { audio: 0, deck: 0, sfx: 0, art: 0 };

    const updateCompositePercent = () => {
      if (!active) return;
      const weighted = Math.round(
        (progress.audio * weights.audio +
          progress.deck * weights.deck +
          progress.sfx * weights.sfx +
          progress.art * weights.art) /
          100
      );
      // Cap at 99% until every single preload task resolves
      const allDone =
        progress.audio >= 100 &&
        progress.deck >= 100 &&
        progress.sfx >= 100 &&
        progress.art >= 100;
      const nextPct = allDone ? 100 : Math.min(99, weighted);
      setAudioLoadPercent((prev) => Math.max(prev, nextPct));
    };

    const runPreload = async () => {
      await Promise.all([
        tutorialCoachVoice
          .preloadAllTutorialAudio(
            (pct) => {
              progress.audio = pct;
              updateCompositePercent();
            },
            controller.signal
          )
          .finally(() => {
            progress.audio = 100;
            updateCompositePercent();
          }),
        deckRuntime
          .ensureDeckReady(deckId)
          .catch(() => undefined)
          .finally(() => {
            progress.deck = 100;
            updateCompositePercent();
          }),
        hokmSound
          .prefetchRaw()
          .catch(() => undefined)
          .finally(() => {
            progress.sfx = 100;
            updateCompositePercent();
          }),
        preloadCardArtwork()
          .catch(() => undefined)
          .finally(() => {
            progress.art = 100;
            updateCompositePercent();
          }),
      ]);
      if (!active || controller.signal.aborted) return;
      setAudioLoadPercent(100);
      window.setTimeout(() => {
        if (active) {
          setAudioReady(true);
        }
      }, 180);
    };

    void runPreload();

    return () => {
      active = false;
      controller.abort();
    };
  }, [deckId]);

  const runIdRef = useRef(0);
  const dialogueSeqRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const dialogueTimersRef = useRef<number[]>([]);
  const reducedMotionRef = useRef(reducedMotion);
  const isExitingRef = useRef(false);
  const phaseRef = useRef(state.phase);
  const southDealCardsRef = useRef<Card[]>([]);
  const lastStageKeyRef = useRef<string | null>(null);
  const wrongAttemptsRef = useRef<number>(0);
  const checkpointsRef = useRef<TutorialCheckpoint[]>([]);
  const skipForwardActionRef = useRef<(() => void) | null>(null);
  const currentAutoAdvanceRef = useRef<(() => void) | null>(null);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  useEffect(() => {
    phaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const clearDialogueTimers = useCallback(() => {
    dialogueTimersRef.current.forEach((id) => window.clearTimeout(id));
    dialogueTimersRef.current = [];
    skipForwardActionRef.current = null;
  }, []);

  const schedule = useCallback(
    (fn: () => void, baseMs: number, expectedRunId: number): number => {
      const scaled = reducedMotionRef.current
        ? Math.min(baseMs, 45)
        : Math.max(30, Math.round(baseMs));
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

  /**
   * Plays a voice line and locks touch interaction until Parvin finishes speaking
   * so accidental taps never cut off or skip her current sentence.
   * When `onAutoAdvance` is provided, advances to the next beat right after speaking.
   */
  const playDialogueLine = useCallback(
    (lineId: string, onAutoAdvance?: () => void) => {
      dialogueSeqRef.current += 1;
      const seq = dialogueSeqRef.current;
      clearDialogueTimers();
      currentAutoAdvanceRef.current = onAutoAdvance ?? null;

      if (!onAutoAdvance) {
        if (tutorialCoachVoice.isMuted()) {
          setIsLineDelivering(false);
          void tutorialCoachVoice.speak(lineId);
          return;
        }

        setIsLineDelivering(true);
        const maxDeliverMs = Math.max(4500, computeMinBeatDurationMs(lineId) + 4500);
        const unlockWatchdogId = window.setTimeout(() => {
          if (dialogueSeqRef.current === seq) {
            setIsLineDelivering(false);
          }
        }, maxDeliverMs);
        dialogueTimersRef.current.push(unlockWatchdogId);

        void tutorialCoachVoice.speak(lineId, {
          onStart: (source) => {
            if (source === 'silent' && dialogueSeqRef.current === seq) {
              window.clearTimeout(unlockWatchdogId);
              setIsLineDelivering(false);
            }
          },
          onEnd: () => {
            if (dialogueSeqRef.current === seq) {
              window.clearTimeout(unlockWatchdogId);
              setIsLineDelivering(false);
            }
          },
        });
        return;
      }

      setIsLineDelivering(true);
      const startedAt = Date.now();
      const minDisplayMs = computeMinBeatDurationMs(lineId);
      let advanced = false;

      const triggerAdvance = () => {
        if (advanced || dialogueSeqRef.current !== seq) return;
        advanced = true;
        clearDialogueTimers();
        setIsLineDelivering(false);
        onAutoAdvance();
      };

      skipForwardActionRef.current = () => {
        tutorialCoachVoice.stop();
        triggerAdvance();
      };

      const watchdogId = window.setTimeout(
        triggerAdvance,
        minDisplayMs + 6500
      );
      dialogueTimersRef.current.push(watchdogId);

      void tutorialCoachVoice.speak(lineId, {
        onEnd: () => {
          if (advanced || dialogueSeqRef.current !== seq) return;
          const elapsed = Date.now() - startedAt;
          const postDelay = Math.max(460, minDisplayMs - elapsed);
          const nextId = window.setTimeout(triggerAdvance, postDelay);
          dialogueTimersRef.current.push(nextId);
        },
      });
    },
    [clearDialogueTimers]
  );

  // Hardware/Browser Back & Escape exit guard
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.history.pushState(
        { eyvanTutorialGuard: true },
        '',
        window.location.href
      );
    } catch {
      // Ignore history API restrictions in sandboxed iframes
    }

    const handlePopState = () => {
      if (isExitingRef.current) return;
      if (phaseRef.current === 'MATCH_COMPLETE') {
        isExitingRef.current = true;
        tutorialCoachVoice.stop();
        onBackToGames();
        return;
      }
      try {
        window.history.pushState(
          { eyvanTutorialGuard: true },
          '',
          window.location.href
        );
      } catch {
        // Ignore
      }
      setExitConfirmOpen(true);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (phaseRef.current === 'MATCH_COMPLETE') {
          isExitingRef.current = true;
          tutorialCoachVoice.stop();
          onBackToGames();
        } else {
          setExitConfirmOpen((prev) => !prev);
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

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      dialogueSeqRef.current += 1;
      clearAllTimers();
      clearDialogueTimers();
      tutorialCoachVoice.stop();
    };
  }, [clearAllTimers, clearDialogueTimers]);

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
      const stepDelay = reducedMotionRef.current ? 12 : 92;
      const flyDuration = reducedMotionRef.current ? 50 : 270;
      const runningCounts: Record<Seat, number> = { ...startingCounts };
      const runningSouthCards: Card[] = [...startingSouthCards];
      let runningDeck = startingDeckCount;
      setRemainingDeckCount(runningDeck);
      southDealCardsRef.current = runningSouthCards;
      setSouthDealCards([...runningSouthCards]);

      dealSequence.forEach((entry, idx) => {
        schedule(
          () => {
            const flyId = `tut-deal-${expectedRunId}-${waveTag}-${idx}-${entry.seat}`;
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
          setRemainingDeckCount(
            Math.max(0, startingDeckCount - dealSequence.length)
          );
          onComplete({ ...runningCounts });
        },
        lastLaunch + flyDuration + 45,
        expectedRunId
      );
    },
    [schedule]
  );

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
                420,
                expectedRunId
              );
            },
            120,
            expectedRunId
          );
        },
        360,
        expectedRunId
      );
    },
    [schedule]
  );

  const beginShuffleAndDealFive = useCallback(() => {
    runIdRef.current += 1;
    const runId = runIdRef.current;
    dialogueSeqRef.current += 1;
    clearAllTimers();
    clearDialogueTimers();
    tutorialCoachVoice.stop();

    // Warm deck artwork & sound effects right when the hand begins dealing
    preloadCardArtwork();
    void deckRuntime.ensureDeckReady(deckId);
    hokmSound.prefetchRaw();

    lastStageKeyRef.current = null;
    wrongAttemptsRef.current = 0;
    checkpointsRef.current = [];
    setCheckpointCount(0);

    const initial = createInitialMatchState({
      initialHakem: TUTORIAL_HAKEM_SEAT,
      targetMatchScore: 1,
    });
    const deterministicDeck = createTutorialDeterministicDeck();
    const shufflingState = startShufflingHand(
      initial,
      TUTORIAL_HAKEM_SEAT,
      Math.random,
      deterministicDeck
    );

    setIntroActive(false);
    setActiveStageLines([]);
    setStageBeatIndex(0);
    setNudgeOverride(null);
    setNarrativePauseLineId(null);
    setIsLineDelivering(false);
    setIsDraggingCard(false);
    setTrickCollectPhase('idle');
    setCollectingWinnerTeam(null);
    setCollectingWinnerSeat(null);
    setFlyingDealCards([]);
    setRemainingDeckCount(52);
    southDealCardsRef.current = [];
    setSouthDealCards([]);
    setSouthHandSorted(false);
    setHandGathered(false);
    setIsSortingAnim(false);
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
            // Keep isDealingAnim true until gather+sort finishes so TrumpSelector
            // opens already settled & 100% clickable on frame 1!
            runGatherAndSortAnimation(dealt5State.hands.south, runId, () => {
              setIsDealingAnim(false);
            });
          }
        );
      },
      780,
      runId
    );
  }, [
    clearAllTimers,
    clearDialogueTimers,
    deckId,
    runDealWaveAnimation,
    runGatherAndSortAnimation,
    schedule,
  ]);

  const enterIntroAtBeat = useCallback(
    (beatIdx: number) => {
      runIdRef.current += 1;
      dialogueSeqRef.current += 1;
      clearAllTimers();
      clearDialogueTimers();
      tutorialCoachVoice.stop();

      lastStageKeyRef.current = null;
      wrongAttemptsRef.current = 0;
      checkpointsRef.current = [];
      setCheckpointCount(0);

      setState(
        createInitialMatchState({
          initialHakem: TUTORIAL_HAKEM_SEAT,
          targetMatchScore: 1,
        })
      );
      setIntroActive(true);
      setIntroBeatIndex(
        Math.max(0, Math.min(TUTORIAL_INTRO_BEATS.length - 1, beatIdx))
      );
      setRotatingCrownSeat('south');
      setActiveStageLines([]);
      setStageBeatIndex(0);
      setNudgeOverride(null);
      setNarrativePauseLineId(null);
      setIsLineDelivering(false);
      setIsDraggingCard(false);
      setTrickCollectPhase('idle');
      setCollectingWinnerTeam(null);
      setCollectingWinnerSeat(null);
      setFlyingDealCards([]);
      setRemainingDeckCount(52);
      southDealCardsRef.current = [];
      setSouthDealCards([]);
      setSouthHandSorted(false);
      setHandGathered(false);
      setIsShufflingAnim(false);
      setIsDealingAnim(false);
      setIsSortingAnim(false);
      setDealtCounts({ south: 0, east: 0, north: 0, west: 0 });
    },
    [clearAllTimers, clearDialogueTimers]
  );

  const restartTutorialFromIntro = useCallback(() => {
    enterIntroAtBeat(0);
  }, [enterIntroAtBeat]);

  // Auto-advance through all 6 intro beats once static audio finishes preloading
  useEffect(() => {
    if (!audioReady || !introActive) return;
    const beat = TUTORIAL_INTRO_BEATS[introBeatIndex];
    if (!beat) return;

    playDialogueLine(beat.lineId, () => {
      if (introBeatIndex < TUTORIAL_INTRO_BEATS.length - 1) {
        setIntroBeatIndex(introBeatIndex + 1);
      } else {
        beginShuffleAndDealFive();
      }
    });
  }, [
    audioReady,
    beginShuffleAndDealFive,
    introActive,
    introBeatIndex,
    playDialogueLine,
  ]);

  // Rotate the Hakem crown smoothly across all 4 seats on the "هر دست یه نفر حاکم میشه" beat
  useEffect(() => {
    if (!audioReady || !introActive) return;
    const beat = TUTORIAL_INTRO_BEATS[introBeatIndex];
    if (!beat || beat.crownMode !== 'rotate') {
      return;
    }

    let idx = 0;
    setRotatingCrownSeat(CROWN_ROTATION_ORDER[0]);
    const intervalMs = reducedMotion ? 950 : 1080;
    const intervalId = window.setInterval(() => {
      idx = (idx + 1) % CROWN_ROTATION_ORDER.length;
      setRotatingCrownSeat(CROWN_ROTATION_ORDER[idx]);
    }, intervalMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [audioReady, introActive, introBeatIndex, reducedMotion]);

  // Plays beat `idx` of a stage, auto-advancing seamlessly through multi-beat prompts
  // and stopping indefinitely on the final action beat waiting for the player!
  const playStageBeatSequence = useCallback(
    (lines: readonly string[], startIdx: number) => {
      const safeIdx = Math.max(0, Math.min(lines.length - 1, startIdx));
      const lineId = lines[safeIdx];
      if (!lineId) return;

      setActiveStageLines(lines);
      setStageBeatIndex(safeIdx);
      setNudgeOverride(null);

      const hasNextBeat = safeIdx < lines.length - 1;
      if (hasNextBeat) {
        playDialogueLine(lineId, () => {
          playStageBeatSequence(lines, safeIdx + 1);
        });
      } else {
        playDialogueLine(lineId);
      }
    },
    [playDialogueLine]
  );

  // Save a deterministic checkpoint snapshot and start its auto-advancing dialogue beats
  const enterCheckpointedStage = useCallback(
    (checkpoint: TutorialCheckpoint) => {
      if (lastStageKeyRef.current === checkpoint.key) return;
      lastStageKeyRef.current = checkpoint.key;
      wrongAttemptsRef.current = 0;

      const existingIdx = checkpointsRef.current.findIndex(
        (cp) => cp.key === checkpoint.key
      );
      if (existingIdx >= 0) {
        checkpointsRef.current = [
          ...checkpointsRef.current.slice(0, existingIdx),
          checkpoint,
        ];
      } else {
        checkpointsRef.current = [...checkpointsRef.current, checkpoint];
      }
      setCheckpointCount(checkpointsRef.current.length);

      playStageBeatSequence(checkpoint.promptLineIds, 0);
    },
    [playStageBeatSequence]
  );

  // Atomically restore BOTH the game board state AND Parvin's voice to a checkpoint
  const restoreCheckpoint = useCallback(
    (checkpoint: TutorialCheckpoint, remainingStack: TutorialCheckpoint[]) => {
      runIdRef.current += 1;
      dialogueSeqRef.current += 1;
      clearAllTimers();
      clearDialogueTimers();
      tutorialCoachVoice.stop();

      checkpointsRef.current = remainingStack;
      setCheckpointCount(remainingStack.length);
      lastStageKeyRef.current = checkpoint.key;
      wrongAttemptsRef.current = 0;

      const handCounts: Record<Seat, number> = {
        south: checkpoint.state.hands.south.length,
        east: checkpoint.state.hands.east.length,
        north: checkpoint.state.hands.north.length,
        west: checkpoint.state.hands.west.length,
      };

      setIntroActive(false);
      setIsShufflingAnim(false);
      setIsDealingAnim(false);
      setIsSortingAnim(false);
      setHandGathered(false);
      setFlyingDealCards([]);
      setTrickCollectPhase('idle');
      setCollectingWinnerTeam(null);
      setCollectingWinnerSeat(null);
      setIsDraggingCard(false);
      setNarrativePauseLineId(null);
      setNudgeOverride(null);
      setIsLineDelivering(false);

      setDealtCounts(handCounts);
      setRemainingDeckCount(checkpoint.remainingDeckCount);
      southDealCardsRef.current = [...checkpoint.state.hands.south];
      setSouthDealCards([...checkpoint.state.hands.south]);
      setSouthHandSorted(checkpoint.southHandSorted);
      setState(checkpoint.state);

      playStageBeatSequence(checkpoint.promptLineIds, 0);
    },
    [clearAllTimers, clearDialogueTimers, playStageBeatSequence]
  );

  // Trigger Trump Selection checkpoint once initial 5 cards settle
  useEffect(() => {
    if (
      !introActive &&
      state.phase === 'CHOOSING_TRUMP' &&
      !isShufflingAnim &&
      !isDealingAnim &&
      !isSortingAnim
    ) {
      enterCheckpointedStage({
        key: 'trump-select',
        state,
        southHandSorted: false,
        remainingDeckCount: 32,
        promptLineIds: TUTORIAL_TRUMP_PROMPT_BEATS,
      });
    }
  }, [
    enterCheckpointedStage,
    introActive,
    isDealingAnim,
    isShufflingAnim,
    isSortingAnim,
    state,
  ]);

  const isTrumpActionBeat =
    !introActive &&
    state.phase === 'CHOOSING_TRUMP' &&
    !isShufflingAnim &&
    !isDealingAnim &&
    !isSortingAnim &&
    activeStageLines.length > 0 &&
    (stageBeatIndex >= activeStageLines.length - 1 || nudgeOverride !== null);

  const canInteractWithTrump = isTrumpActionBeat && !isLineDelivering;

  // Escalating 4-strike wrong-trump personality (Strike 4+ stays completely silent!)
  const triggerWrongTrumpEscalation = useCallback(() => {
    if (!canInteractWithTrump) return;
    const attempt = wrongAttemptsRef.current + 1;
    wrongAttemptsRef.current = attempt;
    if (attempt > 3) {
      return;
    }
    const lineId = TUTORIAL_TRUMP_WRONG_STRIKES[attempt - 1];
    const mood: CoachBubbleMood = attempt === 3 ? 'annoyed' : 'nudge';
    hokmSound.playWarning();
    // Ensure we jump to final beat visually so the Hearts pointer stays active
    setStageBeatIndex(TUTORIAL_TRUMP_PROMPT_BEATS.length - 1);
    setNudgeOverride({ lineId, mood });
    playDialogueLine(lineId);
  }, [canInteractWithTrump, playDialogueLine]);

  const handleChooseTrump = useCallback(
    (suit: Suit) => {
      if (!canInteractWithTrump) {
        return;
      }
      if (suit !== TUTORIAL_TRUMP_SUIT) {
        triggerWrongTrumpEscalation();
        return;
      }

      const runId = runIdRef.current;
      dialogueSeqRef.current += 1;
      clearDialogueTimers();
      tutorialCoachVoice.stop();
      setIsLineDelivering(false);
      wrongAttemptsRef.current = 0;
      setNudgeOverride(null);
      setActiveStageLines([]);

      const afterTrump = chooseTrumpSuit(state, suit, TUTORIAL_HAKEM_SEAT);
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

          const continuousEightSequence = [...wave1Sequence, ...wave2Sequence];
          const existingFive =
            southDealCardsRef.current.length > 0
              ? southDealCardsRef.current
              : afterTrump.hands.south;

          runDealWaveAnimation(
            continuousEightSequence,
            { south: 5, east: 5, north: 5, west: 5 },
            existingFive,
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
              runGatherAndSortAnimation(
                dealt13State.hands.south,
                runId,
                () => {
                  setSouthHandSorted(true);
                  setIsDealingAnim(false);
                  hokmSound.playGameStart();
                }
              );
            }
          );
        },
        320,
        runId
      );
    },
    [
      canInteractWithTrump,
      clearDialogueTimers,
      runDealWaveAnimation,
      runGatherAndSortAnimation,
      schedule,
      state,
      triggerWrongTrumpEscalation,
    ]
  );

  const currentTrickSpec =
    TUTORIAL_SCRIPTED_TRICKS[state.completedTricksCount] ?? null;

  const isSouthTurnStage =
    !introActive &&
    southHandSorted &&
    state.phase === 'PLAYING_TRICK' &&
    state.currentTurn === 'south' &&
    !isDealingAnim &&
    !isShufflingAnim &&
    !isSortingAnim &&
    !handGathered &&
    trickCollectPhase === 'idle' &&
    narrativePauseLineId === null;

  const isTrickActionBeat =
    isSouthTurnStage &&
    activeStageLines.length > 0 &&
    (stageBeatIndex >= activeStageLines.length - 1 || nudgeOverride !== null);

  const canHumanPlay = isTrickActionBeat && !isLineDelivering;

  // On Beat 2 (isTrickActionBeat), the target card lights up immediately while Parvin speaks;
  // touch unlocks and the finger cue appears ONLY after she finishes speaking (!isLineDelivering)!
  const highlightedSouthCardId =
    isTrickActionBeat && currentTrickSpec ? currentTrickSpec.playsBySeat.south : null;

  const pointerTargetCardId =
    canHumanPlay && highlightedSouthCardId ? highlightedSouthCardId : null;

  // Save checkpoint & auto-play prompt whenever it becomes South's turn on a trick
  useEffect(() => {
    if (!isSouthTurnStage || !currentTrickSpec) return;
    enterCheckpointedStage({
      key: `trick-${currentTrickSpec.trickIndex}-south`,
      state,
      southHandSorted: true,
      remainingDeckCount: 0,
      promptLineIds: currentTrickSpec.promptLineIds,
    });
  }, [currentTrickSpec, enterCheckpointedStage, isSouthTurnStage, state]);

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
  }, []);

  // Escalating 4-strike wrong-card personality (Strike 4+ stays silent!)
  const triggerWrongCardEscalation = useCallback(
    (attemptedCardId?: string) => {
      if (!canHumanPlay || !currentTrickSpec) return;
      const attempt = wrongAttemptsRef.current + 1;
      wrongAttemptsRef.current = attempt;
      if (attempt > 3) {
        return;
      }
      const expectedSuit = currentTrickSpec.playsBySeat.south.split('-')[0];
      const attemptedSuit = attemptedCardId?.split('-')[0];
      const useSameSuitStrike1 =
        attempt === 1 &&
        Boolean(currentTrickSpec.wrongStrike1SameSuitLineId) &&
        Boolean(attemptedSuit) &&
        attemptedSuit === expectedSuit;
      const lineId =
        attempt === 1
          ? useSameSuitStrike1 && currentTrickSpec.wrongStrike1SameSuitLineId
            ? currentTrickSpec.wrongStrike1SameSuitLineId
            : currentTrickSpec.wrongStrike1LineId
          : attempt === 2
            ? TUTORIAL_CARD_WRONG_STRIKE_2
            : TUTORIAL_CARD_WRONG_STRIKE_3;
      const mood: CoachBubbleMood = attempt === 3 ? 'annoyed' : 'nudge';
      hokmSound.playWarning();
      setStageBeatIndex(currentTrickSpec.promptLineIds.length - 1);
      setNudgeOverride({ lineId, mood });
      playDialogueLine(lineId);
    },
    [canHumanPlay, currentTrickSpec, playDialogueLine]
  );

  const handleHumanPlayCard = useCallback(
    (cardId: string) => {
      if (!canHumanPlay || !currentTrickSpec) return;
      const expected = currentTrickSpec.playsBySeat.south;
      if (cardId !== expected) {
        triggerWrongCardEscalation(cardId);
        return;
      }
      dialogueSeqRef.current += 1;
      clearDialogueTimers();
      setIsLineDelivering(false);
      setIsDraggingCard(false);
      wrongAttemptsRef.current = 0;
      setNudgeOverride(null);
      executeCardPlay('south', cardId);
    },
    [
      canHumanPlay,
      clearDialogueTimers,
      currentTrickSpec,
      executeCardPlay,
      triggerWrongCardEscalation,
    ]
  );

  // Deterministic Bot Turns (zero randomness — plays exact scripted card!)
  useEffect(() => {
    if (
      introActive ||
      state.phase !== 'PLAYING_TRICK' ||
      isDealingAnim ||
      isShufflingAnim ||
      isSortingAnim ||
      trickCollectPhase !== 'idle' ||
      narrativePauseLineId !== null ||
      state.currentTurn === 'south' ||
      !currentTrickSpec
    ) {
      return;
    }

    const seat = state.currentTurn;
    const scriptedCardId = currentTrickSpec.playsBySeat[seat];
    if (!scriptedCardId) return;

    const latestTrickPlay = state.currentTrick[state.currentTrick.length - 1];
    const latestWasTrumpCut = Boolean(
      state.trumpSuit &&
        state.currentTrick.length >= 2 &&
        state.currentTrick[0].card.suit !== state.trumpSuit &&
        latestTrickPlay?.card.suit === state.trumpSuit
    );

    const runId = runIdRef.current;
    const timerId = schedule(
      () => {
        executeCardPlay(seat, scriptedCardId);
      },
      latestWasTrumpCut ? 1150 : 660,
      runId
    );
    return () => window.clearTimeout(timerId);
  }, [
    currentTrickSpec,
    executeCardPlay,
    introActive,
    isDealingAnim,
    isShufflingAnim,
    isSortingAnim,
    narrativePauseLineId,
    schedule,
    state.currentTrick,
    state.currentTurn,
    state.phase,
    state.trumpSuit,
    trickCollectPhase,
  ]);

  // Smooth 3-stage trick collection + auto-advancing post-trick reaction pause
  useEffect(() => {
    if (state.phase !== 'TRICK_COMPLETE' || !state.lastCompletedTrick) {
      return;
    }

    const runId = runIdRef.current;
    const { winnerTeam, winnerSeat, trickNumber } = state.lastCompletedTrick;
    const finishedTrickSpec = TUTORIAL_SCRIPTED_TRICKS[trickNumber - 1] ?? null;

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
                    hokmSound.playMatchVictory();
                  }
                  return collected;
                });

                // Post-trick reaction (e.g., West winning Trick 2) auto-advances right after speaking
                if (finishedTrickSpec?.postTrickLineId) {
                  const pauseLineId = finishedTrickSpec.postTrickLineId;
                  setNarrativePauseLineId(pauseLineId);
                  setActiveStageLines([pauseLineId]);
                  setStageBeatIndex(0);
                  setNudgeOverride(null);
                  playDialogueLine(pauseLineId, () => {
                    setNarrativePauseLineId((cur) =>
                      cur === pauseLineId ? null : cur
                    );
                  });
                }
              },
              400,
              runId
            );
          },
          270,
          runId
        );
      },
      endedWithTrumpCut ? 1220 : 620,
      runId
    );
  }, [
    playDialogueLine,
    schedule,
    state.currentTrick,
    state.lastCompletedTrick,
    state.phase,
    state.trumpSuit,
  ]);

  // Celebratory closing line when player reaches 7 tricks
  useEffect(() => {
    if (state.phase === 'MATCH_COMPLETE') {
      const victoryKey = 'victory';
      if (lastStageKeyRef.current !== victoryKey) {
        lastStageKeyRef.current = victoryKey;
        setNarrativePauseLineId(null);
        setNudgeOverride(null);
        playDialogueLine('tut_11_victory');
      }
    }
  }, [playDialogueLine, state.phase]);

  // True synchronized Prev handler: rewinds BOTH game state and voice together!
  const handlePrevStep = useCallback(() => {
    if (introActive) {
      if (introBeatIndex > 0) {
        dialogueSeqRef.current += 1;
        clearDialogueTimers();
        tutorialCoachVoice.stop();
        setIntroBeatIndex(introBeatIndex - 1);
      }
      return;
    }

    // 1. If currently displaying a wrong-move nudge/annoyed line, return cleanly to current step's prompt
    if (nudgeOverride) {
      playStageBeatSequence(activeStageLines, stageBeatIndex);
      return;
    }

    // 2. If on beat > 0 of a 2-beat step (e.g. Trump beat 2 or Trick 1 beat 2), rewind to beat 0 of same step
    if (
      narrativePauseLineId === null &&
      activeStageLines.length > 1 &&
      stageBeatIndex > 0 &&
      (state.phase === 'CHOOSING_TRUMP' || isSouthTurnStage)
    ) {
      playStageBeatSequence(activeStageLines, stageBeatIndex - 1);
      return;
    }

    const stack = checkpointsRef.current;
    if (stack.length === 0) {
      enterIntroAtBeat(TUTORIAL_INTRO_BEATS.length - 1);
      return;
    }

    // 3. If currently in a post-trick narrative pause or bots are playing out the current trick,
    // rewind right back to the start of South's turn on THAT trick!
    const isMidTrickOrPause =
      narrativePauseLineId !== null ||
      (state.phase === 'PLAYING_TRICK' && state.currentTurn !== 'south') ||
      state.phase === 'TRICK_COMPLETE';

    if (isMidTrickOrPause) {
      const currentCp = stack[stack.length - 1];
      restoreCheckpoint(currentCp, stack);
      return;
    }

    // 4. At beat 0 of Trump Selection -> rewind back to final Intro beat (cards back in deck)
    if (stack.length === 1) {
      enterIntroAtBeat(TUTORIAL_INTRO_BEATS.length - 1);
      return;
    }

    // 5. At beat 0 of Trick k -> pop current checkpoint & atomically restore previous step's board + voice!
    const trimmed = stack.slice(0, -1);
    const prevCp = trimmed[trimmed.length - 1];
    restoreCheckpoint(prevCp, trimmed);
  }, [
    activeStageLines,
    clearDialogueTimers,
    enterIntroAtBeat,
    introActive,
    introBeatIndex,
    isSouthTurnStage,
    narrativePauseLineId,
    nudgeOverride,
    playStageBeatSequence,
    restoreCheckpoint,
    stageBeatIndex,
    state.currentTurn,
    state.phase,
  ]);

  const handleSkipForward = useCallback(() => {
    skipForwardActionRef.current?.();
  }, []);

  // Derive active CoachSpeechBubble state
  const bubbleModel = useMemo(() => {
    if (state.phase === 'MATCH_COMPLETE') {
      return {
        line: null as CoachLineSpec | null,
        mood: 'normal' as CoachBubbleMood,
        canGoPrev: false,
        canSkipForward: false,
        isOnFinalPromptBeat: false,
      };
    }

    if (introActive) {
      const beat = TUTORIAL_INTRO_BEATS[introBeatIndex];
      const line = beat
        ? TUTORIAL_COACH_LINE_BY_ID.get(beat.lineId) ?? null
        : null;
      return {
        line,
        mood: 'normal' as CoachBubbleMood,
        canGoPrev: introBeatIndex > 0,
        canSkipForward: true,
        isOnFinalPromptBeat: false,
      };
    }

    if (activeStageLines.length === 0 && !nudgeOverride) {
      return {
        line: null as CoachLineSpec | null,
        mood: 'normal' as CoachBubbleMood,
        canGoPrev: false,
        canSkipForward: false,
        isOnFinalPromptBeat: false,
      };
    }

    const activeLineId = nudgeOverride
      ? nudgeOverride.lineId
      : activeStageLines[stageBeatIndex] ?? null;
    const line = activeLineId
      ? TUTORIAL_COACH_LINE_BY_ID.get(activeLineId) ?? null
      : null;

    const isAtFinalBeat =
      activeStageLines.length > 0 && stageBeatIndex >= activeStageLines.length - 1;
    const canSkipForward =
      nudgeOverride === null && (!isAtFinalBeat || narrativePauseLineId !== null);
    const canGoPrev =
      nudgeOverride !== null ||
      stageBeatIndex > 0 ||
      checkpointCount > 0 ||
      narrativePauseLineId !== null;

    return {
      line,
      mood: nudgeOverride ? nudgeOverride.mood : ('normal' as CoachBubbleMood),
      canGoPrev,
      canSkipForward,
      isOnFinalPromptBeat:
        (isAtFinalBeat && narrativePauseLineId === null) ||
        nudgeOverride !== null,
    };
  }, [
    activeStageLines,
    checkpointCount,
    introActive,
    introBeatIndex,
    narrativePauseLineId,
    nudgeOverride,
    stageBeatIndex,
    state.phase,
  ]);

  const handleReplayCoachVoice = useCallback(() => {
    const lineId = bubbleModel.line?.lineId;
    if (!lineId) return;
    if (isCoachMuted) {
      setIsCoachMuted(false);
      tutorialCoachVoice.setMuted(false);
    }
    playDialogueLine(lineId, currentAutoAdvanceRef.current ?? undefined);
  }, [bubbleModel.line?.lineId, isCoachMuted, playDialogueLine]);

  const handleToggleCoachMute = useCallback(() => {
    setIsCoachMuted((prev) => {
      const next = !prev;
      if (next) {
        setIsLineDelivering(false);
      }
      return next;
    });
  }, []);

  const handleRequestExit = useCallback(() => {
    if (phaseRef.current === 'MATCH_COMPLETE') {
      isExitingRef.current = true;
      tutorialCoachVoice.stop();
      onBackToGames();
      return;
    }
    setExitConfirmOpen(true);
  }, [onBackToGames]);

  const handleConfirmExit = useCallback(() => {
    isExitingRef.current = true;
    setExitConfirmOpen(false);
    tutorialCoachVoice.stop();
    onBackToGames();
  }, [onBackToGames]);

  const handleCancelExit = useCallback(() => {
    setExitConfirmOpen(false);
  }, []);

  const visibleHandCounts: Record<Seat, number> =
    isDealingAnim || isShufflingAnim || isSortingAnim
      ? dealtCounts
      : {
          south: state.hands.south.length,
          east: state.hands.east.length,
          north: state.hands.north.length,
          west: state.hands.west.length,
        };

  // Compute live Hakem seat during the interactive intro
  const introDisplayHakemSeat: Seat = useMemo(() => {
    const beat = TUTORIAL_INTRO_BEATS[introBeatIndex];
    if (!beat) return TUTORIAL_HAKEM_SEAT;
    return beat.crownMode === 'rotate' ? rotatingCrownSeat : beat.crownSeat;
  }, [introBeatIndex, rotatingCrownSeat]);

  const tableDisplayState: HokmState = useMemo(
    () =>
      introActive
        ? {
            ...state,
            hakem: introDisplayHakemSeat,
          }
        : state,
    [introActive, introDisplayHakemSeat, state]
  );

  // Pointer guide appears ONLY AFTER Beat 2 finishes speaking AND target is already lit!
  let pointerMode: TutorialPointerMode = 'none';
  if (canInteractWithTrump && isTrumpActionBeat) {
    pointerMode = 'tap-trump';
  } else if (
    canHumanPlay &&
    pointerTargetCardId &&
    currentTrickSpec &&
    !isDraggingCard
  ) {
    pointerMode = currentTrickSpec.pointerMode;
  }

  // Keep unused internal rewind/mute helpers cleanly referenced so TS stays strict
  void isCoachSpeaking;
  void isCoachMuted;
  void handlePrevStep;
  void handleSkipForward;
  void handleReplayCoachVoice;
  void handleToggleCoachMute;

  const tutorialSeatPlayers: Record<Seat, OnlineSeatPlayerMeta> = useMemo(
    () => ({
      south: {
        name: playerName || 'شما',
        avatarSrc: playerAvatarSrc || PLATFORM_ASSETS.userAvatar,
        connected: true,
      },
      east: {
        name: 'سهراب',
        avatarSrc: PLATFORM_ASSETS.avatarSohrab,
        connected: true,
      },
      north: {
        name: 'پروین (مربی)',
        avatarSrc: PLATFORM_ASSETS.avatarParvin,
        connected: true,
      },
      west: {
        name: 'فرهاد',
        avatarSrc: PLATFORM_ASSETS.avatarFarhad,
        connected: true,
      },
    }),
    [playerAvatarSrc, playerName]
  );

  const highlightPartner =
    audioReady &&
    introActive &&
    Boolean(TUTORIAL_INTRO_BEATS[introBeatIndex]?.highlightPartner);

  const northAvatarRing = useMemo(
    () => (
      <ParvinVoiceRing
        active={audioReady && isCoachSpeaking}
        highlightPartner={highlightPartner}
        reducedMotion={reducedMotion}
      />
    ),
    [audioReady, highlightPartner, isCoachSpeaking, reducedMotion]
  );

  const northCoachSlot = useMemo(
    () => (
      <CoachSpeechBubble
        line={audioReady ? bubbleModel.line : null}
        mood={bubbleModel.mood}
        reducedMotion={reducedMotion}
      />
    ),
    [audioReady, bubbleModel.line, bubbleModel.mood, reducedMotion]
  );

  const tutorialConfig: HokmTutorialTableConfig = useMemo(
    () => ({
      // Beat 1: null (all 4 suits neutral & locked). Beat 2: Hearts lights up immediately!
      allowedTrumpSuit: isTrumpActionBeat ? TUTORIAL_TRUMP_SUIT : null,
      onWrongTrumpAttempt: triggerWrongTrumpEscalation,
      trumpInteractionLocked: !canInteractWithTrump,
      // Beat 1: null (no card lit). Beat 2: target card lights up immediately while speaking!
      highlightCardId: highlightedSouthCardId,
      onWrongCardAttempt: triggerWrongCardEscalation,
      onCardDragActiveChange: setIsDraggingCard,
      northCoachSlot,
      northAvatarRing,
      hideInGameMenus: true,
      hideDefaultMatchModal: true,
      exitModalCopy: {
        title: 'خروج از آموزش حکم؟',
        body: 'هر زمان بخواهی می‌تونی دوباره وارد آموزش بشی و با پروین تمرین کنی.',
        continueLabel: 'ادامه آموزش',
        confirmLabel: 'خروج به منو',
      },
    }),
    [
      canInteractWithTrump,
      highlightedSouthCardId,
      isTrumpActionBeat,
      northAvatarRing,
      northCoachSlot,
      triggerWrongCardEscalation,
      triggerWrongTrumpEscalation,
    ]
  );

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-black">
      {/* Fullscreen black audio preloader (0% -> 100%) before entering the tutorial */}
      <AnimatePresence>
        {!audioReady && (
          <motion.div
            key="tutorial-audio-preloader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0.08 : 0.32, ease: 'easeOut' }}
            dir="rtl"
            data-testid="tutorial-audio-preloader"
            className="fixed inset-0 z-[95] bg-[#000000] flex flex-col items-center justify-center px-6 select-none"
          >
            <div className="w-full max-w-[240px] flex flex-col items-center gap-4">
              <span
                className="text-4xl sm:text-5xl font-black tracking-tight text-[#F6E3B4] tabular-nums"
                data-testid="tutorial-audio-load-percent"
              >
                {toPersianDigits(audioLoadPercent)}٪
              </span>
              <div className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden">
                <motion.div
                  initial={{ width: '0%' }}
                  animate={{ width: `${audioLoadPercent}%` }}
                  transition={{ duration: 0.14, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-l from-[#FDE68A] via-[#E5B84B] to-[#C89B3C]"
                />
              </div>
              <span className="text-xs font-medium text-white/55">
                در حال آماده‌سازی صداهای آموزش...
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <HokmTable
        state={tableDisplayState}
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
        showGameStartBanner={false}
        trickCollectPhase={trickCollectPhase}
        collectingWinnerTeam={collectingWinnerTeam}
        collectingWinnerSeat={collectingWinnerSeat}
        playerName={playerName}
        playerAvatarSrc={playerAvatarSrc}
        tableSkinId={tableSkinId}
        deckId={deckId}
        cardBackId={cardBackId}
        gameEffectId={gameEffectId}
        seatPlayers={tutorialSeatPlayers}
        reducedMotion={reducedMotion}
        canHumanPlay={canHumanPlay}
        exitConfirmOpen={exitConfirmOpen}
        deckCount={remainingDeckCount}
        tutorialConfig={tutorialConfig}
        onPlayCard={handleHumanPlayCard}
        onChooseTrump={handleChooseTrump}
        onRequestExit={handleRequestExit}
        onCancelExit={handleCancelExit}
        onConfirmExit={handleConfirmExit}
        onNewMatch={restartTutorialFromIntro}
      />

      {/* GPU-composited pointing / dragging hand animation (finger-only) */}
      <TutorialPointerGuide
        mode={pointerMode}
        targetCardId={pointerTargetCardId}
        targetTrumpSuit={TUTORIAL_TRUMP_SUIT}
        reducedMotion={reducedMotion}
      />

      {/* Custom Tutorial Victory Celebration Modal */}
      <AnimatePresence>
        {state.phase === 'MATCH_COMPLETE' && (
          <TutorialVictoryModal
            myTricks={state.trickCounts.myTeam}
            opponentTricks={state.trickCounts.opponentTeam}
            onStartRealBotGame={() => {
              tutorialCoachVoice.stop();
              onStartOfflineGame();
            }}
            onReplayTutorial={restartTutorialFromIntro}
            onBackToMenu={() => {
              tutorialCoachVoice.stop();
              onBackToGames();
            }}
            reducedMotion={reducedMotion}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
