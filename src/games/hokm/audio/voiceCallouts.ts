export type VoiceCalloutIntensity = 'normal' | 'hype' | 'shout';

export interface VoiceCalloutSpec {
  readonly id: string;
  readonly calloutId: string;
  readonly label: string;
  readonly spokenText: string;
  readonly styleCue: string;
  readonly intensity?: VoiceCalloutIntensity;
  readonly wide?: boolean;
}

export const HOKM_VOICE_CALLOUTS: readonly VoiceCalloutSpec[] = [
  // Featured iconic Persian table callouts
  {
    id: 'vox-elam-bam',
    calloutId: 'elam_bam',
    label: 'اعلام بام! (استاد دَرون و دَسی کِش)',
    spokenText: 'اِعلامِ بام شُده تَوَسُّطِ اُستاد دَرون و اُستاد دَسی کِش!',
    styleCue:
      'SCREAMING AND SHOUTING AT FULL LUNG POWER with explosive stadium-announcer hype, wild adrenaline, roaring excitement, and booming triumphant Iranian male voice! Yell it loudly and dramatically with huge electrifying energy like announcing a legendary championship moment over a roaring crowd',
    intensity: 'shout',
    wide: true,
  },
  {
    id: 'vox-chesh-kardi',
    calloutId: 'chesh_kardi',
    label: 'چِش کِردیه چِش کِردیه!',
    spokenText: 'چِش کِردیه! چِش کِردیه!',
    styleCue:
      'Playful, teasing, rhythmic Iranian male voice chanting mockingly at a card table as if teasing someone for jinxing the hand with the evil eye, expressive Southern Persian colloquial melody and lively amused energy',
    intensity: 'hype',
    wide: true,
  },
  {
    id: 'vox-parbamesh',
    calloutId: 'parbamesh',
    label: 'پَربامِش دادُمِه!',
    spokenText: 'پَربامِش دادُمِه!',
    styleCue:
      'Boisterous, proud, charismatic Iranian male voice shouting triumphantly in authentic Southern Persian dialect after blasting an opponent play over the roof, bold swagger and celebratory roar',
    intensity: 'shout',
  },
  {
    id: 'vox-kabiran',
    calloutId: 'kabiran',
    label: 'کَبیییرَن و کبییییراا!',
    spokenText: 'کَبیییرَن و کَبییییرااا!',
    styleCue:
      'Thunderous, booming, deeply dramatic theatrical Iranian baritone man roaring with grand awe and long dramatic elongated vowels, epic heroic resonance',
    intensity: 'shout',
  },
  {
    id: 'vox-allahu-akbar',
    calloutId: 'allahu_akbar',
    label: 'الللله اکبررر!',
    spokenText: 'اَللللّاهُ اَکبَرررر!',
    styleCue:
      'Booming, awe-struck, thunderous deep Iranian male shout reacting in stunned amazement and hype to an unbelievable card play, powerful elongated resonance',
    intensity: 'shout',
  },
  {
    id: 'vox-boridam-raft',
    calloutId: 'boridam_raft',
    label: 'بُریدم رفت!',
    spokenText: 'بُریدَم رَفت! تَموم شُد!',
    styleCue:
      'Fierce, loud, triumphant deep Iranian male shout slamming a trump card onto the table with swagger and power',
    intensity: 'shout',
  },
  {
    id: 'vox-tak-bordim',
    calloutId: 'tak_bordim',
    label: 'تَک بُردیم!',
    spokenText: 'تَک بُردیم بابا! اِی جاااان!',
    styleCue:
      'Loud, ecstatic, roaring celebration by an Iranian male player pumping his fist after winning a huge trick',
    intensity: 'shout',
  },
  {
    id: 'vox-hakem-kot',
    calloutId: 'hakem_kot',
    label: 'حاکم کُت شدی!',
    spokenText: 'حاکِم کُت شُدی رَفت! بَساطو جَمع کُن!',
    styleCue:
      'Loud, teasing, triumphant Iranian male banter roaring with victorious laughter after sweeping the ruler',
    intensity: 'shout',
  },
  {
    id: 'vox-ya-abolfazl',
    calloutId: 'ya_abolfazl',
    label: 'یا ابوالفضل عجب دستی!',
    spokenText: 'یا اَبوالفَضل! عَجَب دَستی اُفتاد!',
    styleCue:
      'Jaw-dropped, excited, expressive deep Iranian male voice exclaiming in genuine shock and delight at an incredible hand',
    intensity: 'hype',
    wide: true,
  },
  {
    id: 'vox-as-bekesh',
    calloutId: 'as_bekesh',
    label: 'آس رو بکش بیرون!',
    spokenText: 'آس رو بِکِش بیرون دیگه! چِرا نِگَه داشتی؟',
    styleCue:
      'Energetic, animated, playfully urgent Iranian male voice urging a player at the Hokm table to drop their Ace',
    intensity: 'hype',
  },
  {
    id: 'vox-bezan-roosh',
    calloutId: 'bezan_roosh',
    label: 'بزن روش یار!',
    spokenText: 'بِزَن روش یار! نَتَرس بِزَن!',
    styleCue:
      'Fired-up, passionate, loud encouraging Iranian male teammate cheering his partner to smash the trick',
    intensity: 'hype',
  },
  {
    id: 'vox-ey-jonam',
    calloutId: 'ey_jonam',
    label: 'ای جونم رفیق!',
    spokenText: 'اِی جونَم رِفیق! دَمِت گَرم یار!',
    styleCue:
      'Warm, hearty, joyful deep Iranian male voice cheering enthusiastically for his partner',
    intensity: 'hype',
  },
  {
    id: 'vox-barikalla',
    calloutId: 'barikalla',
    label: 'باریکلا هم‌تیمی!',
    spokenText: 'باریکَلّا هَم‌تیمی! حال کَردَم باهات!',
    styleCue:
      'Proud, booming, cheerful Iranian male voice applauding a brilliant move from his teammate',
    intensity: 'hype',
  },
  {
    id: 'vox-che-hokmi',
    calloutId: 'che_hokmi',
    label: 'چه حُکمی بود بابا!',
    spokenText: 'این چه حُکمی بود بابا؟ داغونِمون کَردی!',
    styleCue:
      'Hilariously dramatic, exasperated yet laughing deep Iranian male voice complaining playfully about the chosen trump suit',
    intensity: 'hype',
  },
  {
    id: 'vox-mashaallah',
    calloutId: 'mashaallah',
    label: 'ماشالله به این بازی!',
    spokenText: 'ماشالّاه بِه این بازی! اُستادی واقِعاً!',
    styleCue:
      'Admiring, upbeat, charismatic Iranian male voice praising masterful card play with genuine warmth',
    intensity: 'hype',
  },
  {
    id: 'vox-khoda-rahmet',
    calloutId: 'khoda_rahmet',
    label: 'فاتحه دست خونده شد!',
    spokenText: 'فاتِحه‌یِ این دَست خوندِه شُد رَفت!',
    styleCue:
      'Theatrical, darkly humorous deep Iranian male voice dramatically declaring the hand completely finished',
    intensity: 'hype',
    wide: true,
  },
  {
    id: 'vox-sabr-kon',
    calloutId: 'sabr_kon',
    label: 'صبر کن الان میام!',
    spokenText: 'صَبر کُن! اَلان میام سُراغِت!',
    styleCue:
      'Confident, playfully menacing deep Iranian male voice bluffing with a sly grin at the card table',
    intensity: 'normal',
  },
  {
    id: 'vox-vaghean-ke',
    calloutId: 'vaghean_ke',
    label: 'واقعاً که!',
    spokenText: 'واقِعاً کِه! مَگه داریم اینجوری؟',
    styleCue:
      'Expressive, dramatically incredulous yet humorous Iranian male voice reacting to an outrageous twist',
    intensity: 'normal',
  },
  {
    id: 'vox-zood-bazi-kon',
    calloutId: 'zood_bazi_kon',
    label: 'زودتر بنداز دیگه!',
    spokenText: 'زودتَر بِنداز دیگه! خوابِمون بُرد!',
    styleCue:
      'Funny, impatient, bantering deep Iranian male voice teasing a slow player at the card table',
    intensity: 'normal',
  },

  // Classic Eyvan Hokm callouts
  {
    id: 'vox-dastkhosh',
    calloutId: 'dastkhosh',
    label: 'دست خووووش!',
    spokenText: 'دَست خووووش!',
    styleCue:
      'Enthusiastic, deep, warm, masculine Iranian man cheering loudly with genuine admiration at a card table',
  },
  {
    id: 'vox-eyval',
    calloutId: 'eyval',
    label: 'ایووول!',
    spokenText: 'اِیوووول! دَمِت گَرم!',
    styleCue:
      'Bold, deep, charismatic masculine Iranian voice exclaiming excitement and approval',
  },
  {
    id: 'vox-afarin',
    calloutId: 'afarin',
    label: 'آفرین داش!',
    spokenText: 'آفَرین داش، عالی بازی کَردی!',
    styleCue:
      'Friendly, deep-voiced masculine Iranian man praising his card partner warmly',
  },
  {
    id: 'vox-boridam',
    calloutId: 'boridam',
    label: 'عجب بُرشی!',
    spokenText: 'عَجَب بُرِشی زَدی!',
    styleCue:
      'Impressed, deep masculine Iranian voice reacting dramatically to a strong trump cut',
  },
  {
    id: 'vox-hakem',
    calloutId: 'hakem',
    label: 'حاکم تویی!',
    spokenText: 'حاکِمِ واقعی تویی!',
    styleCue:
      'Confident, deep baritone Iranian male voice delivering playful respect',
  },
  {
    id: 'vox-bordim',
    calloutId: 'bordim',
    label: 'بُردیم دیگه!',
    spokenText: 'بُردیم دیگه! تَمومِ کار!',
    styleCue: 'Triumphant, deep masculine Iranian voice celebrating a big win',
  },
  {
    id: 'vox-kot',
    calloutId: 'kot',
    label: 'کُت شدین!',
    spokenText: 'کُت شُدین رِفیق! کارِش تَمومه!',
    styleCue: 'Playfully teasing, bold deep-voiced masculine Iranian man',
  },
  {
    id: 'vox-chedasti',
    calloutId: 'chedasti',
    label: 'چه دستی بود!',
    spokenText: 'عَجَب دَستی بود این دَست!',
    styleCue:
      'Amazed, deep masculine Iranian baritone voice admiring a great hand',
  },
  {
    id: 'vox-havaset',
    calloutId: 'havaset',
    label: 'حواستو جمع کن!',
    spokenText: 'حَواسِتو جَمع کُن یار!',
    styleCue:
      'Playful, firm, deep masculine Iranian voice warning his teammate',
  },
  {
    id: 'vox-bezanberim',
    calloutId: 'bezanberim',
    label: 'بزن بریم!',
    spokenText: 'بِزَن بِریم! شُروع کُن!',
    styleCue: 'Energetic, deep masculine Iranian voice hyping up the game',
  },
  {
    id: 'vox-eybaba',
    calloutId: 'eybaba',
    label: 'ای بابا!',
    spokenText: 'اِی بابا! عَجَب شانسی!',
    styleCue:
      'Dramatically exasperated yet humorous deep masculine Iranian voice',
  },
  {
    id: 'vox-dametgarm',
    calloutId: 'dametgarm',
    label: 'دمت گرم!',
    spokenText: 'دَمِت گَرم واقِعاً! حال کَردَم!',
    styleCue:
      'Warm, hearty, deep masculine Iranian man expressing heartfelt appreciation',
  },
];

export const VOICE_CALLOUT_BY_ID: ReadonlyMap<string, VoiceCalloutSpec> =
  new Map(HOKM_VOICE_CALLOUTS.map((v) => [v.calloutId, v]));
