/* Boxing → combo fighter. Rival DROPS GUARD: type the arrow combo shown (arrows or WASD).
   Rival WINDS UP: press the arrow shown to dodge (← / → lean, ↓ duck). Raw = damage − hits × penalty. */
(function () {
  const C = Game.CONFIG;
  const S = () => Game.STRINGS;
  Game.Games = Game.Games || {};
  const ARROW = { up: "↑", down: "↓", left: "←", right: "→" };
  const KEYS = ["up", "down", "left", "right"];

  Game.Games.combo = {
    create: function (sport, env) {
      const cfg = C.sports[sport];
      const s = env.save, rank = env.rival.rank, L = Game.Ladder;
      const attackChance = L.lerp(cfg.attackChance, rank);
      const dodgeWin = L.lerp(cfg.dodgeWindowSec, rank) + s.stats.technique.level * cfg.techWindowPerLevel;
      const lenMax = Math.round(L.lerp(cfg.comboLen, rank)), perKey = L.lerp(cfg.comboSecPerKey, rank);
      const gapSec = L.lerp(cfg.gapSec, rank);
      const st = {
        elapsed: 0, phase: "gap", phaseT: 0, phaseLen: 1.0, dealt: 0, hits: 0, combos: 0, dodges: 0,
        attackDir: null, combo: [], idx: 0, msg: null, msgUntil: 0, shake: 0, playerAct: null, playerActT: 0, rivalHurt: 0, pops: []
      };
      function say(txt, color) { st.msg = { txt: txt, color: color }; st.msgUntil = st.elapsed + 0.7; }
      function setPhase(p, len) { st.phase = p; st.phaseT = 0; st.phaseLen = len; }
      function next() {
        if (Math.random() < attackChance) {
          st.attackDir = ["left", "right", "down"][Math.floor(Math.random() * 3)];
          setPhase("attack", dodgeWin);
        } else {
          const len = Math.max(2, lenMax - (Math.random() < 0.4 ? 1 : 0));
          st.combo = Array.from({ length: len }, () => KEYS[Math.floor(Math.random() * 4)]);
          st.idx = 0;
          setPhase("open", perKey * len + 0.3);
        }
      }
      function score() { return Math.max(0, st.dealt - st.hits * cfg.hitPenalty); }
      function takeHit() { st.hits++; st.shake = 0.3; say(S().feedback.ouch, "#E5484D"); Game.Audio.play("punch"); }

      return {
        st: st, ARROW: ARROW,
        cursor: "default",
        key: function (k, down) {
          if (!down || KEYS.indexOf(k) < 0) return;
          if (st.phase === "attack") {
            if (k === st.attackDir) { st.dodges++; st.dealt += 1; say(S().feedback.dodge, "#3BA3FF"); Game.Audio.play("block"); st.playerAct = k; st.playerActT = 0.35; }
            else takeHit();
            setPhase("gap", gapSec);
          } else if (st.phase === "open") {
            if (k === st.combo[st.idx]) {
              st.idx++; st.dealt += cfg.punchDamage; st.rivalHurt = 0.15; st.playerAct = "punch"; st.playerActT = 0.15;
              st.pops.push({ x: 820 + Math.random() * 80, y: 230 + Math.random() * 60, txt: "+" + cfg.punchDamage, t: 0 });
              Game.Audio.play("punch");
              if (st.idx >= st.combo.length) {
                st.dealt += cfg.comboBonus; st.combos++; say(S().feedback.combo + " +" + cfg.comboBonus, "#2FBF71"); Game.Audio.play("good");
                setPhase("gap", gapSec);
              }
            } else { say(S().feedback.broken, "#FF7A1A"); Game.Audio.play("miss"); setPhase("gap", gapSec); }
          }
        },
        pointer: function () {},
        update: function (dt) {
          st.elapsed += dt; st.phaseT += dt;
          st.shake = Math.max(0, st.shake - dt); st.playerActT = Math.max(0, st.playerActT - dt); st.rivalHurt = Math.max(0, st.rivalHurt - dt);
          if (st.phaseT >= st.phaseLen) {
            if (st.phase === "attack") { takeHit(); setPhase("gap", gapSec); }
            else if (st.phase === "open") { say(S().feedback.tooSlow, "#FF7A1A"); setPhase("gap", gapSec); }
            else next();
          }
          st.pops.forEach((p) => p.t += dt); st.pops = st.pops.filter((p) => p.t < 0.7);
        },
        raw: function () { return score(); },
        draw: function (ctx, W, H, m) {
          ctx.save();
          if (st.shake > 0) ctx.translate((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
          // arena
          const g = ctx.createRadialGradient(640, 200, 50, 640, 300, 800); g.addColorStop(0, "#3A4670"); g.addColorStop(1, "#141A2B");
          ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
          ctx.fillStyle = "#3BA3FF"; ctx.beginPath(); ctx.moveTo(0, 470); ctx.lineTo(W, 470); ctx.lineTo(W, H + 20); ctx.lineTo(0, H + 20); ctx.fill();
          ctx.strokeStyle = "#E5484D"; ctx.lineWidth = 6;
          [300, 360, 420].forEach((y) => { ctx.beginPath(); ctx.moveTo(-20, y); ctx.lineTo(W + 20, y); ctx.stroke(); });
          ctx.fillStyle = "#1C2333"; ctx.fillRect(60, 260, 22, 220); ctx.fillRect(W - 82, 260, 22, 220);
          // rival
          const rx = 820, rPose = st.phase === "attack" ? "punch" : st.phase === "open" ? "idle" : "block";
          ctx.save(); if (st.rivalHurt > 0) { ctx.translate(rx + 12, 0); ctx.rotate(0.04); ctx.translate(-rx - 12, 0); }
          Game.Athlete.draw(ctx, rx, 610, 400, Object.assign({}, m.rivalOpts, { pose: rPose, t: m.t, flip: true, gloves: true }));
          ctx.restore();
          // player (dodges shift / duck)
          let px = 400, py = 640, ph = 420;
          if (st.playerActT > 0 && st.playerAct === "left") px -= 70;
          if (st.playerActT > 0 && st.playerAct === "right") px += 50;
          if (st.playerActT > 0 && st.playerAct === "down") { py += 60; }
          Game.Athlete.draw(ctx, px, py, ph, Object.assign({}, m.playerOpts, { pose: st.playerActT > 0 && st.playerAct === "punch" ? "punch" : "block", t: m.t, gloves: true }));
          ctx.restore();
          // cue panel
          ctx.textAlign = "center";
          if (st.phase === "attack") {
            const left = 1 - st.phaseT / st.phaseLen;
            ctx.fillStyle = "rgba(229,72,77,0.92)"; Game.Athlete.roundRect(ctx, 470, 40, 340, 170, 22); ctx.fill();
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.font = "900 26px Rubik"; ctx.fillText("INCOMING! DODGE", 640, 82);
            ctx.font = "900 86px Rubik"; ctx.fillText(ARROW[st.attackDir], 640, 172);
            ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(490, 190, 300, 10); ctx.fillStyle = "#fff"; ctx.fillRect(490, 190, 300 * left, 10);
          } else if (st.phase === "open") {
            const left = 1 - st.phaseT / st.phaseLen, n = st.combo.length, kw = 84, gap = 14, total = n * kw + (n - 1) * gap;
            ctx.fillStyle = "rgba(47,191,113,0.95)"; Game.Athlete.roundRect(ctx, 640 - total / 2 - 30, 30, total + 60, 190, 22); ctx.fill();
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.font = "900 26px Rubik"; ctx.fillText("GUARD DOWN! TYPE THE COMBO", 640, 70);
            st.combo.forEach((k, i) => {
              const x = 640 - total / 2 + i * (kw + gap);
              ctx.fillStyle = i < st.idx ? "#1C2333" : i === st.idx ? "#fff" : "rgba(255,255,255,0.75)";
              Game.Athlete.roundRect(ctx, x, 90, kw, 84, 14); ctx.fill();
              ctx.strokeStyle = "#1C2333"; ctx.lineWidth = 4; ctx.stroke();
              ctx.fillStyle = i < st.idx ? "#2FBF71" : "#1C2333"; ctx.font = "900 56px Rubik"; ctx.fillText(ARROW[k], x + kw / 2, 152);
            });
            ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(640 - total / 2, 190, total, 10); ctx.fillStyle = "#fff"; ctx.fillRect(640 - total / 2, 190, total * left, 10);
          } else {
            ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.font = "bold 22px Rubik"; ctx.fillText("Watch the rival…", 640, 80);
          }
          st.pops.forEach((p) => { ctx.globalAlpha = 1 - p.t / 0.7; ctx.fillStyle = "#F2C230"; ctx.font = "900 38px Rubik"; ctx.fillText(p.txt, p.x, p.y - p.t * 60); });
          ctx.globalAlpha = 1;
          if (st.msg && st.elapsed < st.msgUntil) {
            ctx.font = "900 50px Rubik"; ctx.lineWidth = 7; ctx.strokeStyle = "#fff"; ctx.fillStyle = st.msg.color;
            ctx.strokeText(st.msg.txt, 640, 300); ctx.fillText(st.msg.txt, 640, 300);
          }
          ctx.textAlign = "left"; ctx.fillStyle = "#fff"; ctx.font = "bold 20px Rubik";
          ctx.fillText(`Damage ${st.dealt}   Hits taken ${st.hits}   Combos ${st.combos}`, 20, 640);
        }
      };
    }
  };
})();
