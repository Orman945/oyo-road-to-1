/* ?debug=1 panel + "Simulate grind". ?date=YYYY-MM-DD overrides today's date (works without debug too). */
(function () {
  const C = Game.CONFIG;

  // ---------- Grind simulator (no DOM; also runnable from Node for tuning) ----------
  Game.Sim = {
    // skill = average raw score share (0..1). Plays sessions of `sessionMin` minutes, `sessionsPerDay` a day.
    run: function (skill, opts) {
      opts = Object.assign({ maxMatches: 3000, secPerMatch: 40, sessionMin: 20, sessionsPerDay: 3, noise: 0.08 }, opts || {});
      const savedOffset = Game.timeOffsetMs;
      const start = new Date(2030, 0, 1, 9, 0, 0).getTime();
      let clock = start;
      const setClock = () => { Game.timeOffsetMs = clock - Date.now(); };
      setClock();
      const s = Game.Storage.defaultSave();
      const reach = {}; C.sportOrder.forEach((sp) => { reach[sp] = { r5: null, r1: null }; });
      let matches = 0, playSec = 0, sessionSec = 0, sessionsToday = 0, wins = 0, rests = 0;
      const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
      while (matches < opts.maxMatches) {
        Game.Prog.refreshTime(s, new Date(clock));
        if (s.exhausted) { // forced rest: wait (not counted as play time)
          clock += (Game.Prog.awakeInSec(s) + 1) * 1000; setClock(); rests++;
          Game.Prog.refreshTime(s, new Date(clock)); sessionSec = 0;
        }
        let sp = Game.Prog.coachPick(s);
        if (!sp) break; // champion everywhere
        const target = Game.Ladder.rollTarget(sp, s.ladder[sp]);
        const ctx = Game.Prog.beforeMatch(s, sp);
        const share = Math.max(0, Math.min(1, skill + gauss() * opts.noise));
        const final = Math.round(C.sports[sp].maxRawScore * share * Game.Prog.statMult(s, sp) * Game.Prog.fatigueMult(s));
        const won = final > target;
        const xp = Game.Prog.computeXp(s, sp, final, won, ctx);
        Game.Prog.addXp(s, xp.perStat);
        Game.Ladder.applyResult(s, sp, won);
        Game.Prog.afterMatch(s, sp);
        matches++; wins += won ? 1 : 0;
        clock += opts.secPerMatch * 1000; playSec += opts.secPerMatch; sessionSec += opts.secPerMatch; setClock();
        const mins = Math.round(playSec / 60);
        C.sportOrder.forEach((k) => {
          if (reach[k].r5 === null && s.ladder[k] + 1 <= 5) reach[k].r5 = { matches: matches, min: mins };
          if (reach[k].r1 === null && s.ladder[k] < 1) reach[k].r1 = { matches: matches, min: mins };
        });
        if (sessionSec >= opts.sessionMin * 60) {
          sessionSec = 0; sessionsToday++;
          if (sessionsToday >= opts.sessionsPerDay) { // sleep to next morning
            sessionsToday = 0;
            const d = new Date(clock); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); clock = d.getTime();
          } else clock += 3 * 3600 * 1000; // 3 h break
          setClock();
        }
      }
      Game.timeOffsetMs = savedOffset;
      const all5 = Math.max(...C.sportOrder.map((k) => (reach[k].r5 ? reach[k].r5.min : Infinity)));
      const all1 = Math.max(...C.sportOrder.map((k) => (reach[k].r1 ? reach[k].r1.min : Infinity)));
      return { skill: skill, matches: matches, rests: rests, winRate: +(wins / matches).toFixed(2), reach: reach, minutesToAll5: all5, minutesToAll1: all1,
        days: Game.daysBetween(Game.dateStr(new Date(start)), Game.dateStr(new Date(clock))) + 1,
        finalLevels: Game.Prog.STAT_KEYS.reduce((o, k) => (o[k] = s.stats[k].level, o), {}) };
    },
    format: function (r) {
      let out = `skill ${r.skill}: ${r.matches} matches, win rate ${r.winRate}, ${r.days} days, ${r.rests} forced rests\n`;
      C.sportOrder.forEach((k) => {
        const a = r.reach[k];
        out += `  ${k.padEnd(8)} #5: ${a.r5 ? a.r5.matches + " m / " + a.r5.min + " min" : "—"}   #1: ${a.r1 ? a.r1.matches + " m / " + (a.r1.min / 60).toFixed(1) + " h" : "—"}\n`;
      });
      out += `  all #5: ${r.minutesToAll5} min · all #1: ${(r.minutesToAll1 / 60).toFixed(1)} h\n  levels ${JSON.stringify(r.finalLevels)}\n`;
      return out;
    }
  };

  if (typeof document === "undefined") return;
  const params = new URLSearchParams(location.search);

  // Date override works in any mode: ?date=2026-12-06 (keeps the current time of day)
  if (params.get("date")) {
    const d = params.get("date").split("-").map(Number);
    if (d.length === 3) {
      const now = new Date(); const target = new Date(d[0], d[1] - 1, d[2], now.getHours(), now.getMinutes(), now.getSeconds());
      Game.timeOffsetMs = target - now;
    }
  }
  Game.debugOn = params.get(C.debug.enabledByQuery) === "1";
  if (!Game.debugOn) return;

  let fps = 60, simOut = "", minimized = window.innerWidth < 760;
  const D = {
    init: function () {},
    frame: function (dt) {
      if (dt > 0) fps = fps * 0.95 + (1 / dt) * 0.05;
      const el = document.getElementById("dbg-fps");
      if (el) el.textContent = Math.round(fps) + " fps · fatigue " + Math.round(Game.save.fatigue) + " · " + Game.now().toLocaleString();
    },
    render: function () {
      const p = document.getElementById("debug-panel");
      p.classList.remove("hidden");
      p.classList.toggle("min", minimized);
      const s = Game.save;
      const sp = Game.Match.active ? Game.Match.active.sport : (s.lastSport || "sprint");
      const nextRank = Math.max(1, s.ladder[sp]);
      p.innerHTML = `<div class="dbg-head"><b>${Game.STRINGS.debugTitle}</b> v${C.version} <button id="dbg-min">_</button></div>
        <div id="dbg-fps"></div>
        <div><button data-d="lv">+10 levels all</button><button data-d="f0">fatigue 0</button><button data-d="f100">fatigue 100</button>
        <button data-d="win">win match</button><button data-d="r2">all ranks → #2 rival</button><button data-d="hour">+1 hour</button><button data-d="day">+1 day</button></div>
        <div>targetShare #${nextRank} (${sp}): <span id="v-ts">${Game.Ladder.share(nextRank)}</span>
          <input type="range" min="0.05" max="1" step="0.01" value="${Game.Ladder.share(nextRank)}" id="r-ts"></div>
        <div>xpBase: <span id="v-xb">${C.stats.xpBase}</span><input type="range" min="2" max="60" step="1" value="${C.stats.xpBase}" id="r-xb"></div>
        <div>fatigue.perMatch: <span id="v-fp">${C.fatigue.perMatch}</span><input type="range" min="0" max="40" step="1" value="${C.fatigue.perMatch}" id="r-fp"></div>
        <div>Simulate grind (skill): <button data-sim="0.5">0.5</button><button data-sim="0.75">0.75</button><button data-sim="0.9">0.9</button></div>
        <pre id="dbg-sim">${simOut}</pre>
        <div>CONFIG.sports.${sp}</div><pre>${JSON.stringify(C.sports[sp], null, 1)}</pre>`;
      document.getElementById("dbg-min").onclick = () => { minimized = !minimized; p.classList.toggle("min", minimized); };
      p.querySelectorAll("[data-d]").forEach((b) => b.onclick = () => D.action(b.dataset.d));
      p.querySelectorAll("[data-sim]").forEach((b) => b.onclick = () => {
        document.getElementById("dbg-sim").textContent = "running…";
        setTimeout(() => { const r = Game.Sim.run(+b.dataset.sim); simOut = Game.Sim.format(r); document.getElementById("dbg-sim").textContent = simOut; console.log(r); }, 20);
      });
      const slider = (id, v, fn) => document.getElementById(id).oninput = (e) => { fn(+e.target.value); document.getElementById(v).textContent = e.target.value; };
      slider("r-ts", "v-ts", (x) => { C.ladder.targetShare[Game.Ladder.idx(nextRank)] = x; });
      slider("r-xb", "v-xb", (x) => { C.stats.xpBase = x; });
      slider("r-fp", "v-fp", (x) => { C.fatigue.perMatch = x; });
    },
    action: function (a) {
      const s = Game.save;
      if (a === "lv") Game.Prog.STAT_KEYS.forEach((k) => { s.stats[k].level = Math.min(C.stats.maxLevel, s.stats[k].level + 10); s.stats[k].xp = 0; });
      if (a === "f0") { s.fatigue = 0; s.exhausted = false; }
      if (a === "f100") { s.fatigue = 100; s.exhausted = true; }
      if (a === "r2") C.sportOrder.forEach((k) => { s.ladder[k] = Math.min(s.ladder[k], 2); });
      if (a === "hour") Game.timeOffsetMs += 3600 * 1000;
      if (a === "day") Game.timeOffsetMs += 86400 * 1000;
      if (a === "win" && Game.Match.active) {
        const m = Game.Match.active; const g = m.game; const need = (m.target + 1) / m.mult;
        g.raw = () => need; m.elapsed = C.match.durationSec; if (m.phase === "countdown") { m.phase = "play"; document.getElementById("countdown").classList.add("hidden"); }
      }
      if (a === "f0" || a === "f100") s.fatigueUpdatedAt = Game.now().toISOString();
      Game.Storage.save();
      if (Game.UI.current === "hub") Game.UI.hub();
      D.render();
    }
  };
  Game.Debug = D;
})();
