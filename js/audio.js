/* All sound effects are synthesized with WebAudio. Starts after the first user gesture. */
(function () {
  let ctx = null, master = null;

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, start, dur, type, vol, slideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, ctx.currentTime + start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + start + dur);
    g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, ctx.currentTime + start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
    o.connect(g); g.connect(master);
    o.start(ctx.currentTime + start);
    o.stop(ctx.currentTime + start + dur + 0.05);
  }

  function noise(start, dur, vol, freq) {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq || 1200; f.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = vol || 0.3;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(ctx.currentTime + start);
  }

  const SFX = {
    tap: () => tone(660, 0, 0.06, "triangle", 0.2),
    whistle: () => { tone(2100, 0, 0.18, "sine", 0.25); tone(2300, 0.2, 0.35, "sine", 0.25); },
    good: () => { tone(523, 0, 0.08, "triangle", 0.25, 784); tone(1046, 0.07, 0.12, "sine", 0.15); },
    miss: () => tone(140, 0, 0.25, "sawtooth", 0.2, 70),
    win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.12, i === 3 ? 0.45 : 0.14, "square", 0.15)); },
    levelup: () => { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.06, 0.18, "triangle", 0.18)); },
    cheer: () => { noise(0, 0.9, 0.35, 900); noise(0.1, 0.7, 0.2, 2500); },
    countdown: () => tone(880, 0, 0.1, "square", 0.15),
    punch: () => { noise(0, 0.12, 0.5, 300); tone(90, 0, 0.12, "sine", 0.4, 50); },
    block: () => { tone(300, 0, 0.08, "square", 0.15); noise(0, 0.06, 0.2, 3000); }
  };

  Game.Audio = {
    unlock: ensure,
    play: function (name) {
      if (!Game.save || Game.save.settings.muted) return;
      if (!ensure() || !SFX[name]) return;
      try { SFX[name](); } catch (e) {}
    }
  };
})();
