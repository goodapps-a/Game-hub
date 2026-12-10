import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { BASE_UNIVERSAL_ITEMS } from './catalogData';
import { getPlayWithFriendsEligibility } from '../components/gameHub/playWithFriendsRules';
import { detectActiveTrumpCutPlay } from '../../games/hokm/engine/trumpCutDetection';

describe('Shop artwork quality & catalog regression guards', () => {
  it('removes af-turquoise-star and maps every non-deck, non-card-back catalog item to real raster artwork', () => {
    assert.equal(
      BASE_UNIVERSAL_ITEMS.some((i) => i.id === 'af-turquoise-star'),
      false
    );

    const itemCatalogSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/platform/items/itemCatalog.ts'),
      'utf8'
    );

    const missingOverrides = BASE_UNIVERSAL_ITEMS.filter((item) => {
      if (item.kind === 'card_deck' || item.kind === 'card_back') return false;
      return !itemCatalogSource.includes(`'${item.id}':`);
    });

    assert.deepEqual(
      missingOverrides.map((i) => i.id),
      []
    );
  });
});

describe('PlayWithFriendsModal game-player eligibility rules', () => {
  it('activates only groups for 4-player Hokm and disables individual 1-on-1 friends', () => {
    const hokmRule = getPlayWithFriendsEligibility('hokm');
    assert.equal(hokmRule.requiredPlayers, 4);
    assert.equal(hokmRule.groupsEnabled, true);
    assert.equal(hokmRule.individualFriendsEnabled, false);
    assert.ok(hokmRule.individualDisabledReason?.includes('۴ نفره'));
  });

  it('allows both groups and individual friends for 2-player games', () => {
    const chessRule = getPlayWithFriendsEligibility('chess');
    assert.equal(chessRule.requiredPlayers, 2);
    assert.equal(chessRule.groupsEnabled, true);
    assert.equal(chessRule.individualFriendsEnabled, true);
    assert.equal(chessRule.individualDisabledReason, null);
  });
});

describe('Synchronous trump-cut detection (zero 1-frame snap)', () => {
  it('detects a trump cut synchronously when a non-lead trump card is played', () => {
    const cut = detectActiveTrumpCutPlay(
      [
        { seat: 'east', card: { id: 'c1', suit: 'hearts', rank: 'A', power: 14 } },
        { seat: 'south', card: { id: 'c2', suit: 'spades', rank: 'K', power: 13 } },
      ],
      'spades'
    );
    assert.deepEqual(cut, { id: 'c2', suit: 'spades', seat: 'south' });
  });

  it('returns null when lead suit is already trump or latest card is not trump', () => {
    assert.equal(
      detectActiveTrumpCutPlay(
        [
          { seat: 'east', card: { id: 'c1', suit: 'spades', rank: 'A', power: 14 } },
          { seat: 'south', card: { id: 'c2', suit: 'spades', rank: 'K', power: 13 } },
        ],
        'spades'
      ),
      null
    );

    assert.equal(
      detectActiveTrumpCutPlay(
        [
          { seat: 'east', card: { id: 'c1', suit: 'hearts', rank: 'A', power: 14 } },
          { seat: 'south', card: { id: 'c2', suit: 'hearts', rank: 'Q', power: 12 } },
        ],
        'spades'
      ),
      null
    );
  });
});
