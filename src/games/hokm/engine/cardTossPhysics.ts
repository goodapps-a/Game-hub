import { Seat } from './types';

export type CardTossPhase = 'waiting' | 'airborne' | 'sliding' | 'settled' | 'gathering' | 'stacked';

export interface RigidCardBody {
  readonly id: number;
  readonly seat: Seat;
  /** Release time offset (ms) from simulation start */
  readonly releaseDelayMs: number;
  /** Deck stack z-order */
  readonly zOrder: number;
  /** Current position relative to table center (px) */
  x: number;
  y: number;
  /** Height above felt surface (px, >= 0) */
  z: number;
  /** Linear velocities (px/s) */
  vx: number;
  vy: number;
  vz: number;
  /** In-plane yaw angle (deg) and angular velocity (deg/s) */
  angle: number;
  omega: number;
  /** Dynamic 3D pitch & roll tilt (deg) caused by air flow and wrist flick */
  tiltX: number;
  tiltY: number;
  /** Opacity fade-in on release */
  opacity: number;
  /** Number of felt bounces registered */
  bounces: number;
  /** Current physical phase */
  phase: CardTossPhase;
  /** Snapshot of resting position when gather starts */
  gatherStartX: number;
  gatherStartY: number;
  gatherStartAngle: number;
  /** Individual gather stagger (ms) */
  readonly gatherDelayMs: number;
  /** Curved hand-scoop lateral bend (px) during gather */
  readonly gatherArcSign: number;
  /** Final neat stacked deck offsets */
  readonly stackX: number;
  readonly stackY: number;
  readonly stackAngle: number;
}

export interface CardTossSimulationConfig {
  readonly seatCounts: Record<Seat, number>;
  readonly width: number;
  readonly height: number;
  readonly seed?: number;
  /** When gather sweep begins (ms from start). Default 1580ms */
  readonly gatherStartMs?: number;
  /** Duration of individual card gather sweep (ms). Default 460ms */
  readonly gatherDurationMs?: number;
}

export interface CardTossSimulation {
  readonly bodies: RigidCardBody[];
  readonly gatherStartMs: number;
  readonly gatherDurationMs: number;
  elapsedMs: number;
  bouncesOccurred: number;
}

export interface CardVisualTransform {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly angle: number;
  readonly tiltX: number;
  readonly tiltY: number;
  readonly opacity: number;
  readonly shadowX: number;
  readonly shadowY: number;
  readonly shadowBlur: number;
  readonly shadowAlpha: number;
}

const GRAVITY_PX_S2 = 1920;
const AIR_DRAG_PER_S = 3.35;
const FELT_VISCOUS_DRAG_PER_S = 5.4;
const FELT_LINEAR_DECEL_PX_S2 = 540;
const FELT_ANGULAR_DECEL_DEG_S2 = 1150;
const FELT_RESTITUTION = 0.19;
const IMPACT_HORIZONTAL_DAMP = 0.72;
const STOP_SPEED_EPS = 7;
const STOP_OMEGA_EPS = 6;
const STOP_VZ_EPS = 48;

