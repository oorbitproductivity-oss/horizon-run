// Fable 5.2: sound effects and a looping synth soundtrack, all made with Web Audio (no files).

export function createAudio() {
  let ctx = null, master = null, musicBus = null, musicFilter = null, sfxBus = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem("hr2-muted") === "1"; } catch (e) {}
  let playing = false, nextTime = 0, stepIndex = 0, timer = 0, energy = 0.3, nitroNode = null;

  function unlock() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.8;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.0;
      musicFilter = ctx.createBiquadFilter(); musicFilter.type = "lowpass"; musicFilter.frequency.value = 900;
      musicBus.connect(musicFilter); musicFilter.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
  }
  for (const type of ["keydown", "pointerdown", "touchstart", "touchend", "click"]) addEventListener(type, unlock, { passive: true });

  function tone(type, f0, f1, t, dur, vol, bus) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol, freq, q, type, bus) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = type || "bandpass"; f.frequency.value = freq; f.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    return f;
  }

  // ---- music: 16-step loop, four chords, bass + arp + drums ----
  const BPM = 118, STEP = 60 / BPM / 4;
  const ROOTS = [45, 41, 48, 43]; // A, F, C, G
  const ARP = [0, 7, 12, 16, 12, 7, 19, 12, 0, 7, 12, 16, 24, 19, 16, 12];
  let transpose = 0;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function schedule() {
    if (!ctx || !playing) return;
    while (nextTime < ctx.currentTime + 0.14) {
      const s = stepIndex % 16, bar = (stepIndex >> 4) % 4, root = ROOTS[bar] + transpose, t = nextTime;
      if (s % 4 === 0) { tone("sine", 150, 42, t, 0.22, 0.75, musicBus); }
      if (s % 4 === 2) noise(t, 0.05, 0.12 + energy * 0.12, 8000, 1, "highpass", musicBus);
      if (s === 4 || s === 12) noise(t, 0.16, 0.3, 1900, 0.8, "bandpass", musicBus);
      if (s % 2 === 0 || s === 15) tone("sawtooth", hz(root - 12), hz(root - 12), t, STEP * 1.7, 0.2, musicBus);
      const major = bar === 1 || bar === 2 || bar === 3;
      let n = ARP[s];
      if (n % 12 === 4 && !major) n -= 1;
      if (energy > 0.25 || s % 2 === 0) tone("square", hz(root + 12 + n), hz(root + 12 + n), t, STEP * 1.3, 0.05 + energy * 0.05, musicBus);
      nextTime += STEP;
      stepIndex++;
    }
  }

  return {
    unlock,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem("hr2-muted", muted ? "1" : "0"); } catch (e) {}
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.03);
      return muted;
    },
    music(on) {
      unlock();
      if (!ctx) return;
      if (on && !playing) {
        playing = true; nextTime = ctx.currentTime + 0.05; stepIndex = 0;
        timer = setInterval(schedule, 40);
        musicBus.gain.setTargetAtTime(0.32, ctx.currentTime, 0.3);
      } else if (!on && playing) {
        playing = false; clearInterval(timer);
        musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      }
    },
    // 0..1: how intense the drive is (speed, combo, nitro). Opens the filter.
    intensity(v) {
      energy = v;
      if (ctx && playing) musicFilter.frequency.setTargetAtTime(500 + v * v * 9000, ctx.currentTime, 0.15);
    },
    // Each zone lifts the tune a little.
    zone(n) { transpose = [0, 2, 3, 5, 7][(Math.max(1, n) - 1) % 5]; },
    coin(streak) {
      if (!ctx) return;
      const t = ctx.currentTime, f = 880 * Math.pow(2, Math.min(12, streak) / 12);
      tone("triangle", f, f, t, 0.09, 0.22);
      tone("triangle", f * 1.5, f * 1.5, t + 0.06, 0.16, 0.2);
    },
    near(combo) {
      if (!ctx) return;
      const t = ctx.currentTime;
      noise(t, 0.3, 0.45, 1400, 1.5).frequency.exponentialRampToValueAtTime(260, t + 0.3);
      tone("sine", 520 + combo * 45, 1040 + combo * 90, t, 0.16, 0.25);
    },
    nitro(on) {
      if (!ctx) return;
      const t = ctx.currentTime;
      if (on) {
        tone("sawtooth", 90, 620, t, 0.55, 0.3);
        noise(t, 0.7, 0.4, 500, 0.7).frequency.exponentialRampToValueAtTime(5200, t + 0.6);
        if (!nitroNode) {
          const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
          s.buffer = noiseBuf; s.loop = true; f.type = "bandpass"; f.frequency.value = 2400; f.Q.value = 0.6;
          g.gain.value = 0.0001; g.gain.setTargetAtTime(0.16, t, 0.2);
          s.connect(f); f.connect(g); g.connect(sfxBus); s.start();
          nitroNode = { s, g };
        }
      } else if (nitroNode) {
        const n = nitroNode; nitroNode = null;
        n.g.gain.setTargetAtTime(0.0001, t, 0.12);
        n.s.stop(t + 0.6);
        tone("sawtooth", 500, 110, t, 0.4, 0.16);
      }
    },
    smash() {
      if (!ctx) return;
      const t = ctx.currentTime;
      noise(t, 0.35, 0.7, 900, 0.6);
      tone("square", 220, 55, t, 0.25, 0.35);
      tone("sine", 120, 38, t, 0.3, 0.6);
    },
    reward() {
      if (!ctx) return;
      const t = ctx.currentTime;
      [0, 4, 7, 12].forEach((n, i) => tone("triangle", hz(72 + n), hz(72 + n), t + i * 0.07, 0.22, 0.24));
    },
    scrape() {
      if (!ctx) return;
      const t = ctx.currentTime;
      noise(t, 0.28, 0.5, 3200, 3);
      tone("sawtooth", 180, 70, t, 0.2, 0.22);
    },
    draft() {
      if (!ctx) return;
      const t = ctx.currentTime;
      noise(t, 0.5, 0.2, 700, 2).frequency.exponentialRampToValueAtTime(2600, t + 0.45);
    },
    comboLost() {
      if (!ctx) return;
      tone("triangle", 420, 180, ctx.currentTime, 0.3, 0.14);
    },
    crash() {
      if (!ctx) return;
      const t = ctx.currentTime;
      noise(t, 0.9, 0.8, 400, 0.4, "lowpass");
      tone("sine", 90, 28, t, 0.7, 0.7);
    },
  };
}
