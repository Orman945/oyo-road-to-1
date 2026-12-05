/* Stats, XP, levels, fatigue, variety, pity, daily bonus, streak, coach pick.
   Every function takes the save object `s` so the debug simulator can reuse it. */
(function () {
  const C = Game.CONFIG;
  const STAT_KEYS = ["legs", "arms", "stamina", "technique"];

  const P = {
    STAT_KEYS: STAT_KEYS,

    xpForNext: function (level) {
      return Math.round(C.stats.xpBase * Math.pow(level, C.stats.xpExponent));
    },

    statMult: function (s, sport) {
      const u = C.sports[sport].uses;
      const avg = (s.stats[u[0]].level + s.stats[u[1]].level) / 2;
      return C.stats.minMult + (C.stats.maxMult - C.stats.minMult) * (avg - 1) / (C.stats.maxLevel - 1);
    },

    fatigueMult: function (s) {
      // No effect while fresh; from tiredFrom to 100 performance drops linearly by up to maxPenalty.
      const f = s.fatigue, from = C.fatigue.tiredFrom;
      return f <= from ? 1 : 1 - ((f - from) / (100 - from)) * C.fatigue.maxPenalty;
    },

    fatigueGain: function (s) {
      return C.fatigue.perMatch * Math.max(0, 1 - s.stats.stamina.level * C.fatigue.staminaReductionPerLevel);
    },

    // Real-time recovery + new-day reset + streak expiry. Call on boot and before showing the hub.
    refreshTime: function (s, nowDate) {
      nowDate = nowDate || Game.now();
      const today = Game.dateStr(nowDate);
      const last = new Date(s.fatigueUpdatedAt);
      const mins = Math.max(0, (nowDate - last) / 60000);
      s.fatigue = Math.max(0, s.fatigue - mins * C.fatigue.recoverPerMinute);
      s.fatigueUpdatedAt = nowDate.toISOString();
      if (s.daily.date !== today) {
        s.daily.date = today;
        s.daily.matchesToday = 0;
        if (C.fatigue.resetOnNewDay) s.fatigue = 0;
      }
      if (s.exhausted && s.fatigue <= C.fatigue.wakeAt) s.exhausted = false;
      if (s.daily.lastPlayDate && Game.daysBetween(s.daily.lastPlayDate, today) > 1) s.daily.streak = 0;
    },

    isExhausted: function (s) { return !!s.exhausted; },
    isTired: function (s) { return s.fatigue >= C.fatigue.tiredFrom; },
    // Seconds until the athlete can play again (0 if not exhausted).
    awakeInSec: function (s) { return s.exhausted ? Math.max(0, (s.fatigue - C.fatigue.wakeAt) / C.fatigue.recoverPerMinute * 60) : 0; },
    fullRestSec: function (s) { return Math.max(0, s.fatigue / C.fatigue.recoverPerMinute * 60); },
    fmtTime: function (sec) {
      sec = Math.ceil(sec); const m = Math.floor(sec / 60), ss = sec % 60;
      return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}:${String(ss).padStart(2, "0")}`;
    },

    isFresh: function (s) { return s.daily.matchesToday < C.daily.freshMatches; },
    freshLeft: function (s) { return Math.max(0, C.daily.freshMatches - s.daily.matchesToday); },

    // Score for a given raw skill score.
    finalScore: function (s, sport, raw) {
      return Math.round(raw * P.statMult(s, sport) * P.fatigueMult(s));
    },

    // Called at match end, BEFORE ladder changes. Returns an XP breakdown.
    computeXp: function (s, sport, finalScore, won, ctx) {
      const sc = C.sports[sport];
      const base = C.xp.perMatchBase + C.xp.scoreFactor * Math.min(1, finalScore / sc.maxRawScore);
      const m = {
        win: won ? C.xp.winMult : 1,
        fresh: ctx.isFresh ? C.xp.freshMult : 1,
        variety: 1,
        pity: 1 + Math.min(C.ladder.pityMax, ctx.lossesBefore * C.ladder.pityXpPerLoss)
      };
      if (ctx.sameSportCount >= C.variety.repeatFrom) m.variety = 1 - C.variety.repeatPenalty;
      else if (ctx.lastSport && ctx.lastSport !== sport) m.variety = 1 + C.variety.bonus;
      const total = base * m.win * m.fresh * m.variety * m.pity;
      const perStat = {};
      for (const k in sc.trains) perStat[k] = Math.round(total * sc.trains[k]);
      return { base: base, mults: m, total: Math.round(total), perStat: perStat };
    },

    // Adds XP; returns [{stat, from, to}] level-ups.
    addXp: function (s, perStat) {
      const ups = [];
      for (const k in perStat) {
        const st = s.stats[k];
        const from = st.level;
        if (st.level >= C.stats.maxLevel) continue;
        st.xp += perStat[k];
        while (st.level < C.stats.maxLevel && st.xp >= P.xpForNext(st.level)) {
          st.xp -= P.xpForNext(st.level);
          st.level++;
        }
        if (st.level >= C.stats.maxLevel) st.xp = 0;
        if (st.level > from) ups.push({ stat: k, from: from, to: st.level });
      }
      return ups;
    },

    // Bookkeeping at match end: fatigue, daily, streak, variety counters.
    afterMatch: function (s, sport) {
      s.fatigue = Math.min(100, s.fatigue + P.fatigueGain(s));
      if (s.fatigue >= 100) { s.fatigue = 100; s.exhausted = true; }
      s.fatigueUpdatedAt = Game.now().toISOString();
      s.daily.matchesToday++;
      const today = Game.dateStr();
      if (s.daily.lastPlayDate !== today) {
        if (s.daily.lastPlayDate && Game.daysBetween(s.daily.lastPlayDate, today) === 1) s.daily.streak++;
        else s.daily.streak = 1;
        s.daily.lastPlayDate = today;
      }
      s.daily.bestStreak = Math.max(s.daily.bestStreak, s.daily.streak);
      s.totalMatches++;
    },

    // Variety counter is updated at match START so the match knows if it's a repeat.
    beforeMatch: function (s, sport) {
      const ctx = { lastSport: s.lastSport, sameSportCount: 0, isFresh: P.isFresh(s), fatigueAtStart: s.fatigue, lossesBefore: s.lossStreakVsRival[sport] };
      s.sameSportCount = s.lastSport === sport ? s.sameSportCount + 1 : 1;
      ctx.sameSportCount = s.sameSportCount;
      s.lastSport = sport;
      return ctx;
    },

    // Expected final score range at a given skill share (low/high).
    expectedRange: function (s, sport) {
      const max = C.sports[sport].maxRawScore, k = P.statMult(s, sport) * P.fatigueMult(s);
      return [Math.round(max * 0.5 * k), Math.round(max * 0.9 * k)];
    },

    // Sport whose next rival is closest to (or below) the player's expected score.
    coachPick: function (s) {
      let best = null, bestGap = Infinity;
      C.sportOrder.forEach((sp) => {
        const r = s.ladder[sp];
        if (r < 1) return;
        const target = C.sports[sp].maxRawScore * Game.Ladder.share(r);
        const expected = C.sports[sp].maxRawScore * 0.75 * P.statMult(s, sp) * P.fatigueMult(s);
        let gap = target / expected;
        if (s.lastSport === sp && s.sameSportCount >= C.variety.repeatFrom - 1) gap += 0.5; // nudge to variety
        if (gap < bestGap) { bestGap = gap; best = sp; }
      });
      return best;
    },

    // Which stat would help most against this sport's rival (the lower of the two used).
    weakStatFor: function (s, sport) {
      const u = C.sports[sport].uses;
      return s.stats[u[0]].level <= s.stats[u[1]].level ? u[0] : u[1];
    },

    sportsTraining: function (stat) {
      return C.sportOrder.filter((sp) => C.sports[sp].trains[stat]);
    }
  };

  Game.Prog = P;
})();
