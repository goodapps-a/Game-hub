import { Card, RANK_POWER, Rank, Seat, Suit } from '../engine/types';
import { assertDeckIntegrity } from '../engine/deck';

export type TutorialPointerMode = 'none' | 'tap-trump' | 'drag-card' | 'tap-card';

export interface CoachLineSpec {
  readonly lineId: string;
  /** Short, crisp Persian text displayed in the compact bubble (1–2 lines max on mobile) */
  readonly displayText: string;
  /** Natural colloquial Tehrani Persian text sent to Gemini 3.8 Flash TTS */
  readonly spokenText: string;
  /** Expressive tone cue for Gemini 3.8 Flash TTS */
  readonly styleCue: string;
  /** Concise topic label shown in the bubble header */
  readonly topicLabel?: string;
}

export interface IntroBeatSpec {
  readonly lineId: string;
  /** Either highlight a fixed seat with the Hakem crown, or rotate it smoothly across all 4 seats */
  readonly crownMode: 'fixed' | 'rotate';
  readonly crownSeat: Seat;
  /** Label shown on the primary Next arrow button */
  readonly nextLabel?: string;
}

export interface ScriptedTrickSpec {
  readonly trickIndex: number; // 0..8 (9 tricks total, ending 7-2 for myTeam)
  readonly leadSeat: Seat;
  /** Exact card played by each seat in this trick */
  readonly playsBySeat: Record<Seat, string>;
  /** Expected winner seat of this trick */
  readonly expectedWinnerSeat: Seat;
  /** Lesson badge shown neatly in bubble header */
  readonly lessonTitle: string;
  /** 1 or 2 short dialogue beats shown sequentially (with Prev/Next arrows!) on South's turn */
  readonly promptLineIds: readonly string[];
  /** Strike 1 (logical) wrong-card nudge line for this specific trick (Strikes 2 & 3 escalate!) */
  readonly wrongStrike1LineId: string;
  /** Pointer animation style for South's turn (shown on the final prompt beat) */
  readonly pointerMode: 'drag-card' | 'tap-card';
  /** Short action micro-hint shown when waiting for player's move */
  readonly actionHint: string;
  /** Optional short reaction line spoken right after this trick finishes */
  readonly postTrickLineId?: string;
}

function makeCard(suit: Suit, rank: Rank): Card {
  return {
    id: `${suit}-${rank}`,
    suit,
    rank,
    power: RANK_POWER[rank],
  };
}

/**
 * 100% Deterministic, mathematically verified 52-card deal for the Hokm Tutorial.
 *
 * Deal order starting from Hakem = 'south' (counter-clockwise: south -> east -> north -> west):
 * - Initial 5 cards each (indices 0..19):
 *   South receives: hearts-A, hearts-K, hearts-Q, spades-A, clubs-4
 * - Wave 1 (4 cards each, indices 20..35)
 * - Wave 2 (4 cards each, indices 36..51)
 */
const INITIAL_5: Record<Seat, readonly Card[]> = {
  south: [
    makeCard('hearts', 'A'),
    makeCard('hearts', 'K'),
    makeCard('hearts', 'Q'),
    makeCard('spades', 'A'),
    makeCard('clubs', '4'),
  ],
  east: [
    makeCard('hearts', '4'),
    makeCard('spades', '4'),
    makeCard('clubs', '3'),
    makeCard('diamonds', '3'),
    makeCard('spades', 'J'),
  ],
  north: [
    makeCard('hearts', '5'),
    makeCard('spades', '2'),
    makeCard('clubs', '5'),
    makeCard('diamonds', '6'),
    makeCard('spades', 'K'),
  ],
  west: [
    makeCard('hearts', '2'),
    makeCard('spades', '6'),
    makeCard('clubs', 'A'),
    makeCard('diamonds', 'A'),
    makeCard('clubs', 'K'),
  ],
};

const WAVE_1_4: Record<Seat, readonly Card[]> = {
  south: [
    makeCard('hearts', '8'),
    makeCard('hearts', '3'),
    makeCard('spades', '7'),
    makeCard('diamonds', 'K'),
  ],
  east: [
    makeCard('hearts', '7'),
    makeCard('clubs', '7'),
    makeCard('diamonds', '4'),
    makeCard('clubs', '2'),
  ],
  north: [
    makeCard('hearts', '6'),
    makeCard('clubs', '6'),
    makeCard('diamonds', 'Q'),
    makeCard('clubs', 'Q'),
  ],
  west: [
    makeCard('hearts', '9'),
    makeCard('spades', '5'),
    makeCard('diamonds', '8'),
    makeCard('clubs', '10'),
  ],
};

