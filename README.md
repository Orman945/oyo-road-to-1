# Road to #1 (working title) · OYO Studios

Build your athlete from zero by playing 25-second sports mini-games. Every match trains your Legs, Arms, Stamina and Technique, and your growing stats let you climb a 10-rival ladder in each sport until you're #1 in everything.

Course project for "Tech, Data and AI in Gaming" (Assignment #3). Built from `prds/sports-character-game-prd.md` (PRD v1).

## Play

- **Online:** https://orman945.github.io/oyo-road-to-1/
- **Old version (v0.1.0, mobile-style, for the course video):** https://orman945.github.io/oyo-road-to-1/v0.1/ (separate save)
- **Offline:** download the repo and double-click `index.html`. No install, no build step, no backend.
- **Made for desktop** (keyboard + mouse). The game is a fixed 1280×720 stage that scales to any window size.

| Sport | Mechanic | Controls |
|---|---|---|
| Sprint: Hurdle Run | auto-runner, timing | <kbd>Space</kbd>/<kbd>↑</kbd>/click = jump hurdles, <kbd>↓</kbd>/<kbd>S</kbd> = slide under bars. Jump just before a hurdle = Perfect boost |
| Penalty Kicks | slingshot aiming | mouse: press, drag back, release. Pull sets direction + power; beat the moving keeper; +2 targets |
| Hoops: Rapid-Fire | click targets, lead moving ones | mouse: click a hoop to throw. Far/small = 3, near/big = 2, 3 in a row = On Fire +1 |
| Boxing | keyboard combos + dodges | guard down → type the arrow combo; wind-up → press the arrow shown to dodge (arrows or WASD) |
| Any | | <kbd>Esc</kbd> = pause, <kbd>Enter</kbd> = start / rematch |

## Fatigue (hard limit)

Every match adds fatigue (`perMatch`, less with high Stamina). From `tiredFrom` (60%) your scores drop (up to −25% at 100%). At **100% the athlete is exhausted**: no matches until fatigue recovers to `wakeAt` (40%). The hub shows a live "Can play again in mm:ss" countdown (20 min with default values). Fatigue also resets on a new day.

## Files

```
index.html            screens (one <section> per screen)
css/style.css         layout (1280×720 stage), colors, animations
js/config.js          CONFIG (every balance number), STRINGS (every text), BOTS (40 invented rivals)
js/storage.js         save/load/reset (localStorage "oyo_rank_save_v1"), Game.now() time source
js/analytics.js       playtest event log (localStorage "oyo_rank_log_v1") + export
js/audio.js           WebAudio sound effects (no audio files)
js/progression.js     stats, XP, fatigue/exhaustion, variety, pity, Fresh Legs, streak, coach pick
js/ladder.js          rivals, targets, rank-ups, outfit unlocks
js/athlete.js         athlete + rival drawing (Canvas, scales with stats)
js/games/runner.js    Sprint (Hurdle Run)
js/games/slingshot.js Penalty Kicks
js/games/targets.js   Hoops (Rapid-Fire)
js/games/combo.js     Boxing
js/ui.js              screens, toasts, confetti, live countdowns
js/debug.js           ?debug=1 panel + grind simulator
js/main.js            boot, stage scaling, loop, match controller, input
```

## Tuning (CONFIG)

All balance numbers live in `js/config.js` → `Game.CONFIG`. Bump `CONFIG.version` for every playtest build (shown in Settings and written into every log event). Pairs like `[a, b]` mean "value vs rival #10, value vs rival #1".

Final score = raw skill score × statMult × fatigueMult. You win if your final score is **higher** than the rival's target. Each sport's `maxRawScore` is set from a perfect-play bot (v0.2.0: Sprint 210 m, Penalty 50, Hoops 110, Boxing 220).

### v0.2.0 balance (simulator, average skill 0.75, 40 s per match, forced rests not counted as play)
**#5 in every sport after ~40 min of play, #1 everywhere after ~5 h.** Skill 0.9 → ~2 h. Skill 0.5 never reaches #1 (tops out around #2–#4).
Key values: `xpBase 10`, `xpExponent 1.2`, `targetShare 0.15 … 0.72`, fatigue `perMatch 12`, `recoverPerMinute 3`, `wakeAt 40`.
The PRD v1 defaults were much slower (about 12 h to #1, and #1 unbeatable), see git history for v0.1.0 notes.

## Debug and playtest tools

- `?debug=1` → debug panel (tap `_` to open on phones): FPS, +10 levels, fatigue 0/100, win match, ranks to #2, +1 hour, +1 day, sliders for next rival's targetShare / xpBase / fatigue.perMatch, **Simulate grind** at skill 0.5 / 0.75 / 0.9, and the active sport's CONFIG. The result screen also shows `raw × statMult × fatigueMult`.
- `?date=2026-12-06` → pretend today is that date (tests Fresh Legs, streak, daily fatigue reset). Works with or without debug.
- **Export playtest log:** Settings → Export playtest log. Copies JSON to the clipboard and downloads `rank-log-<playerId>-<date>.json`. Ask each playtester to send this file.
- Logged events: `session_start, match_start, match_end, xp_gain, level_up, rank_up, coach_tip_shown, fatigue_warning_shown, champion, screen_view, settings_reset`.

## Ladder storage note

`save.ladder[sport]` holds the rank of the **next rival** (10 = first rival, player shown as "Unranked"; 0 = player is #1). The player's own rank is `ladder + 1`.

## Publish a new version

1. Bump `CONFIG.version` in `js/config.js`.
2. Commit and push to `main`. GitHub Pages updates in about a minute.
3. Log the version on the Trello card, and film a short clip of what changed for the course video.

## Known issues / not yet done

- v0.2.0 (5.12): desktop redesign. 4 different mechanics, fatigue is now a hard limit with a rest timer (Omer's call, replaces the PRD's "never blocks play" rule).
- Tested in headless Chrome at 1366×768 and 1920×1080, no console errors. Phones are not supported in v0.2 (boxing and sprint need a keyboard).
- `maxRawScore` values come from bots; real playtests will show what "average skill" means per sport. Retune `targetShare` from the logs.
- The "10-second understanding" and "first win within 2 matches" criteria need real people.
- Google Font (Rubik) is the only external request; falls back to `system-ui` offline.

All art is drawn in code and all sounds are synthesized. No real athletes, teams, leagues, brands or third-party characters.
