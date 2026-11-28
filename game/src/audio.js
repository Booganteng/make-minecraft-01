// Duskhollow's sounds, made with the Web Audio API alone: no files, no network. Every effect is a
// short shaped tone or a burst of filtered noise. The context opens on the first key or click, as
// browsers require, and stays quiet until then.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0.5;
    // Several effects can land on the same frame; a compressor keeps that from clipping.
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 24;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.22;
    master.connect(compressor);
    compressor.connect(ctx.destination);
  }

  function tone(freq, duration, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(amp);
    amp.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noise(duration, gain = 0.2, cutoff = 1200, delay = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    src.start(t0);
  }

  const effects = {
    dig: () => { noise(0.11, 0.22, 700); tone(120, 0.08, 'square', 0.06, 70); },
    place: () => { noise(0.06, 0.16, 2400); tone(320, 0.05, 'triangle', 0.07, 220); },
    hit: () => { noise(0.08, 0.2, 1600); tone(180, 0.07, 'sawtooth', 0.05, 120); },
    hollowDie: () => { tone(300, 0.45, 'sawtooth', 0.09, 60); noise(0.3, 0.12, 600); },
    sunstone: () => { tone(660, 0.3, 'sine', 0.12, 990); tone(990, 0.35, 'sine', 0.08, 1320, 0.08); },
    ember: () => { noise(0.16, 0.16, 1800); tone(420, 0.16, 'triangle', 0.05, 300); },
    hurt: () => { tone(160, 0.24, 'square', 0.12, 70); noise(0.16, 0.14, 500); },
    craft: () => { tone(240, 0.1, 'square', 0.08); tone(360, 0.14, 'square', 0.08, 360, 0.08); noise(0.08, 0.1, 3000); },
    deny: () => { tone(140, 0.16, 'sawtooth', 0.07, 90); },
    open: () => { tone(520, 0.08, 'triangle', 0.06); },
    night: () => { tone(196, 1.4, 'sine', 0.13, 186); tone(147, 1.8, 'sine', 0.09, 140, 0.1); noise(0.5, 0.05, 300); },
    dawn: () => { [523, 659, 784].forEach((f, i) => tone(f, 0.6, 'sine', 0.07, f, i * 0.12)); },
    forge: () => { noise(0.6, 0.2, 900); tone(110, 0.9, 'sawtooth', 0.1, 220); tone(330, 0.8, 'sine', 0.07, 440, 0.1); },
    win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.7, 'sine', 0.11, f, i * 0.15)); },
    lose: () => { tone(220, 1.2, 'sawtooth', 0.1, 55); noise(0.8, 0.1, 400); },
    step: () => { noise(0.05, 0.05, 500); },
  };

  function play(name) {
    if (!ctx || muted) return;
    const effect = effects[name];
    if (effect) effect();
  }

  return {
    unlock,
    play,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted: () => muted,
  };
}