const WAVE_2_4: Record<Seat, readonly Card[]> = {
  south: [
    makeCard('diamonds', '7'),
    makeCard('diamonds', '5'),
    makeCard('diamonds', '2'),
    makeCard('spades', '3'),
  ],
  east: [
    makeCard('hearts', '10'),
    makeCard('spades', 'Q'),
    makeCard('spades', '9'),
    makeCard('clubs', 'J'),
  ],
  north: [
    makeCard('hearts', 'J'),
    makeCard('spades', '8'),
    makeCard('clubs', '9'),
    makeCard('diamonds', 'J'),
  ],
  west: [
    makeCard('spades', '10'),
    makeCard('clubs', '8'),
    makeCard('diamonds', '9'),
    makeCard('diamonds', '10'),
  ],
};

export function createTutorialDeterministicDeck(): Card[] {
  const seatOrder: readonly Seat[] = ['south', 'east', 'north', 'west'];
  const deck: Card[] = [
    ...seatOrder.flatMap((seat) => INITIAL_5[seat]),
    ...seatOrder.flatMap((seat) => WAVE_1_4[seat]),
    ...seatOrder.flatMap((seat) => WAVE_2_4[seat]),
  ];
  assertDeckIntegrity(deck, 52);
  return deck;
}

export const TUTORIAL_TRUMP_SUIT: Suit = 'hearts';
export const TUTORIAL_HAKEM_SEAT: Seat = 'south';

/**
 * Step-by-step interactive intro before the first deal (with live rotating Hakem crown!).
 */
export const TUTORIAL_INTRO_BEATS: readonly IntroBeatSpec[] = [
  {
    lineId: 'intro_01_hi',
    crownMode: 'fixed',
    crownSeat: 'south',
    nextLabel: 'بعدی',
  },
  {
    lineId: 'intro_02_goal',
    crownMode: 'fixed',
    crownSeat: 'south',
    nextLabel: 'بعدی',
  },
  {
    lineId: 'intro_03_hakem_rotate',
    crownMode: 'rotate',
    crownSeat: 'south',
    nextLabel: 'بعدی',
  },
  {
    lineId: 'intro_04_hakem_win',
    crownMode: 'fixed',
    crownSeat: 'south',
    nextLabel: 'بعدی',
  },
  {
    lineId: 'intro_05_hakem_lose',
    crownMode: 'fixed',
    crownSeat: 'east',
    nextLabel: 'بعدی',
  },
  {
    lineId: 'intro_06_lets_go',
    crownMode: 'fixed',
    crownSeat: 'south',
    nextLabel: 'بزن بریم!',
  },
];

/** Trump selection is split into 2 short beats so the bubble never grows tall or covers the suit buttons */
export const TUTORIAL_TRUMP_PROMPT_BEATS: readonly string[] = [
  'tut_01a_five_cards',
  'tut_01b_pick_hearts',
];

/** 3-level escalating wrong-trump reactions (4th+ attempt stays completely silent!) */
export const TUTORIAL_TRUMP_WRONG_STRIKES: readonly [string, string, string] = [
  'tut_wrong_trump_1',
  'tut_wrong_trump_2',
  'tut_wrong_trump_3',
];

/** Shared Strikes 2 & 3 for repeated wrong-card taps (4th+ attempt stays silent!) */
export const TUTORIAL_CARD_WRONG_STRIKE_2 = 'tut_wrong_card_strike2';
export const TUTORIAL_CARD_WRONG_STRIKE_3 = 'tut_wrong_card_strike3';

