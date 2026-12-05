/* Road to #1 — CONFIG (all balance constants), STRINGS (all text), BOTS (rival names).
   Change numbers here only. No other file holds balance values. */
window.Game = window.Game || {};

Game.CONFIG = {
  version: "0.1.0",               // bump for every playtest build; shown in Settings and logged
  match: { durationSec: 25, countdownSec: 3 },
  stats: { maxLevel: 50, xpBase: 5, xpExponent: 1.2, minMult: 0.55, maxMult: 1.0 },
  xp: {
    perMatchBase: 30,             // XP before multipliers, split by the sport's train %
    scoreFactor: 40,              // + scoreFactor × (finalScore / maxRawScore)
    winMult: 1.5,
    freshMult: 2.0
  },
  fatigue: {
    perMatch: 8, staminaReductionPerLevel: 0.01,  // at Stamina 50: 50% less fatigue
    maxPenalty: 0.25, xpPenaltyFrom: 70, xpPenalty: 0.5,
    recoverPerMinute: 2, resetOnNewDay: true
  },
  variety: { bonus: 0.2, repeatFrom: 3, repeatPenalty: 0.25 },
  daily: { freshMatches: 3 },
  ladder: {
    rungs: 10,
    targetShare: [0.15, 0.24, 0.32, 0.39, 0.45, 0.51, 0.57, 0.62, 0.67, 0.72], // #10 → #1
    variance: 0.05, pityXpPerLoss: 0.15, pityMax: 0.6, coachTipAfterLosses: 3,
    cosmeticRanks: [7, 4, 1]
  },
  sports: {
    sprint:  { mechanic: "rhythm",   uses: ["legs", "stamina"],     trains: { legs: 0.6, stamina: 0.4 },
               maxRawScore: 200, boostPerTap: 1.0, greenBonus: 0.6, stumbleMs: 350,
               greenWindowMs: 140, burnPerSec: 0.025, staminaBurnReduction: 0.012,
               beatMs: 450, drag: 0.35, maxSpeed: 9 },
    penalty: { mechanic: "meter",    uses: ["legs", "technique"],   trains: { legs: 0.5, technique: 0.5 },
               maxRawScore: 15, shots: 5, aimSpeed: 1.2, powerSpeed: 1.4, goodZone: 0.18,
               techZoneBonusPerLevel: 0.004, keeperReactMs: [700, 380], keeperAccuracy: [0.25, 0.6],
               legsSpeedPerLevel: 0.01, points: { center: 1, side: 2, corner: 3 } },
    hoops:   { mechanic: "meter",    uses: ["arms", "technique"],   trains: { arms: 0.5, technique: 0.5 },
               maxRawScore: 36, angleSpeed: 1.1, powerSpeed: 1.3, perfectZone: 0.10, nearZone: 0.22,
               techZoneBonusPerLevel: 0.003, armsRangePerLevel: 0.01, points: { swish: 3, rim: 2 },
               hoopSpots: [0.35, 0.5, 0.65, 0.8, 0.95], baseRange: 0.7 },
    boxing:  { mechanic: "reaction", uses: ["arms", "stamina"],     trains: { arms: 0.6, stamina: 0.4 },
               maxRawScore: 120, telegraphEveryMs: [1100, 650], reactWindowMs: 600,
               techWindowPerLevel: 6, punchCost: 8, guardMax: 100, guardRegenPerSec: 10,
               hitPenalty: 6, damagePerHit: 5, armsDamagePerLevel: 0.1, punchChance: 0.5 }
  },
  sportOrder: ["sprint", "penalty", "hoops", "boxing"],
  ui: { maxWidthPx: 480, minTapPx: 48, xpFillMs: 900 },
  debug: { enabledByQuery: "debug" }, // ?debug=1
  storage: { saveKey: "oyo_rank_save_v01_archive", logKey: "oyo_rank_log_v01_archive", maxLogEvents: 3000 },
  cosmeticColors: {
    base:    { shirt: "#3BA3FF", shoes: "#1C2333" },
    sprint:  ["#E5484D", "#FF9F43", "#F2C230"],
    penalty: ["#2FBF71", "#16A085", "#F2C230"],
    hoops:   ["#FF7A1A", "#9B59B6", "#F2C230"],
    boxing:  ["#C0392B", "#34495E", "#F2C230"]
  },
  techHeadband: ["#9AA3B2", "#3BA3FF", "#2FBF71", "#9B59B6", "#F2C230"] // per 10 Technique levels
};

