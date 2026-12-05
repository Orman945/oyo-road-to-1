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
      if (UI.current && UI.current !== name && !(UI.current === "match" && name === "result")) { document.getElementById("toasts").innerHTML = ""; Game.FX.parts = []; }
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
      // Logical size = CSS size inside the 1280×720 stage; backing store also covers the stage scale.
      const dpr = Math.min(2.5, (window.devicePixelRatio || 1) * (Game.stageScale || 1));
      const w = Math.max(1, canvas.offsetWidth), h = Math.max(1, canvas.offsetHeight);
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(bw / w, 0, 0, bh / h, 0, 0);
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
      el.innerHTML = `<div class="left"><h1>${esc(S.gameName)}</h1>
          <div class="tagline">Four sports. 25-second matches. Build an athlete who beats everyone.</div>
          <button id="btn-play" class="btn-primary" data-primary>${esc(S.play)} ▶</button>
          <div class="muted" style="font-weight:700">Best on a computer · keyboard + mouse</div></div>
        <canvas id="title-canvas"></canvas><div class="studio">${esc(S.studio)}</div>`;
      UI.liveCanvas($("title-canvas"), "title", (ctx, w, h, t) => {
        Game.Athlete.draw(ctx, w / 2, h * 0.97, h * 0.88, Object.assign(Game.Athlete.playerOpts(Game.save), { pose: "flex", t: t }));
      });
      UI.bind("btn-play", () => { if (!Game.save.seenIntro) UI.intro(0); else UI.hub(); });
      UI.show("title");
    },

    // ---------- Intro ----------
    intro: function (i) {
      const el = $("s-intro");
      el.innerHTML = `<div class="intro-num">${i + 1}</div><h2>${esc(S.intro[i])}</h2><p class="muted" style="font-size:20px">${esc(S.introSub[i])}</p>
        <canvas id="intro-canvas" style="width:600px;height:300px"></canvas>
        <div class="dots">${S.intro.map((_, k) => `<span class="${k === i ? "on" : ""}"></span>`).join("")}</div>
        <div class="row"><button id="intro-skip">${esc(S.skip)}</button><button id="intro-next" class="btn-primary" data-primary>${esc(i === 2 ? S.play : S.next)}</button></div>`;
      const poses = ["run", "flex", "cheer"];
      UI.liveCanvas($("intro-canvas"), "intro", (ctx, w, h, t) => {
        const o = Game.Athlete.playerOpts(Game.save);
        if (i === 1) { const g = 1 + 25 * (0.5 + 0.5 * Math.sin(t * 1.5)); o.legs = o.arms = o.stamina = g; }
        Game.Athlete.draw(ctx, w / 2, h * 0.97, h * 0.9, Object.assign(o, { pose: poses[i], t: t, gold: i === 2 }));
      });
      const done = () => { Game.save.seenIntro = true; Game.Storage.save(); UI.hub(); };
      UI.bind("intro-skip", done);
      UI.bind("intro-next", () => (i < 2 ? UI.intro(i + 1) : done()));
      UI.show("intro");
    },

    // Fatigue widget (also refreshed every second by tick()).
    energyHtml: function () {
      const s = Game.save, P = Game.Prog;
      const f = Math.round(s.fatigue);
      let state = "ok", label = S.fatigueStates.fresh, sub = f > 0 ? S.fullIn(P.fmtTime(P.fullRestSec(s))) : "";
      if (P.isExhausted(s)) { state = "exhausted"; label = S.fatigueStates.exhausted + " 😴"; sub = S.awakeIn(P.fmtTime(P.awakeInSec(s))); }
      else if (P.isTired(s)) { state = "tired"; label = S.fatigueStates.tired; }
      return `<div class="row label-sm"><span>${esc(S.fatigue)} ${f}% · <span class="energy-state ${state}">${esc(label)}</span></span><span id="energy-sub">${esc(sub)}</span></div>
        <div class="bar fat"><i style="width:${f}%"></i><span class="mark" style="left:${C.fatigue.tiredFrom}%"></span></div>`;
    },
    tick: function () { // once per second: live countdowns
      if (!Game.save) return;
      const wasEx = Game.save.exhausted;
      Game.Prog.refreshTime(Game.save);
      if (UI.current === "hub") {
        if (wasEx !== Game.save.exhausted) { Game.Storage.save(); UI.hub(); return; }
        const el = $("hub-energy"); if (el) el.innerHTML = UI.energyHtml();
      }
      const ex = $("ex-timer"); if (ex) ex.textContent = Game.Prog.fmtTime(Game.Prog.awakeInSec(Game.save));
    },
    exhaustedModal: function () {
      const m = $("modal");
      m.innerHTML = `<div class="card"><h2>${esc(S.exhaustedTitle)}</h2>
        <p style="font-size:18px">${esc(S.exhaustedBody("…")).replace("…", '<b id="ex-timer">' + Game.Prog.fmtTime(Game.Prog.awakeInSec(Game.save)) + "</b>")}</p>
        <button id="ex-ok" class="btn-primary" style="margin-top:10px">${esc(S.ok)}</button></div>`;
      m.classList.remove("hidden");
      $("ex-ok").onclick = () => m.classList.add("hidden");
    },

    // ---------- Hub ----------
    hub: function () {
      const s = Game.save;
      Game.Prog.refreshTime(s);
      Game.Storage.save();
      if (s.champion && !s.championSeen) { UI.champion(); return; }
      const pick = Game.Prog.coachPick(s), fresh = Game.Prog.freshLeft(s), locked = Game.Prog.isExhausted(s);
      const el = $("s-hub");
      const statLine = (k) => {
        const st = s.stats[k], need = Game.Prog.xpForNext(st.level), pct = st.level >= C.stats.maxLevel ? 100 : Math.round(100 * st.xp / need);
        return `<div class="stat-line"><div class="row"><span>${esc(S.stats[k])}</span><span>Lv ${st.level}</span></div><div class="bar"><i style="width:${pct}%"></i></div></div>`;
      };
      const tile = (sp) => {
        const r = s.ladder[sp], mine = r + 1;
        const rankTxt = r < 1 ? S.topOfLadder : mine > 10 ? S.unranked : S.rankOf(mine);
        const next = r >= 1 ? Game.Ladder.rival(sp, r) : null;
        return `<button class="tile ${sp} ${r < 1 ? "done" : ""} ${locked ? "locked" : ""}" data-sport="${sp}">
          ${pick === sp && !locked ? `<span class="badge">★ ${esc(S.coachPick)}</span>` : ""}
          <span class="icon">${S.sportIcons[sp]}</span><span class="name">${esc(S.sports[sp])}</span>
          <span class="mech">${esc(S.mech[sp])}</span>
          <span class="rank">${esc(rankTxt)}</span>
          <span class="next">${next ? esc(S.nextRival + " " + next.name + " (#" + next.rank + ")") : "👑"}</span>
          ${next ? `<canvas data-face="${sp}"></canvas>` : ""}</button>`;
      };
      el.innerHTML = `<div class="hub-top">
          <div class="streak">🔥 ${s.daily.streak} <span class="label-sm">${esc(S.streak)}</span></div>
          ${fresh > 0 ? `<div class="fresh">${esc(S.freshBanner(fresh))}</div>` : ""}
          <div class="energy" id="hub-energy">${UI.energyHtml()}</div>
          <button class="btn-icon" id="btn-athlete" title="${esc(S.athlete)}">💪</button>
          <button class="btn-icon" id="btn-settings" title="${esc(S.settings)}">⚙️</button>
        </div>
        <div class="hub-main">
          <div class="athlete-panel"><canvas id="hub-canvas"></canvas>${Game.Prog.STAT_KEYS.map(statLine).join("")}</div>
          <div class="tiles">${C.sportOrder.map(tile).join("")}</div>
        </div>`;
      UI.liveCanvas($("hub-canvas"), "hub", (ctx, w, h, t) => {
        Game.Athlete.draw(ctx, w / 2, h * 0.98, h * 0.92, Object.assign(Game.Athlete.playerOpts(s), { pose: Game.Prog.isExhausted(s) ? "idle" : "flex", t: Game.Prog.isExhausted(s) ? t * 0.3 : t }));
      });
      el.querySelectorAll("canvas[data-face]").forEach((cv) => {
        const sp = cv.dataset.face, rv = Game.Ladder.rival(sp, s.ladder[sp]);
        UI.liveCanvas(cv, "hub", (ctx, w, h, t) => Game.Athlete.draw(ctx, w / 2, h * 0.98, h * 0.95, Object.assign(Game.Athlete.rivalOpts(rv), { t: t })));
      });
      el.querySelectorAll(".tile").forEach((b) => b.addEventListener("click", () => {
        Game.Audio.unlock(); Game.Audio.play("tap");
        const sp = b.dataset.sport;
        if (Game.Prog.isExhausted(s)) { UI.exhaustedModal(); return; }
        if (s.ladder[sp] < 1) { UI.toast(S.topOfLadder + " " + S.sportIcons[sp]); return; }
        UI.rival(sp);
      }));
      UI.bind("btn-settings", UI.settings);
      UI.bind("btn-athlete", UI.athlete);
      UI.show("hub");
      if (locked) UI.exhaustedModal();
    },

    // ---------- Rival card ----------
    rival: function (sport) {
      const s = Game.save;
      Game.Prog.refreshTime(s);
      if (Game.Prog.isExhausted(s)) { UI.hub(); return; }
      const rank = s.ladder[sport], rv = Game.Ladder.rival(sport, rank);
      const target = Game.Ladder.rollTarget(sport, rank);
      const exp = Game.Prog.expectedRange(s, sport);
      const sc = C.sports[sport];
      const el = $("s-rival");
      el.innerHTML = `<div class="rival-left">
          <div class="row"><button class="btn-icon" id="rv-back" title="${esc(S.back)} (Esc)">←</button><h3>${S.sportIcons[sport]} ${esc(S.sports[sport])}</h3></div>
          <canvas id="rv-canvas"></canvas></div>
        <div class="rival-right">
          <div class="card"><div class="label-sm muted">${esc(S.rivalHeader(rank))}</div>
            <h2>${esc(rv.name)}</h2><p class="muted" style="font-size:18px">“${esc(rv.tagline)}”</p>
            <h3 style="margin:10px 0;font-size:26px">${esc(S.beatToClimb(target))}</h3>
            <div class="kv"><span>${esc(S.uses)}</span><b>${sc.uses.map((k) => S.stats[k]).join(" + ")}</b></div>
            <div class="kv"><span>${esc(S.trains)}</span><b>${Object.keys(sc.trains).map((k) => S.stats[k]).join(", ")}</b></div>
            <div class="kv"><span>${esc(S.expected)}</span><b>${exp[0]}–${exp[1]}</b></div>
            <div class="kv"><span>${esc(S.fatigue)}</span><b>${Math.round(s.fatigue)}%${Game.Prog.isTired(s) ? " (tired: −" + Math.round((1 - Game.Prog.fatigueMult(s)) * 100) + "% score)" : ""}</b></div></div>
          <div class="howto"><h3>How to play</h3><ul>${S.howTo[sport].map((x) => `<li>${x}</li>`).join("")}</ul></div>
          <div class="grow"></div>
          <button id="rv-start" class="btn-primary" data-primary>${esc(S.start)} ▶ <span style="font-size:15px;font-weight:500">(Enter)</span></button>
        </div>`;
      UI.liveCanvas($("rv-canvas"), "rival", (ctx, w, h, t) => {
        Game.Athlete.draw(ctx, w / 2, h * 0.97, h * 0.88, Object.assign(Game.Athlete.rivalOpts(rv), { pose: "flex", t: t }));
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
      const tips = [];
      if (r.coachTip) tips.push(["", r.coachTip]);
      if (m.variety < 1) tips.push(["", S.varietyTip]);
      if (Game.Prog.isExhausted(s)) tips.push(["warn", S.exhaustedTip + " " + S.awakeIn(Game.Prog.fmtTime(Game.Prog.awakeInSec(s))) + "."]);
      else if (Game.Prog.isTired(s)) tips.push(["warn", S.tiredTip]);
      const canAgain = s.ladder[sp] >= 1 && !Game.Prog.isExhausted(s);
      el.innerHTML = `<div class="result-left">
          <div class="result-head ${r.won ? "win" : "lose"}">${esc(r.won ? S.win : S.lose)}</div>
          <div class="scores"><div><div class="label-sm">${esc(S.you)}</div><div class="num">${r.final}</div></div>
            <div style="font-weight:900;font-size:26px">vs</div>
            <div><div class="label-sm">${esc(r.rival.name)}</div><div class="num">${r.target}</div></div></div>
          ${r.won ? `<h2 style="margin-top:8px">${esc(S.newRank(r.ladder.newRank))} ${S.sportIcons[sp]}</h2>` : `<p style="font-size:18px">Needed ${r.target + 1}. Train up and try again!</p>`}
          ${Game.debugOn ? `<div class="debug-math">raw ${r.raw.toFixed(1)} × statMult ${r.statMult.toFixed(3)} × fatigueMult ${r.fatigueMult.toFixed(3)} = ${r.final}</div>` : ""}
          <div class="grow"></div>
          <div class="row"><button id="rs-hub">${esc(S.hub)}</button>
          ${canAgain ? `<button id="rs-again" class="btn-primary" data-primary>${esc(S.rematch)} <span style="font-size:15px;font-weight:500">(Enter)</span></button>` : ""}</div>
        </div>
        <div class="result-right">
          <div class="card">${xpRows}<div class="mults">${esc(notes.join(" · "))}</div></div>
          <div>${UI.energyHtml()}</div>
          ${tips.map((t) => `<div class="tip ${t[0]}">💡 ${esc(t[1])}</div>`).join("")}
        </div>`;
      UI.show("result");
      setTimeout(() => el.querySelectorAll(".bar > i[data-w]").forEach((i) => { i.style.transition = `width ${C.ui.xpFillMs}ms ease-out`; i.style.width = i.dataset.w + "%"; }), 120);
      if (r.won) { Game.Audio.play("win"); setTimeout(() => Game.Audio.play("cheer"), 500); Game.FX.confetti(1200); UI.toast(S.rankUp(S.sports[sp], r.ladder.newRank), true); }
      else Game.Audio.play("miss");
      if (r.levelUps.length) setTimeout(() => {
        const u = r.levelUps;
        const msg = u.length === 1 ? S.levelUp(S.stats[u[0].stat], u[0].to) + " " + S.levelUpCaption[u[0].stat]
          : S.levelUpMany + " " + u.map((x) => S.stats[x.stat] + " " + x.to).join(" · ");
        UI.toast("⬆ " + msg, true); Game.Audio.play("levelup");
        if (UI.current === "result") el.classList.add("shake");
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
        const col = Game.Ladder.cosmeticColor(id), has = s.cosmetics.indexOf(id) >= 0;
        return `<button class="swatch ${s.outfit === id ? "sel" : ""} ${has ? "" : "locked"}" data-c="${id}" style="background:${col}" title="${id}"></button>`;
      };
      el.innerHTML = `<canvas class="big-athlete" id="at-canvas"></canvas>
        <div class="grow col"><div class="row"><button class="btn-icon" id="at-back">←</button><h2>${esc(S.athlete)}</h2></div>
        <div class="card">${Game.Prog.STAT_KEYS.map((k) => {
          const st = s.stats[k], need = Game.Prog.xpForNext(st.level);
          return `<div class="xp-row"><div class="row"><span>${esc(S.stats[k])} · Lv ${st.level}</span><span class="muted">${st.level >= C.stats.maxLevel ? "MAX" : st.xp + " / " + need + " XP"}</span></div>
            <div class="bar"><i style="width:${st.level >= C.stats.maxLevel ? 100 : Math.round(100 * st.xp / need)}%"></i></div></div>`;
        }).join("")}</div>
        <div class="kv"><span>${esc(S.totalMatches)}</span><b>${s.totalMatches}</b></div>
        <div class="kv"><span>${esc(S.bestStreak)}</span><b>${s.daily.bestStreak}</b></div>
        <h3>${esc(S.cosmetics)}</h3><div class="swatches">${all.map(swatch).join("")}</div></div>`;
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
      el.innerHTML = `<div class="grow col" style="max-width:720px;margin:0 auto">
        <div class="row"><button class="btn-icon" id="st-back">←</button><h2>${esc(S.settings)}</h2></div>
        <div class="setting"><span>${esc(S.mute)}</span><button id="st-mute">${esc(s.settings.muted ? S.off : S.on)}</button></div>
        <div class="setting"><span>${esc(S.exportLog)}</span><button id="st-export">⬇ Download</button></div>
        <div class="setting"><span>${esc(S.reset)}</span><button id="st-reset" style="background:var(--red);color:#fff">${esc(S.reset)}</button></div>
        <div class="setting"><span>${esc(S.version)}</span><b>${esc(C.version)}</b></div>
        <div class="setting"><span>Player ID</span><b>${esc(s.playerId)}</b></div>
        <p class="muted center" style="margin-top:auto">${esc(S.gameName)} · ${esc(S.studio)}</p></div>`;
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
      el.innerHTML = `<div class="left"><div style="font-size:90px">🏆</div><h1 style="font-size:64px">${esc(S.champTitle)}</h1>
          <p style="font-size:22px">${esc(S.champSub)}</p><p style="font-size:20px"><b>${esc(S.champTime(Math.round(s.totalPlayMs / 60000)))}</b></p>
          <button id="ch-keep" class="btn-primary" data-primary>${esc(S.keepTraining)}</button></div>
        <canvas id="champ-athlete" style="width:50%;height:100%"></canvas>`;
      UI.liveCanvas($("champ-athlete"), "champion", (ctx, w, h, t) => {
        Game.Athlete.draw(ctx, w / 2, h * 0.97, h * 0.88, Object.assign(Game.Athlete.playerOpts(s), { gold: true, pose: "cheer", t: t }));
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