export const TUTORIAL_COACH_LINES: readonly CoachLineSpec[] = [
  // --- Interactive Intro Beats (short, calm, natural) ---
  {
    lineId: 'intro_01_hi',
    topicLabel: 'آشنایی',
    displayText: 'سلام! من پروینم، یار تو تو این بازی.',
    spokenText: 'سلام، من پروینم، یارِ تو تو این بازی.',
    styleCue: 'Calm, relaxed, soft-spoken casual greeting',
  },
  {
    lineId: 'intro_02_goal',
    topicLabel: 'شروع آموزش',
    displayText: 'قراره خیلی راحت و عملی بهت حکم یاد بدم.',
    spokenText: 'قراره خیلی راحت و عملی بهت حکم یاد بدم.',
    styleCue: 'Calm, natural, casual everyday tone',
  },
  {
    lineId: 'intro_03_hakem_rotate',
    topicLabel: 'حاکم کیه؟',
    displayText: 'هر دست یه نفر حاکم می‌شه و خال حکم رو انتخاب می‌کنه.',
    spokenText: 'هر دست یه نفر حاکم می‌شه و خالِ حکم رو انتخاب می‌کنه.',
    styleCue: 'Calm, clear, unhurried conversational tone',
  },
  {
    lineId: 'intro_04_hakem_win',
    topicLabel: 'حفظ حاکمی',
    displayText: 'اگه اون دست رو ببری، دور بعد هم خودت حاکم می‌مونی.',
    spokenText: 'اگه اون دست رو ببری، دورِ بعد هم خودت حاکم می‌مونی.',
    styleCue: 'Relaxed, warm, everyday conversational tone',
  },
  {
    lineId: 'intro_05_hakem_lose',
    topicLabel: 'نوبت سهراب',
    displayText: 'ولی اگه ببازی، حاکم می‌شه نفر بعدی یعنی سهراب.',
    spokenText: 'ولی اگه ببازی، حاکم می‌شه نفرِ بعدی، یعنی سهراب.',
    styleCue: 'Calm, natural, even-toned everyday speech',
  },
  {
    lineId: 'intro_06_lets_go',
    topicLabel: 'شروع',
    displayText: 'خب بریم شروع کنیم، این دست خودت حاکمی.',
    spokenText: 'خب بریم شروع کنیم، این دست خودت حاکمی.',
    styleCue: 'Relaxed, friendly, understated casual speech',
  },

  // --- Trump Selection Beats ---
  {
    lineId: 'tut_01a_five_cards',
    topicLabel: '۵ کارت اول',
    displayText: 'چون حاکمی اول ۵ تا کارت گرفتی که حکم رو انتخاب کنی.',
    spokenText: 'چون حاکمی، اول پنج تا کارت گرفتی که حکم رو انتخاب کنی.',
    styleCue: 'Calm, natural, casual conversational tone',
  },
  {
    lineId: 'tut_01b_pick_hearts',
    topicLabel: 'انتخاب حکم',
    displayText: '۳ تا دل قوی داری، بزن روی «دل» که حکم بشه.',
    spokenText: 'سه تا دلِ قوی داری، بزن روی دل که حکم بشه.',
    styleCue: 'Relaxed, helpful, understated everyday voice',
  },

  // --- Escalating 3-Strike Wrong Trump Reactions ---
  {
    lineId: 'tut_wrong_trump_1',
    topicLabel: 'پیشنهاد یار',
    displayText: 'آس و شاه و بی‌بی دل دستته، دل رو بگیری خیلی بهتره.',
    spokenText: 'ببین آس و شاه و بی‌بیِ دل دستته، دل رو بگیری خیلی بهتره.',
    styleCue: 'Calm, logical, gentle conversational tone',
  },
  {
    lineId: 'tut_wrong_trump_2',
    topicLabel: 'یه بار دیگه',
    displayText: 'جدی میگم غیر از دل ضرر می‌کنیم، دل رو انتخاب کن.',
    spokenText: 'جدی میگم، غیر از دل ضرر می‌کنیم، دل رو انتخاب کن.',
    styleCue: 'Patient, slightly dry, matter-of-fact conversational tone',
  },
  {
    lineId: 'tut_wrong_trump_3',
    topicLabel: 'لجبازی نکن',
    displayText: 'ای بابا لجبازی نکن دیگه، گفتم دل رو بردار!',
    spokenText: 'ای بابا، لجبازی نکن دیگه، گفتم دل رو بردار.',
    styleCue: 'Mildly annoyed, dryly exasperated friend, not shouting, natural irritation',
  },

  // --- Shared Escalating Strikes 2 & 3 for Wrong Card Taps ---
  {
    lineId: 'tut_wrong_card_strike2',
    topicLabel: 'گوش کن',
    displayText: 'بهترین حرکت همون کارت روشنه، همونو بنداز وسط.',
    spokenText: 'باور کن بهترین حرکت همون کارتِ روشنه، همونو بنداز وسط.',
    styleCue: 'Calm, logical, matter-of-fact friend',
  },
  {
    lineId: 'tut_wrong_card_strike3',
    topicLabel: 'ای بابا',
    displayText: 'ای بابا گوش نمی‌دی به یارتا، همون کارت روشن رو بنداز دیگه!',
    spokenText: 'ای بابا، گوش نمی‌دی به یارتا، همون کارتِ روشن رو بنداز دیگه.',
    styleCue: 'Mildly annoyed, dryly exasperated friend, natural unforced irritation',
  },

  // --- Trick 1 (Ace of Spades) ---
  {
    lineId: 'tut_02a_ace_rule',
    topicLabel: 'قدرت کارت‌ها',
    displayText: 'عالی، حکم شد دل. توی حکم «آس» از همه کارت‌ها بالاتره.',
    spokenText: 'عالی، حکم شد دل. توی حکم، آس از همه کارت‌ها بالاتره.',
    styleCue: 'Calm, pleasant, everyday conversational tone',
  },
  {
    lineId: 'tut_02b_play_spades_a',
    topicLabel: 'آس پیک',
    displayText: 'آس پیک رو بکش وسط تا دست اول رو ببریم.',
    spokenText: 'آسِ پیک رو بکش وسط تا دستِ اول رو ببریم.',
    styleCue: 'Relaxed, natural, helpful tone',
  },
  {
    lineId: 'tut_wrong_trick1',
    topicLabel: 'آس پیک',
    displayText: 'الان آس پیک از همه مطمئن‌تره، همونو بکش وسط.',
    spokenText: 'الان آسِ پیک از همه مطمئن‌تره، همونو بکش وسط.',
    styleCue: 'Calm, logical everyday speech',
  },

  // --- Trick 2 (King of Diamonds -> West wins with Ace) ---
  {
    lineId: 'tut_03_trick2_king',
    topicLabel: 'شروع با شاه',
    displayText: '۱ بر ۰ شدیم. حالا شاه خشت رو بکش وسط ببینیم آس دست کیه.',
    spokenText: 'یک به صفر شدیم. حالا شاهِ خشت رو بکش وسط ببینیم آس دست کیه.',
    styleCue: 'Relaxed, conversational everyday speech',
  },
  {
    lineId: 'tut_wrong_trick2',
    topicLabel: 'شاه خشت',
    displayText: 'این دور شاه خشت رو امتحان می‌کنیم، همونو بنداز.',
    spokenText: 'این دور شاهِ خشت رو امتحان می‌کنیم، همونو بنداز.',
    styleCue: 'Calm, logical everyday speech',
  },
  {
    lineId: 'tut_03b_west_won',
    topicLabel: 'نوبت برنده',
    displayText: 'فرهاد با آس خشت برد. هر کی دست رو ببره دور بعد رو شروع می‌کنه.',
    spokenText: 'فرهاد با آسِ خشت برد. هر کی دست رو ببره، دورِ بعد رو خودش شروع می‌کنه.',
    styleCue: 'Calm, matter-of-fact everyday speech',
  },

  // --- Trick 3 (Mandatory Follow Suit) ---
  {
    lineId: 'tut_04_trick3_follow',
    topicLabel: 'قانون هم‌خال',
    displayText: 'فرهاد گشنیز انداخت، وقتی داری مجبوری هم‌خال بدی؛ ۴ گشنیز رو بزن.',
    spokenText: 'فرهاد گشنیز انداخت، وقتی از اون خال داری مجبوری هم‌خال بدی. چهارِ گشنیز رو بزن.',
    styleCue: 'Calm, clear, unhurried conversational tone',
  },
  {
    lineId: 'tut_wrong_trick3',
    topicLabel: 'اجبار هم‌خال',
    displayText: 'چون گشنیز داری قانون فقط اجازه میده ۴ گشنیز بدی.',
    spokenText: 'چون گشنیز داری، قانون فقط اجازه میده چهارِ گشنیز رو بدی.',
    styleCue: 'Calm, logical everyday tone',
  },

  // --- Trick 4 (Trump Cut!) ---
  {
    lineId: 'tut_05a_void_clubs',
    topicLabel: 'بُریدن با حکم',
    displayText: 'دیگه گشنیز نداری، الان می‌تونی با کارتِ حکم بِبُری.',
    spokenText: 'خب، دیگه گشنیز نداری، الان می‌تونی با کارتِ حکم بِبُری.',
    styleCue: 'Warm, relaxed, mildly pleased everyday tone',
  },
  {
    lineId: 'tut_05b_cut_hearts3',
    topicLabel: '۳ دل رو بکش',
    displayText: '۳ دل رو بکش وسط تا شاه گشنیز فرهاد رو بزنیم.',
    spokenText: 'سهِ دل رو بکش وسط تا شاهِ گشنیزِ فرهاد رو بزنیم.',
    styleCue: 'Relaxed, natural, quietly confident everyday tone',
  },
  {
    lineId: 'tut_wrong_trick4',
    topicLabel: 'با حکم بِبُر',
    displayText: 'حکم ما دل هست، ۳ دل رو بنداز تا دست رو ازش بگیریم.',
    spokenText: 'حکمِ ما دله، سهِ دل رو بنداز تا دست رو ازش بگیریم.',
    styleCue: 'Calm, logical everyday tone',
  },

  // --- Trick 5 (Pulling Trump — Ace of Hearts) ---
  {
    lineId: 'tut_06_trick5_pull_ace',
    topicLabel: 'حکم کشیدن',
    displayText: 'عجب برشی. حالا آس دل رو بکش وسط تا حکم‌های حریف تموم شه.',
    spokenText: 'خوب بُریدی. حالا آسِ دل رو بکش وسط تا حکم‌های حریف تموم بشه.',
    styleCue: 'Warm, calm, natural conversational tone',
  },
  {
    lineId: 'tut_wrong_trick5',
    topicLabel: 'آس دل',
    displayText: 'با آس دل حکم‌های حریف رو می‌کشیم بیرون، همونو بنداز.',
    spokenText: 'با آسِ دل حکم‌های حریف رو می‌کشیم بیرون، همونو بنداز.',
    styleCue: 'Calm, logical everyday tone',
  },

  // --- Trick 6 (King of Hearts) ---
  {
    lineId: 'tut_07_trick6_pull_king',
    topicLabel: 'ادامه حکم کشیدن',
    displayText: 'عالی، یه حکم دیگه هم بکشیم؛ شاه دل رو بزن.',
    spokenText: 'عالی، یه حکمِ دیگه هم بکشیم، شاهِ دل رو بزن.',
    styleCue: 'Relaxed, confident everyday tone',
  },
  {
    lineId: 'tut_wrong_trick6',
    topicLabel: 'شاه دل',
    displayText: 'الان شاه دل بهترین کارته، همونو بنداز وسط.',
    spokenText: 'الان شاهِ دل بهترین کارته، همونو بنداز وسط.',
    styleCue: 'Calm, logical everyday tone',
  },

  // --- Trick 7 (Teamwork — Pass to Partner) ---
  {
    lineId: 'tut_08_trick7_pass_partner',
    topicLabel: 'همکاری با یار',
    displayText: '۷ پیک رو بنداز، من شاه پیک دارم و دست رو می‌گیرم.',
    spokenText: 'هفتِ پیک رو بنداز، من شاهِ پیک دارم، دست رو برات می‌گیرم.',
    styleCue: 'Warm, relaxed, reassuring everyday tone',
  },
  {
    lineId: 'tut_wrong_trick7',
    topicLabel: '۷ پیک',
    displayText: '۷ پیک رو بده تا من با شاه پیک دست رو جمع کنم.',
    spokenText: 'هفتِ پیک رو بده تا من با شاهِ پیک دست رو جمع کنم.',
    styleCue: 'Calm, logical everyday tone',
  },

  // --- Trick 8 (Ducking low on Partner's winner) ---
  {
    lineId: 'tut_09_trick8_duck',
    topicLabel: 'رد کردن کارت کوچک',
    displayText: 'بی‌بی خشت من برنده‌ست، کارت بالا نده؛ ۲ خشت رو رد کن.',
    spokenText: 'بی‌بیِ خشتِ من برنده‌ست، کارتِ بالا نسوزون، دوِ خشت رو رد کن.',
    styleCue: 'Calm, smart, conversational everyday tone',
  },
  {
    lineId: 'tut_wrong_trick8',
    topicLabel: '۲ خشت',
    displayText: 'دست مال تیم ماست، ۲ خشت کوچیک‌ترت رو بده.',
    spokenText: 'دست مالِ تیمِ ماست، دوِ خشتِ کوچیک‌ترت رو بده.',
    styleCue: 'Calm, logical everyday tone',
  },

  // --- Trick 9 (Winning 7th Trick!) ---
  {
    lineId: 'tut_10_trick9_finish',
    topicLabel: 'امتیاز هفتم',
    displayText: '۶ تا گرفتیم، فقط یکی مونده؛ با بی‌بی دل ببُر و تمومش کن.',
    spokenText: 'شش تا گرفتیم، فقط یکی دیگه مونده. با بی‌بیِ دل ببُر و بازی رو تموم کن.',
    styleCue: 'Warm, gently upbeat, natural everyday tone',
  },
  {
    lineId: 'tut_wrong_trick9',
    topicLabel: 'بی‌بی دل',
    displayText: 'با بی‌بی دل ببُر تا امتیاز هفتم رو بگیریم.',
    spokenText: 'با بی‌بیِ دل ببُر تا امتیازِ هفتم رو بگیریم.',
    styleCue: 'Calm, encouraging everyday tone',
  },

  // --- Victory Closing ---
  {
    lineId: 'tut_11_victory',
    topicLabel: 'بردیم',
    displayText: 'دمت گرم، ۷ بر ۲ بردیم! برد ۷ به ۰ می‌شه «کُت» و ۲ امتیاز داره.',
    spokenText: 'دمت گرم، هفت به دو بردیم. دیگه حکم رو کامل بلدی. یادت باشه اگه هفت به صفر ببری می‌شه کُت و دو امتیاز داره.',
    styleCue: 'Warm, genuinely pleased, relaxed friendly congratulations',
  },
];

