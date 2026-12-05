/* Save / load / reset. Schema version 1 (see PRD 7.2). */
(function () {
  const C = Game.CONFIG;

  // Single time source; debug can override it (?date=YYYY-MM-DD or offset minutes).
  Game.timeOffsetMs = 0;
  Game.now = function () { return new Date(Date.now() + Game.timeOffsetMs); };
  Game.dateStr = function (d) {
    d = d || Game.now();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  };
  Game.daysBetween = function (a, b) { // a, b = "YYYY-MM-DD"; returns b - a in days
    const da = new Date(a + "T12:00:00"), db = new Date(b + "T12:00:00");
    return Math.round((db - da) / 86400000);
  };

  function randomId() {
    const chars = "abcdefghjkmnpqrstuvwxyz23456789";
    let s = "";
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function defaultSave() {
    const today = Game.dateStr();
    const ladder = {}, losses = {};
    C.sportOrder.forEach((s) => { ladder[s] = 10; losses[s] = 0; });
    return {
      version: 1,
      stats: { legs: { level: 1, xp: 0 }, arms: { level: 1, xp: 0 }, stamina: { level: 1, xp: 0 }, technique: { level: 1, xp: 0 } },
      fatigue: 0,
      exhausted: false,
      fatigueUpdatedAt: Game.now().toISOString(),
      ladder: ladder,               // next rival's rank per sport (10 = facing #10, 0 = you are #1)
      lossStreakVsRival: losses,
      lastSport: null,
      sameSportCount: 0,
      daily: { date: today, matchesToday: 0, streak: 0, bestStreak: 0, lastPlayDate: null },
      cosmetics: ["base"],
      outfit: "base",
      champion: false,
      settings: { muted: false },
      playerId: randomId(),
      firstPlayDate: today,
      sessions: 0,
      totalMatches: 0,
      totalPlayMs: 0,
      seenIntro: false
    };
  }

  function migrate(s) {
    // Fill any missing fields from the default (forward-compatible stub).
    const d = defaultSave();
    for (const k in d) if (s[k] === undefined) s[k] = d[k];
    C.sportOrder.forEach((sp) => {
      if (s.ladder[sp] === undefined) s.ladder[sp] = 10;
      if (s.lossStreakVsRival[sp] === undefined) s.lossStreakVsRival[sp] = 0;
    });
    return s;
  }

  Game.Storage = {
    defaultSave: defaultSave,
    load: function () {
      try {
        const raw = localStorage.getItem(C.storage.saveKey);
        if (!raw) return defaultSave();
        const s = JSON.parse(raw);
        if (!s || s.version !== 1) return defaultSave();
        return migrate(s);
      } catch (e) {
        return defaultSave();
      }
    },
    save: function () {
      try { localStorage.setItem(C.storage.saveKey, JSON.stringify(Game.save)); } catch (e) { /* storage full or blocked */ }
    },
    reset: function () {
      try { localStorage.removeItem(C.storage.saveKey); } catch (e) {}
      Game.save = defaultSave();
      Game.Storage.save();
    }
  };
})();
