/* Rival ladders. save.ladder[sport] = rank of the NEXT rival (10 = first rival, 0 = you are #1).
   Player's own rank = ladder + 1 (11 shows as "Unranked"). */
(function () {
  const C = Game.CONFIG;

  const L = {
    idx: function (rank) { return C.ladder.rungs - rank; },          // #10 → 0, #1 → 9
    t: function (rank) { return (C.ladder.rungs - rank) / (C.ladder.rungs - 1); }, // 0 at #10, 1 at #1
    // Interpolate a [value at #10, value at #1] pair by rank.
    lerp: function (pair, rank) {
      if (!Array.isArray(pair)) return pair;
      return pair[0] + (pair[1] - pair[0]) * L.t(rank);
    },
    share: function (rank) { return C.ladder.targetShare[L.idx(rank)]; },

    rival: function (sport, rank) {
      const b = Game.BOTS[sport][L.idx(rank)];
      return { sport: sport, rank: rank, name: b[0], tagline: b[1], seed: (rank * 7919 + sport.length * 104729) % 9973 };
    },

    // Rolls a target score for a match against this rival.
    rollTarget: function (sport, rank) {
      const v = C.ladder.variance;
      const r = 1 + (Math.random() * 2 - 1) * v;
      return Math.max(1, Math.round(C.sports[sport].maxRawScore * L.share(rank) * r));
    },

    playerRank: function (s, sport) { return s.ladder[sport] + 1; },

    // Apply the result. Returns {rankedUp, newRank, attempts, cosmetic}
    applyResult: function (s, sport, won) {
      const rivalRank = s.ladder[sport];
      const out = { rankedUp: false, newRank: rivalRank + 1, attempts: s.lossStreakVsRival[sport] + 1, cosmetic: null };
      if (won) {
        s.ladder[sport] = rivalRank - 1;
        s.lossStreakVsRival[sport] = 0;
        out.rankedUp = true;
        out.newRank = rivalRank;
        if (C.ladder.cosmeticRanks.indexOf(rivalRank) >= 0) {
          const tier = C.ladder.cosmeticRanks.indexOf(rivalRank);
          const id = sport + ":" + tier;
          if (s.cosmetics.indexOf(id) < 0) { s.cosmetics.push(id); s.outfit = id; out.cosmetic = id; }
        }
      } else {
        s.lossStreakVsRival[sport]++;
      }
      return out;
    },

    isChampion: function (s) { return C.sportOrder.every((sp) => s.ladder[sp] < 1); },

    cosmeticColor: function (id) {
      if (!id || id === "base") return C.cosmeticColors.base.shirt;
      if (id === "gold") return "#F2C230";
      const [sp, tier] = id.split(":");
      return C.cosmeticColors[sp][+tier];
    }
  };

  Game.Ladder = L;
})();
