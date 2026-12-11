import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Crown, Play, RotateCcw } from 'lucide-react';
import { Suit } from '../engine/types';
import { toPersianDigits } from '../../../platform/theme/tokens';
import {
  CoachLineSpec,
  TUTORIAL_MASTERY_SKILLS,
  TutorialPointerMode,
} from './tutorialScenario';
import { tutorialCoachVoice } from './coachVoiceManager';

export type CoachBubbleMood = 'normal' | 'nudge' | 'annoyed';

interface ParvinVoiceRingProps {
  active: boolean;
  highlightPartner?: boolean;
  reducedMotion: boolean;
}

/**
 * Silky, liquid audio-amplitude-reactive halo around Coach Parvin's profile avatar.
 * Subscribes directly to Web Audio AnalyserNode RMS energy (0..1) and runs a dual-stage
 * inertial smoother on GPU transform/opacity via refs at 60fps (zero React re-renders):
 * - Inner & mid rings breathe smoothly with every phrase (no twitchy frame snaps)
 * - Outer velvet halo trails gracefully behind her voice and fades out gently in pauses
 */
export const ParvinVoiceRing: React.FC<ParvinVoiceRingProps> = ({
  active,
  highlightPartner = false,
  reducedMotion,
}) => {
  const outerHaloRef = useRef<HTMLDivElement | null>(null);
  const midRingRef = useRef<HTMLDivElement | null>(null);
  const innerRimRef = useRef<HTMLDivElement | null>(null);
  const targetLevelRef = useRef(0);
  const fastLevelRef = useRef(0);
  const slowLevelRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const paint = (fast: number, slow: number) => {
      const outer = outerHaloRef.current;
      const mid = midRingRef.current;
      const inner = innerRimRef.current;

      if (reducedMotion) {
        const staticOn = active && fast > 0.04 ? 1 : 0;
        if (outer) {
          outer.style.opacity = String(staticOn * 0.36);
          outer.style.transform = 'scale(1.14)';
        }
        if (mid) {
          mid.style.opacity = String(staticOn * 0.68);
          mid.style.transform = 'scale(1.06)';
        }
        if (inner) {
          inner.style.opacity = String(staticOn * 0.8);
        }
        return;
      }

      if (outer) {
        const outerScale = 1.03 + slow * 0.34;
        const outerOpacity = slow > 0.008 ? Math.min(0.68, slow * 0.78) : 0;
        outer.style.transform = `scale(${outerScale.toFixed(4)})`;
        outer.style.opacity = outerOpacity.toFixed(3);
      }

      if (mid) {
        const midScale = 1.01 + fast * 0.17;
        const midOpacity = fast > 0.008 ? Math.min(0.86, fast * 0.92) : 0;
        mid.style.transform = `scale(${midScale.toFixed(4)})`;
        mid.style.opacity = midOpacity.toFixed(3);
      }

      if (inner) {
        const innerOpacity = fast > 0.008 ? Math.min(0.88, fast * 0.96) : 0;
        inner.style.opacity = innerOpacity.toFixed(3);
      }
    };

    const tick = () => {
      const target = active ? targetLevelRef.current : 0;
      const fastAlpha = target > fastLevelRef.current ? 0.13 : 0.075;
      fastLevelRef.current += (target - fastLevelRef.current) * fastAlpha;
      slowLevelRef.current += (fastLevelRef.current - slowLevelRef.current) * 0.065;

      if (!active && fastLevelRef.current < 0.004 && slowLevelRef.current < 0.004) {
        fastLevelRef.current = 0;
        slowLevelRef.current = 0;
        paint(0, 0);
        rafRef.current = null;
        return;
      }

      paint(fastLevelRef.current, slowLevelRef.current);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (rafRef.current === null && typeof window !== 'undefined') {
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };

    if (!active) {
      targetLevelRef.current = 0;
      if (fastLevelRef.current > 0.004 || slowLevelRef.current > 0.004) {
        ensureLoop();
      } else {
        paint(0, 0);
      }
      return () => {
        if (rafRef.current !== null && typeof window !== 'undefined') {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }

    const unsub = tutorialCoachVoice.subscribeVoiceLevel((lvl) => {
      targetLevelRef.current = Math.max(0, Math.min(1, lvl));
      ensureLoop();
    });
    ensureLoop();

    return () => {
      unsub();
      targetLevelRef.current = 0;
      if (rafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [active, reducedMotion]);

  return (
    <div
      className="pointer-events-none absolute inset-0 rounded-full"
      aria-hidden="true"
      data-testid="parvin-voice-ring"
      data-speaking={active ? 'true' : 'false'}
      data-highlight-partner={highlightPartner ? 'true' : 'false'}
    >
      {/* Subtle persistent emerald-gold aura while introducing Parvin as your partner */}
      <AnimatePresence>
        {highlightPartner && (
          <motion.div
            key="partner-highlight-aura"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: reducedMotion ? 0.08 : 0.28 }}
            className="absolute -inset-2 rounded-full border-2 border-[#34D399]/80 shadow-[0_0_24px_rgba(52,211,153,0.55)]"
          >
            <span
              dir="rtl"
              className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#06281F]/92 border border-[#34D399]/65 px-2 py-0.5 text-[9.5px] sm:text-[10.5px] font-extrabold text-[#A7F3D0] shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
            >
              یار شما
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Outer trailing velvet acoustic halo (glides softly behind speech energy) */}
      <div
        ref={outerHaloRef}
        style={{ opacity: 0, transform: 'scale(1.03)' }}
        className="absolute -inset-1 rounded-full will-change-transform blur-[4px] bg-[radial-gradient(circle,rgba(253,230,138,0.44)_36%,rgba(52,211,153,0.28)_66%,transparent_100%)]"
      />

      {/* Mid soft luminous voice ring smoothly breathing with each phrase */}
      <div
        ref={midRingRef}
        style={{ opacity: 0, transform: 'scale(1.01)' }}
        className="absolute -inset-[2px] rounded-full will-change-transform border-[1.75px] border-[#FDE68A]/85 shadow-[0_0_16px_rgba(253,230,138,0.55),0_0_26px_rgba(52,211,153,0.34)]"
      />

      {/* Inner gentle golden rim shimmer directly on the avatar edge */}
      <div
        ref={innerRimRef}
        style={{ opacity: 0 }}
        className="absolute inset-0 rounded-full border-[1.5px] border-[#FEF3C7]/90 shadow-[inset_0_0_8px_rgba(254,243,199,0.42)]"
      />
    </div>
  );
};

interface CoachSpeechBubbleProps {
  line: CoachLineSpec | null;
  mood?: CoachBubbleMood;
  reducedMotion: boolean;
}

/**
 * Ultra-clean, button-free centered subtitle bubble anchored directly below Coach Parvin.
 * Shrink-wraps naturally to the text width so the table and cards remain front-and-center.
 */
export const CoachSpeechBubble: React.FC<CoachSpeechBubbleProps> = ({
  line,
  mood = 'normal',
  reducedMotion,
}) => {
  const surfaceCls =
    mood === 'annoyed'
      ? 'bg-[#250D10]/88 border-[#F87171]/55'
      : mood === 'nudge'
        ? 'bg-[#211608]/86 border-[#F59E0B]/50'
        : 'bg-[#061713]/82 border-white/14';

  return (
    <div
      dir="rtl"
      className="pointer-events-none absolute top-[calc(100%+5px)] left-1/2 -translate-x-1/2 z-[62] w-max max-w-[min(86vw,320px)] sm:max-w-[380px] flex flex-col items-center"
    >
      <AnimatePresence mode="wait">
        {line && (
          <motion.div
            key={line.lineId}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -3, scale: 0.985 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -2, scale: 0.99 }
            }
            transition={{
              duration: reducedMotion ? 0.06 : 0.14,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="pointer-events-none relative w-fit max-w-full"
            role="status"
            aria-live="polite"
            data-testid="tutorial-coach-bubble"
            data-line-id={line.lineId}
            data-mood={mood}
          >
            <div
              className={`relative w-fit max-w-full rounded-xl border px-3.5 py-2 backdrop-blur-md shadow-[0_6px_18px_rgba(0,0,0,0.36)] transition-colors ${surfaceCls}`}
            >
              <p className="text-[11.5px] sm:text-[12.5px] leading-[1.45] font-medium text-[#F5F2EA] text-center">
                {line.displayText}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface TutorialPointerGuideProps {
  mode: TutorialPointerMode;
  targetCardId?: string | null;
  targetTrumpSuit?: Suit | null;
  reducedMotion: boolean;
}

interface TargetAnchorRect {
  anchorX: number;
  anchorY: number;
  width: number;
  height: number;
}

const PointingHandSvg: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <g filter="url(#hand-shadow)">
      <path
        d="M27 11C27 8.23858 29.2386 6 32 6C34.7614 6 37 8.23858 37 11V28.5C38.4 27.6 40.3 27.6 41.8 28.6C43.1 29.5 43.9 30.8 44.2 32.1C45.6 31.4 47.4 31.5 48.7 32.5C50.1 33.5 50.8 35.1 50.8 36.8V42.5C50.8 50.5 44.5 57 36.5 57H30.5C24.2 57 19.6 52.8 17.5 47.2L13.6 36.9C12.7 34.5 13.9 31.8 16.3 30.9C18.6 30 21.1 31.1 22.1 33.3L25.2 39.2L27 38.4V11Z"
        fill="#FFF3DE"
        stroke="#8B5A1B"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M32 10.5V16"
        stroke="#D4AE58"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M37 28.5V36M44.2 32.1V37.5"
        stroke="#C99652"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </g>
    <defs>
      <filter
        id="hand-shadow"
        x="8"
        y="3"
        width="48"
        height="61"
        filterUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
      >
        <feDropShadow
          dx="0"
          dy="4"
          stdDeviation="3"
          floodColor="#000000"
          floodOpacity="0.45"
        />
      </filter>
    </defs>
  </svg>
);

/**
 * GPU-composited animated pointing / dragging finger cue.
 * - For cards (`drag-card` / `tap-card`), anchors on the LEFT visible strip of the card
 *   (exposed in LTR z-order so neighboring cards on the right never obscure the cue).
 * - Tap ripple bubble is centered pixel-exactly at `(0, 0)` directly beneath the index fingertip `(32, 8)`.
 */
export const TutorialPointerGuide: React.FC<TutorialPointerGuideProps> = ({
  mode,
  targetCardId,
  targetTrumpSuit,
  reducedMotion,
}) => {
  const [anchor, setAnchor] = useState<TargetAnchorRect | null>(null);

  useEffect(() => {
    if (mode === 'none') {
      setAnchor(null);
      return;
    }

    const selector =
      mode === 'tap-trump' && targetTrumpSuit
        ? `[data-trump-suit="${targetTrumpSuit}"]`
        : targetCardId
          ? `[data-card-slot="${targetCardId}"]`
          : null;

    if (!selector) {
      setAnchor(null);
      return;
    }

    let active = true;
    let rafId: number | null = null;
    let settleTimer: number | null = null;

    const measure = () => {
      if (!active) return;
      const el = document.querySelector(selector);
      if (!el) {
        setAnchor(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;

      const isCardTarget = mode === 'drag-card' || mode === 'tap-card';
      const next: TargetAnchorRect = isCardTarget
        ? {
            // Left exposed edge of the card in the LTR fan (never obscured by the card on its right)
            anchorX: Math.round(rect.left + Math.min(22, rect.width * 0.24)),
            anchorY: Math.round(rect.top + rect.height * 0.44),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          }
        : {
            anchorX: Math.round(rect.left + rect.width / 2),
            anchorY: Math.round(rect.top + rect.height / 2),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          };

      setAnchor((prev) => {
        if (
          prev &&
          Math.abs(prev.anchorX - next.anchorX) <= 1 &&
          Math.abs(prev.anchorY - next.anchorY) <= 1 &&
          Math.abs(prev.width - next.width) <= 1 &&
          Math.abs(prev.height - next.height) <= 1
        ) {
          return prev;
        }
        return next;
      });
    };

    // Wait briefly for card elevation / modal spring to settle so coordinates are exact
    settleTimer = window.setTimeout(() => {
      measure();
      rafId = window.requestAnimationFrame(measure);
    }, 180);

    const handleResize = () => measure();
    window.addEventListener('resize', handleResize);

    return () => {
      active = false;
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [mode, targetCardId, targetTrumpSuit]);

  const dragDistancePx =
    typeof window !== 'undefined'
      ? Math.min(140, Math.round(window.innerHeight * 0.18))
      : 118;

  return (
    <AnimatePresence>
      {mode !== 'none' && anchor && (
        <motion.div
          key={`${mode}-${targetCardId ?? targetTrumpSuit ?? 'none'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.06 : 0.2 }}
          className="fixed inset-0 z-[63] pointer-events-none overflow-hidden"
          aria-hidden="true"
          data-testid="tutorial-pointer-guide"
          data-pointer-mode={mode}
        >
          {/* Exact (0, 0) coordinate origin directly at the fingertip contact point */}
          <div
            style={{
              position: 'fixed',
              left: 0,
              top: 0,
              transform: `translate3d(${anchor.anchorX}px, ${anchor.anchorY}px, 0px)`,
            }}
            className="will-change-transform"
          >
            {mode === 'drag-card' ? (
              <div className="relative">
                {/* Finger-only smooth upward drag cue starting directly on the card's left edge */}
                <motion.div
                  animate={
                    reducedMotion
                      ? { y: -12, opacity: 1 }
                      : {
                          y: [4, 4, -dragDistancePx + 10, -dragDistancePx + 10],
                          scale: [1, 0.92, 0.92, 1],
                          opacity: [0, 1, 1, 0],
                        }
                  }
                  transition={
                    reducedMotion
                      ? { duration: 0.1 }
                      : {
                          type: 'tween',
                          duration: 1.8,
                          times: [0, 0.16, 0.78, 1],
                          repeat: Infinity,
                          repeatDelay: 0.28,
                          ease: [0.22, 1, 0.36, 1],
                        }
                  }
                  className="relative will-change-transform"
                >
                  {/* Position SVG so index fingertip (32, 8) sits dead-center on (0, 0) */}
                  <div
                    style={{
                      transform: 'translate(-50%, -12.5%)',
                      transformOrigin: '50% 12.5%',
                    }}
                    className="w-10 h-10 sm:w-11 sm:h-11"
                  >
                    <PointingHandSvg className="w-full h-full" />
                  </div>
                </motion.div>
              </div>
            ) : (
              <div className="relative">
                {/* Pulsing tap ripple centered dead-on (0, 0) directly beneath the fingertip */}
                {!reducedMotion && (
                  <motion.div
                    animate={{
                      scale: [0.55, 1.45],
                      opacity: [0.9, 0],
                    }}
                    transition={{
                      type: 'tween',
                      duration: 1.35,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                    style={{
                      marginLeft: -20,
                      marginTop: -20,
                    }}
                    className="absolute left-0 top-0 w-10 h-10 rounded-full border-2 border-[#FDE68A] will-change-transform"
                  />
                )}

                {/* Tapping hand whose index fingertip (32, 8) touches (0, 0) at peak press */}
                <motion.div
                  animate={
                    reducedMotion
                      ? { y: 0 }
                      : {
                          y: [11, 0, 11],
                          scale: [1, 0.91, 1],
                        }
                  }
                  transition={
                    reducedMotion
                      ? { duration: 0.1 }
                      : {
                          type: 'tween',
                          duration: 1.35,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }
                  }
                  className="relative will-change-transform"
                >
                  <div
                    style={{
                      transform: 'translate(-50%, -12.5%)',
                      transformOrigin: '50% 12.5%',
                    }}
                    className="w-10 h-10 sm:w-11 sm:h-11"
                  >
                    <PointingHandSvg className="w-full h-full" />
                  </div>
                </motion.div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface TutorialVictoryModalProps {
  myTricks: number;
  opponentTricks: number;
  onStartRealBotGame: () => void;
  onReplayTutorial: () => void;
  onBackToMenu: () => void;
  reducedMotion: boolean;
}

export const TutorialVictoryModal: React.FC<TutorialVictoryModalProps> = ({
  myTricks,
  opponentTricks,
  onStartRealBotGame,
  onReplayTutorial,
  onBackToMenu,
  reducedMotion,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.06 : 0.22 }}
      dir="rtl"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/72 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-victory-title"
      data-testid="tutorial-victory-modal"
    >
      <motion.div
        initial={reducedMotion ? false : { scale: 0.93, y: 14, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={reducedMotion ? undefined : { scale: 0.95, y: 8, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className="w-full max-w-md rounded-3xl bg-gradient-to-b from-[#0E2B23] to-[#061612] border border-[#F3D179]/60 shadow-[0_28px_72px_rgba(0,0,0,0.72)] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FDE68A] via-[#E5B84B] to-[#B45309] flex items-center justify-center shadow-[0_10px_26px_rgba(243,209,121,0.38)]">
            <Crown className="w-7 h-7 text-[#1B1103]" />
          </div>
          <h2
            id="tutorial-victory-title"
            className="text-xl sm:text-2xl font-extrabold text-[#FAF6EE]"
          >
            تبریک! حکم رو کامل یاد گرفتی
          </h2>
          <p className="text-xs sm:text-sm text-[#A7D8C9] font-semibold tabular-nums">
            نتیجه دست آموزشی: تیم شما {toPersianDigits(myTricks)} · رقیب{' '}
            {toPersianDigits(opponentTricks)}
          </p>
        </div>

        <div className="divide-y divide-white/10 rounded-2xl bg-[#071B16]/80 border border-white/10 px-3.5">
          {TUTORIAL_MASTERY_SKILLS.map((skill) => (
            <div
              key={skill.title}
              className="py-2.5 flex items-start gap-2.5 text-right"
            >
              <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs sm:text-[13px] font-bold text-[#FAF6EE]">
                  {skill.title}
                </div>
                <div className="text-[11px] sm:text-xs text-[#B5CDC4] leading-relaxed">
                  {skill.summary}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onStartRealBotGame}
            data-testid="tutorial-play-bots-btn"
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-b from-[#F3D179] to-[#C89B3C] hover:from-[#F8DD94] hover:to-[#D4AE58] text-[#0B1628] text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(212,174,88,0.34)] transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>شروع بازی واقعی با ربات‌ها</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReplayTutorial}
              data-testid="tutorial-replay-btn"
              className="min-h-[42px] rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-[#FAF6EE] text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تکرار آموزش</span>
            </button>
            <button
              type="button"
              onClick={onBackToMenu}
              data-testid="tutorial-exit-menu-btn"
              className="min-h-[42px] rounded-xl bg-white/6 hover:bg-white/12 border border-white/12 text-[#C8DBD4] text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              بازگشت به منو
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
