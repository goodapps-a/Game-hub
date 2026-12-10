import type { HokmState, Seat, Suit } from './types';

export interface ActiveTrumpCutBurst {
  id: string;
  suit: Suit;
  seat: Seat;
}

/**
 * Synchronously detects if the latest card in `currentTrick` is a trump cut ("بریدن").
 * Evaluating synchronously during render guarantees zero 1-frame animation snap when the cut card mounts.
 */
export function detectActiveTrumpCutPlay(
  currentTrick: HokmState['currentTrick'],
  trumpSuit: Suit | null
): ActiveTrumpCutBurst | null {
  if (!trumpSuit || currentTrick.length < 2) return null;
  const leadSuit = currentTrick[0].card.suit;
  if (leadSuit === trumpSuit) return null;
  const latestPlay = currentTrick[currentTrick.length - 1];
  if (latestPlay.card.suit !== trumpSuit) return null;
  return {
    id: latestPlay.card.id,
    suit: trumpSuit,
    seat: latestPlay.seat,
  };
}
