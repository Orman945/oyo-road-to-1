/* Screens: title, intro, hub, rival card, result, athlete, settings, champion. */
(function () {
  const C = Game.CONFIG, S = Game.STRINGS;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const UI = {
    current: null,
    canvases: [], // {canvas, draw(ctx,w,h,t)} redrawn every frame while their screen is visible

    show: function (name) {
      document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active", "shake"));
      if (UI.current && UI.current !== name) document.getElementById("toasts").innerHTML = "";
      $("s-" + name).classList.add("active");
      UI.current = name;
      Game.Log.event("screen_view", { screen: name });
    },

    // Sets up a hi-dpi canvas and registers a per-frame draw function.
    liveCanvas: function (canvas, screen, drawFn) {
      UI.canvases = UI.canvases.filter((c) => c.screen !== screen || c.canvas.isConnected);
      UI.canvases.push({ canvas: canvas, screen: screen, draw: drawFn });
    },
    fitCanvas: function (canvas) {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx: ctx, w: w, h: h };
    },
    drawFrame: function (t) {
      UI.canvases.forEach((c) => {
        if (c.screen !== UI.current || !c.canvas.isConnected) return;
        const f = UI.fitCanvas(c.canvas);
        f.ctx.clearRect(0, 0, f.w, f.h);
        c.draw(f.ctx, f.w, f.h, t);
      });
    },

    toast: function (msg, big) {
      const el = document.createElement("div");
      el.className = "toast" + (big ? " big" : "");
      el.textContent = msg;
      $("toasts").appendChild(el);
      setTimeout(() => el.remove(), 2700);
    },

    confirm: function (msg, yesLabel, onYes) {
      const m = $("modal");
      m.innerHTML = `<div class="card"><h3>${esc(msg)}</h3><div class="btn-row" style="margin-top:14px">
        <button id="m-no">${esc(S.cancel)}</button><button id="m-yes" class="btn-primary" style="font-size:17px">${esc(yesLabel)}</button></div></div>`;
      m.classList.remove("hidden");
      $("m-no").onclick = () => m.classList.add("hidden");
      $("m-yes").onclick = () => { m.classList.add("hidden"); onYes(); };
    },

    bind: function (id, fn) {
      const el = $(id);
      if (el) el.addEventListener("click", (e) => { Game.Audio.unlock(); Game.Audio.play("tap"); fn(e); });
    },

    // ---------- Title ----------
    title: function () {
      const el = $("s-title");
      el.innerHTML = `<h1>${esc(S.gameName)}</h1><div class="tagline">25-second sports. Real gains.</div>
        <canvas id="title-canvas" style="width:100%;flex:1;min-height:200px"></canvas>
        <button id="btn-play" class="btn-primary" data-primary style="width:70%">${esc(S.play)}</button>
        <div class="studio">${esc(S.studio)}</div>`;
      UI.liveCanvas($("title-canvas"), "title", (ctx, w, h, t) => {
        Game.Athlete.draw(ctx, w / 2, h * 0.95, h * 0.85, Object.assign(Game.Athlete.playerOpts(Game.save), { pose: "flex", t: t }));
      });
      UI.bind("btn-play", () => {
        if (!Game.save.seenIntro) UI.intro(0); else UI.hub();
      });
      UI.show("title");
    },

    // ---------- Intro ----------
    intro: function (i) {
      const el = $("s-intro");
      el.innerHTML = `<div class="intro-num">${i + 1}</div><h2>${esc(S.intro[i])}</h2><p class="muted">${esc(S.introSub[i])}</p>
        <canvas id="intro-canvas" style="width:100%;height:220px"></canvas>
        <div class="dots">${S.intro.map((_, k) => `<span class="${k === i ? "on" : ""}"></span>`).join("")}</div>
        <div class="btn-row" style="width:100%"><button id="intro-skip">${esc(S.skip)}</button><button id="intro-next" class="btn-primary" data-primary>${esc(i === 2 ? S.play : S.next)}</button></div>`;
      const poses = ["run", "flex", "cheer"];
      UI.liveCanvas($("intro-canvas"), "intro", (ctx, w, h, t) => {
        const o = Game.Athlete.playerOpts(Game.save);
        if (i === 1) { const g = 1 + 20 * (0.5 + 0.5 * Math.sin(t * 1.5)); o.legs = o.arms = o.stamina = g; }
        Game.Athlete.draw(ctx, w / 2, h * 0.95, h * 0.85, Object.assign(o, { pose: poses[i], t: t, gold: i === 2 }));
      });
      const done = () => { Game.save.seenIntro = true; Game.Storage.save(); UI.hub(); };
      UI.bind("intro-skip", done);
      UI.bind("intro-next", () => (i < 2 ? UI.intro(i + 1) : done()));
      UI.show("intro");
    },

    // ---------- Hub ----------
    hub: function () {
      const s = Game.save;
      Game.Prog.refreshTime(s);
      Game.Storage.save();
      if (s.champion && !s.championSeen) { UI.champion(); return; }
      const pick = Game.Prog.coachPick(s);
      const fresh = Game.Prog.freshLeft(s);
      const el = $("s-hub");
      const statLine = (k) => {
        const st = s.stats[k], need = Game.Prog.xpForNext(st.level), pct = st.level >= C.stats.maxLevel ? 100 : Math.round(100 * st.xp / need);
        return `<div class="stat-line"><div class="row"><span>${esc(S.stats[k])}</span><span>Lv ${st.level}</span></div><div class="bar"><i style="width:${pct}%"></i></div></div>`;
      };
      const tile = (sp) => {
        const r = s.ladder[sp], mine = r + 1;
        const rankTxt = r < 1 ? S.topOfLadder : mine > 10 ? S.unranked : S.rankOf(mine);
        const next = r >= 1 ? Game.Ladder.rival(sp, r) : null;
        return `<button class="tile ${sp} ${r < 1 ? "done" : ""}" data-sport="${sp}">
          ${pick === sp ? `<span class="badge">★ ${esc(S.coachPick)}</span>` : ""}
          <span class="icon">${S.sportIcons[sp]}</span><span class="name">${esc(S.sports[sp])}</span>
          <span class="rank">${esc(rankTxt)}</span>
          <span class="next">${next ? esc(S.nextRival + " " + next.name + " #" + next.rank) : "👑"}</span>
          ${next ? `<canvas data-face="${sp}"></canvas>` : ""}</button>`;
      };
      el.innerHTML = `<div class="hub-top">
          <div class="streak" title="${esc(S.streak)}">🔥 ${s.daily.streak} <span class="label-sm">${esc(S.streak)}</span></div>
          <div class="grow"></div>
          <button class="btn-icon" id="btn-athlete" aria-label="${esc(S.athlete)}">💪</button>
          <button class="btn-icon" id="btn-settings" aria-label="${esc(S.settings)}">⚙️</button>
        </div>
        ${fresh > 0 ? `<div class="fresh">⚡ ${esc(S.freshBanner(fresh))}</div>` : ""}
        <div style="margin-top:8px"><div class="row between label-sm"><span>${esc(S.fatigue)}</span><span>${Math.round(s.fatigue)}%</span></div>
          <div class="bar fat"><i style="width:${Math.round(s.fatigue)}%"></i></div></div>
        <div class="hub-athlete"><canvas id="hub-canvas"></canvas><div class="stats-col">${Game.Prog.STAT_KEYS.map(statLine).join("")}</div></div>
        <div class="tiles">${C.sportOrder.map(tile).join("")}</div>`;
      UI.liveCanvas($("hub-canvas"), "hub", (ctx, w, h, t) => {
        Game.Athlete.draw(ctx, w / 2, h * 0.97, Math.min(h * 0.92, w * 1.6), Object.assign(Game.Athlete.playerOpts(s), { pose: "idle", t: t }));
      });
      el.querySelectorAll("canvas[data-face]").forEach((cv) => {
        const sp = cv.dataset.face, rv = Game.Ladder.rival(sp, s.ladder[sp]);
        UI.liveCanvas(cv, "hub", (ctx, w, h, t) => Game.Athlete.draw(ctx, w / 2, h, h * 0.95, Object.assign(Game.Athlete.rivalOpts(rv), { t: t })));
      });
      el.querySelectorAll(".tile").forEach((b) => b.addEventListener("click", () => {
        Game.Audio.unlock(); Game.Audio.play("tap");
        const sp = b.dataset.sport;
        if (s.ladder[sp] < 1) { UI.toast(S.topOfLadder + " " + S.sportIcons[sp]); return; }
        UI.rival(sp);
      }));
      UI.bind("btn-settings", UI.settings);
      UI.bind("btn-athlete", UI.athlete);
      if (s.fatigue > C.fatigue.xpPenaltyFrom) { UI.toast(S.tiredTip); Game.Log.event("fatigue_warning_shown", { fatigue: Math.round(s.fatigue) }); }
      UI.show("hub");
    },

    // ---------- Rival card ----------
    rival: function (sport) {
      const s = Game.save;
      Game.Prog.refreshTime(s);
      const rank = s.ladder[sport], rv = Game.Ladder.rival(sport, rank);
      const target = Game.Ladder.rollTarget(sport, rank);
      const exp = Game.Prog.expectedRange(s, sport);
      const sc = C.sports[sport];
      const el = $("s-rival");
      el.innerHTML = `<div class="row"><button class="btn-icon" id="rv-back" aria-label="${esc(S.back)}">←</button><h3>${S.sportIcons[sport]} ${esc(S.sports[sport])}</h3></div>
        <div class="card" style="margin-top:10px">
          <div class="label-sm muted">${esc(S.rivalHeader(rank))}</div>
          <canvas class="rival-face" id="rv-canvas"></canvas>
          <h2>${esc(rv.name)}</h2><p class="muted">“${esc(rv.tagline)}”</p>
          <h3 style="margin:8px 0">${esc(S.beatToClimb(target))}</h3>
          <div class="kv"><span>${esc(S.uses)}</span><b>${sc.uses.map((k) => S.stats[k]).join(" + ")}</b></div>
          <div class="kv"><span>${esc(S.trains)}</span><b>${Object.keys(sc.trains).map((k) => S.stats[k]).join(", ")}</b></div>
          <div class="kv"><span>${esc(S.expected)}</span><b>${exp[0]}–${exp[1]}</b></div>
        </div>
        <div class="howto">${esc(S.howTo[sport])}<small>${esc(S.keysHint[sport])}</small></div>
        <div class="grow"></div>
        <button id="rv-start" class="btn-primary btn-wide" data-primary style="margin-top:12px">${esc(S.start)}</button>`;
      UI.liveCanvas($("rv-canvas"), "rival", (ctx, w, h, t) => {
        Game.Athlete.draw(ctx, w / 2, h * 0.98, h * 0.95, Object.assign(Game.Athlete.rivalOpts(rv), { pose: "flex", t: t }));
      });
      UI.bind("rv-back", UI.hub);
      UI.bind("rv-start", () => Game.Match.start(sport, target));
      UI.show("rival");
    },

    // ---------- Result ----------
    result: function (r) {
      const s = Game.save, sp = r.sport;
      const el = $("s-result");
      const xpRows = Object.keys(r.xp.perStat).map((k) => {
        const st = s.stats[k], need = Game.Prog.xpForNext(st.level);
        const pct = st.level >= C.stats.maxLevel ? 100 : Math.round(100 * st.xp / need);
        return `<div class="xp-row"><div class="row"><span>${esc(S.stats[k])} · Lv ${st.level}</span><span style="color:var(--green)">+${r.xp.perStat[k]} XP</span></div>
          <div class="bar"><i data-w="${pct}" style="width:${r.levelUps.some((u) => u.stat === k) ? 0 : r.prevPct[k]}%"></i></div></div>`;
      }).join("");
      const m = r.xp.mults, notes = [];
      if (m.win > 1) notes.push("Win ×" + m.win);
      if (m.fresh > 1) notes.push("Fresh Legs ×" + m.fresh);
      if (m.variety > 1) notes.push(S.varietyBonus + " ×" + m.variety.toFixed(2));
      if (m.variety < 1) notes.push("Repeat ×" + m.variety.toFixed(2));
      if (m.pity > 1) notes.push(S.pityNote(Math.round((m.pity - 1) * 100)));
      if (m.fatigue < 1) notes.push("Tired ×" + m.fatigue);
      const tips = [];
      if (r.coachTip) tips.push(r.coachTip);
      if (m.variety < 1) tips.push(S.varietyTip);
      if (s.fatigue > C.fatigue.xpPenaltyFrom) tips.push(S.tiredTip);
      el.innerHTML = `<div class="result-head ${r.won ? "win" : "lose"}">${esc(r.won ? S.win : S.lose)}</div>
        <div class="scores"><div><div class="label-sm">${esc(S.you)}</div><div class="num">${r.final}</div></div>
          <div style="align-self:center;font-weight:900">vs</div>
          <div><div class="label-sm">${esc(r.rival.name)}</div><div class="num">${r.target}</div></div></div>
        ${r.won ? `<div class="center"><h3>${esc(S.newRank(r.ladder.newRank))} ${S.sportIcons[sp]}</h3></div>` : ""}
        ${Game.debugOn ? `<div class="debug-math">raw ${r.raw.toFixed(1)} × statMult ${r.statMult.toFixed(3)} × fatigueMult ${r.fatigueMult.toFixed(3)} = ${r.final}</div>` : ""}
        <div class="card" style="margin-top:10px">${xpRows}<div class="mults">${esc(notes.join(" · "))}</div></div>
        ${tips.map((t) => `<div class="tip">💡 ${esc(t)}</div>`).join("")}
        <div class="grow"></div>
        <div class="btn-row" style="margin-top:12px"><button id="rs-hub">${esc(S.hub)}</button>
        ${s.ladder[sp] >= 1 ? `<button id="rs-again" class="btn-primary" data-primary>${esc(S.rematch)}</button>` : ""}</div>`;
      UI.show("result");
      // animate bars + popups
      setTimeout(() => el.querySelectorAll(".bar > i[data-w]").forEach((i) => { i.style.transition = `width ${C.ui.xpFillMs}ms ease-out`; i.style.width = i.dataset.w + "%"; }), 120);
      if (r.won) { Game.Audio.play("win"); setTimeout(() => Game.Audio.play("cheer"), 500); Game.FX.confetti(1200); UI.toast(S.rankUp(S.sports[sp], r.ladder.newRank), true); }
      else Game.Audio.play("miss");
      if (r.levelUps.length) setTimeout(() => {
        const u = r.levelUps;
        const msg = u.length === 1 ? S.levelUp(S.stats[u[0].stat], u[0].to) + " " + S.levelUpCaption[u[0].stat]
          : S.levelUpMany + " " + u.map((x) => S.stats[x.stat] + " " + x.to).join(" · ");
        UI.toast("⬆ " + msg, true); Game.Audio.play("levelup");
        if (Game.UI.current === "result") document.getElementById("s-result").classList.add("shake");
      }, 900);
      if (r.ladder.cosmetic) setTimeout(() => UI.toast("👕 " + S.cosmeticUnlocked, true), 1800);
      UI.bind("rs-hub", UI.hub);
      if ($("rs-again")) UI.bind("rs-again", () => UI.rival(sp));
    },

    // ---------- Athlete ----------
    athlete: function () {
      const s = Game.save, el = $("s-athlete");
      const all = ["base"].concat(...C.sportOrder.map((sp) => [0, 1, 2].map((t) => sp + ":" + t)), s.champion ? ["gold"] : []);
      const swatch = (id) => {
        const col = id === "gold" ? "#F2C230" : Game.Ladder.cosmeticColor(id);
        const has = s.cosmetics.indexOf(id) >= 0;
        return `<button class="swatch ${s.outfit === id ? "sel" : ""} ${has ? "" : "locked"}" data-c="${id}" style="background:${col}" aria-label="${id}"></button>`;
      };
      el.innerHTML = `<div class="row"><button class="btn-icon" id="at-back">←</button><h2>${esc(S.athlete)}</h2></div>
        <canvas class="big-athlete" id="at-canvas"></canvas>
        <div class="card">${Game.Prog.STAT_KEYS.map((k) => {
          const st = s.stats[k], need = Game.Prog.xpForNext(st.level);
          return `<div class="xp-row"><div class="row"><span>${esc(S.stats[k])} · Lv ${st.level}</span><span class="muted">${st.level >= C.stats.maxLevel ? "MAX" : st.xp + " / " + need + " XP"}</span></div>
            <div class="bar"><i style="width:${st.level >= C.stats.maxLevel ? 100 : Math.round(100 * st.xp / need)}%"></i></div></div>`;
        }).join("")}</div>
        <div class="kv"><span>${esc(S.totalMatches)}</span><b>${s.totalMatches}</b></div>
        <div class="kv"><span>${esc(S.bestStreak)}</span><b>${s.daily.bestStreak}</b></div>
        <h3 style="margin-top:10px">${esc(S.cosmetics)}</h3><div class="swatches">${all.map(swatch).join("")}</div>`;
      UI.liveCanvas($("at-canvas"), "athlete", (ctx, w, h, t) => {
        Game.Athlete.draw(ctx, w / 2, h * 0.97, h * 0.9, Object.assign(Game.Athlete.playerOpts(s), { pose: "flex", t: t }));
      });
      el.querySelectorAll(".swatch").forEach((b) => b.addEventListener("click", () => { s.outfit = b.dataset.c; Game.Storage.save(); Game.Audio.play("tap"); UI.athlete(); }));
      UI.bind("at-back", UI.hub);
      UI.show("athlete");
    },

    // ---------- Settings ----------
    settings: function () {
      const s = Game.save, el = $("s-settings");
      el.innerHTML = `<div class="row"><button class="btn-icon" id="st-back">←</button><h2>${esc(S.settings)}</h2></div>
        <div class="setting"><span>${esc(S.mute)}</span><button id="st-mute">${esc(s.settings.muted ? S.off : S.on)}</button></div>
        <div class="setting"><span>${esc(S.exportLog)}</span><button id="st-export">⬇</button></div>
        <div class="setting"><span>${esc(S.reset)}</span><button id="st-reset" style="background:var(--red);color:#fff">${esc(S.reset)}</button></div>
        <div class="setting"><span>${esc(S.version)}</span><b>${esc(C.version)}</b></div>
        <div class="setting"><span>Player ID</span><b>${esc(s.playerId)}</b></div>
        <p class="muted center" style="margin-top:auto">${esc(S.gameName)} · ${esc(S.studio)}</p>`;
      UI.bind("st-back", UI.hub);
      UI.bind("st-mute", () => { s.settings.muted = !s.settings.muted; Game.Storage.save(); UI.settings(); });
      UI.bind("st-export", () => { Game.Log.exportLog(); UI.toast(S.exported); });
      UI.bind("st-reset", () => UI.confirm(S.resetConfirm, S.yes, () => {
        Game.Log.event("settings_reset", {}); Game.Storage.reset(); UI.title();
      }));
      UI.show("settings");
    },

    // ---------- Champion ----------
    champion: function () {
      const s = Game.save, el = $("s-champion");
      s.championSeen = true; Game.Storage.save();
      el.innerHTML = `<canvas id="champ-canvas"></canvas><div style="font-size:64px;margin-top:20px">🏆</div><h2>${esc(S.champTitle)}</h2><p>${esc(S.champSub)}</p>
        <canvas id="champ-athlete" style="width:100%;flex:1;min-height:200px"></canvas>
        <p><b>${esc(S.champTime(Math.round(s.totalPlayMs / 60000)))}</b></p>
        <button id="ch-keep" class="btn-primary btn-wide" data-primary>${esc(S.keepTraining)}</button>`;
      UI.liveCanvas($("champ-athlete"), "champion", (ctx, w, h, t) => {
        Game.Athlete.draw(ctx, w / 2, h * 0.97, h * 0.9, Object.assign(Game.Athlete.playerOpts(s), { gold: true, pose: "cheer", t: t }));
      });
      Game.FX.confetti(4000);
      Game.Audio.play("win"); setTimeout(() => Game.Audio.play("cheer"), 600);
      UI.bind("ch-keep", UI.hub);
      UI.show("champion");
    }
  };

  // Simple confetti drawn on a fixed overlay canvas.
  Game.FX = {
    parts: [], until: 0,
    confetti: function (ms) {
      const cols = ["#FF7A1A", "#2FBF71", "#E5484D", "#3BA3FF", "#F2C230"];
      for (let i = 0; i < 90; i++) Game.FX.parts.push({ x: Math.random(), y: -Math.random() * 0.3, vx: (Math.random() - 0.5) * 0.2, vy: 0.25 + Math.random() * 0.35, r: Math.random() * 6, c: cols[i % 5], rot: Math.random() * 6 });
      Game.FX.until = performance.now() + ms;
    },
    draw: function (dt) {
      let cv = document.getElementById("fx-canvas");
      if (!Game.FX.parts.length) { if (cv) cv.style.display = "none"; return; }
      if (!cv) { cv = document.createElement("canvas"); cv.id = "fx-canvas"; cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:40"; document.getElementById("app").appendChild(cv); }
      cv.style.display = "block";
      const f = UI.fitCanvas(cv);
      f.ctx.clearRect(0, 0, f.w, f.h);
      Game.FX.parts.forEach((p) => {
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 5;
        f.ctx.save(); f.ctx.translate(p.x * f.w, p.y * f.h); f.ctx.rotate(p.rot); f.ctx.fillStyle = p.c; f.ctx.fillRect(-4, -2 - p.r / 2, 8, 4 + p.r); f.ctx.restore();
      });
      Game.FX.parts = Game.FX.parts.filter((p) => p.y < 1.1);
    }
  };

  Game.UI = UI;
})();
