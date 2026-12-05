/* Penalty Kicks → slingshot shot. Press, drag back, release. The pull sets direction, height and power.
   Beat the moving keeper; corners score more; hit the glowing target for a bonus. Raw score = points. */
(function () {
  const C = Game.CONFIG;
  const S = () => Game.STRINGS;
  Game.Games = Game.Games || {};

  Game.Games.slingshot = {
    create: function (sport, env) {
      const cfg = C.sports[sport];
      const s = env.save, rank = env.rival.rank, L = Game.Ladder;
      const GOAL = { x0: 290, x1: 990, y0: 90, y1: 330 }, BALL = { x: 640, y: 590 }, AIM_K = 2.4;
      const sweeps = L.lerp(cfg.keeperSweepsPerSec, rank), reach = L.lerp(cfg.keeperReachPx, rank);
      const react = L.lerp(cfg.keeperReactSec, rank), dive = L.lerp(cfg.keeperDiveSpeed, rank);
      const flight = cfg.flightSec / (1 + s.stats.legs.level * cfg.legsFlightPerLevel);
      const wobble = cfg.wobblePx * Math.max(0.25, 1 - s.stats.technique.level * cfg.techWobblePerLevel);
      const st = {
        phase: "ready", phaseT: 0, elapsed: 0, score: 0, shots: 0, goals: 0,
        drag: null, mouse: { x: 640, y: 400 }, shot: null, keeper: { x: 640, phase: Math.random() * 6.28, diving: false },
        target: null, msg: null, msgUntil: 0, pops: []
      };
      function newTarget() {
        const side = Math.random() < 0.5 ? -1 : 1;
        st.target = { x: 640 + side * (170 + Math.random() * 160), y: GOAL.y0 + 40 + Math.random() * 150, r: 34 };
      }
      newTarget();
      function say(txt, color) { st.msg = { txt: txt, color: color }; st.msgUntil = st.elapsed + 0.9; }
      // Where a pull vector (dx, dy = start - current) sends the ball.
      function aimOf(dx, dy) {
        const len = Math.hypot(dx, dy), k = len > cfg.maxDragPx ? cfg.maxDragPx / len : 1;
        dx *= k; dy *= k;
        return { x: BALL.x + dx * AIM_K, y: BALL.y + dy * AIM_K, power: Math.min(1, len / cfg.maxDragPx) };
      }
      function zone(x) { const d = Math.abs(x - 640); return d < 120 ? "center" : d < 250 ? "side" : "corner"; }

      function release() {
        const d = st.drag; st.drag = null;
        const a = aimOf(d.x0 - d.x, d.y0 - d.y);
        if (a.power < 0.08) { st.phase = "ready"; return; } // just a click
        const ang = Math.random() * 6.28, r = Math.random() * wobble * a.power;
        const tx = a.x + Math.cos(ang) * r, ty = a.y + Math.sin(ang) * r;
        st.shots++;
        st.shot = { tx: tx, ty: ty, t: 0, dur: a.power < 0.3 ? flight * 2.2 : flight, weak: a.power < 0.3, result: null };
        st.phase = "flight"; st.phaseT = 0; st.keeper.diving = false;
        Game.Audio.play("tap");
      }
      function resolve() {
        const sh = st.shot, k = st.keeper;
        const inGoal = sh.tx > GOAL.x0 + 8 && sh.tx < GOAL.x1 - 8 && sh.ty > GOAL.y0 + 8 && sh.ty < GOAL.y1;
        const kd = Math.hypot(sh.tx - k.x, (sh.ty - 250) * 0.75);
        if (sh.ty <= GOAL.y0 + 8 && sh.tx > GOAL.x0 && sh.tx < GOAL.x1) sh.result = "over";
        else if (!inGoal) sh.result = "wide";
        else if (sh.weak || kd < reach) sh.result = "saved";
        else sh.result = "goal";
        if (sh.result === "goal") {
          let pts = cfg.points[zone(sh.tx)];
          const hitT = Math.hypot(sh.tx - st.target.x, sh.ty - st.target.y) < st.target.r;
          if (hitT) pts += cfg.targetBonus;
          st.score += pts; st.goals++;
          say((hitT ? S().feedback.target + " " : S().feedback.goal + " ") + "+" + pts, "#2FBF71");
          st.pops.push({ x: sh.tx, y: sh.ty, txt: "+" + pts, t: 0 });
          Game.Audio.play("cheer"); if (hitT) Game.Audio.play("good");
        } else {
          say(sh.result === "saved" ? (sh.weak ? S().feedback.weak : S().feedback.saved) : sh.result === "over" ? S().feedback.over : S().feedback.wide, "#E5484D");
          Game.Audio.play("miss");
        }
        st.phase = "result"; st.phaseT = 0;
      }

      return {
        st: st, aimOf: aimOf, GOAL: GOAL, BALL: BALL,
        cursor: "crosshair",
        key: function () {},
        pointer: function (type, x, y) {
          st.mouse.x = x; st.mouse.y = y;
          if (type === "down" && st.phase === "ready") { st.drag = { x0: x, y0: y, x: x, y: y }; st.phase = "aiming"; }
          else if (type === "move" && st.drag) { st.drag.x = x; st.drag.y = y; }
          else if (type === "up" && st.drag) release();
        },
        update: function (dt) {
          st.elapsed += dt; st.phaseT += dt;
          const k = st.keeper;
          if (st.phase === "flight") {
            st.shot.t += dt;
            if (st.phaseT > react) { // dive toward the ball's line
              k.diving = true;
              const dx = st.shot.tx - k.x, step = dive * dt;
              k.x += Math.abs(dx) < step ? dx : Math.sign(dx) * step;
            }
            if (st.shot.t >= st.shot.dur) resolve();
          } else if (st.phase === "result") {
            if (st.phaseT > cfg.resetSec) { st.phase = "ready"; st.shot = null; k.diving = false; newTarget(); }
          }
          if (!k.diving) { k.phase += dt * sweeps * Math.PI; k.x = 640 + Math.sin(k.phase) * 270; }
          st.pops.forEach((p) => p.t += dt); st.pops = st.pops.filter((p) => p.t < 1);
        },
        raw: function () { return st.score; },
        draw: function (ctx, W, H, m) {
          // stands + pitch
          ctx.fillStyle = "#3B4766"; ctx.fillRect(0, 0, W, 70);
          for (let r = 0; r < 2; r++) for (let c = 0; c < 70; c++) {
            ctx.fillStyle = ["#FF7A1A", "#F2C230", "#E5484D", "#FFFFFF", "#3BA3FF"][(r * 7 + c) % 5];
            ctx.beginPath(); ctx.arc(c * 19 + (r % 2) * 9, 18 + r * 28 + Math.sin(m.t * 5 + c) * 2, 6, 0, 6.28); ctx.fill();
          }
          ctx.fillStyle = "#1C2333"; ctx.fillRect(0, 70, W, 26);
          ctx.fillStyle = "#F2C230"; ctx.font = "900 16px Rubik"; ctx.textAlign = "center";
          for (let x = 80; x < W; x += 260) ctx.fillText("OYO STUDIOS", x, 89);
          ctx.textAlign = "left";
          ctx.fillStyle = "#27A862"; ctx.fillRect(0, 96, W, 104);
          ctx.fillStyle = "#2FBF71"; ctx.fillRect(0, 200, W, H - 200);
          ctx.fillStyle = "rgba(255,255,255,0.08)"; for (let i = 0; i < 8; i++) if (i % 2) ctx.fillRect(0, 330 + i * 42, W, 42);
          ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 4;
          ctx.strokeRect(160, GOAL.y1, 960, 140); ctx.beginPath(); ctx.arc(BALL.x, BALL.y, 6, 0, 6.28); ctx.stroke();
          // goal + net
          ctx.fillStyle = "rgba(255,255,255,0.15)"; ctx.fillRect(GOAL.x0, GOAL.y0, GOAL.x1 - GOAL.x0, GOAL.y1 - GOAL.y0);
          ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1;
          for (let x = GOAL.x0; x <= GOAL.x1; x += 25) { ctx.beginPath(); ctx.moveTo(x, GOAL.y0); ctx.lineTo(x, GOAL.y1); ctx.stroke(); }
          for (let y = GOAL.y0; y <= GOAL.y1; y += 25) { ctx.beginPath(); ctx.moveTo(GOAL.x0, y); ctx.lineTo(GOAL.x1, y); ctx.stroke(); }
          // zone values
          ctx.font = "900 18px Rubik"; ctx.fillStyle = "rgba(28,35,51,0.45)"; ctx.textAlign = "center";
          [[GOAL.x0 + 55, "3"], [640 - 185, "2"], [640, "1"], [640 + 185, "2"], [GOAL.x1 - 55, "3"]].forEach(([x, v]) => ctx.fillText(v, x, GOAL.y0 + 26));
          // target
          const tg = st.target;
          ctx.strokeStyle = "#F2C230"; ctx.lineWidth = 5; ctx.fillStyle = "rgba(242,194,48,0.25)";
          ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r + Math.sin(m.t * 6) * 3, 0, 6.28); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#1C2333"; ctx.font = "900 14px Rubik"; ctx.fillText("+2", tg.x, tg.y + 5);
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 10; ctx.strokeRect(GOAL.x0, GOAL.y0, GOAL.x1 - GOAL.x0, GOAL.y1 - GOAL.y0 + 4);
          // keeper
          const k = st.keeper;
          ctx.save(); ctx.translate(k.x, GOAL.y1);
          if (k.diving && st.shot) { const dir = Math.sign(st.shot.tx - k.x) || (st.shot.tx > 640 ? 1 : -1); ctx.rotate(dir * Math.min(1.1, st.phaseT * 3)); }
          Game.Athlete.draw(ctx, 0, 0, 200, Object.assign({}, m.rivalOpts, { pose: "cheer", t: m.t, gloves: true }));
          ctx.restore();
          // aim preview
          if (st.drag) {
            const a = aimOf(st.drag.x0 - st.drag.x, st.drag.y0 - st.drag.y);
            ctx.setLineDash([10, 10]); ctx.lineWidth = 4; ctx.strokeStyle = a.power > 0.92 ? "#E5484D" : "#1C2333";
            ctx.beginPath(); ctx.moveTo(BALL.x, BALL.y);
            ctx.quadraticCurveTo((BALL.x + a.x) / 2, Math.min(BALL.y, a.y) - 60, a.x, a.y); ctx.stroke(); ctx.setLineDash([]);
            ctx.strokeStyle = "rgba(28,35,51,0.6)"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(a.x, a.y, Math.max(6, wobble * a.power), 0, 6.28); ctx.stroke();
            // rubber band
            ctx.strokeStyle = "#FF7A1A"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(BALL.x, BALL.y); ctx.lineTo(BALL.x - (st.drag.x0 - st.drag.x) * 0.5, BALL.y - (st.drag.y0 - st.drag.y) * 0.5); ctx.stroke();
            // power meter
            ctx.fillStyle = "#1C2333"; ctx.fillRect(BALL.x + 50, BALL.y - 60, 16, 100);
            ctx.fillStyle = a.power > 0.92 ? "#E5484D" : a.power < 0.3 ? "#F2C230" : "#2FBF71";
            ctx.fillRect(BALL.x + 52, BALL.y + 38 - 96 * a.power, 12, 96 * a.power);
          }
          // ball
          let bx = BALL.x, by = BALL.y, br = 20;
          if (st.shot) {
            const p = Math.min(1, st.shot.t / st.shot.dur);
            bx = BALL.x + (st.shot.tx - BALL.x) * p; by = BALL.y + (st.shot.ty - BALL.y) * p - Math.sin(p * Math.PI) * (st.shot.weak ? 10 : 70); br = 20 - p * 9;
          }
          ctx.fillStyle = "#fff"; ctx.strokeStyle = "#1C2333"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(bx, by, br, 0, 6.28); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#1C2333"; ctx.beginPath(); ctx.arc(bx, by, br * 0.38, 0, 6.28); ctx.fill();
          // kicker
          Game.Athlete.draw(ctx, BALL.x - 110, 655, 190, Object.assign({}, m.playerOpts, { pose: st.phase === "flight" && st.phaseT < 0.25 ? "kick" : "idle", t: m.t }));
          // pops + msg
          st.pops.forEach((p) => { ctx.globalAlpha = 1 - p.t; ctx.fillStyle = "#F2C230"; ctx.font = "900 36px Rubik"; ctx.fillText(p.txt, p.x, p.y - p.t * 60); });
          ctx.globalAlpha = 1;
          if (st.msg && st.elapsed < st.msgUntil) {
            ctx.font = "900 48px Rubik"; ctx.lineWidth = 7; ctx.strokeStyle = "#fff"; ctx.fillStyle = st.msg.color;
            ctx.strokeText(st.msg.txt, 640, 420); ctx.fillText(st.msg.txt, 640, 420);
          }
          ctx.font = "bold 20px Rubik"; ctx.fillStyle = "#fff";
          if (st.phase === "ready") ctx.fillText(st.shots === 0 ? "Click and DRAG BACK (like a slingshot), then release" : "Drag back to shoot", 640, 645);
          ctx.textAlign = "left";
          ctx.fillStyle = "#fff"; ctx.font = "bold 18px Rubik"; ctx.fillText(`Goals ${st.goals}/${st.shots}`, 20, 230);
        }
      };
    }
  };
})();
