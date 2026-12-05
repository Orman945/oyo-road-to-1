/* Sprint — rhythm tap. Alternate LEFT/RIGHT, hit the green ring for a big boost. */
(function () {
  const C = Game.CONFIG;
  Game.Games = Game.Games || {};

  Game.Games.rhythm = {
    create: function (sport, env) {
      const cfg = C.sports[sport];
      const s = env.save;
      const st = {
        speed: 0, dist: 0, lastSide: null, lastTapAt: -9999, stumbleUntil: 0, burn: 0, elapsed: 0,
        flash: null, flashUntil: 0, streak: 0, scroll: 0
      };
      const burnRate = cfg.burnPerSec * Math.max(0.1, 1 - cfg.staminaBurnReduction * s.stats.stamina.level);

      function windowMs() { return cfg.greenWindowMs * (1 - st.burn * 0.6) + s.stats.technique.level * 1.5; }
      function beatOffset() { // ms distance to nearest beat
        const ms = st.elapsed * 1000, b = cfg.beatMs;
        const ph = ms % b;
        return Math.min(ph, b - ph);
      }
      function feedback(txt, color) { st.flash = { txt: txt, color: color }; st.flashUntil = st.elapsed + 0.5; }

      return {
        buttons: [{ id: "left", label: Game.STRINGS.btn.left }, { id: "right", label: Game.STRINGS.btn.right }],
        input: function (a) {
          if (a !== "left" && a !== "right") return;
          const nowMs = st.elapsed * 1000;
          if (nowMs < st.stumbleUntil) return;
          if (a === st.lastSide) {
            st.stumbleUntil = nowMs + cfg.stumbleMs; st.speed *= 0.5; st.streak = 0;
            feedback(Game.STRINGS.feedback.stumble, "#E5484D"); Game.Audio.play("miss");
            st.lastSide = null; return;
          }
          const tooFast = nowMs - st.lastTapAt < cfg.beatMs * 0.7;
          st.lastSide = a; st.lastTapAt = nowMs;
          if (tooFast) return;
          if (beatOffset() <= windowMs() / 2) {
            st.speed += cfg.boostPerTap + cfg.greenBonus; st.streak++;
            feedback(Game.STRINGS.feedback.perfect, "#2FBF71"); Game.Audio.play("good");
          } else {
            st.speed += cfg.boostPerTap * 0.35; st.streak = 0; Game.Audio.play("tap");
          }
          st.speed = Math.min(cfg.maxSpeed, st.speed);
        },
        update: function (dt) {
          st.elapsed += dt;
          st.burn = Math.min(1, st.burn + burnRate * dt);
          st.speed = Math.max(0, st.speed - st.speed * cfg.drag * dt);
          st.dist += st.speed * dt;
          st.scroll += st.speed * dt;
        },
        raw: function () { return st.dist; },
        // For the simulator: raw score at a given skill share.
        draw: function (ctx, W, H, m) {
          // sky + track
          ctx.fillStyle = "#BFE3FF"; ctx.fillRect(0, 0, W, H * 0.45);
          ctx.fillStyle = "#2FBF71"; ctx.fillRect(0, H * 0.45, W, H * 0.12);
          ctx.fillStyle = "#E5484D"; ctx.fillRect(0, H * 0.57, W, H * 0.3);
          ctx.fillStyle = "#2FBF71"; ctx.fillRect(0, H * 0.87, W, H * 0.13);
          ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, H * 0.72); ctx.lineTo(W, H * 0.72); ctx.stroke();
          // distance markers scroll (10 m apart, 60 px per m)
          const pxPerM = 14;
          ctx.fillStyle = "#fff"; ctx.font = "bold 12px system-ui";
          const startM = Math.floor((st.dist - 4) / 10) * 10;
          for (let mk = startM; mk < st.dist + W / pxPerM; mk += 10) {
            const x = 80 + (mk - st.dist) * pxPerM;
            ctx.fillRect(x, H * 0.57, 3, H * 0.3);
            ctx.fillText(mk + "m", x + 5, H * 0.6 + 10);
          }
          // rival ghost at target pace (final-score metres)
          const k = m.mult || 1;
          const rivalDist = m.target / k * Math.min(1, m.elapsed / m.duration); // in raw metres
          const rx = 80 + (rivalDist - st.dist) * pxPerM;
          ctx.globalAlpha = 0.55;
          Game.Athlete.draw(ctx, Math.max(-20, Math.min(W + 20, rx)), H * 0.68, H * 0.3, Object.assign({}, m.rivalOpts, { pose: "run", t: m.t * 1.1 }));
          ctx.globalAlpha = 1;
          // player
          Game.Athlete.draw(ctx, 80, H * 0.83, H * 0.36, Object.assign({}, m.playerOpts, { pose: st.speed > 0.3 ? "run" : "idle", t: m.t * (0.4 + st.speed / cfg.maxSpeed) }));
          // rhythm ring
          const cx = W * 0.72, cy = H * 0.24, r0 = 28;
          const off = beatOffset(), win = windowMs() / 2, green = off <= win;
          const ph = ((st.elapsed * 1000) % cfg.beatMs) / cfg.beatMs; // 0..1, beat at 0/1
          const outer = r0 + 40 * (1 - ph);
          ctx.lineWidth = 6;
          ctx.strokeStyle = green ? "#2FBF71" : "#1C2333";
          ctx.fillStyle = green ? "rgba(47,191,113,0.35)" : "rgba(255,255,255,0.6)";
          ctx.beginPath(); ctx.arc(cx, cy, r0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.lineWidth = 3; ctx.strokeStyle = green ? "#2FBF71" : "rgba(28,35,51,0.5)";
          ctx.beginPath(); ctx.arc(cx, cy, outer, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = "#1C2333"; ctx.font = "bold 13px system-ui"; ctx.textAlign = "center";
          ctx.fillText(st.lastSide === "left" ? "RIGHT" : st.lastSide === "right" ? "LEFT" : "TAP", cx, cy + 5);
          // speed + burn
          ctx.textAlign = "left"; ctx.fillStyle = "#1C2333"; ctx.font = "bold 14px system-ui";
          ctx.fillText(st.speed.toFixed(1) + " m/s", 12, 22);
          if (st.burn > 0.4) { ctx.fillStyle = "#E5484D"; ctx.fillText("Burn " + Math.round(st.burn * 100) + "%", 12, 40); }
          if (st.flash && st.elapsed < st.flashUntil) {
            ctx.textAlign = "center"; ctx.font = "900 26px system-ui"; ctx.fillStyle = st.flash.color;
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
            ctx.strokeText(st.flash.txt, W / 2, H * 0.42); ctx.fillText(st.flash.txt, W / 2, H * 0.42);
          }
          ctx.textAlign = "left";
        }
      };
    }
  };
})();
