import React from 'react';
import { motion } from 'motion/react';
import { Suit, SUIT_META, SUITS } from '../engine/types';
import { SuitIconSvg } from './PlayingCard';

interface TrumpSelectorProps {
  onSelectTrump: (suit: Suit) => void;
  reducedMotion?: boolean;
  allowedSuit?: Suit | null;
  onWrongSuitAttempt?: (suit: Suit) => void;
  compact?: boolean;
  interactionLocked?: boolean;
}

const TRUMP_PICKER_ORDER: readonly Suit[] = ['hearts', 'spades', 'clubs', 'diamonds'];

/**
 * Large, unmistakable icon-only Trump suit picker — zero suit words or explanatory copy,
 * framed with a radiant golden halo so the Hakem notices immediately.
 */
export const TrumpSelector: React.FC<TrumpSelectorProps> = ({
  onSelectTrump,
  reducedMotion = false,
  allowedSuit = null,
  onWrongSuitAttempt,
  compact = false,
  interactionLocked = false,
}) => {
  return (
    <motion.div
      initial={reducedMotion ? false : { scale: 0.86, y: 12 }}
      animate={{ scale: 1, y: 0 }}
      exit={reducedMotion ? undefined : { scale: 0.88, y: 8 }}
      transition={
        reducedMotion
          ? { duration: 0.05 }
          : { type: 'spring', stiffness: 340, damping: 24 }
      }
      className="relative"
      role="dialog"
      aria-label="انتخاب خال حکم"
      data-testid="trump-selector-dialog"
    >
      {/* Subtle radiant gold glow behind the picker */}
      {!reducedMotion && (
        <motion.div
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -inset-4 rounded-[34px] bg-[radial-gradient(circle,rgba(243,209,121,0.34)_0%,rgba(212,174,88,0.1)_55%,transparent_75%)] blur-md"
          aria-hidden="true"
        />
      )}

      <div
        className={`relative w-max shrink-0 bg-gradient-to-b from-[#0E2E26]/96 to-[#061814]/97 backdrop-blur-xl border-[2.5px] border-[#F3D179] shadow-[0_28px_72px_rgba(0,0,0,0.72),0_0_38px_rgba(243,209,121,0.34)] ${
          compact ? 'rounded-3xl p-3 sm:p-4' : 'rounded-[28px] p-4 sm:p-6'
        }`}
      >
        <div
          className={`grid grid-cols-2 ${
            compact ? 'gap-3 sm:gap-4' : 'gap-3.5 sm:gap-5'
          }`}
        >
          {TRUMP_PICKER_ORDER.map((suit, idx) => {
            const meta = SUIT_META[suit];
            const isGuidedTarget = allowedSuit !== null && suit === allowedSuit;
            const isGuidedDimmed = allowedSuit !== null && suit !== allowedSuit;

            return (
              <motion.button
                key={suit}
                type="button"
                initial={reducedMotion ? false : { scale: 0.84, y: 8 }}
                animate={
                  isGuidedTarget && !reducedMotion
                    ? { scale: [1, 1.05, 1], y: 0 }
                    : { scale: 1, y: 0 }
                }
                transition={
                  isGuidedTarget && !reducedMotion
                    ? {
                        scale: {
                          type: 'tween',
                          duration: 1.5,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        },
                        y: { type: 'tween', duration: 0.2 },
                      }
                    : reducedMotion
                      ? { duration: 0.05 }
                      : {
                          delay: idx * 0.04,
                          type: 'spring',
                          stiffness: 380,
                          damping: 22,
                        }
                }
                whileHover={
                  reducedMotion || isGuidedDimmed || interactionLocked
                    ? undefined
                    : { scale: 1.06, y: -3 }
                }
                whileTap={
                  reducedMotion || interactionLocked
                    ? undefined
                    : isGuidedDimmed
                      ? {
                          x: [-4, 4, -3, 3, 0],
                          transition: {
                            type: 'tween',
                            duration: 0.28,
                            ease: 'easeInOut',
                          },
                        }
                      : { scale: 0.94 }
                }
                onClick={() => {
                  if (interactionLocked) return;
                  if (isGuidedDimmed) {
                    onWrongSuitAttempt?.(suit);
                    return;
                  }
                  onSelectTrump(suit);
                }}
                aria-label={meta.faName}
                aria-disabled={isGuidedDimmed || interactionLocked}
                data-trump-suit={suit}
                data-tutorial-target={isGuidedTarget ? 'true' : undefined}
                className={`${
                  compact
                    ? 'w-20 h-20 sm:w-24 sm:h-24 rounded-2xl'
                    : 'w-[92px] h-[92px] sm:w-[116px] sm:h-[116px] rounded-[20px]'
                } flex items-center justify-center bg-gradient-to-b from-[#FFFFFF] to-[#F6F1E7] border-[2.5px] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#F3D179] transition-all ${
                  interactionLocked
                    ? isGuidedTarget
                      ? 'border-[#FDE68A] ring-4 ring-[#F3D179]/70 shadow-[0_0_30px_rgba(243,209,121,0.72),0_12px_26px_rgba(0,0,0,0.42)] cursor-default'
                      : isGuidedDimmed
                        ? 'border-[#D4AE58]/35 opacity-40 grayscale-[35%] cursor-default'
                        : 'border-[#D4AE58]/60 opacity-85 cursor-default'
                    : isGuidedTarget
                      ? 'border-[#FDE68A] ring-4 ring-[#F3D179]/70 shadow-[0_0_30px_rgba(243,209,121,0.72),0_12px_26px_rgba(0,0,0,0.42)] cursor-pointer'
                      : isGuidedDimmed
                        ? 'border-[#D4AE58]/35 opacity-40 grayscale-[35%] cursor-not-allowed'
                        : 'border-[#D4AE58]/75 hover:border-[#F8DD94] shadow-[0_12px_26px_rgba(0,0,0,0.42),inset_0_2px_0_rgba(255,255,255,0.95)] cursor-pointer'
                }`}
              >
                <SuitIconSvg
                  suit={suit}
                  className={
                    compact
                      ? 'w-11 h-11 sm:w-14 sm:h-14 drop-shadow-[0_3px_6px_rgba(0,0,0,0.16)]'
                      : 'w-[50px] h-[50px] sm:w-[64px] sm:h-[64px] drop-shadow-[0_3px_6px_rgba(0,0,0,0.16)]'
                  }
                />
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};
