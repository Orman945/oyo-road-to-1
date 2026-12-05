/* Road to #1 — CONFIG (all balance constants), STRINGS (all text), BOTS (rival names).
   Change numbers here only. No other file holds balance values. */
window.Game = window.Game || {};

Game.CONFIG = {
  version: "0.2.0",               // bump for every playtest build; shown in Settings and logged
  match: { durationSec: 25, countdownSec: 3 },
  stats: { maxLevel: 50, xpBase: 10, xpExponent: 1.2, minMult: 0.55, maxMult: 1.0 },
  xp: {
    perMatchBase: 30,             // XP before multipliers, split by the sport's train %
    scoreFactor: 40,              // + scoreFactor × (finalScore / maxRawScore)
    winMult: 1.5,
    freshMult: 2.0
  },
  fatigue: {
    // Fatigue fills with every match. From tiredFrom on, your athlete performs worse.
    // At 100 they're EXHAUSTED: no matches until fatigue recovers down to wakeAt (shown as a countdown).
    perMatch: 12, staminaReductionPerLevel: 0.01,   // at Stamina 50: 50% less fatigue per match
    maxPenalty: 0.25, tiredFrom: 60,
    recoverPerMinute: 3, wakeAt: 40, resetOnNewDay: true
  },
  variety: { bonus: 0.2, repeatFrom: 3, repeatPenalty: 0.25 },
  daily: { freshMatches: 3 },
  ladder: {
    rungs: 10,
    targetShare: [0.15, 0.24, 0.32, 0.39, 0.45, 0.51, 0.57, 0.62, 0.67, 0.72], // #10 → #1
    variance: 0.05, pityXpPerLoss: 0.15, pityMax: 0.6, coachTipAfterLosses: 3,
    cosmeticRanks: [7, 4, 1]
  },
  // Pairs like [a, b] mean "value vs rival #10, value vs rival #1" (rivals play harder as you climb).
  sports: {
    sprint:  { mechanic: "runner",    uses: ["legs", "stamina"],     trains: { legs: 0.6, stamina: 0.4 },
               maxRawScore: 210, cruiseSpeed: 6.5, maxSpeed: 12, toCruisePerSec: 0.45, boostClean: 0.7, boostPerfect: 1.6,
               hitSpeedMult: 0.45, perfectWindowSec: [0.07, 0.24], techWindowPerLevel: 0.002,
               jumpSec: 0.6, jumpHeight: 150, slideSec: 0.65, gapSec: [[1.2, 2.0], [0.8, 1.4]],
               barChance: [0.2, 0.45], doubleChance: [0.0, 0.35], burnPerSec: 0.008, staminaBurnReduction: 0.015, pxPerMeter: 46 },
    penalty: { mechanic: "slingshot", uses: ["legs", "technique"],   trains: { legs: 0.5, technique: 0.5 },
               maxRawScore: 50, maxDragPx: 230, wobblePx: 46, techWobblePerLevel: 0.015,
               flightSec: 0.62, legsFlightPerLevel: 0.006, keeperSweepsPerSec: [0.35, 0.9], keeperReachPx: [70, 112],
               keeperReactSec: [0.42, 0.25], keeperDiveSpeed: [380, 600], targetBonus: 2, resetSec: 0.9,
               points: { center: 1, side: 2, corner: 3 } },
    hoops:   { mechanic: "targets",   uses: ["arms", "technique"],   trains: { arms: 0.5, technique: 0.5 },
               maxRawScore: 110, maxHoops: 3, hoopLifeSec: [3.2, 1.8], spawnEverySec: [0.8, 0.7], moveChance: [0.15, 0.7],
               moveSpeed: [70, 230], flightSec: 0.5, armsFlightPerLevel: 0.006, scatterPx: 20, techScatterPerLevel: 0.014,
               cooldownSec: 0.38, points: { near: 2, far: 3 }, fireStreak: 3, fireBonus: 1 },
    boxing:  { mechanic: "combo",     uses: ["arms", "stamina"],     trains: { arms: 0.6, stamina: 0.4 },
               maxRawScore: 220, attackChance: [0.35, 0.5], dodgeWindowSec: [1.0, 0.55], techWindowPerLevel: 0.006,
               comboLen: [2, 4], comboSecPerKey: [0.8, 0.42], punchDamage: 4, comboBonus: 6, hitPenalty: 8,
               gapSec: [0.7, 0.5] }
  },
  sportOrder: ["sprint", "penalty", "hoops", "boxing"],
  ui: { maxWidthPx: 480, minTapPx: 48, xpFillMs: 900 },
  debug: { enabledByQuery: "debug" }, // ?debug=1
  storage: { saveKey: "oyo_rank_save_v1", logKey: "oyo_rank_log_v1", maxLogEvents: 3000 },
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
  fatigueStates: { fresh: "Fresh", tired: "Tired: performance dropping", exhausted: "Exhausted" },
  awakeIn: (t) => `Can play again in ${t}`,
  fullIn: (t) => `fully rested in ${t}`,
  exhaustedTitle: "Your athlete is exhausted 😴",
  exhaustedBody: (t) => `Fatigue hit 100%. Rest is part of training: you can play again in ${t}. Your progress is saved, so close the tab and come back.`,
  ok: "OK",
  streak: "day streak",
  freshBanner: (n) => `⚡ Fresh Legs: ×2 XP for ${n} more match${n === 1 ? "" : "es"} today`,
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
  tiredTip: "Your athlete is tired, so scores drop a little. At 100% fatigue they need a rest.",
  exhaustedTip: "Fatigue is full: your athlete needs a rest before the next match.",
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
  mech: { sprint: "⌨ Jump & slide", penalty: "🖱 Drag, aim, release", hoops: "🖱 Click the hoops", boxing: "⌨ Combos & dodges" },
  howTo: {
    sprint: ["You run automatically. Clear the obstacles to build speed.", "<kbd>Space</kbd> / <kbd>↑</kbd> / click = <b>jump</b> over hurdles", "<kbd>↓</kbd> / <kbd>S</kbd> = <b>slide</b> under bars", "Jump just before a hurdle for a <b>Perfect</b> speed boost. Hitting one slows you down."],
    penalty: ["<b>Click and drag back</b> from the ball, like a slingshot. The dotted line shows where it goes.", "Pull further = more power. Too far and it flies over the bar.", "Release to shoot. Beat the moving keeper; corners score more.", "Hit a <b>glowing target</b> for +2."],
    hoops: ["Hoops pop up all over the wall. <b>Click a hoop</b> to throw at it.", "The ball takes a moment to fly, so <b>lead moving hoops</b>.", "Small far hoops = 3, big near hoops = 2.", "3 in a row = <b>On Fire</b>: +1 per basket."],
    boxing: ["When the rival <b>drops their guard</b>, type the combo shown with <kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd> (or WASD).", "When they <b>wind up</b>, press the arrow shown to <b>dodge</b>.", "Finish a whole combo for bonus damage. A wrong key breaks it."]
  },
  feedback: { goal: "GOAL!", saved: "Saved!", over: "Over the bar!", wide: "Wide!", weak: "Too weak!", target: "TARGET!", swish: "SWISH!", miss: "Miss", onFire: "ON FIRE!", stumble: "Ouch! Hurdle hit", perfect: "Perfect!", clean: "Clean", dodge: "Dodged!", hit: "Hit!", ouch: "Ouch!", combo: "COMBO!", broken: "Combo broken", tooSlow: "Too slow" },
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
