import React, { useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { Card, HandOutcome, Seat, TeamId } from '../engine/types';
import {
  computeCardVisualTransform,
  createCardTossSimulation,
  stepCardTossSimulation,
} from '../engine/cardTossPhysics';
import { toPersianDigits } from '../../../platform/theme/tokens';
import { PlayingCard } from './PlayingCard';
import { hokmSound } from '../audio/soundEffects';

interface HandResetTableAnimationProps {
  outcome: HandOutcome;
  remainingHands: Record<Seat, readonly Card[]>;
  seatDeckMap: Record<Seat, string>;
  seatCardBackMap: Record<Seat, string | undefined>;
  targetScoreRect: { x: number; y: number } | null;
  reducedMotion: boolean;
  onScoreLanded?: (winnerTeam: TeamId) => void;
}

function buildQuadraticBezierSamples(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  steps = 10
): { xs: number[]; ys: number[] } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const rawT = i / steps;
    const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
    const inv = 1 - t;
    xs.push(inv * inv * x0 + 2 * inv * t * cx + t * t * x1);
    ys.push(inv * inv * y0 + 2 * inv * t * cy + t * t * y1);
  }
  return { xs, ys };
}

export const HandResetTableAnimation: React.FC<HandResetTableAnimationProps> = ({
  outcome,
  remainingHands,
  seatDeckMap,
  seatCardBackMap,
  targetScoreRect,
  reducedMotion,
  onScoreLanded,
}) => {
  const isMyWin = outcome.winningTeam === 'myTeam';
  const cardElRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Deterministic 2.5D rigid-body physics configuration for all 4 seats
  const simBundle = useMemo(() => {
    const width = typeof window !== 'undefined' ? window.innerWidth : 960;
    const height = typeof window !== 'undefined' ? window.innerHeight : 640;
    const seatCounts: Record<Seat, number> = {
      south: Math.max(remainingHands.south?.length ?? 0, 3),
      east: Math.max(remainingHands.east?.length ?? 0, 3),
      north: Math.max(remainingHands.north?.length ?? 0, 3),
      west: Math.max(remainingHands.west?.length ?? 0, 3),
    };
    const seed =
      (outcome.finalTricks.myTeam + 1) * 9973 +
      (outcome.finalTricks.opponentTeam + 1) * 4391 +
      outcome.pointsAwarded * 313;

    const sim = createCardTossSimulation({
      seatCounts,
      width,
      height,
      seed,
      gatherStartMs: reducedMotion ? 260 : 1960,
      gatherDurationMs: reducedMotion ? 160 : 520,
    });

    // Attach real unplayed Card faces per seat so players see remaining hands tossed face-up!
    const perSeatIdx: Record<Seat, number> = {
      south: 0,
      east: 0,
      north: 0,
      west: 0,
    };
    const visualCards = sim.bodies.map((body) => {
      const idxInSeat = perSeatIdx[body.seat];
      perSeatIdx[body.seat] = idxInSeat + 1;
      const realCard = remainingHands[body.seat]?.[idxInSeat];
      return {
        bodyId: body.id,
        seat: body.seat,
        card: realCard,
        faceDown: !realCard,
        zOrder: body.zOrder,
      };
    });

    return { sim, visualCards };
  }, [
    outcome.finalTricks.myTeam,
    outcome.finalTricks.opponentTeam,
    outcome.pointsAwarded,
    reducedMotion,
    remainingHands,
  ]);

  useEffect(() => {
    const { sim } = simBundle;
    hokmSound.playCardScatter();

    let gatherSoundPlayed = false;
    let shuffleSoundPlayed = false;
    let lastSlapAt = 0;

    const tScoreLand = window.setTimeout(() => {
      hokmSound.playScoreOrbLand(isMyWin);
      onScoreLanded?.(outcome.winningTeam);
    }, reducedMotion ? 160 : 1240);

    const applyDomTransforms = () => {
      const riffleStartMs = sim.gatherStartMs + sim.gatherDurationMs + 130;
      const inRiffle = !reducedMotion && sim.elapsedMs >= riffleStartMs;
      const riffleProgress = inRiffle
        ? Math.min(1, (sim.elapsedMs - riffleStartMs) / 560)
        : 0;

      for (let i = 0; i < sim.bodies.length; i++) {
        const el = cardElRefs.current[i];
        if (!el) continue;
        const body = sim.bodies[i];
        const v = computeCardVisualTransform(body);

        let rx = v.x;
        let ry = v.y;
        let rAngle = v.angle;
        let rScale = v.scale;

        if (inRiffle) {
          // Subtle tactile riffle split & re-stack at center after physical gather
          const side = i % 2 === 0 ? -1 : 1;
          const wave = Math.sin(riffleProgress * Math.PI * 2);
          rx += side * wave * 28 * (1 - riffleProgress * 0.45);
          ry -= Math.abs(wave) * 4;
          rAngle += side * wave * 6.5;
          rScale = 0.96 + Math.abs(wave) * 0.03;
        }

        el.style.opacity = String(v.opacity);
        el.style.transform = `translate3d(calc(-50% + ${rx.toFixed(1)}px), calc(-50% + ${ry.toFixed(1)}px), 0) scale(${rScale.toFixed(3)}) rotate(${rAngle.toFixed(1)}deg) rotateX(${v.tiltX.toFixed(1)}deg) rotateY(${v.tiltY.toFixed(1)}deg)`;
        el.style.filter = `drop-shadow(${v.shadowX.toFixed(1)}px ${v.shadowY.toFixed(1)}px ${v.shadowBlur.toFixed(1)}px rgba(0, 0, 0, ${v.shadowAlpha.toFixed(2)}))`;
      }
    };

    if (reducedMotion) {
      // Snap straight to settled scatter then quick stack cleanly
      for (let i = 0; i < 60; i++) stepCardTossSimulation(sim, 20);
      applyDomTransforms();
      const tEnd = window.setTimeout(() => {
        for (let i = 0; i < 40; i++) stepCardTossSimulation(sim, 25);
        applyDomTransforms();
      }, 280);
      return () => {
        window.clearTimeout(tScoreLand);
        window.clearTimeout(tEnd);
      };
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dtMs = Math.min(40, Math.max(4, now - lastTs));
      lastTs = now;

      const newBounces = stepCardTossSimulation(sim, dtMs);
      if (newBounces > 0 && now - lastSlapAt > 78) {
        lastSlapAt = now;
        hokmSound.playDealTick();
      }

      if (!gatherSoundPlayed && sim.elapsedMs >= sim.gatherStartMs) {
        gatherSoundPlayed = true;
        hokmSound.playTrickGather();
      }

      const riffleStartMs = sim.gatherStartMs + sim.gatherDurationMs + 130;
      if (!shuffleSoundPlayed && sim.elapsedMs >= riffleStartMs) {
        shuffleSoundPlayed = true;
        hokmSound.playShuffle();
      }

      applyDomTransforms();

      if (sim.elapsedMs < riffleStartMs + 640) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    applyDomTransforms();
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(tScoreLand);
    };
  }, [isMyWin, onScoreLanded, outcome.winningTeam, reducedMotion, simBundle]);

  // Smooth quadratic Bézier trajectory from table center to the winning team's match score box
  const centerX = typeof window !== 'undefined' ? window.innerWidth / 2 : 0;
  const centerY = typeof window !== 'undefined' ? window.innerHeight * 0.48 : 0;
  const scoreDx = targetScoreRect
    ? targetScoreRect.x - centerX
    : isMyWin
      ? 92
      : -92;
  const scoreDy = targetScoreRect
    ? targetScoreRect.y - centerY
    : -Math.min(280, centerY * 0.85);

  const badgeArc = useMemo(
    () =>
      buildQuadraticBezierSamples(
        0,
        0,
        scoreDx * 0.35 + (isMyWin ? 28 : -28),
        scoreDy * 0.46 - 32,
        scoreDx,
        scoreDy,
        10
      ),
    [isMyWin, scoreDx, scoreDy]
  );

  const pointsText = `+${toPersianDigits(outcome.pointsAwarded)}`;

  return (
    <div
      data-testid="hand-reset-table-animation"
      className="fixed inset-0 z-[44] pointer-events-none flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      {/* Real 2.5D Rigid-Body Physics Tossed Cards (60fps ref-driven, zero React churn) */}
      <div className="relative w-0 h-0" style={{ perspective: 980 }}>
        {simBundle.visualCards.map((c, idx) => (
          <div
            key={`phys-card-${c.bodyId}`}
            ref={(el) => {
              cardElRefs.current[idx] = el;
            }}
            className="absolute left-0 top-0 will-change-transform"
            style={{
              zIndex: c.zOrder,
              opacity: 0,
              transformStyle: 'preserve-3d',
            }}
          >
            <PlayingCard
              card={c.faceDown ? undefined : c.card}
              faceDown={c.faceDown}
              size="sm"
              deckId={seatDeckMap[c.seat]}
              cardBackId={seatCardBackMap[c.seat]}
            />
          </div>
        ))}
      </div>

      {/* Glowing flying match score badge (+1 / +2 / +3) rising smoothly above the scattered cards into scoreboard */}
      <motion.div
        data-testid="flying-match-score-badge"
        initial={{
          x: 0,
          y: 0,
          scale: 0.45,
          opacity: 0,
        }}
        animate={{
          x: badgeArc.xs,
          y: badgeArc.ys,
          scale: [0.45, 1.48, 1.34, 1.16, 0.96, 0.74, 0.54, 0.4, 0.28, 0.2, 0.15],
          opacity: [0, 1, 1, 1, 1, 1, 1, 0.94, 0.76, 0.35, 0],
        }}
        transition={{
          delay: reducedMotion ? 0 : 0.38,
          duration: reducedMotion ? 0.24 : 0.92,
          ease: 'linear',
        }}
        className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 z-[55]"
      >
        <div
          className={`px-4 py-2 rounded-full border-2 font-black text-2xl sm:text-3xl tabular-nums shadow-2xl ${
            isMyWin
              ? 'bg-gradient-to-b from-[#FEF08A] via-[#F3D179] to-[#D97706] border-[#FFFBEB] text-[#0A1815] shadow-[0_0_38px_rgba(243,209,121,0.95)]'
              : 'bg-gradient-to-b from-[#FCA5A5] via-[#EF4444] to-[#991B1B] border-[#FEE2E2] text-white shadow-[0_0_38px_rgba(239,68,68,0.9)]'
          }`}
        >
          {pointsText}
        </div>
      </motion.div>
    </div>
  );
};
