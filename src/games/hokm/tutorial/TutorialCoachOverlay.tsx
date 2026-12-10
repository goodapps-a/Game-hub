import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Suit } from '../engine/types';
import { toPersianDigits } from '../../../platform/theme/tokens';
import {
  CoachLineSpec,
  TUTORIAL_MASTERY_SKILLS,
  TutorialPointerMode,
} from './tutorialScenario';

export type CoachBubbleMood = 'normal' | 'nudge' | 'annoyed';

interface CoachSpeechBubbleProps {
  line: CoachLineSpec | null;
  isSpeaking: boolean;
  isMuted: boolean;
  mood?: CoachBubbleMood;
  canGoPrev: boolean;
  canSkipForward?: boolean;
  onPrev: () => void;
  onSkipForward?: () => void;
  onReplayVoice: () => void;
  onToggleMute: () => void;
  reducedMotion: boolean;
}

/**
 * Wide, ultra-slim single-row comment strip anchored right below Coach Parvin's avatar.
 * Styled like modern mobile card games (~38–48px tall, wide horizontally) so it stays
 * strictly in the top margin and NEVER hangs down over the center TrumpSelector or cards.
 */
export const CoachSpeechBubble: React.FC<CoachSpeechBubbleProps> = ({
  line,
  isSpeaking,
  isMuted,
  mood = 'normal',
  canGoPrev,
  canSkipForward = false,
  onPrev,
  onSkipForward,
  onReplayVoice,
  onToggleMute,
  reducedMotion,
}) => {
  const surfaceCls =
    mood === 'annoyed'
      ? 'bg-[#321215]/95 border-[#F87171]/80'
      : mood === 'nudge'
        ? 'bg-[#2B1D0A]/95 border-[#F59E0B]/80'
        : 'bg-[#09211B]/94 border-[#F3D179]/65';

  const tailCls =
    mood === 'annoyed'
      ? 'bg-[#321215]/95 border-[#F87171]/80'
      : mood === 'nudge'
        ? 'bg-[#2B1D0A]/95 border-[#F59E0B]/80'
        : 'bg-[#09211B]/94 border-[#F3D179]/65';

  return (
    <div
      dir="rtl"
      className="pointer-events-none absolute top-[calc(100%+2px)] left-1/2 -translate-x-1/2 z-[62] w-[min(92vw,376px)] sm:w-[420px] flex flex-col items-center"
    >
      <AnimatePresence mode="wait">
        {line && (
          <motion.div
            key={line.lineId}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -3, scale: 0.98 }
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
            className="pointer-events-auto relative w-full"
            role="status"
            aria-live="polite"
            data-testid="tutorial-coach-bubble"
            data-line-id={line.lineId}
            data-mood={mood}
          >
            {/* Tiny upward pointer triangle directly below Parvin's name pill */}
            <div
              className={`mx-auto -mb-[4px] w-2 h-2 rotate-45 border-t border-l transition-colors ${tailCls}`}
              aria-hidden="true"
            />

            <div
              className={`relative w-full rounded-2xl border px-3 py-2 sm:px-3.5 sm:py-2 backdrop-blur-md shadow-[0_8px_22px_rgba(0,0,0,0.5)] transition-colors ${surfaceCls}`}
            >
              {/* Clean full-width horizontal text (never squeezed by side buttons) */}
              <p
                onClick={canSkipForward ? onSkipForward : undefined}
                className={`w-full text-[12px] sm:text-[13px] leading-[1.45] font-medium text-[#FAF6EE] text-right ${
                  canSkipForward ? 'cursor-pointer' : ''
                }`}
              >
                {line.displayText}
              </p>

              {/* Slim controls bar neatly underneath the text */}
              <div className="mt-1.5 pt-1 border-t border-white/10 flex items-center justify-between gap-2">
                <div>
                  {canGoPrev && (
                    <button
                      type="button"
                      onClick={onPrev}
                      aria-label="مرحله قبلی"
                      title="مرحله قبلی"
                      data-testid="tutorial-prev-dialogue-btn"
                      className="h-6 px-2 rounded-lg bg-white/10 hover:bg-white/18 text-[#F3D179] text-[10.5px] font-bold inline-flex items-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D179]"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                      <span>قبلی</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {canSkipForward && onSkipForward && (
                    <button
                      type="button"
                      onClick={onSkipForward}
                      aria-label="رد کردن این جمله"
                      title="رد کردن"
                      data-testid="tutorial-skip-beat-btn"
                      className="w-6 h-6 rounded-lg bg-white/8 hover:bg-white/16 text-[#F3D179] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D179]"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onReplayVoice}
                    aria-label="پخش مجدد صدا"
                    title="پخش مجدد صدا"
                    data-testid="tutorial-replay-voice-btn"
                    className="w-6 h-6 rounded-lg bg-white/8 hover:bg-white/16 text-[#E6F4EF] hover:text-[#F3D179] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D179]"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>

                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={isMuted ? 'وصل صدای مربی' : 'قطع صدای مربی'}
                    title={isMuted ? 'وصل صدای مربی' : 'قطع صدای مربی'}
                    data-testid="tutorial-mute-btn"
                    className="w-6 h-6 rounded-lg bg-white/8 hover:bg-white/16 text-[#E6F4EF] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3D179]"
                  >
                    {isMuted ? (
                      <VolumeX className="w-3 h-3 text-[#FCA5A5]" />
                    ) : (
                      <Volume2 className="w-3 h-3 text-[#34D399]" />
                    )}
                  </button>
                </div>
              </div>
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
  centerX: number;
  centerY: number;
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
 * Measures the settled DOM coordinates of the target card or trump button and renders
 * in a `fixed inset-0 pointer-events-none` layer so zero layout shift can ever occur.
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
      const next: TargetAnchorRect = {
        centerX: Math.round(rect.left + rect.width / 2),
        centerY: Math.round(rect.top + rect.height / 2),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
      setAnchor((prev) => {
        if (
          prev &&
          Math.abs(prev.centerX - next.centerX) <= 1 &&
          Math.abs(prev.centerY - next.centerY) <= 1 &&
          Math.abs(prev.width - next.width) <= 1 &&
          Math.abs(prev.height - next.height) <= 1
        ) {
          return prev;
        }
        return next;
      });
    };

    // Wait briefly for card fan / modal entrance spring to settle so the finger NEVER jumps mid-flight
    settleTimer = window.setTimeout(() => {
      measure();
      rafId = window.requestAnimationFrame(measure);
    }, 260);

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
      ? Math.min(144, Math.round(window.innerHeight * 0.19))
      : 120;

  return (
    <AnimatePresence>
      {mode !== 'none' && anchor && (
        <motion.div
          key={`${mode}-${targetCardId ?? targetTrumpSuit ?? 'none'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.06 : 0.22 }}
          className="fixed inset-0 z-[63] pointer-events-none overflow-hidden"
          aria-hidden="true"
          data-testid="tutorial-pointer-guide"
          data-pointer-mode={mode}
        >
          <div
            style={{
              position: 'fixed',
              left: 0,
              top: 0,
              transform: `translate3d(${anchor.centerX}px, ${anchor.centerY}px, 0px)`,
            }}
            className="will-change-transform"
          >
            {mode === 'drag-card' ? (
              <div className="relative -translate-x-1/2 -translate-y-1/2">
                {/* Upward glowing trail */}
                <div
                  style={{ height: `${dragDistancePx}px` }}
                  className="absolute left-1/2 bottom-2 -translate-x-1/2 w-[3px] rounded-full bg-gradient-to-t from-[#F3D179]/85 via-[#FDE68A]/55 to-transparent"
                />

                {/* Pulsing drop chevron at top of trail */}
                <motion.div
                  style={{
                    transform: `translate3d(-50%, -${dragDistancePx + 6}px, 0px)`,
                  }}
                  animate={
                    reducedMotion ? undefined : { opacity: [0.45, 1, 0.45] }
                  }
                  transition={{
                    type: 'tween',
                    duration: 1.5,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="absolute left-1/2 top-0 flex flex-col items-center"
                >
                  <div className="w-3.5 h-3.5 border-t-[2.5px] border-l-[2.5px] border-[#FDE68A] rotate-45 drop-shadow-[0_0_8px_rgba(243,209,121,0.85)]" />
                </motion.div>

                {/* Animated dragging hand gliding cleanly upward */}
                <motion.div
                  animate={
                    reducedMotion
                      ? { y: -12, opacity: 1 }
                      : {
                          y: [8, 8, -dragDistancePx + 14, -dragDistancePx + 14],
                          scale: [1, 0.92, 0.92, 1],
                          opacity: [0, 1, 1, 0],
                        }
                  }
                  transition={
                    reducedMotion
                      ? { duration: 0.1 }
                      : {
                          type: 'tween',
                          duration: 1.95,
                          times: [0, 0.16, 0.78, 1],
                          repeat: Infinity,
                          repeatDelay: 0.35,
                          ease: [0.22, 1, 0.36, 1],
                        }
                  }
                  className="relative -ml-1 mt-3 will-change-transform"
                >
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#FDE68A]/45 blur-[5px]" />
                  <PointingHandSvg className="w-10 h-10 sm:w-11 sm:h-11 -rotate-12" />
                </motion.div>
              </div>
            ) : (
              <div className="relative -translate-x-1/2 -translate-y-1/2">
                {!reducedMotion && (
                  <motion.div
                    animate={{
                      scale: [0.65, 1.5],
                      opacity: [0.85, 0],
                    }}
                    transition={{
                      type: 'tween',
                      duration: 1.35,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                    className="absolute -left-5 -top-5 w-10 h-10 rounded-full border-2 border-[#FDE68A] will-change-transform"
                  />
                )}

                <motion.div
                  animate={
                    reducedMotion
                      ? { y: 4 }
                      : {
                          y: [12, 2, 12],
                          scale: [1, 0.9, 1],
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
                  className="relative mt-4 ml-2 will-change-transform"
                >
                  <PointingHandSvg className="w-10 h-10 sm:w-11 sm:h-11 -rotate-12" />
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
