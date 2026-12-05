/* Sprint → Hurdle Run. Auto-run; JUMP hurdles (Space/↑/W/click), SLIDE under bars (↓/S).
   Clean clears add speed, a well-timed jump is a Perfect boost, hits slow you down. Raw score = metres. */
(function () {
  const C = Game.CONFIG;
  const S = () => Game.STRINGS;
  Game.Games = Game.Games || {};

  Game.Games.runner = {
    create: function (sport, env) {
      const cfg = C.sports[sport];
      const s = env.save, rank = env.rival.rank, L = Game.Ladder;
      const GROUND = 540, PX = 250, ppm = cfg.pxPerMeter;
      const st = {
        speed: 0, dist: 0, elapsed: 0, obstacles: [], nextAt: 14, jumpT: -1, slideT: -1,
        msg: null, msgUntil: 0, perfects: 0, hits: 0, clears: 0, trail: []
      };
      const burnRate = cfg.burnPerSec * Math.max(0.1, 1 - cfg.staminaBurnReduction * s.stats.stamina.level);
      const gap = [L.lerp([cfg.gapSec[0][0], cfg.gapSec[1][0]], rank), L.lerp([cfg.gapSec[0][1], cfg.gapSec[1][1]], rank)];
      const barChance = L.lerp(cfg.barChance, rank), dblChance = L.lerp(cfg.doubleChance, rank);
      const win = [cfg.perfectWindowSec[0], cfg.perfectWindowSec[1] + s.stats.technique.level * cfg.techWindowPerLevel];

      function say(txt, color) { st.msg = { txt: txt, color: color }; st.msgUntil = st.elapsed + 0.7; }
      function spawnAhead() {
        while (st.nextAt < st.dist + 40) {
          const type = Math.random() < barChance ? "bar" : "hurdle";
          st.obstacles.push({ d: st.nextAt, type: type, done: false });
          if (type === "hurdle" && Math.random() < dblChance) { st.nextAt += cfg.cruiseSpeed * 0.75; st.obstacles.push({ d: st.nextAt, type: "hurdle", done: false }); }
          st.nextAt += cfg.cruiseSpeed * 1.15 * (gap[0] + Math.random() * (gap[1] - gap[0]));
        }
      }
      function nextObstacle() { return st.obstacles.find((o) => !o.done && o.d >= st.dist - 0.2); }
      function airborne() { return st.jumpT >= 0 && st.jumpT < cfg.jumpSec; }
      function sliding() { return st.slideT >= 0 && st.slideT < cfg.slideSec; }
      function timeTo(o) { return st.speed > 0.1 ? (o.d - st.dist) / st.speed : 99; }

      function act(kind) {
        const o = nextObstacle();
        if (kind === "jump" && !airborne()) {
          st.jumpT = 0; st.slideT = -1; Game.Audio.play("tap");
          if (o && o.type === "hurdle") { const tt = timeTo(o); o.perfect = tt >= win[0] && tt <= win[1]; }
        }
        if (kind === "slide" && !airborne() && !sliding()) {
          st.slideT = 0; Game.Audio.play("tap");
          if (o && o.type === "bar") { const tt = timeTo(o); o.perfect = tt >= win[0] && tt <= win[1] + 0.1; }
        }
      }

      spawnAhead();
      return {
        st: st,
        cursor: "default",
        key: function (k, down) {
          if (!down) return;
          if (k === "space" || k === "up") act("jump");
          if (k === "down") act("slide");
        },
        pointer: function (type, x, y, btn) { if (type === "down") act(btn === 2 ? "slide" : "jump"); },
        update: function (dt) {
          st.elapsed += dt;
          const cruise = cfg.cruiseSpeed * Math.max(0.6, 1 - burnRate * st.elapsed);
          st.speed += (cruise - st.speed) * Math.min(1, cfg.toCruisePerSec * dt * (st.speed < cruise ? 2.2 : 1));
          st.dist += st.speed * dt;
          if (st.jumpT >= 0) { st.jumpT += dt; if (st.jumpT > cfg.jumpSec) st.jumpT = -1; }
          if (st.slideT >= 0) { st.slideT += dt; if (st.slideT > cfg.slideSec) st.slideT = -1; }
          // resolve obstacles as they reach the runner
          st.obstacles.forEach((o) => {
            if (o.done || o.d > st.dist) return;
            o.done = true;
            const p = st.jumpT >= 0 ? st.jumpT / cfg.jumpSec : -1;
            const ok = o.type === "hurdle" ? (p > 0.12 && p < 0.9) : sliding();
            if (ok) {
              st.clears++;
              if (o.perfect) { st.speed += cfg.boostPerfect; st.perfects++; say(S().feedback.perfect, "#2FBF71"); Game.Audio.play("good"); }
              else { st.speed += cfg.boostClean; say(S().feedback.clean, "#3BA3FF"); }
              st.speed = Math.min(cfg.maxSpeed, st.speed);
            } else {
              o.hit = true; st.hits++; st.speed *= cfg.hitSpeedMult; say(S().feedback.stumble, "#E5484D"); Game.Audio.play("miss");
            }
          });
          st.obstacles = st.obstacles.filter((o) => o.d > st.dist - 12);
          spawnAhead();
        },
        raw: function () { return st.dist; },
        draw: function (ctx, W, H, m) {
          // sky + stands (parallax)
          const g = ctx.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, "#5DB4FF"); g.addColorStop(1, "#CDEBFF");
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, 300);
          const sx = -(st.dist * ppm * 0.25) % 160;
          ctx.fillStyle = "#3B4766"; ctx.fillRect(0, 170, W, 150);
          for (let x = sx - 160; x < W + 160; x += 160) {
            for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) {
              ctx.fillStyle = ["#FF7A1A", "#F2C230", "#E5484D", "#FFFFFF", "#2FBF71"][(r * 3 + c + Math.floor(x / 160)) % 5];
              ctx.beginPath(); ctx.arc(x + c * 16 + (r % 2) * 8, 190 + r * 26 + Math.sin(m.t * 6 + c + r) * 2, 5, 0, 6.28); ctx.fill();
            }
          }
          ctx.fillStyle = "#2FBF71"; ctx.fillRect(0, 300, W, 40);
          ctx.fillStyle = "#D9534F"; ctx.fillRect(0, 340, W, 240);
          ctx.fillStyle = "#2FBF71"; ctx.fillRect(0, 580, W, 80);
          ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 3;
          [400, 470, 560].forEach((y) => { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); });
          // metre marks
          ctx.fillStyle = "#fff"; ctx.font = "bold 16px Rubik, system-ui";
          for (let mk = Math.floor((st.dist - 8) / 10) * 10; mk < st.dist + W / ppm; mk += 10) {
            const x = PX + (mk - st.dist) * ppm; ctx.fillRect(x, 560, 4, 20); ctx.fillText(mk + " m", x + 8, 576);
          }
          // rival ghost (upper lane) at the pace that hits their target
          const rivalDist = m.target / (m.mult || 1) * Math.min(1, m.elapsed / m.duration);
          const rx = PX + (rivalDist - st.dist) * ppm;
          ctx.globalAlpha = 0.5;
          Game.Athlete.draw(ctx, Math.max(-40, Math.min(W + 40, rx)), 455, 140, Object.assign({}, m.rivalOpts, { pose: "run", t: m.t }));
          ctx.globalAlpha = 1;
          if (rx > W) { ctx.fillStyle = "#1C2333"; ctx.font = "900 18px Rubik"; ctx.fillText("Rival ahead →", W - 160, 420); }
          // obstacles
          st.obstacles.forEach((o) => {
            const x = PX + (o.d - st.dist) * ppm;
            if (x < -60 || x > W + 60) return;
            ctx.strokeStyle = "#1C2333"; ctx.lineWidth = 6;
            if (o.type === "hurdle") {
              const top = GROUND - 62, tilt = o.hit ? 0.9 : 0;
              ctx.save(); ctx.translate(x, GROUND); ctx.rotate(tilt);
              ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-14, -62); ctx.moveTo(14, 0); ctx.lineTo(14, -62); ctx.stroke();
              ctx.fillStyle = "#fff"; ctx.fillRect(-24, -70, 48, 14); ctx.fillStyle = "#E5484D"; ctx.fillRect(-12, -70, 12, 14); ctx.fillRect(12, -70, 12, 14);
              ctx.strokeRect(-24, -70, 48, 14);
              ctx.restore();
              if (!o.done && x > PX) { ctx.fillStyle = "#1C2333"; ctx.font = "900 15px Rubik"; ctx.textAlign = "center"; ctx.fillText("JUMP", x, top - 22); ctx.textAlign = "left"; }
            } else {
              const barY = GROUND - 150;
              ctx.beginPath(); ctx.moveTo(x - 30, GROUND); ctx.lineTo(x - 30, barY); ctx.moveTo(x + 30, GROUND); ctx.lineTo(x + 30, barY); ctx.stroke();
              ctx.fillStyle = o.hit ? "#999" : "#F2C230"; ctx.fillRect(x - 40, barY - 6, 80, 22); ctx.strokeRect(x - 40, barY - 6, 80, 22);
              if (!o.done && x > PX) { ctx.fillStyle = "#1C2333"; ctx.font = "900 15px Rubik"; ctx.textAlign = "center"; ctx.fillText("SLIDE ↓", x, barY - 18); ctx.textAlign = "left"; }
            }
          });
          // player
          let yOff = 0, pose = st.speed > 0.4 ? "run" : "idle";
          if (st.jumpT >= 0) yOff = -Math.sin(Math.PI * st.jumpT / cfg.jumpSec) * cfg.jumpHeight;
          const o = Object.assign({}, m.playerOpts, { pose: pose, t: m.t * (0.35 + st.speed / cfg.maxSpeed) });
          if (sliding()) {
            ctx.save(); ctx.translate(PX, GROUND - 22); ctx.rotate(-1.35);
            Game.Athlete.draw(ctx, 0, 0, 150, Object.assign(o, { pose: "idle" })); ctx.restore();
          } else Game.Athlete.draw(ctx, PX, GROUND + yOff, 175, o);
          // speed meter
          ctx.fillStyle = "rgba(28,35,51,0.85)"; Game.Athlete.roundRect(ctx, 20, 18, 260, 70, 14); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.font = "900 30px Rubik"; ctx.fillText(st.speed.toFixed(1) + " m/s", 36, 58);
          ctx.fillStyle = "#39425A"; ctx.fillRect(36, 68, 228, 8);
          ctx.fillStyle = st.speed > cfg.cruiseSpeed * 1.2 ? "#2FBF71" : "#F2C230"; ctx.fillRect(36, 68, 228 * Math.min(1, st.speed / cfg.maxSpeed), 8);
          ctx.font = "bold 15px Rubik"; ctx.fillStyle = "#fff"; ctx.fillText(`Perfect ${st.perfects}  ·  Hits ${st.hits}`, 300, 40);
          if (st.msg && st.elapsed < st.msgUntil) {
            ctx.textAlign = "center"; ctx.font = "900 44px Rubik"; ctx.lineWidth = 6; ctx.strokeStyle = "#fff"; ctx.fillStyle = st.msg.color;
            ctx.strokeText(st.msg.txt, PX + 60, 300); ctx.fillText(st.msg.txt, PX + 60, 300); ctx.textAlign = "left";
          }
          if (m.elapsed < 4) { ctx.fillStyle = "rgba(28,35,51,0.8)"; ctx.font = "bold 20px Rubik"; ctx.textAlign = "center"; ctx.fillText("Space / ↑ = jump      ↓ = slide", W / 2, 640); ctx.textAlign = "left"; }
        }
      };
    }
  };
})();