export const TUTORIAL_COACH_LINE_BY_ID = new Map<string, CoachLineSpec>(
  TUTORIAL_COACH_LINES.map((line) => [line.lineId, line])
);

export const TUTORIAL_SCRIPTED_TRICKS: readonly ScriptedTrickSpec[] = [
  {
    trickIndex: 0,
    leadSeat: 'south',
    playsBySeat: {
      south: 'spades-A',
      east: 'spades-4',
      north: 'spades-2',
      west: 'spades-6',
    },
    expectedWinnerSeat: 'south',
    lessonTitle: 'قدرت کارت‌ها (آس)',
    promptLineIds: ['tut_02a_ace_rule', 'tut_02b_play_spades_a'],
    wrongStrike1LineId: 'tut_wrong_trick1',
    pointerMode: 'drag-card',
    actionHint: 'آس پیک رو بکش وسط',
  },
  {
    trickIndex: 1,
    leadSeat: 'south',
    playsBySeat: {
      south: 'diamonds-K',
      east: 'diamonds-3',
      north: 'diamonds-6',
      west: 'diamonds-A',
    },
    expectedWinnerSeat: 'west',
    lessonTitle: 'شروع با شاه',
    promptLineIds: ['tut_03_trick2_king'],
    wrongStrike1LineId: 'tut_wrong_trick2',
    pointerMode: 'drag-card',
    actionHint: 'شاه خشت رو بکش وسط',
    postTrickLineId: 'tut_03b_west_won',
  },
  {
    trickIndex: 2,
    leadSeat: 'west',
    playsBySeat: {
      west: 'clubs-A',
      south: 'clubs-4',
      east: 'clubs-3',
      north: 'clubs-5',
    },
    expectedWinnerSeat: 'west',
    lessonTitle: 'قانون هم‌خال',
    promptLineIds: ['tut_04_trick3_follow'],
    wrongStrike1LineId: 'tut_wrong_trick3',
    pointerMode: 'tap-card',
    actionHint: '۴ گشنیز رو بنداز',
  },
  {
    trickIndex: 3,
    leadSeat: 'west',
    playsBySeat: {
      west: 'clubs-K',
      south: 'hearts-3',
      east: 'clubs-7',
      north: 'clubs-6',
    },
    expectedWinnerSeat: 'south',
    lessonTitle: 'بُریدن با حکم',
    promptLineIds: ['tut_05a_void_clubs', 'tut_05b_cut_hearts3'],
    wrongStrike1LineId: 'tut_wrong_trick4',
    pointerMode: 'drag-card',
    actionHint: '۳ دل رو بکش وسط',
  },
  {
    trickIndex: 4,
    leadSeat: 'south',
    playsBySeat: {
      south: 'hearts-A',
      east: 'hearts-4',
      north: 'hearts-5',
      west: 'hearts-2',
    },
    expectedWinnerSeat: 'south',
    lessonTitle: 'حکم کشیدن',
    promptLineIds: ['tut_06_trick5_pull_ace'],
    wrongStrike1LineId: 'tut_wrong_trick5',
    pointerMode: 'drag-card',
    actionHint: 'آس دل رو بکش وسط',
  },
  {
    trickIndex: 5,
    leadSeat: 'south',
    playsBySeat: {
      south: 'hearts-K',
      east: 'hearts-7',
      north: 'hearts-6',
      west: 'hearts-9',
    },
    expectedWinnerSeat: 'south',
    lessonTitle: 'ادامه حکم کشیدن',
    promptLineIds: ['tut_07_trick6_pull_king'],
    wrongStrike1LineId: 'tut_wrong_trick6',
    pointerMode: 'tap-card',
    actionHint: 'شاه دل رو بنداز',
  },
  {
    trickIndex: 6,
    leadSeat: 'south',
    playsBySeat: {
      south: 'spades-7',
      east: 'spades-J',
      north: 'spades-K',
      west: 'spades-5',
    },
    expectedWinnerSeat: 'north',
    lessonTitle: 'همکاری با یار',
    promptLineIds: ['tut_08_trick7_pass_partner'],
    wrongStrike1LineId: 'tut_wrong_trick7',
    pointerMode: 'tap-card',
    actionHint: '۷ پیک رو بنداز',
  },
  {
    trickIndex: 7,
    leadSeat: 'north',
    playsBySeat: {
      north: 'diamonds-Q',
      west: 'diamonds-8',
      south: 'diamonds-2',
      east: 'diamonds-4',
    },
    expectedWinnerSeat: 'north',
    lessonTitle: 'رد کردن روی دست یار',
    promptLineIds: ['tut_09_trick8_duck'],
    wrongStrike1LineId: 'tut_wrong_trick8',
    pointerMode: 'tap-card',
    actionHint: '۲ خشت رو بنداز',
  },
  {
    trickIndex: 8,
    leadSeat: 'north',
    playsBySeat: {
      north: 'clubs-Q',
      west: 'clubs-10',
      south: 'hearts-Q',
      east: 'clubs-2',
    },
    expectedWinnerSeat: 'south',
    lessonTitle: 'دست هفتم و برد',
    promptLineIds: ['tut_10_trick9_finish'],
    wrongStrike1LineId: 'tut_wrong_trick9',
    pointerMode: 'drag-card',
    actionHint: 'بی‌بی دل رو بکش وسط',
  },
];

