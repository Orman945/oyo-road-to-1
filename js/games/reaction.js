/* Boxing — reaction. RED shield = punch incoming → BLOCK. GREEN fist = opening → PUNCH. */
(function () {
  const C = Game.CONFIG;
  const S = () => Game.STRINGS;
  Game.Games = Game.Games || {};

  Game.Games.reaction = {
    create: function (sport, env) {
      const cfg = C.sports[sport];
      const s = env.save, rank = env.rival.rank;
      const every = Game.Ladder.lerp(cfg.telegraphEveryMs, rank) / 1000;
      const win = (cfg.reactWindowMs + s.stats.technique.level * cfg.techWindowPerLevel) / 1000;
      const dmg = cfg.damagePerHit + cfg.armsDamagePerLevel * (s.stats.arms.level - 1);
      const regen = cfg.guardRegenPerSec * (1 + s.stats.stamina.level * 0.02);
      const st = {
        elapsed: 0, score: 0, guard: cfg.guardMax, cue: null, nextCueAt: 1.0,
        msg: null, msgUntil: 0, pose: "block", poseUntil: 0, rivalPose: "block", rivalPoseUntil: 0, shake: 0, hits: 0, dealt: 0
      };
      function say(txt, color) { st.msg = { txt: txt, color: color }; st.msgUntil = st.elapsed + 0.6; }
      function score() { return Math.max(0, st.dealt - st.hits * cfg.hitPenalty); }

      return {
        buttons: [{ id: "block", label: S().btn.block, cls: "btn-block" }, { id: "punch", label: S().btn.punch, cls: "btn-punch" }],
        input: function (a) {
          if (a !== "block" && a !== "punch") return;
          if (a === "punch") {
            if (st.guard < cfg.punchCost) { say(S().feedback.noGuard, "#E5484D"); Game.Audio.play("miss"); return; }
            st.guard -= cfg.punchCost;
            st.pose = "punch"; st.poseUntil = st.elapsed + 0.2;
            if (st.cue && !st.cue.done && st.cue.type === "green") {
              st.cue.done = true; st.dealt += dmg; st.rivalPose = "idle"; st.rivalPoseUntil = st.elapsed + 0.3;
              say(S().feedback.hit + " +" + Math.round(dmg), "#2FBF71"); Game.Audio.play("punch");
            } else if (st.cue && !st.cue.done && st.cue.type === "red") {
              st.cue.done = true; st.hits++; st.shake = 0.3; say(S().feedback.ouch, "#E5484D"); Game.Audio.play("miss");
            } else { say(S().feedback.tooSoon, "#FF7A1A"); Game.Audio.play("tap"); }
          } else {
            st.pose = "block"; st.poseUntil = st.elapsed + 0.3;
            if (st.cue && !st.cue.done && st.cue.type === "red") {
              st.cue.done = true; st.dealt += 1; say(S().feedback.blocked, "#3BA3FF"); Game.Audio.play("block");
            } else if (st.cue && !st.cue.done && st.cue.type === "green") {
              st.cue.done = true; say(S().feedback.miss, "#FF7A1A"); Game.Audio.play("tap");
            }
          }
        },
        update: function (dt) {
          st.elapsed += dt;
          st.guard = Math.min(cfg.guardMax, st.guard + regen * dt);
          st.shake = Math.max(0, st.shake - dt);
          if (st.cue && st.elapsed > st.cue.end) {
            if (!st.cue.done && st.cue.type === "red") { st.hits++; st.shake = 0.3; st.rivalPose = "punch"; st.rivalPoseUntil = st.elapsed + 0.25; say(S().feedback.ouch, "#E5484D"); Game.Audio.play("punch"); }
            st.cue = null;
          }
          if (!st.cue && st.elapsed >= st.nextCueAt) {
            const type = Math.random() < cfg.punchChance ? "red" : "green";
            st.cue = { type: type, start: st.elapsed, end: st.elapsed + win, done: false };
            st.nextCueAt = st.elapsed + Math.max(win + 0.1, every * (0.8 + Math.random() * 0.4));
          }
          if (st.cue && st.cue.done && st.elapsed > st.cue.start + 0.25) st.cue = null;
        },
        raw: function () { return score(); },
        draw: function (ctx, W, H, m) {
          ctx.save();
          if (st.shake > 0) ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
          ctx.fillStyle = "#2A3350"; ctx.fillRect(-10, -10, W + 20, H + 20);
          ctx.fillStyle = "#3BA3FF"; ctx.fillRect(-10, H * 0.72, W + 20, H * 0.3);
          ctx.strokeStyle = "#E5484D"; ctx.lineWidth = 4;
          for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-10, H * (0.42 + i * 0.09)); ctx.lineTo(W + 10, H * (0.42 + i * 0.09)); ctx.stroke(); }
          // cue glow around rival
          const rx = W * 0.68, ry = H * 0.86;
          if (st.cue && !st.cue.done) {
            const p = (st.elapsed - st.cue.start) / (st.cue.end - st.cue.start);
            const red = st.cue.type === "red";
            ctx.fillStyle = red ? "rgba(229,72,77,0.45)" : "rgba(47,191,113,0.45)";
            ctx.beginPath(); ctx.arc(rx, H * 0.5, 95, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = red ? "#E5484D" : "#2FBF71"; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.arc(rx, H * 0.5, 95, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p)); ctx.stroke();
            // icon (shape as well as color)
            ctx.save(); ctx.translate(rx, H * 0.16);
            ctx.fillStyle = red ? "#E5484D" : "#2FBF71"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
            if (red) { // shield
              ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(20, -14); ctx.lineTo(16, 10); ctx.lineTo(0, 24); ctx.lineTo(-16, 10); ctx.lineTo(-20, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
            } else { // fist
              Game.Athlete.roundRect(ctx, -18, -14, 36, 28, 9); ctx.fill(); ctx.stroke();
              ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo(-18 + i * 9, -14); ctx.lineTo(-18 + i * 9, 0); } ctx.stroke();
            }
            ctx.fillStyle = "#fff"; ctx.font = "900 13px system-ui"; ctx.textAlign = "center";
            ctx.fillText(red ? S().btn.block : S().btn.punch, 0, 42);
            ctx.restore();
          }
          const rPose = st.elapsed < st.rivalPoseUntil ? st.rivalPose : (st.cue && !st.cue.done && st.cue.type === "red" ? "punch" : "block");
          Game.Athlete.draw(ctx, rx, ry, H * 0.6, Object.assign({}, m.rivalOpts, { pose: st.cue && st.cue.type === "green" && !st.cue.done ? "idle" : rPose, t: m.t, flip: true, gloves: true }));
          Game.Athlete.draw(ctx, W * 0.3, H * 0.98, H * 0.66, Object.assign({}, m.playerOpts, { pose: st.elapsed < st.poseUntil ? st.pose : "block", t: m.t, gloves: true }));
          ctx.restore();
          // guard bar
          const gw = W * 0.4;
          ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(10, 10, gw, 14);
          ctx.fillStyle = st.guard < cfg.punchCost ? "#E5484D" : "#F2C230"; ctx.fillRect(10, 10, gw * st.guard / cfg.guardMax, 14);
          ctx.strokeStyle = "#1C2333"; ctx.lineWidth = 2; ctx.strokeRect(10, 10, gw, 14);
          ctx.fillStyle = "#fff"; ctx.font = "bold 11px system-ui"; ctx.fillText("ENERGY", 14, 38);
          ctx.fillText("Hits taken: " + st.hits, 14, 52);
          if (st.msg && st.elapsed < st.msgUntil) {
            ctx.textAlign = "center"; ctx.font = "900 26px system-ui"; ctx.fillStyle = st.msg.color;
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 5;
            ctx.strokeText(st.msg.txt, W * 0.4, H * 0.36); ctx.fillText(st.msg.txt, W * 0.4, H * 0.36);
          }
          ctx.textAlign = "left";
        }
      };
    }
  };
})();
