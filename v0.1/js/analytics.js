/* Playtest event log (PRD section 10). Stored in localStorage, last N events kept. */
(function () {
  const C = Game.CONFIG;
  let cache = null;

  function readLog() {
    if (cache) return cache;
    try { cache = JSON.parse(localStorage.getItem(C.storage.logKey) || "[]"); } catch (e) { cache = []; }
    if (!Array.isArray(cache)) cache = [];
    return cache;
  }

  Game.Log = {
    event: function (name, data) {
      const log = readLog();
      log.push({
        t: Game.now().toISOString(),
        playerId: Game.save ? Game.save.playerId : null,
        version: C.version,
        event: name,
        data: data || {}
      });
      if (log.length > C.storage.maxLogEvents) log.splice(0, log.length - C.storage.maxLogEvents);
      try { localStorage.setItem(C.storage.logKey, JSON.stringify(log)); } catch (e) {}
      if (Game.debugOn) console.log("[log]", name, data || {});
    },
    all: function () { return readLog().slice(); },
    exportLog: function () {
      const json = JSON.stringify({ exportedAt: Game.now().toISOString(), version: C.version, playerId: Game.save.playerId, events: readLog() }, null, 2);
      try { if (navigator.clipboard) navigator.clipboard.writeText(json).catch(() => {}); } catch (e) {}
      try {
        const blob = new Blob([json], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `rank-log-${Game.save.playerId}-${Game.dateStr()}.json`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      } catch (e) {}
      return json;
    },
    clear: function () { cache = []; try { localStorage.removeItem(C.storage.logKey); } catch (e) {} }
  };
})();