Game.STRINGS = {
  gameName: "Road to #1",
  studio: "OYO Studios",
  play: "Play",
  skip: "Skip",
  next: "Next",
  intro: ["Play sports.", "Grow your athlete.", "Beat everyone."],
  introSub: ["25-second matches. One simple input.", "Every match trains your legs, arms, stamina and technique.", "Climb 10 rivals in each sport to become #1."],
  stats: { legs: "Legs", arms: "Arms", stamina: "Stamina", technique: "Technique" },
  sports: { sprint: "Sprint", penalty: "Penalty Kicks", hoops: "Hoops", boxing: "Boxing" },
  sportIcons: { sprint: "🏃", penalty: "⚽", hoops: "🏀", boxing: "🥊" },
  fatigue: "Fatigue",
  streak: "day streak",
  freshBanner: (n) => `Fresh Legs! ×2 XP for your next ${n} match${n === 1 ? "" : "es"}`,
  unranked: "Unranked",
  rankOf: (r) => `#${r} of 10`,
  nextRival: "Next:",
  coachPick: "Coach pick",
  topOfLadder: "You're #1!",
  rivalHeader: (r) => `Next rival · #${r}`,
  beatToClimb: (s) => `Beat ${s} to climb.`,
  uses: "Uses",
  trains: "Trains",
  expected: "Your expected score",
  start: "Start",
  back: "Back",
  hub: "Hub",
  rematch: "Rematch",
  win: "WIN!",
  lose: "So close!",
  you: "You",
  rival: "Rival",
  newRank: (r) => `New rank: #${r}`,
  levelUp: (stat, lvl) => `${stat} level ${lvl}!`,
  levelUpMany: "Level up!",
  levelUpCaption: { legs: "Your sprint just got faster.", arms: "More power in every shot.", stamina: "You tire slower now.", technique: "Your timing windows grew." },
  rankUp: (sport, r) => `${sport}: you're now #${r}!`,
  cosmeticUnlocked: "New outfit color unlocked!",
  tiredTip: "Your athlete is tired. Rest a bit or come back later for full gains.",
  varietyTip: "Mix it up: cross-training builds a complete athlete.",
  varietyBonus: "Cross-training bonus!",
  coachTip: (rival, stat, sport1, sport2) => `${rival} is tough. Train ${stat} in ${sport1} or ${sport2}.`,
  pityNote: (p) => `Never give up: +${p}% XP`,
  timer: "Time",
  score: "Score",
  target: "Rival",
  paused: "Paused",
  resume: "Resume",
  quit: "Quit match",
  settings: "Settings",
  athlete: "Athlete",
  mute: "Sound",
  on: "On",
  off: "Off",
  reset: "Reset progress",
  resetConfirm: "Delete all progress? This can't be undone.",
  yes: "Yes, reset",
  cancel: "Cancel",
  exportLog: "Export playtest log",
  exported: "Log copied and downloaded. Thanks!",
  version: "Version",
  totalMatches: "Total matches",
  bestStreak: "Best streak",
  cosmetics: "Outfit colors",
  champTitle: "Champion of Everything!",
  champSub: "You're #1 in all four sports.",
  champTime: (m) => `Total play time: ${m} min`,
  keepTraining: "Keep training",
  howTo: {
    sprint: "Tap LEFT and RIGHT in turn. Hit them when the ring glows green for a big boost. Same side twice = stumble!",
    penalty: "Tap to stop the aim, tap again to set power. Corners score more but need perfect power.",
    hoops: "Tap to set the angle, tap again to set power. Swish = 3, rim-in = 2.",
    boxing: "RED shield = BLOCK. GREEN fist = PUNCH. Punching drains your guard bar."
  },
  keysHint: {
    sprint: "Keys: ← → or A D",
    penalty: "Key: Space",
    hoops: "Key: Space",
    boxing: "Keys: J = Block, K = Punch"
  },
  btn: { left: "LEFT", right: "RIGHT", block: "BLOCK", punch: "PUNCH" },
  meterPhase: { aim: "Tap to aim", power: "Tap for power", angle: "Tap to set angle" },
  feedback: { goal: "GOAL!", saved: "Saved!", wide: "Wide!", swish: "SWISH!", rim: "Rim in!", miss: "Miss", stumble: "Stumble!", perfect: "Perfect!", blocked: "Blocked!", hit: "Hit!", ouch: "Ouch!", tooSoon: "Too soon!", noGuard: "No energy!" },
  countdownGo: "GO!",
  timeUp: "Time!",
  debugTitle: "Debug"
};

/* 10 rivals per sport, index 0 = #10 (weakest) … index 9 = #1. All names are invented. */
Game.BOTS = {
  sprint: [
    ["Slow-Mo Sam", "still warming up"], ["Jogging Joe", "here for the snacks"], ["Puffy Pete", "breathes louder than he runs"],
    ["Steady Stella", "never fast, never slow"], ["Quick Quinn", "fast start, slow finish"], ["Dash Dana", "trains before breakfast"],
    ["Blaze Bo", "shoes literally smoking"], ["Rocket Rita", "never lost a sprint"], ["Turbo Theo", "blink and he's gone"],
    ["Lightning Lena", "the fastest legs in town"]
  ],
  penalty: [
    ["Toe-Poke Tom", "kicks with his toes"], ["Wobbly Wes", "aims for the keeper"], ["Lucky Lou", "scored once, by accident"],
    ["Curly Kim", "loves a curved shot"], ["Side-Foot Sid", "safe and simple"], ["Bender Bea", "bends it round the wall"],
    ["Top-Bin Tia", "lives in the top corner"], ["Cannon Cal", "breaks nets for fun"], ["Rocket Boot Rio", "keepers fear him"],
    ["Net Buster Nova", "has never missed a penalty"]
  ],
  hoops: [
    ["Brick Barry", "hits everything but the hoop"], ["Air-Ball Abe", "confident, not accurate"], ["Dribbly Dot", "dribbles more than she shoots"],
    ["Bounce Benny", "rim, rim, in"], ["Swish Sasha", "nothing but net, sometimes"], ["Rim Rattler Ray", "makes the hoop shake"],
    ["Sky Skye", "jumps like gravity is optional"], ["Splash Sal", "deadly from far away"], ["Dunk Duke", "the hoop is scared of him"],
    ["Net Queen Neve", "hasn't missed since spring"]
  ],
  boxing: [
    ["Pillow Paws Pip", "punches like a pillow"], ["Wild Swing Walt", "swings at the air"], ["Glass Jaw Gary", "hits hard, falls harder"],
    ["Bobbin' Bree", "dodges, rarely punches"], ["Jab Jab Jade", "jab, jab, jab"], ["Iron Ivy", "takes every hit"],
    ["Hammer Hank", "one punch is enough"], ["Thunder Tess", "you hear her coming"], ["Steel Stan", "unbreakable guard"],
    ["Champ Cleo", "undefeated for three seasons"]
  ]
};
