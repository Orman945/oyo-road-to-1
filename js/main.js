/* Boot, game loop, match controller, input wiring. */
(function () {
  const C = Game.CONFIG, S = Game.STRINGS;
  const $ = (id) => document.getElementById(id);

  // ---------------- Match controller ----------------
  const M = {
    active: null,

    start: function (sport, target) {
      const s = Game.save;
      Game.Prog.refreshTime(s);
      if (Game.Prog.isExhausted(s)) { Game.UI.hub(); return; }
      const rank = s.ladder[sport];
      const rival = Game.Ladder.rival(sport, rank);
      const mech = C.sports[sport].mechanic;
      const ctx = Game.Prog.beforeMatch(s, sport);
      const game = Game.Games[mech].create(sport, { save: s, rival: rival });
      const statMult = Game.Prog.statMult(s, sport), fatigueMult = Game.Prog.fatigueMult(s);
      M.active = {
        sport: sport, rival: rival, target: target, game: game, ctx: ctx, statMult: statMult, fatigueMult: fatigueMult,
        mult: statMult * fatigueMult, phase: "countdown", phaseT: 0, elapsed: 0, paused: false, startedAt: performance.now(),
        playerOpts: Game.Athlete.playerOpts(s), rivalOpts: Game.Athlete.rivalOpts(rival)
      };
      $("match-canvas").style.cursor = game.cursor || "default";
      $("hud-rival").textContent = rival.name + " " + target;
      $("hud-target").style.left = "calc(" + Math.min(100, 100 * target / M.barMax()) + "% - 2px)";
      $("pause-overlay").classList.add("hidden");
      Game.UI.show("match");
      M.showCountdown(C.match.countdownSec);
      Game.Log.event("match_start", {
        sport: sport, rivalRank: rank, fatigue: Math.round(s.fatigue), isFresh: ctx.isFresh, sameSportCount: ctx.sameSportCount,
        statsUsed: C.sports[sport].uses.reduce((o, k) => (o[k] = s.stats[k].level, o), {})
      });
    },

    barMax: function () { const a = M.active; return Math.max(a.target * 1.6, 1); },

    showCountdown: function (n) {
      const el = $("countdown");
      el.classList.remove("hidden");
      el.innerHTML = n > 0 ? `${n}<div class="small">${S.howTo[M.active.sport].join("<br>")}</div>` : S.countdownGo;
      Game.Audio.play(n > 0 ? "countdown" : "whistle");
    },

    key: function (k, down) {
      const a = M.active;
      if (!a || a.paused || a.phase !== "play") return;
      a.game.key(k, down);
    },
    pointer: function (type, x, y, btn) {
      const a = M.active;
      if (!a || a.paused || a.phase !== "play") return;
      a.game.pointer(type, x, y, btn);
    },

    pause: function (on) {
      const a = M.active;
      if (!a || a.phase === "done") return;
      a.paused = on;
      const el = $("pause-overlay");
      if (on) {
        el.innerHTML = `${S.paused}<button id="pz-resume" class="btn-primary">${S.resume}</button><button id="pz-quit">${S.quit}</button>`;
        el.classList.remove("hidden");
        $("pz-resume").onclick = () => M.pause(false);
        $("pz-quit").onclick = () => M.finish(true);
      } else el.classList.add("hidden");
    },

    update: function (dt) {
      const a = M.active;
      if (!a || a.paused) return;
      a.phaseT += dt;
      if (a.phase === "countdown") {
        const left = C.match.countdownSec - Math.floor(a.phaseT);
        if (a.phaseT >= C.match.countdownSec + 0.5) { a.phase = "play"; a.phaseT = 0; $("countdown").classList.add("hidden"); }
        else if (left !== a.lastCount) { a.lastCount = left; M.showCountdown(Math.max(0, left)); }
        return;
      }
      if (a.phase === "play") {
        a.elapsed += dt;
        a.game.update(dt);
        const finishedEarly = a.game.finished && a.game.finished();
        if (a.elapsed >= C.match.durationSec || finishedEarly) {
          a.phase = "done"; a.phaseT = 0;
          const el = $("countdown"); el.classList.remove("hidden"); el.innerHTML = S.timeUp;
          Game.Audio.play("whistle");
        }
        M.hud();
      } else if (a.phase === "done" && a.phaseT > 1.1) {
        $("countdown").classList.add("hidden");
        M.finish(false);
      }
    },

    hud: function () {
      const a = M.active;
      const final = Math.round(a.game.raw() * a.mult);
      $("hud-timer").textContent = Math.max(0, Math.ceil(C.match.durationSec - a.elapsed));
      $("hud-score").textContent = S.you + " " + final;
      const f = $("hud-fill");
      f.style.width = Math.min(100, 100 * final / M.barMax()) + "%";
      // compare to rival's pace for time-based sports, or to the full target otherwise
      f.classList.toggle("behind", final <= a.target);
    },

    draw: function (t) {
      const a = M.active;
      if (!a || Game.UI.current !== "match") return;
      const f = Game.UI.fitCanvas($("match-canvas"));
      f.ctx.clearRect(0, 0, f.w, f.h);
      a.game.draw(f.ctx, f.w, f.h, { t: t, elapsed: a.elapsed, duration: C.match.durationSec, target: a.target, mult: a.mult, playerOpts: a.playerOpts, rivalOpts: a.rivalOpts });
    },

    finish: function (quit) {
      const a = M.active, s = Game.save;
      if (!a) return;
      M.active = null;
      $("pause-overlay").classList.add("hidden");
      $("countdown").classList.add("hidden");
      const sport = a.sport;
      const durationMs = Math.round(performance.now() - a.startedAt);
      s.totalPlayMs = (s.totalPlayMs || 0) + durationMs;
      const raw = a.game.raw();
      const final = Math.round(raw * a.mult);
      if (quit) {
        Game.Log.event("match_end", { sport: sport, rivalRank: a.rival.rank, result: "quit", rawScore: Math.round(raw * 10) / 10, finalScore: final, rivalTarget: a.target, statMult: +a.statMult.toFixed(3), fatigueMult: +a.fatigueMult.toFixed(3), durationMs: durationMs });
        Game.Storage.save();
        Game.UI.hub();
        return;
      }
      const won = final > a.target;
      const prevPct = {};
      Game.Prog.STAT_KEYS.forEach((k) => { const st = s.stats[k]; prevPct[k] = st.level >= C.stats.maxLevel ? 100 : Math.round(100 * st.xp / Game.Prog.xpForNext(st.level)); });
      const xp = Game.Prog.computeXp(s, sport, final, won, a.ctx);
      const levelUps = Game.Prog.addXp(s, xp.perStat);
      const lad = Game.Ladder.applyResult(s, sport, won);
      Game.Prog.afterMatch(s, sport);
      Game.Log.event("match_end", { sport: sport, rivalRank: a.rival.rank, result: won ? "win" : "lose", rawScore: Math.round(raw * 10) / 10, finalScore: final, rivalTarget: a.target, statMult: +a.statMult.toFixed(3), fatigueMult: +a.fatigueMult.toFixed(3), durationMs: durationMs });
      Game.Log.event("xp_gain", { sport: sport, perStat: xp.perStat, mults: xp.mults });
      levelUps.forEach((u) => Game.Log.event("level_up", { stat: u.stat, newLevel: u.to }));
      if (won) Game.Log.event("rank_up", { sport: sport, newRank: lad.newRank, attemptsAtThisRival: lad.attempts });
      let coachTip = null;
      if (!won && s.lossStreakVsRival[sport] >= C.ladder.coachTipAfterLosses) {
        const stat = Game.Prog.weakStatFor(s, sport), sports = Game.Prog.sportsTraining(stat);
        coachTip = S.coachTip(a.rival.name, S.stats[stat], S.sports[sports[0]], S.sports[sports[1] || sports[0]]);
        Game.Log.event("coach_tip_shown", { sport: sport, rivalRank: a.rival.rank, losses: s.lossStreakVsRival[sport] });
      }
      if (!s.champion && Game.Ladder.isChampion(s)) {
        s.champion = true; s.championSeen = false;
        if (s.cosmetics.indexOf("gold") < 0) s.cosmetics.push("gold");
        s.outfit = "gold";
        Game.Log.event("champion", { totalMatches: s.totalMatches, totalPlayMs: s.totalPlayMs, daysSinceFirstPlay: Game.daysBetween(s.firstPlayDate, Game.dateStr()) });
      }
      Game.Storage.save();
      Game.UI.result({ sport: sport, rival: a.rival, target: a.target, raw: raw, final: final, won: won, statMult: a.statMult, fatigueMult: a.fatigueMult, xp: xp, levelUps: levelUps, ladder: lad, coachTip: coachTip, prevPct: prevPct });
    }
  };
  Game.Match = M;

  // ---------------- Input ----------------
  $("btn-pause").addEventListener("click", () => M.pause(true));
  const mc = $("match-canvas");
  function canvasXY(e) {
    const r = mc.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * mc.offsetWidth, (e.clientY - r.top) / r.height * mc.offsetHeight];
  }
  mc.addEventListener("pointerdown", (e) => { e.preventDefault(); const [x, y] = canvasXY(e); M.pointer("down", x, y, e.button); });
  window.addEventListener("pointermove", (e) => { if (!M.active) return; const [x, y] = canvasXY(e); M.pointer("move", x, y, e.button); });
  window.addEventListener("pointerup", (e) => { if (!M.active) return; const [x, y] = canvasXY(e); M.pointer("up", x, y, e.button); });
  mc.addEventListener("contextmenu", (e) => e.preventDefault());
  document.addEventListener("pointerdown", () => Game.Audio.unlock(), { once: true });

  const KEYMAP = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", Space: "space" };
  document.addEventListener("keydown", (e) => {
    const a = M.active;
    if (a && Game.UI.current === "match") {
      if (e.code === "Escape") { M.pause(!a.paused); e.preventDefault(); return; }
      const k = KEYMAP[e.code];
      if (k) { e.preventDefault(); if (!e.repeat) M.key(k, true); }
      return;
    }
    if (e.repeat) return;
    if (!$("modal").classList.contains("hidden")) {
      if (e.code === "Escape" || e.code === "Enter") { $("modal").classList.add("hidden"); e.preventDefault(); }
      return;
    }
    if (e.code === "Enter" || e.code === "Space") {
      const btn = document.querySelector(".screen.active [data-primary]");
      if (btn) { e.preventDefault(); btn.click(); }
    }
    if (e.code === "Escape" && ["rival", "athlete", "settings", "result"].indexOf(Game.UI.current) >= 0) Game.UI.hub();
  });
  document.addEventListener("keyup", (e) => { const k = KEYMAP[e.code]; if (k && M.active) M.key(k, false); });

  // ---------------- Stage scaling (fixed 1280×720, letterboxed) ----------------
  function fitStage() {
    const app = $("app"), sc = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    Game.stageScale = sc;
    app.style.transform = `scale(${sc})`;
    app.style.left = Math.round((window.innerWidth - 1280 * sc) / 2) + "px";
    app.style.top = Math.round((window.innerHeight - 720 * sc) / 2) + "px";
  }
  window.addEventListener("resize", fitStage);
  fitStage();
  setInterval(() => Game.UI.tick(), 1000);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && M.active && M.active.phase !== "done") M.pause(true);
    if (!document.hidden && Game.save && Game.UI.current === "hub") Game.UI.hub();
  });

  // ---------------- Loop ----------------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    M.update(dt);
    M.draw(t);
    Game.UI.drawFrame(t);
    Game.FX.draw(dt);
    if (Game.Debug) Game.Debug.frame(dt);
    requestAnimationFrame(frame);
  }

  // ---------------- Boot ----------------
  function boot() {
    if (Game.Debug) Game.Debug.init(); // may set a time override before the save is read
    Game.save = Game.Storage.load();
    const s = Game.save;
    Game.Prog.refreshTime(s);
    s.sessions = (s.sessions || 0) + 1;
    Game.Storage.save();
    Game.Log.event("session_start", {
      sessions: s.sessions, daysSinceFirstPlay: Game.daysBetween(s.firstPlayDate, Game.dateStr()),
      device: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "mobile" : "desktop",
      fatigue: Math.round(s.fatigue), streak: s.daily.streak
    });
    Game.UI.title();
    if (Game.Debug) Game.Debug.render();
    requestAnimationFrame(frame);
  }
  boot();
})();
