/* Hoops → Rapid-Fire Hoops. Hoops pop up across the wall; click one to throw. The ball takes time to fly,
   so lead the moving hoops. Far/small = 3, near/big = 2, 3 in a row = On Fire (+1). Raw score = points. */
(function () {
  const C = Game.CONFIG;
  const S = () => Game.STRINGS;
  Game.Games = Game.Games || {};

  Game.Games.targets = {
    create: function (sport, env) {
      const cfg = C.sports[sport];
      const s = env.save, rank = env.rival.rank, L = Game.Ladder;
      const AREA = { x0: 110, x1: 1170, y0: 90, y1: 400 }, HAND = { x: 640, y: 560 };
      const life = L.lerp(cfg.hoopLifeSec, rank), every = L.lerp(cfg.spawnEverySec, rank);
      const moveChance = L.lerp(cfg.moveChance, rank), moveSpeed = L.lerp(cfg.moveSpeed, rank);
      const flight = cfg.flightSec / (1 + s.stats.arms.level * cfg.armsFlightPerLevel);
      const scatter = cfg.scatterPx * Math.max(0.2, 1 - s.stats.technique.level * cfg.techScatterPerLevel);
      const st = {
        elapsed: 0, score: 0, hoops: [], balls: [], nextSpawn: 0.3, cooldown: 0, streak: 0, makes: 0, throws: 0,
        mouse: { x: 640, y: 250 }, pops: [], msg: null, msgUntil: 0, id: 0
      };
      function say(txt, color) { st.msg = { txt: txt, color: color }; st.msgUntil = st.elapsed + 0.8; }
      function spawn() {
        const far = Math.random() < 0.45, r = far ? 34 : 52;
        let x, y, tries = 0;
        do { x = AREA.x0 + r + Math.random() * (AREA.x1 - AREA.x0 - 2 * r); y = AREA.y0 + r + Math.random() * (AREA.y1 - AREA.y0 - 2 * r); tries++; }
        while (tries < 20 && st.hoops.some((h) => Math.hypot(h.x - x, h.y - y) < h.r + r + 40));
        const moving = Math.random() < moveChance;
        st.hoops.push({ id: ++st.id, x: x, y: y, r: r, far: far, vx: moving ? (Math.random() < 0.5 ? -1 : 1) * moveSpeed * (0.7 + Math.random() * 0.6) : 0, age: 0, life: life * (far ? 0.9 : 1) });
      }
      function hoopPosAt(h, dt) { // predicted position after dt (bounces at the walls)
        let x = h.x + h.vx * dt;
        const lo = AREA.x0 + h.r, hi = AREA.x1 - h.r;
        while (x < lo || x > hi) x = x < lo ? 2 * lo - x : 2 * hi - x;
        return x;
      }
      function throwAt(x, y) {
        if (st.cooldown > 0) return;
        st.cooldown = cfg.cooldownSec; st.throws++;
        const a = Math.random() * 6.28, r = Math.random() * scatter;
        st.balls.push({ x0: HAND.x, y0: HAND.y, tx: x + Math.cos(a) * r, ty: y + Math.sin(a) * r, t: 0 });
        Game.Audio.play("tap");
      }
      function land(b) {
        const hit = st.hoops.find((h) => !h.made && Math.hypot(h.x - b.tx, h.y - b.ty) < h.r * 0.9);
        if (hit) {
          hit.made = true; hit.madeAt = st.elapsed;
          st.streak++; st.makes++;
          let pts = hit.far ? cfg.points.far : cfg.points.near;
          if (st.streak >= cfg.fireStreak) pts += cfg.fireBonus;
          st.score += pts;
          st.pops.push({ x: hit.x, y: hit.y, txt: "+" + pts, t: 0 });
          if (st.streak === cfg.fireStreak) say(S().feedback.onFire, "#FF7A1A");
          Game.Audio.play("good");
        } else {
          if (st.streak >= cfg.fireStreak) say(S().feedback.miss, "#E5484D");
          st.streak = 0; Game.Audio.play("miss");
          st.pops.push({ x: b.tx, y: b.ty, txt: "✕", t: 0, miss: true });
        }
      }

      return {
        st: st, hoopPosAt: hoopPosAt, flight: flight,
        cursor: "none",
        key: function (k, down) { if (down && k === "space") throwAt(st.mouse.x, st.mouse.y); },
        pointer: function (type, x, y) { st.mouse.x = x; st.mouse.y = y; if (type === "down") throwAt(x, y); },
        throwAt: throwAt,
        update: function (dt) {
          st.elapsed += dt; st.cooldown = Math.max(0, st.cooldown - dt);
          st.nextSpawn -= dt;
          if (st.nextSpawn <= 0 && st.hoops.filter((h) => !h.made).length < cfg.maxHoops) { spawn(); st.nextSpawn = every; }
          st.hoops.forEach((h) => {
            h.age += dt;
            if (h.vx) { h.x += h.vx * dt; if (h.x < AREA.x0 + h.r || h.x > AREA.x1 - h.r) { h.vx *= -1; h.x = Math.max(AREA.x0 + h.r, Math.min(AREA.x1 - h.r, h.x)); } }
          });
          st.hoops = st.hoops.filter((h) => (h.made ? st.elapsed - h.madeAt < 0.45 : h.age < h.life));
          st.balls.forEach((b) => { b.t += dt; if (b.t >= flight && !b.done) { b.done = true; land(b); } });
          st.balls = st.balls.filter((b) => b.t < flight + 0.3);
          st.pops.forEach((p) => p.t += dt); st.pops = st.pops.filter((p) => p.t < 0.9);
        },
        raw: function () { return st.score; },
        draw: function (ctx, W, H, m) {
          // gym wall + floor
          ctx.fillStyle = "#F4E3C8"; ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = "rgba(160,120,70,0.25)"; ctx.lineWidth = 2;
          for (let y = 30; y < 470; y += 40) for (let x = (y / 40) % 2 ? 0 : 60; x < W; x += 120) ctx.strokeRect(x, y, 120, 40);
          ctx.fillStyle = "#E0A060"; ctx.fillRect(0, 470, W, H - 470);
          ctx.strokeStyle = "rgba(120,70,20,0.3)"; for (let x = 0; x < W; x += 70) { ctx.beginPath(); ctx.moveTo(x, 470); ctx.lineTo(x - 40, H); ctx.stroke(); }
          // hoops
          st.hoops.forEach((h) => {
            const fade = h.made ? 1 - (st.elapsed - h.madeAt) / 0.45 : 1;
            ctx.globalAlpha = Math.max(0, fade);
            const bw = h.r * 2.3, bh = h.r * 1.7;
            ctx.fillStyle = "#fff"; ctx.strokeStyle = "#1C2333"; ctx.lineWidth = 4;
            Game.Athlete.roundRect(ctx, h.x - bw / 2, h.y - bh * 0.85, bw, bh, 8); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = "#E5484D"; ctx.lineWidth = 3; ctx.strokeRect(h.x - h.r * 0.6, h.y - h.r * 0.75, h.r * 1.2, h.r * 0.75);
            // net
            ctx.strokeStyle = "rgba(28,35,51,0.6)"; ctx.lineWidth = 2;
            for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(h.x - h.r + i * h.r / 2, h.y + 4); ctx.lineTo(h.x - h.r * 0.6 + i * h.r * 0.3, h.y + h.r * 0.9); ctx.stroke(); }
            ctx.strokeStyle = h.made ? "#2FBF71" : "#FF7A1A"; ctx.lineWidth = 7;
            ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r, h.r * 0.28, 0, 0, 6.28); ctx.stroke();
            // value + life timer
            ctx.fillStyle = "#1C2333"; ctx.font = "900 " + (h.far ? 18 : 22) + "px Rubik"; ctx.textAlign = "center";
            ctx.fillText(h.far ? "3" : "2", h.x, h.y - bh * 0.85 - 10);
            if (!h.made) {
              const left = 1 - h.age / h.life;
              ctx.strokeStyle = left < 0.3 ? "#E5484D" : "#1C2333"; ctx.lineWidth = 4;
              ctx.beginPath(); ctx.arc(h.x + bw / 2 + 4, h.y - bh * 0.85, 10, -Math.PI / 2, -Math.PI / 2 + 6.28 * left); ctx.stroke();
            }
            ctx.globalAlpha = 1;
          });
          // player
          Game.Athlete.draw(ctx, HAND.x, 655, 210, Object.assign({}, m.playerOpts, { pose: st.cooldown > cfg.cooldownSec * 0.5 ? "shoot" : "idle", t: m.t }));
          // balls in flight
          st.balls.forEach((b) => {
            const p = Math.min(1, b.t / flight);
            const x = b.x0 + (b.tx - b.x0) * p, y = b.y0 + (b.ty - b.y0) * p - Math.sin(p * Math.PI) * 110;
            const r = 22 - p * 8;
            ctx.fillStyle = "#FF7A1A"; ctx.strokeStyle = "#1C2333"; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.lineWidth = 2; ctx.stroke();
          });
          // pops
          st.pops.forEach((p) => { ctx.globalAlpha = 1 - p.t; ctx.fillStyle = p.miss ? "#E5484D" : "#2FBF71"; ctx.font = "900 34px Rubik"; ctx.textAlign = "center"; ctx.fillText(p.txt, p.x, p.y - 30 - p.t * 50); });
          ctx.globalAlpha = 1;
          // crosshair
          const mx = st.mouse.x, my = st.mouse.y;
          ctx.strokeStyle = st.cooldown > 0 ? "rgba(28,35,51,0.35)" : "#1C2333"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(mx, my, 16, 0, 6.28); ctx.moveTo(mx - 26, my); ctx.lineTo(mx - 8, my); ctx.moveTo(mx + 8, my); ctx.lineTo(mx + 26, my);
          ctx.moveTo(mx, my - 26); ctx.lineTo(mx, my - 8); ctx.moveTo(mx, my + 8); ctx.lineTo(mx, my + 26); ctx.stroke();
          // streak + msg
          ctx.textAlign = "left"; ctx.font = "bold 20px Rubik"; ctx.fillStyle = "#1C2333";
          ctx.fillText(`Baskets ${st.makes}/${st.throws}`, 20, 36);
          if (st.streak >= cfg.fireStreak) { ctx.fillStyle = "#FF7A1A"; ctx.font = "900 26px Rubik"; ctx.fillText("🔥 ON FIRE ×" + st.streak, 20, 70); }
          if (st.msg && st.elapsed < st.msgUntil) {
            ctx.textAlign = "center"; ctx.font = "900 48px Rubik"; ctx.lineWidth = 7; ctx.strokeStyle = "#fff"; ctx.fillStyle = st.msg.color;
            ctx.strokeText(st.msg.txt, 640, 450); ctx.fillText(st.msg.txt, 640, 450);
          }
          if (m.elapsed < 4) { ctx.textAlign = "center"; ctx.font = "bold 20px Rubik"; ctx.fillStyle = "#1C2333"; ctx.fillText("Click a hoop to shoot. Aim ahead of moving hoops!", 640, 500); }
          ctx.textAlign = "left";
        }
      };
    }
  };
})();
