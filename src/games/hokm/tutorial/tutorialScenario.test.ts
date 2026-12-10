import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseTrumpSuit,
  collectCompletedTrick,
  createInitialMatchState,
  dealInitialFive,
  dealRemainingEight,
  playCard,
  startShufflingHand,
} from '../engine/gameEngine';
import {
  TUTORIAL_CARD_WRONG_STRIKE_2,
  TUTORIAL_CARD_WRONG_STRIKE_3,
  TUTORIAL_COACH_LINE_BY_ID,
  TUTORIAL_HAKEM_SEAT,
  TUTORIAL_INTRO_BEATS,
  TUTORIAL_PREFETCH_ORDER,
  TUTORIAL_SCRIPTED_TRICKS,
  TUTORIAL_TRUMP_PROMPT_BEATS,
  TUTORIAL_TRUMP_SUIT,
  TUTORIAL_TRUMP_WRONG_STRIKES,
  createTutorialDeterministicDeck,
} from './tutorialScenario';

test('tutorial intro, trump beats, and escalating 3-strike lines are all defined', () => {
  assert.equal(TUTORIAL_INTRO_BEATS.length, 6);
  for (const beat of TUTORIAL_INTRO_BEATS) {
    assert.ok(
      TUTORIAL_COACH_LINE_BY_ID.has(beat.lineId),
      `Missing intro beat line ${beat.lineId}`
    );
  }
  assert.ok(
    TUTORIAL_INTRO_BEATS.some((b) => b.crownMode === 'rotate'),
    'Intro should include rotating Hakem crown beat'
  );
  assert.ok(
    TUTORIAL_INTRO_BEATS.some((b) => b.crownSeat === 'east'),
    'Intro should highlight Sohrab (east) when explaining losing Hakem'
  );

  for (const lineId of TUTORIAL_TRUMP_PROMPT_BEATS) {
    assert.ok(
      TUTORIAL_COACH_LINE_BY_ID.has(lineId),
      `Missing trump prompt line ${lineId}`
    );
  }
  assert.equal(TUTORIAL_TRUMP_WRONG_STRIKES.length, 3);
  for (const lineId of TUTORIAL_TRUMP_WRONG_STRIKES) {
    assert.ok(
      TUTORIAL_COACH_LINE_BY_ID.has(lineId),
      `Missing wrong trump strike line ${lineId}`
    );
  }
  assert.ok(TUTORIAL_COACH_LINE_BY_ID.has(TUTORIAL_CARD_WRONG_STRIKE_2));
  assert.ok(TUTORIAL_COACH_LINE_BY_ID.has(TUTORIAL_CARD_WRONG_STRIKE_3));
});

test('deterministic Hokm tutorial plays cleanly through all 9 tricks to 7-2 victory', () => {
  const deck = createTutorialDeterministicDeck();
  assert.equal(deck.length, 52);

  let state = createInitialMatchState({
    initialHakem: TUTORIAL_HAKEM_SEAT,
    targetMatchScore: 1,
  });
  state = startShufflingHand(state, TUTORIAL_HAKEM_SEAT, Math.random, deck);
  state = dealInitialFive(state).state;

  // South's initial 5 cards must contain A, K, Q of Hearts
  const southInitIds = new Set(state.hands.south.map((c) => c.id));
  assert.ok(southInitIds.has('hearts-A'));
  assert.ok(southInitIds.has('hearts-K'));
  assert.ok(southInitIds.has('hearts-Q'));
  assert.ok(southInitIds.has('spades-A'));
  assert.ok(southInitIds.has('clubs-4'));

  state = chooseTrumpSuit(state, TUTORIAL_TRUMP_SUIT, TUTORIAL_HAKEM_SEAT);
  state = dealRemainingEight(state).state;

  assert.equal(state.phase, 'PLAYING_TRICK');
  assert.equal(state.hands.south.length, 13);
  assert.equal(state.hands.east.length, 13);
  assert.equal(state.hands.north.length, 13);
  assert.equal(state.hands.west.length, 13);

  for (const spec of TUTORIAL_SCRIPTED_TRICKS) {
    assert.ok(
      spec.promptLineIds.length >= 1,
      `Trick ${spec.trickIndex} must have at least 1 prompt beat`
    );
    for (const lineId of spec.promptLineIds) {
      assert.ok(
        TUTORIAL_COACH_LINE_BY_ID.has(lineId),
        `Missing prompt line ${lineId}`
      );
    }
    assert.ok(
      TUTORIAL_COACH_LINE_BY_ID.has(spec.wrongStrike1LineId),
      `Missing wrong-card strike 1 line ${spec.wrongStrike1LineId}`
    );
    if (spec.postTrickLineId) {
      assert.ok(
        TUTORIAL_COACH_LINE_BY_ID.has(spec.postTrickLineId),
        `Missing post-trick line ${spec.postTrickLineId}`
      );
    }

    assert.equal(
      state.currentTurn,
      spec.leadSeat,
      `Trick ${spec.trickIndex} lead mismatch`
    );

    for (let playIdx = 0; playIdx < 4; playIdx++) {
      const seat = state.currentTurn;
      const cardId = spec.playsBySeat[seat];
      assert.ok(cardId, `Missing card for seat ${seat} on trick ${spec.trickIndex}`);
      state = playCard(state, seat, cardId);
    }

    assert.equal(state.phase, 'TRICK_COMPLETE');
    assert.equal(
      state.lastCompletedTrick?.winnerSeat,
      spec.expectedWinnerSeat,
      `Trick ${spec.trickIndex} winner mismatch`
    );

    state = collectCompletedTrick(state);
  }

  assert.equal(state.phase, 'MATCH_COMPLETE');
  assert.equal(state.trickCounts.myTeam, 7);
  assert.equal(state.trickCounts.opponentTeam, 2);
  assert.equal(state.matchWinner, 'myTeam');

  for (const lineId of TUTORIAL_PREFETCH_ORDER) {
    assert.ok(
      TUTORIAL_COACH_LINE_BY_ID.has(lineId),
      `Missing prefetch line ${lineId}`
    );
  }
});
