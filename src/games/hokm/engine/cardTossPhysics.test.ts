import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCardVisualTransform,
  createCardTossSimulation,
  stepCardTossSimulation,
} from './cardTossPhysics';
import { pickRandomSeat } from './turns';
import { BASE_UNIVERSAL_ITEMS } from '../../../platform/items/catalogData';
import {
  PROFILE_AVATAR_OPTIONS,
  normalizeAvatarCode,
} from '../../../platform/utils/profileMetrics';
import { validateAvatarCode } from '../../../../cloudflare/src/lib/auth/validation';
import { sanitizeAvatarCode } from '../online/protocol';

describe('cardTossPhysics — 2.5D rigid-body card toss engine', () => {
  it('spawns cards at each seat edge with airborne height and deterministic trajectories', () => {
    const simA = createCardTossSimulation({
      seatCounts: { south: 5, east: 4, north: 5, west: 4 },
      width: 960,
      height: 640,
      seed: 4242,
    });
    const simB = createCardTossSimulation({
      seatCounts: { south: 5, east: 4, north: 5, west: 4 },
      width: 960,
      height: 640,
      seed: 4242,
    });

    assert.equal(simA.bodies.length, 18);
    assert.deepEqual(
      simA.bodies.map((b) => ({ x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy })),
      simB.bodies.map((b) => ({ x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy }))
    );

    for (const b of simA.bodies) {
      assert.ok(b.z > 20, 'Each card starts at hand height above the felt');
      assert.ok(Math.hypot(b.vx, b.vy) >= 400, 'Each card has realistic flick speed');
    }
  });

  it('applies gravity, registers felt bounces, and decelerates cards to zero velocity via felt friction', () => {
    const sim = createCardTossSimulation({
      seatCounts: { south: 4, east: 4, north: 4, west: 4 },
      width: 900,
      height: 600,
      seed: 9911,
      gatherStartMs: 2500,
    });

    let totalBounces = 0;
    for (let step = 0; step < 120; step++) {
      totalBounces += stepCardTossSimulation(sim, 16);
    }

    assert.ok(
      totalBounces >= sim.bodies.length,
      `Expected every tossed card to touch/bounce on the felt (got ${totalBounces})`
    );

    const settledCount = sim.bodies.filter((b) => b.phase === 'settled').length;
    assert.equal(
      settledCount,
      sim.bodies.length,
      'All cards must naturally decelerate to a complete rest on the felt before gather'
    );

    for (const b of sim.bodies) {
      assert.equal(b.z, 0);
      assert.equal(b.vx, 0);
      assert.equal(b.vy, 0);
      assert.equal(b.omega, 0);
    }
  });

  it('produces larger offset/blur shadows while airborne and tightens shadow cleanly on the felt', () => {
    const sim = createCardTossSimulation({
      seatCounts: { south: 2, east: 0, north: 0, west: 0 },
      width: 800,
      height: 550,
      seed: 77,
    });

    stepCardTossSimulation(sim, 16);
    const airborneTransform = computeCardVisualTransform(sim.bodies[0]);
    assert.ok(airborneTransform.scale > 1.05);
    assert.ok(airborneTransform.shadowBlur > 10);

    for (let i = 0; i < 95; i++) {
      stepCardTossSimulation(sim, 16);
    }
    const settledTransform = computeCardVisualTransform(sim.bodies[0]);
    assert.equal(settledTransform.scale, 1);
    assert.ok(settledTransform.shadowBlur < airborneTransform.shadowBlur);
    assert.ok(settledTransform.shadowY < airborneTransform.shadowY);
  });

  it('sweeps and stacks all cards neatly at the table center during gather phase', () => {
    const sim = createCardTossSimulation({
      seatCounts: { south: 4, east: 3, north: 4, west: 3 },
      width: 960,
      height: 620,
      seed: 555,
      gatherStartMs: 1400,
      gatherDurationMs: 420,
    });

    for (let i = 0; i < 140; i++) {
      stepCardTossSimulation(sim, 16);
    }

    for (const b of sim.bodies) {
      assert.equal(b.phase, 'stacked');
      assert.ok(Math.abs(b.x) < 5, `Card x=${b.x} should be centered in stack`);
      assert.ok(Math.abs(b.y) < 12, `Card y=${b.y} should be centered in stack`);
      assert.equal(b.z, 0);
    }
  });

  it('starts fast off the thumb and strongly decelerates to a velvety slow finish', () => {
    const sim = createCardTossSimulation({
      seatCounts: { south: 3, east: 0, north: 0, west: 0 },
      width: 960,
      height: 640,
      seed: 2026,
      gatherStartMs: 2500,
    });

    const card = sim.bodies[0];
    const initialSpeed = Math.hypot(card.vx, card.vy);
    assert.ok(
      initialSpeed >= 1000,
      `Expected explosive initial launch speed >= 1000 px/s, got ${initialSpeed.toFixed(1)}`
    );

    const earlySpeeds: number[] = [];
    const lateSpeeds: number[] = [];

    for (let step = 0; step < 50; step++) {
      stepCardTossSimulation(sim, 16);
      const t = sim.elapsedMs - card.releaseDelayMs;
      const spd = Math.hypot(card.vx, card.vy);
      if (t >= 16 && t <= 112) {
        earlySpeeds.push(spd);
      } else if (t >= 320 && t <= 520) {
        lateSpeeds.push(spd);
      }
    }

    const avgEarly = earlySpeeds.reduce((a, b) => a + b, 0) / earlySpeeds.length;
    const avgLate = lateSpeeds.reduce((a, b) => a + b, 0) / lateSpeeds.length;

    assert.ok(
      avgEarly > avgLate * 3,
      `Expected fast-to-slow curve (early=${avgEarly.toFixed(1)} px/s vs late=${avgLate.toFixed(1)} px/s)`
    );
  });
});

