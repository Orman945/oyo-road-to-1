/* Penalty Kicks and Hoops — one two-tap template (lock aim/angle, then lock power). */
(function () {
  const C = Game.CONFIG;
  const S = () => Game.STRINGS;
  Game.Games = Game.Games || {};

  function osc(t, speed) { // 0..1..0 triangle wave, `speed` full sweeps per second
    const p = (t * speed) % 2;
    return p < 1 ? p : 2 - p;
  }

  Game.Games.meter = {
    create: function (sport, env) {
      const cfg = C.sports[sport];
      const s = env.save, rank = env.rival.rank;
      const isPenalty = sport === "penalty";
      const st = {
        phase: "aim", phaseT: 0, elapsed: 0, score: 0, shots: 0, aim: 0, power: 0,
        flight: null, msg: null, msgUntil: 0, hoopIdx: 0, done: false, keeper: { x: 0.5, target: 0.5 }
      };
      const tech = s.stats.technique.level;

      // ---------- penalty helpers ----------
      function zoneOf(x) { // x in goal 0..1
        if (x < 0 || x > 1) return "wide";
        if (x < 0.18 || x > 0.82) return "corner";
        if (x < 0.36 || x > 0.64) return "side";
        return "center";
      }
      function goodZoneFor(zone) {
        const w = cfg.goodZone + tech * cfg.techZoneBonusPerLevel;
        return zone === "corner" ? w * 0.8 : zone === "side" ? w * 1.2 : w * 1.6;
      }
      // ---------- hoops helpers ----------
      function hoopD() { return cfg.hoopSpots[st.hoopIdx]; }
      function idealPower() { const range = cfg.baseRange + s.stats.arms.level * cfg.armsRangePerLevel; return Math.min(0.97, hoopD() / range); }

      function say(txt, color) { st.msg = { txt: txt, color: color }; st.msgUntil = st.elapsed + 0.9; }

      function shoot() {
        st.shots++;
        if (isPenalty) {
          const aimX = st.aim * 1.16 - 0.08; // sweep a bit wider than the goal
          const zone = zoneOf(aimX);
          const gz = goodZoneFor(zone), center = 0.7;
          let result;
          const travel = 600 / (1 + s.stats.legs.level * cfg.legsSpeedPerLevel);
          const react = Game.Ladder.lerp(cfg.keeperReactMs, rank);
          const acc = Game.Ladder.lerp(cfg.keeperAccuracy, rank);
          const ballSide = aimX < 0.36 ? 0 : aimX > 0.64 ? 2 : 1;
          let keeperSide = Math.random() < acc ? ballSide : Math.floor(Math.random() * 3);
          if (zone === "wide") result = "wide";
          else if (st.power > center + gz / 2) result = "over";
          else if (st.power < center - gz / 2) { keeperSide = ballSide; result = "saved"; }
          else if (keeperSide === ballSide && react < travel * (zone === "corner" ? 0.75 : 1)) result = "saved";
          else result = "goal";
          st.keeper.target = [0.2, 0.5, 0.8][keeperSide];
          st.flight = { from: [0.5, 1], to: [Math.max(-0.1, Math.min(1.1, aimX)), result === "over" ? -0.3 : 0.35 + (1 - st.power) * 0.3], t: 0, dur: travel / 1000 + 0.15, result: result, zone: zone };
        } else {
          const err = Math.abs(st.aim - 0.55) * 0.6 + Math.abs(st.power - idealPower());
          const tz = tech * cfg.techZoneBonusPerLevel;
          const result = err < cfg.perfectZone + tz ? "swish" : err < cfg.nearZone + tz ? "rim" : "miss";
          const overshoot = st.power - idealPower();
          st.flight = { t: 0, dur: 0.85, result: result, overshoot: overshoot, angle: st.aim };
        }
        st.phase = "flight"; st.phaseT = 0;
      }

      function resolve() {
        const f = st.flight;
        if (isPenalty) {
          if (f.result === "goal") { st.score += cfg.points[f.zone]; say(S().feedback.goal + " +" + cfg.points[f.zone], "#2FBF71"); Game.Audio.play("cheer"); }
          else if (f.result === "saved") { say(S().feedback.saved, "#E5484D"); Game.Audio.play("miss"); }
          else { say(S().feedback.wide, "#E5484D"); Game.Audio.play("miss"); }
          if (st.shots >= cfg.shots) st.done = true;
        } else {
          if (f.result === "swish") { st.score += cfg.points.swish; say(S().feedback.swish + " +3", "#2FBF71"); Game.Audio.play("good"); st.hoopIdx = Math.min(cfg.hoopSpots.length - 1, st.hoopIdx + 1); }
          else if (f.result === "rim") { st.score += cfg.points.rim; say(S().feedback.rim + " +2", "#FF7A1A"); Game.Audio.play("good"); st.hoopIdx = Math.min(cfg.hoopSpots.length - 1, st.hoopIdx + 1); }
          else { say(S().feedback.miss, "#E5484D"); Game.Audio.play("miss"); }
        }
        st.flight = null; st.phase = "aim"; st.phaseT = Math.random() * 0.8; st.keeper.target = 0.5;
      }

      return {
        buttons: [],
        tapAnywhere: true,
        input: function (a) {
          if (a !== "tap" || st.done) return;
          if (st.phase === "aim") { st.aim = osc(st.phaseT, isPenalty ? cfg.aimSpeed : cfg.angleSpeed); st.phase = "power"; st.phaseT = 0; Game.Audio.play("tap"); }
          else if (st.phase === "power") { st.power = osc(st.phaseT, cfg.powerSpeed); Game.Audio.play("tap"); shoot(); }
        },
        update: function (dt) {
          st.elapsed += dt; st.phaseT += dt;
          if (st.flight) { st.flight.t += dt; if (st.flight.t >= st.flight.dur + 0.35) resolve(); }
          st.keeper.x += (st.keeper.target - st.keeper.x) * Math.min(1, dt * 8);
        },
        raw: function () { return st.score; },
        finished: function () { return st.done; },
        draw: function (ctx, W, H, m) {
          if (isPenalty) drawPenalty(ctx, W, H, m); else drawHoops(ctx, W, H, m);
          if (st.msg && st.elapsed < st.msgUntil) {
            ctx.textAlign = "center"; ctx.font = "900 28px system-ui"; ctx.fillStyle = st.msg.color;
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 5;
            ctx.strokeText(st.msg.txt, W / 2, H * 0.5); ctx.fillText(st.msg.txt, W / 2, H * 0.5);
          }
          // phase hint
          ctx.textAlign = "center"; ctx.font = "bold 15px system-ui"; ctx.fillStyle = "#1C2333";
          const hint = st.phase === "aim" ? (isPenalty ? S().meterPhase.aim : S().meterPhase.angle) : st.phase === "power" ? S().meterPhase.power : "";
          if (hint) ctx.fillText(hint, W / 2, H - 12);
          ctx.textAlign = "left";
        }
      };

      function drawPowerBar(ctx, W, H, goodLo, goodHi) {
        const x = W - 34, y = H * 0.18, h = H * 0.6, w = 20;
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "#1C2333"; ctx.lineWidth = 3;
        ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
        if (goodLo !== null) { ctx.fillStyle = "rgba(47,191,113,0.6)"; ctx.fillRect(x, y + h * (1 - goodHi), w, h * (goodHi - goodLo)); }
        const p = st.phase === "power" ? osc(st.phaseT, cfg.powerSpeed) : st.phase === "flight" ? st.power : 0;
        ctx.fillStyle = "#FF7A1A"; ctx.fillRect(x + 3, y + h * (1 - p), w - 6, h * p);
        ctx.fillStyle = "#1C2333"; ctx.fillRect(x - 4, y + h * (1 - p) - 2, w + 8, 4);
      }

      function drawPenalty(ctx, W, H, m) {
        ctx.fillStyle = "#BFE3FF"; ctx.fillRect(0, 0, W, H * 0.3);
        ctx.fillStyle = "#2FBF71"; ctx.fillRect(0, H * 0.3, W, H * 0.7);
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        for (let i = 0; i < 6; i++) if (i % 2) ctx.fillRect(0, H * 0.3 + i * H * 0.117, W, H * 0.117);
        const gx = W * 0.1, gw = W * 0.74, gy = H * 0.12, gh = H * 0.28;
        // net
        ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 1;
        for (let i = 0; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(gx + gw * i / 14, gy); ctx.lineTo(gx + gw * i / 14, gy + gh); ctx.stroke(); }
        for (let i = 0; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(gx, gy + gh * i / 6); ctx.lineTo(gx + gw, gy + gh * i / 6); ctx.stroke(); }
        // zone hints
        ctx.fillStyle = "rgba(242,194,48,0.25)"; ctx.fillRect(gx, gy, gw * 0.18, gh); ctx.fillRect(gx + gw * 0.82, gy, gw * 0.18, gh);
        ctx.fillStyle = "#1C2333"; ctx.font = "bold 11px system-ui"; ctx.textAlign = "center";
        ctx.fillText("3", gx + gw * 0.09, gy + 14); ctx.fillText("2", gx + gw * 0.27, gy + 14); ctx.fillText("1", gx + gw * 0.5, gy + 14); ctx.fillText("2", gx + gw * 0.73, gy + 14); ctx.fillText("3", gx + gw * 0.91, gy + 14);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 6; ctx.strokeRect(gx, gy, gw, gh + 2);
        // keeper
        const kx = gx + gw * st.keeper.x, diving = st.phase === "flight";
        ctx.save(); ctx.translate(kx, gy + gh); if (diving && Math.abs(st.keeper.target - 0.5) > 0.1) ctx.rotate((st.keeper.target < 0.5 ? -1 : 1) * 0.9);
        Game.Athlete.draw(ctx, 0, 0, gh * 0.95, Object.assign({}, m.rivalOpts, { pose: "cheer", t: m.t }));
        ctx.restore();
        // ball
        let bx = W * 0.47, by = H * 0.8, br = 12;
        if (st.flight) {
          const f = st.flight, p = Math.min(1, f.t / f.dur);
          const tx = gx + gw * f.to[0], ty = gy + gh * f.to[1];
          bx = bx + (tx - bx) * p; by = by + (ty - by) * p - Math.sin(p * Math.PI) * 30; br = 12 - p * 5;
        }
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "#1C2333"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#1C2333"; ctx.beginPath(); ctx.arc(bx, by, br * 0.35, 0, Math.PI * 2); ctx.fill();
        // player
        Game.Athlete.draw(ctx, W * 0.3, H * 0.97, H * 0.3, Object.assign({}, m.playerOpts, { pose: st.flight && st.flight.t < 0.25 ? "kick" : "idle", t: m.t }));
        // aim crosshair
        const ax = st.phase === "aim" ? osc(st.phaseT, cfg.aimSpeed) : st.aim;
        if (st.phase !== "flight") {
          const cx = gx + gw * (ax * 1.16 - 0.08), cy = gy + gh * 0.55;
          ctx.strokeStyle = st.phase === "aim" ? "#E5484D" : "#1C2333"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.moveTo(cx - 20, cy); ctx.lineTo(cx + 20, cy); ctx.moveTo(cx, cy - 20); ctx.lineTo(cx, cy + 20); ctx.stroke();
        }
        // power bar with good zone for the chosen aim
        let lo = null, hi = null;
        if (st.phase !== "aim") { const z = zoneOf(st.aim * 1.16 - 0.08); if (z !== "wide") { const g = goodZoneFor(z); lo = 0.7 - g / 2; hi = 0.7 + g / 2; } }
        drawPowerBar(ctx, W, H, lo, hi);
        // shots left
        ctx.textAlign = "left"; ctx.fillStyle = "#1C2333"; ctx.font = "bold 14px system-ui";
        ctx.fillText("Shot " + Math.min(cfg.shots, st.shots + (st.phase === "flight" ? 0 : 1)) + "/" + cfg.shots, 10, 20);
      }

      function drawHoops(ctx, W, H, m) {
        ctx.fillStyle = "#FFE7CC"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#FF7A1A"; ctx.fillRect(0, H * 0.82, W, H * 0.18);
        ctx.strokeStyle = "rgba(28,35,51,0.25)"; ctx.lineWidth = 2;
        for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(W * i / 8, H * 0.82); ctx.lineTo(W * i / 8, H); ctx.stroke(); }
        const px = 52, py = H * 0.82;
        const hx = px + 40 + hoopD() * (W - 150), hy = H * 0.36;
        // pole + board + rim
        ctx.fillStyle = "#1C2333"; ctx.fillRect(hx + 26, hy - 40, 6, H * 0.82 - hy + 40);
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "#1C2333"; ctx.lineWidth = 3; ctx.fillRect(hx + 18, hy - 46, 10, 56); ctx.strokeRect(hx + 18, hy - 46, 10, 56);
        ctx.strokeStyle = "#E5484D"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx - 18, hy); ctx.lineTo(hx + 18, hy); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 1.5;
        for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(hx - 16 + i * 8, hy); ctx.lineTo(hx - 10 + i * 5, hy + 22); ctx.stroke(); }
        ctx.fillStyle = "#1C2333"; ctx.font = "bold 12px system-ui"; ctx.textAlign = "center";
        ctx.fillText("Spot " + (st.hoopIdx + 1) + "/" + cfg.hoopSpots.length, hx, hy - 54);
        // player
        Game.Athlete.draw(ctx, px, py, H * 0.36, Object.assign({}, m.playerOpts, { pose: st.flight && st.flight.t < 0.3 ? "shoot" : "idle", t: m.t }));
        // ball
        const sx = px + 10, sy = py - H * 0.36;
        let bx = sx, by = sy;
        if (st.flight) {
          const f = st.flight, p = Math.min(1, f.t / f.dur);
          let ex = hx, ey = hy - 6;
          if (f.result === "miss") { ex = hx + f.overshoot * 260; ey = hy + (f.overshoot < 0 ? 30 : -10); }
          if (f.result === "rim" && p > 0.85) { ex += Math.sin(f.t * 30) * 6; }
          const peak = 60 + f.angle * 140;
          bx = sx + (ex - sx) * p; by = sy + (ey - sy) * p - Math.sin(p * Math.PI) * peak;
          if (f.t > f.dur) { bx = ex; by = ey + (f.t - f.dur) * 300; }
        } else if (st.phase !== "flight") {
          // aim guide arc
          const a = st.phase === "aim" ? osc(st.phaseT, cfg.angleSpeed) : st.aim;
          const ang = -0.3 - a * 1.1;
          ctx.strokeStyle = st.phase === "aim" ? "#E5484D" : "#1C2333"; ctx.lineWidth = 4; ctx.setLineDash([6, 6]);
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang) * 70, sy + Math.sin(ang) * 70); ctx.stroke(); ctx.setLineDash([]);
          // sweet spot marker
          const sang = -0.3 - 0.55 * 1.1;
          ctx.strokeStyle = "rgba(47,191,113,0.8)"; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.arc(sx, sy, 78, sang - 0.08, sang + 0.08); ctx.stroke();
        }
        ctx.fillStyle = "#FF7A1A"; ctx.strokeStyle = "#1C2333"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx - 11, by); ctx.lineTo(bx + 11, by); ctx.moveTo(bx, by - 11); ctx.lineTo(bx, by + 11); ctx.lineWidth = 1.5; ctx.stroke();
        let lo = null, hi = null;
        if (st.phase === "power") { const ip = idealPower(), z = cfg.nearZone + tech * cfg.techZoneBonusPerLevel - Math.abs(st.aim - 0.55) * 0.6; if (z > 0) { lo = Math.max(0, ip - z); hi = Math.min(1, ip + z); } }
        drawPowerBar(ctx, W, H, lo, hi);
        ctx.textAlign = "left";
      }
    }
  };
})();