function createSeededRng(seed: number): () => number {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getSeatOrigin(
  seat: Seat,
  width: number,
  height: number
): { x: number; y: number; aimAngleRad: number } {
  const rx = Math.min(width * 0.42, 340);
  const ry = Math.min(height * 0.41, 270);
  switch (seat) {
    case 'south':
      return { x: 0, y: ry, aimAngleRad: -Math.PI / 2 };
    case 'north':
      return { x: 0, y: -ry, aimAngleRad: Math.PI / 2 };
    case 'east':
      return { x: rx, y: 0, aimAngleRad: Math.PI };
    case 'west':
      return { x: -rx, y: 0, aimAngleRad: 0 };
  }
}

/**
 * Creates a deterministic 2.5D rigid-body card toss simulation representing all
 * remaining cards physically flicked from the four players' hands onto the felt.
 * Velocity curve is tuned for an unmistakable fast initial wrist flick that
 * smoothly decelerates (exponential air + viscous felt drag) to a gentle finish.
 */
export function createCardTossSimulation(
  config: CardTossSimulationConfig
): CardTossSimulation {
  const rng = createSeededRng(config.seed ?? 13970421);
  const seats: Seat[] = ['south', 'east', 'north', 'west'];
  const bodies: RigidCardBody[] = [];

  // Seat base throw offsets so all 4 hands naturally flick within a quick 170ms burst
  const seatPhaseOffsetMs: Record<Seat, number> = {
    south: 0,
    east: 52,
    north: 102,
    west: 148,
  };

  let nextId = 0;
  const maxVisualCardsPerSeat = 8;

  for (const seat of seats) {
    const rawCount = Math.max(0, Math.floor(config.seatCounts[seat] ?? 0));
    const count = Math.min(maxVisualCardsPerSeat, rawCount);
    const origin = getSeatOrigin(seat, config.width, config.height);

    for (let i = 0; i < count; i++) {
      const fanNorm = count > 1 ? i / (count - 1) - 0.5 : 0;
      const perpAngle = origin.aimAngleRad + Math.PI / 2;
      const startSpread = fanNorm * 58 + (rng() - 0.5) * 14;
      const startX = origin.x + Math.cos(perpAngle) * startSpread;
      const startY = origin.y + Math.sin(perpAngle) * startSpread;

      // Target scatter radius near table center — organic pile, not a robotic ring
      const distanceToCenter = Math.hypot(startX, startY);
      const targetOffsetRadius =
        10 + rng() * Math.min(config.width, config.height) * 0.115;
      const targetOffsetAngle = rng() * Math.PI * 2;
      const targetX = Math.cos(targetOffsetAngle) * targetOffsetRadius;
      const targetY = Math.sin(targetOffsetAngle) * targetOffsetRadius;

      const dx = targetX - startX;
      const dy = targetY - startY;
      const totalDist = Math.max(60, Math.hypot(dx, dy));
      const aimRad = Math.atan2(dy, dx) + (rng() - 0.5) * 0.14;

      // Fast explosive wrist flick speed calibrated against strong exponential air+felt braking
      // Effective travel distance per px/s of launch speed is ~0.215s
      const speed = Math.min(
        1980,
        Math.max(1060, (totalDist / 0.215) * (0.94 + rng() * 0.18))
      );
      const vx = Math.cos(aimRad) * speed;
      const vy = Math.sin(aimRad) * speed;

      // Crisp low-arc hand flick so cards touch felt quickly and glide-decelerate visibly
      const startZ = 28 + rng() * 26 + (distanceToCenter > 220 ? 10 : 0);
      const vz = 82 + rng() * 115;

      // Lively initial thumb spin that slows naturally as card glides on velvet
      const spinDir = rng() < 0.5 ? -1 : 1;
      const omega = spinDir * (380 + rng() * 520);
      const initialAngle = (aimRad * 180) / Math.PI + 90 + (rng() - 0.5) * 32;

      const releaseDelayMs =
        seatPhaseOffsetMs[seat] + i * (32 + Math.floor(rng() * 18));

      bodies.push({
        id: nextId,
        seat,
        releaseDelayMs,
        zOrder: nextId + 1,
        x: startX,
        y: startY,
        z: startZ,
        vx,
        vy,
        vz,
        angle: initialAngle,
        omega,
        tiltX: (rng() - 0.5) * 36,
        tiltY: (rng() - 0.5) * 44,
        opacity: 0,
        bounces: 0,
        phase: 'waiting',
        gatherStartX: 0,
        gatherStartY: 0,
        gatherStartAngle: 0,
        gatherDelayMs: Math.floor(rng() * 110),
        gatherArcSign: rng() < 0.5 ? -1 : 1,
        stackX: (nextId % 4) * 0.45 - 0.7,
        stackY: -Math.min(nextId, 16) * 0.45,
        stackAngle: (rng() - 0.5) * 3.2,
      });
      nextId += 1;
    }
  }

  // Fallback deck throw if seatCounts were somehow empty
  if (bodies.length === 0) {
    return createCardTossSimulation({
      ...config,
      seatCounts: { south: 5, east: 5, north: 5, west: 5 },
    });
  }

  return {
    bodies,
    gatherStartMs: config.gatherStartMs ?? 1580,
    gatherDurationMs: config.gatherDurationMs ?? 470,
    elapsedMs: 0,
    bouncesOccurred: 0,
  };
}

function easeOutCubic(t: number): number {
  const c = 1 - Math.max(0, Math.min(1, t));
  return 1 - c * c * c;
}

/**
 * Advances the rigid-body card toss simulation by `dtMs` milliseconds.
 * Returns the number of newly occurred felt bounces in this step (useful for sound cues).
 */
export function stepCardTossSimulation(
  sim: CardTossSimulation,
  dtMs: number
): number {
  const clampedDtMs = Math.max(0, Math.min(dtMs, 50));
  const dt = clampedDtMs / 1000;
  sim.elapsedMs += clampedDtMs;

  let newBounces = 0;
  const inGatherWindow = sim.elapsedMs >= sim.gatherStartMs;

  for (const b of sim.bodies) {
    if (sim.elapsedMs < b.releaseDelayMs) {
      b.phase = 'waiting';
      b.opacity = 0;
      continue;
    }

    if (b.phase === 'waiting') {
      b.phase = 'airborne';
      b.opacity = 1;
    }

    if (inGatherWindow) {
      if (b.phase !== 'gathering' && b.phase !== 'stacked') {
        b.phase = 'gathering';
        b.gatherStartX = b.x;
        b.gatherStartY = b.y;
        b.gatherStartAngle = b.angle;
        b.vx = 0;
        b.vy = 0;
        b.vz = 0;
        b.omega = 0;
        b.z = 0;
      }

      const gatherLocalMs = sim.elapsedMs - sim.gatherStartMs - b.gatherDelayMs;
      if (gatherLocalMs <= 0) {
        continue;
      }

      const rawT = Math.min(1, gatherLocalMs / sim.gatherDurationMs);
      const t = easeOutCubic(rawT);

      // Subtle curved scoop trajectory like a dealer's hand sweeping cards inward
      const arcLift = Math.sin(rawT * Math.PI);
      const dx = b.stackX - b.gatherStartX;
      const dy = b.stackY - b.gatherStartY;
      const perpX = -dy * 0.16 * b.gatherArcSign;
      const perpY = dx * 0.16 * b.gatherArcSign;

      b.x = b.gatherStartX + dx * t + perpX * arcLift;
      b.y = b.gatherStartY + dy * t + perpY * arcLift;
      b.z = arcLift * 14;
      b.angle = b.gatherStartAngle + (b.stackAngle - b.gatherStartAngle) * t;
      b.tiltX = b.tiltX * (1 - t);
      b.tiltY = b.tiltY * (1 - t);
      b.opacity = 1;

      if (rawT >= 1) {
        b.phase = 'stacked';
        b.x = b.stackX;
        b.y = b.stackY;
        b.z = 0;
        b.angle = b.stackAngle;
        b.tiltX = 0;
        b.tiltY = 0;
      }
      continue;
    }

    // Active toss physics (airborne + felt bounce + sliding friction)
    if (b.phase === 'settled') {
      continue;
    }

    const timeSinceRelease = sim.elapsedMs - b.releaseDelayMs;
    b.opacity = Math.min(1, timeSinceRelease / 45);

    if (b.z > 0 || b.vz > 0) {
      b.phase = 'airborne';
      // Aerodynamic drag while flying
      const drag = Math.exp(-AIR_DRAG_PER_S * dt);
      b.vx *= drag;
      b.vy *= drag;
      b.vz -= GRAVITY_PX_S2 * dt;

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.angle += b.omega * dt;

      // Subtle aerodynamic flutter while airborne
      const speed = Math.hypot(b.vx, b.vy);
      const flutter = Math.min(1, speed / 900);
      b.tiltX += (Math.sin(timeSinceRelease * 0.022 + b.id) * 26 * flutter - b.tiltX) * Math.min(1, dt * 8);
      b.tiltY += (Math.cos(timeSinceRelease * 0.019 + b.id * 1.3) * 30 * flutter - b.tiltY) * Math.min(1, dt * 8);

      // Felt collision & bounce
      if (b.z <= 0) {
        b.z = 0;
        if (Math.abs(b.vz) > STOP_VZ_EPS) {
          b.vz = -b.vz * FELT_RESTITUTION;
          b.vx *= IMPACT_HORIZONTAL_DAMP;
          b.vy *= IMPACT_HORIZONTAL_DAMP;
          b.omega *= 0.82;
          b.tiltX *= 0.45;
          b.tiltY *= 0.45;
          b.bounces += 1;
          sim.bouncesOccurred += 1;
          newBounces += 1;
        } else {
          b.vz = 0;
          b.phase = 'sliding';
          if (b.bounces === 0) {
            b.bounces = 1;
            sim.bouncesOccurred += 1;
            newBounces += 1;
          }
        }
      }
    } else {
      // Sliding across velvet felt: exponential viscous braking + soft Coulomb friction
      // produces a super natural fast-to-slow deceleration curve
      b.phase = 'sliding';
      b.z = 0;
      b.vz = 0;

      const viscousDamp = Math.exp(-FELT_VISCOUS_DRAG_PER_S * dt);
      b.vx *= viscousDamp;
      b.vy *= viscousDamp;

      const speed = Math.hypot(b.vx, b.vy);
      if (speed > STOP_SPEED_EPS) {
        const nextSpeed = Math.max(0, speed - FELT_LINEAR_DECEL_PX_S2 * dt);
        if (nextSpeed === 0) {
          b.vx = 0;
          b.vy = 0;
        } else {
          const ratio = nextSpeed / speed;
          b.vx *= ratio;
          b.vy *= ratio;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        }
      } else {
        b.vx = 0;
        b.vy = 0;
      }

      const absOmega = Math.abs(b.omega);
      if (absOmega > STOP_OMEGA_EPS) {
        const dampedOmega = absOmega * Math.exp(-4.2 * dt);
        const nextOmega = Math.max(0, dampedOmega - FELT_ANGULAR_DECEL_DEG_S2 * dt);
        b.omega = nextOmega === 0 ? 0 : Math.sign(b.omega) * nextOmega;
        b.angle += b.omega * dt;
      } else {
        b.omega = 0;
      }

      // Flatten tilt rapidly once in contact with felt
      const flatten = Math.exp(-18 * dt);
      b.tiltX *= flatten;
      b.tiltY *= flatten;

      if (b.vx === 0 && b.vy === 0 && b.omega === 0) {
        b.vx = 0;
        b.vy = 0;
        b.omega = 0;
        b.tiltX = 0;
        b.tiltY = 0;
        b.phase = 'settled';
      }
    }
  }

  return newBounces;
}

/**
 * Computes GPU-friendly visual transform & altitude-coupled drop shadow metrics for a rigid card body.
 */
export function computeCardVisualTransform(
  body: RigidCardBody
): CardVisualTransform {
  const clampedZ = Math.max(0, body.z);
  const scale = 1 + clampedZ * 0.0024;
  const shadowX = 1.5 + clampedZ * 0.16;
  const shadowY = 2.5 + clampedZ * 0.24;
  const shadowBlur = 4 + clampedZ * 0.36;
  const shadowAlpha = Math.max(0.18, 0.46 - clampedZ * 0.003);

  return {
    x: body.x,
    y: body.y,
    scale,
    angle: body.angle,
    tiltX: body.tiltX,
    tiltY: body.tiltY,
    opacity: body.opacity,
    shadowX,
    shadowY,
    shadowBlur,
    shadowAlpha,
  };
}