describe('Hokm & Eyvan platform upgrades — Hakem randomization, Unique Persian tables, Animated banners & 20 NFT avatars', () => {
  it('pickRandomSeat selects all 4 seats uniformly across [0, 1) RNG range', () => {
    assert.equal(pickRandomSeat(() => 0.0), 'south');
    assert.equal(pickRandomSeat(() => 0.25), 'east');
    assert.equal(pickRandomSeat(() => 0.5), 'north');
    assert.equal(pickRandomSeat(() => 0.75), 'west');
    assert.equal(pickRandomSeat(() => 0.9999), 'west');
  });

  it('registers all distinct Persian & Ancient tables as owner_only table themes in the universal catalog', () => {
    const expectedIds = [
      'tt-persepolis',
      'tt-neyshabur-dome',
      'tt-sassanid',
      'tt-persian-carpet',
      'tt-khatam-shiraz',
      'tt-fin-garden',
    ];
    for (const id of expectedIds) {
      const item = BASE_UNIVERSAL_ITEMS.find((entry) => entry.id === id);
      assert.ok(item, `Expected Persian table ${id} in BASE_UNIVERSAL_ITEMS`);
      assert.equal(item.slot, 'table_skin');
      assert.equal(item.section, 'table_themes');
      assert.equal(item.visibilityScope, 'owner_only');
      assert.ok(
        item.visualMeta?.tableSkinImageKey,
        `Expected visualMeta.tableSkinImageKey on ${id}`
      );
    }
  });

  it('registers all 4 seamless animated Iranian profile banners in the universal catalog', () => {
    const expectedBanners = [
      { id: 'af-banner-persepolis-storm', code: 'persepolis_storm' },
      { id: 'af-banner-isfahan-night', code: 'isfahan_night' },
      { id: 'af-banner-damavand-snow', code: 'damavand_snow' },
      { id: 'af-banner-shiraz-petals', code: 'shiraz_petals' },
    ];
    for (const expected of expectedBanners) {
      const item = BASE_UNIVERSAL_ITEMS.find((entry) => entry.id === expected.id);
      assert.ok(item, `Expected animated banner ${expected.id} in BASE_UNIVERSAL_ITEMS`);
      assert.equal(item.kind, 'banner');
      assert.equal(item.slot, 'banner');
      assert.equal(item.visibilityScope, 'public_profile');
      assert.equal(item.visualMeta?.bannerCode, expected.code);
    }
  });

  it('exposes ONLY the 20 Iranian NFT avatars in pickers and validates all 20 across UI, protocol, and Cloudflare backend', () => {
    const nftAvatars = [
      'nft_rostam',
      'nft_queen',
      'nft_prince',
      'nft_falconer',
      'nft_lion',
      'nft_cheetah',
      'nft_simurgh',
      'nft_guardian',
      'nft_tehran',
      'nft_poet',
      'nft_darvish',
      'nft_qajar',
      'nft_cyrus',
      'nft_anahita',
      'nft_kaveh',
      'nft_hafez',
      'nft_parthian',
      'nft_homa',
      'nft_shirin',
      'nft_pahlavan',
    ];

    assert.equal(PROFILE_AVATAR_OPTIONS.length, 20);
    const optionCodes = new Set<string>(PROFILE_AVATAR_OPTIONS.map((o) => o.code));
    for (const oldLegacy of ['portrait', 'shamsa', 'turquoise', 'jade', 'lapis']) {
      assert.equal(
        optionCodes.has(oldLegacy),
        false,
        `Legacy avatar ${oldLegacy} must be removed from UI picker options`
      );
      assert.ok(
        normalizeAvatarCode(oldLegacy).startsWith('nft_'),
        `Legacy avatar ${oldLegacy} should silently map to an Iranian NFT avatar`
      );
    }

    for (const code of nftAvatars) {
      assert.ok(optionCodes.has(code), `Missing ${code} in PROFILE_AVATAR_OPTIONS`);
      assert.equal(normalizeAvatarCode(code), code);
      assert.equal(sanitizeAvatarCode(code), code);
      const serverValidation = validateAvatarCode(code);
      assert.equal(serverValidation.ok, true, `Cloudflare validation rejected ${code}`);
    }
  });
});


