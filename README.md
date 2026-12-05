# Road to #1 (working title) · OYO Studios

Build your athlete from zero by playing 25-second sports mini-games. Every match trains your Legs, Arms, Stamina and Technique, and your growing stats let you climb a 10-rival ladder in each sport until you're #1 in everything.

Course project for "Tech, Data and AI in Gaming" (Assignment #3). Built from `prds/sports-character-game-prd.md` (PRD v1).

## Play

- **Online:** GitHub Pages link (see the repo's About box once Pages is on).
- **Offline:** download the repo and double-click `index.html`. No install, no build step, no backend.
- **Controls**

| Sport | Phone | Keyboard |
|---|---|---|
| Sprint | tap LEFT / RIGHT in turn, on the green ring | ← → or A D |
| Penalty Kicks | tap to aim, tap for power | Space |
| Hoops | tap to set angle, tap for power | Space |
| Boxing | BLOCK on red shield, PUNCH on green fist | J / K or ← → |
| Pause | II button | Esc |

## Files

```
index.html            screens (one <section> per screen)
css/style.css         layout, colors, animations
js/config.js          CONFIG (every balance number), STRINGS (every text), BOTS (40 invented rivals)
js/storage.js         save/load/reset (localStorage "oyo_rank_save_v1"), Game.now() time source
js/analytics.js       playtest event log (localStorage "oyo_rank_log_v1") + export
js/audio.js           WebAudio sound effects (no audio files)
js/progression.js     stats, XP, fatigue, variety, pity, Fresh Legs, streak, coach pick
js/ladder.js          rivals, targets, rank-ups, outfit unlocks
js/athlete.js         athlete + rival drawing (Canvas, scales with stats)
js/games/rhythm.js    Sprint
js/games/meter.js     Penalty Kicks + Hoops (one template)
js/games/reaction.js  Boxing
js/ui.js              screens, toasts, confetti
js/debug.js           ?debug=1 panel + grind simulator
js/main.js            boot, loop, match controller, input
```

## Tuning (CONFIG)

All balance numbers live in `js/config.js` → `Game.CONFIG`. Change a value, reload, done. Bump `CONFIG.version` for every playtest build (it's shown in Settings and written into every log event).

Final score = raw skill score × statMult × fatigueMult. You win if your final score is **higher** than the rival's target.

### Balance choices in v0.1.0 (changed from the PRD defaults, and why)

The grind simulator showed the PRD defaults were far too slow (about 12 h to #1 at average skill, and #1 was impossible because target 0.93 > any realistic skill × stats). Changes:

| Value | PRD | v0.1.0 | Why |
|---|---|---|---|
| `stats.xpBase` / `xpExponent` | 20 / 1.5 | 5 / 1.2 | hit the 4–6 h target |
| `ladder.targetShare` (#10→#1) | 0.15 … 0.93 | 0.15, 0.24, 0.32, 0.39, 0.45, 0.51, 0.57, 0.62, 0.67, 0.72 | #1 must be beatable by an average player (skill 0.75) with near-max stats |
| `fatigue.perMatch` | 14 | 8 | at 14, fatigue maxed after ~7 matches and crushed both score and XP |
| `fatigue.maxPenalty` | 0.35 | 0.25 | same |
| `fatigue.recoverPerMinute` | 1.5 | 2 | same |
| `sprint.greenWindowMs` | 220 | 140 | plus a "too fast" rule, so button-mashing scores ~0 and rhythm wins |

Simulator result (skill 0.75, 20-minute sessions, 3 a day, 40 s per match):
**all sports #5 after ~65 min of play, all #1 after ~4.7–5 h (5–6 days)**. Skill 0.9 → about 2.5 h. Skill 0.5 never reaches #1 (by design: casual players top out around #2–#4).

Real players will tell us what "skill 0.75" really means per sport. Use the playtest logs to retune `targetShare` per rank.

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

- Built in one pass (M1–M9 landed together in v0.1.0); tested in headless Chrome at 360×640 (touch) and desktop, no console errors in a full session including the Champion path.
- The "10-second understanding" and "first win within 2 matches" criteria need real people: check them at the first playtest.
- 60 fps on a mid-range phone not yet measured on a real device.
- Google Font (Rubik) is the only external request; falls back to `system-ui` offline.
- "Later" items from the PRD (5th sport, music, Hebrew, share card, tournaments) are not built.

All art is drawn in code and all sounds are synthesized. No real athletes, teams, leagues, brands or third-party characters.
