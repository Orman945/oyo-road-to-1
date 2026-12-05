/* Draws the athlete (and rivals) from simple shapes. Body scales with stats. */
(function () {
  const C = Game.CONFIG;
  const INK = "#1C2333", SKIN = ["#F1C9A5", "#D9A37A", "#B57A52", "#8A5A3B", "#F5D6BA"];

  function norm(lvl) { return Math.max(0, Math.min(1, (lvl - 1) / (C.stats.maxLevel - 1))); }

  function seg(ctx, x1, y1, x2, y2, w, color) {
    ctx.lineCap = "round";
    ctx.strokeStyle = INK; ctx.lineWidth = w + 4;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function limb(ctx, x, y, a1, l1, a2, l2, w, color, endColor) {
    const ex = x + Math.sin(a1) * l1, ey = y + Math.cos(a1) * l1;
    const hx = ex + Math.sin(a2) * l2, hy = ey + Math.cos(a2) * l2;
    seg(ctx, x, y, ex, ey, w, color);
    seg(ctx, ex, ey, hx, hy, w * 0.9, color);
    if (endColor) { // shoe / glove
      ctx.fillStyle = endColor; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(hx, hy, w * 0.75, w * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* opts: {legs, arms, stamina, technique (levels), shirt, shoes, skin, gold, pose, t, flip, gloves} */
  function draw(ctx, cx, groundY, h, o) {
    o = o || {};
    const t = o.t || 0;
    const L = norm(o.legs || 1), A = norm(o.arms || 1), S = norm(o.stamina || 1), T = o.technique || 1;
    const shirt = o.gold ? "#F2C230" : (o.shirt || C.cosmeticColors.base.shirt);
    const shoes = o.gold ? "#F2C230" : (o.shoes || C.cosmeticColors.base.shoes);
    const skin = o.skin || SKIN[0];
    const pose = o.pose || "idle";
    ctx.save();
    ctx.translate(cx, groundY);
    if (o.flip) ctx.scale(-1, 1);

    const legLen = h * 0.36, legW = h * (0.055 + 0.065 * L);
    const armLen = h * 0.29, armW = h * (0.045 + 0.065 * A);
    const breathe = Math.sin(t * (pose === "idle" ? 2.2 : 4)) * h * 0.006 * (1 + S);
    const torsoH = h * 0.31, torsoW = h * (0.2 + 0.12 * S) + breathe;
    const hipY = -legLen * 0.95, shoulderY = hipY - torsoH + h * 0.03;
    const headR = h * 0.1;

    // shadow
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.beginPath(); ctx.ellipse(0, 2, torsoW * 0.8, h * 0.03, 0, 0, Math.PI * 2); ctx.fill();

    // legs
    let la1 = 0.08, la2 = -0.05, ra1 = -0.08, ra2 = 0.05;
    if (pose === "run") { const s = Math.sin(t * 14); la1 = s * 0.7; la2 = la1 - 0.5 * Math.max(0, s); ra1 = -s * 0.7; ra2 = ra1 - 0.5 * Math.max(0, -s); }
    if (pose === "kick") { ra1 = -1.2; ra2 = -1.3; }
    const hx = torsoW * 0.22;
    limb(ctx, -hx, hipY, la1, legLen * 0.5, la2, legLen * 0.5, legW, skin, shoes);
    limb(ctx, hx, hipY, ra1, legLen * 0.5, ra2, legLen * 0.5, legW, skin, shoes);
    // shorts
    ctx.fillStyle = INK; roundRect(ctx, -torsoW * 0.48, hipY - h * 0.05, torsoW * 0.96, h * 0.11, 6); ctx.fill();

    // back arm
    let a1 = 0.25, a2 = 0.1, b1 = -0.25, b2 = -0.1;
    if (pose === "flex") { const w = Math.sin(t * 3) * 0.1; a1 = 1.9 + w; a2 = 3.1; b1 = -1.9 - w; b2 = -3.1; }
    if (pose === "run") { const s = Math.sin(t * 14); a1 = -s * 0.8; a2 = a1 - 1.2; b1 = s * 0.8; b2 = b1 - 1.2; }
    if (pose === "block") { a1 = 2.6; a2 = 3.6; b1 = 2.3; b2 = 3.5; }
    if (pose === "punch") { a1 = 2.6; a2 = 3.6; b1 = 1.57; b2 = 1.57; }
    if (pose === "shoot") { a1 = 2.8; a2 = 3.0; b1 = 2.6; b2 = 3.0; }
    if (pose === "cheer") { a1 = 2.7; a2 = 2.9; b1 = -2.7; b2 = -2.9; }
    const gloves = o.gloves ? "#E5484D" : null;
    limb(ctx, -torsoW * 0.45, shoulderY + h * 0.03, a1, armLen * 0.5, a2, armLen * 0.5, armW, skin, gloves || skin);

    // torso
    ctx.fillStyle = shirt; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    roundRect(ctx, -torsoW / 2, shoulderY, torsoW, torsoH, torsoW * 0.25); ctx.fill(); ctx.stroke();
    // shirt stripe
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(-torsoW * 0.08, shoulderY + 4, torsoW * 0.16, torsoH - 8);

    // front arm
    limb(ctx, torsoW * 0.45, shoulderY + h * 0.03, b1, armLen * 0.5, b2, armLen * 0.5, armW, skin, gloves || skin);

    // head
    const headY = shoulderY - headR * 0.95;
    ctx.fillStyle = skin; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, headY, headR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // headband by technique tier
    const tier = Math.min(C.techHeadband.length - 1, Math.floor((T - 1) / 10));
    ctx.fillStyle = o.gold ? "#FFF3C4" : C.techHeadband[tier];
    ctx.fillRect(-headR, headY - headR * 0.55, headR * 2, headR * 0.32);
    ctx.strokeRect(-headR, headY - headR * 0.55, headR * 2, headR * 0.32);
    // face
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(headR * 0.35, headY + headR * 0.05, headR * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-headR * 0.15, headY + headR * 0.05, headR * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.5; ctx.beginPath();
    ctx.arc(headR * 0.1, headY + headR * 0.35, headR * 0.28, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    if (o.gold) { // crown
      ctx.fillStyle = "#F2C230"; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); const cy = headY - headR * 1.05;
      ctx.moveTo(-headR * 0.7, cy); ctx.lineTo(-headR * 0.7, cy - headR * 0.6); ctx.lineTo(-headR * 0.3, cy - headR * 0.25);
      ctx.lineTo(0, cy - headR * 0.75); ctx.lineTo(headR * 0.3, cy - headR * 0.25); ctx.lineTo(headR * 0.7, cy - headR * 0.6);
      ctx.lineTo(headR * 0.7, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function seeded(seed) { let x = seed || 1; return () => { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; }

  // Options for drawing a rival: stronger rivals look stronger.
  function rivalOpts(rival) {
    const rnd = seeded(rival.seed + 11);
    const shirts = ["#E5484D", "#9B59B6", "#16A085", "#FF9F43", "#34495E", "#2FBF71", "#3BA3FF", "#C0392B"];
    const lvl = 1 + Game.Ladder.t(rival.rank) * 45;
    return {
      legs: lvl * (0.7 + rnd() * 0.6), arms: lvl * (0.7 + rnd() * 0.6), stamina: lvl * (0.7 + rnd() * 0.6), technique: lvl,
      shirt: shirts[Math.floor(rnd() * shirts.length)], shoes: "#FFFFFF", skin: SKIN[Math.floor(rnd() * SKIN.length)]
    };
  }

  function playerOpts(s) {
    return {
      legs: s.stats.legs.level, arms: s.stats.arms.level, stamina: s.stats.stamina.level, technique: s.stats.technique.level,
      shirt: Game.Ladder.cosmeticColor(s.outfit), shoes: s.outfit === "base" ? C.cosmeticColors.base.shoes : Game.Ladder.cosmeticColor(s.outfit),
      gold: s.outfit === "gold"
    };
  }

  Game.Athlete = { draw: draw, rivalOpts: rivalOpts, playerOpts: playerOpts, roundRect: roundRect };
})();