/** Ordered list of primary line IDs for gentle 1-step-ahead lazy prefetching */
export const TUTORIAL_PREFETCH_ORDER: readonly string[] = [
  'intro_01_hi',
  'intro_02_goal',
  'intro_03_hakem_rotate',
  'intro_04_hakem_win',
  'intro_05_hakem_lose',
  'intro_06_lets_go',
  'tut_01a_five_cards',
  'tut_01b_pick_hearts',
  'tut_02a_ace_rule',
  'tut_02b_play_spades_a',
  'tut_03_trick2_king',
  'tut_03b_west_won',
  'tut_04_trick3_follow',
  'tut_05a_void_clubs',
  'tut_05b_cut_hearts3',
  'tut_06_trick5_pull_ace',
  'tut_07_trick6_pull_king',
  'tut_08_trick7_pass_partner',
  'tut_09_trick8_duck',
  'tut_10_trick9_finish',
  'tut_11_victory',
];

export const TUTORIAL_MASTERY_SKILLS: readonly {
  readonly title: string;
  readonly summary: string;
}[] = [
  {
    title: 'حاکم و انتخاب حکم',
    summary: 'انتخاب قوی‌ترین خال از ۵ کارت اول و گردش حاکمی در صورت باخت',
  },
  {
    title: 'قدرت کارت‌ها و هم‌خال آمدن',
    summary: 'آس بالاترین کارت است و در صورت داشتن خال زمینه باید هم‌خال آمد',
  },
  {
    title: 'بُریدن و حکم کشیدن',
    summary: 'وقتی خال زمینه نداری با حکم می‌بُری و با حکم بالا دست حریف را خالی می‌کنی',
  },
  {
    title: 'یاربازی و رسیدن به ۷ امتیاز',
    summary: 'رد کردن کارت کوچک روی دست برنده یار تا رسیدن به ۷ دست (۷ به ۰ = کُت ۲ امتیازی)',
  },
];
