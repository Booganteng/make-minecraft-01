// BLOCKBOUND's sound is synthesized on the fly with the Web Audio API: short shaped tones and
// filtered noise bursts, no files and no network. The context opens on the first gesture, as
// browsers require, and every effect is soft enough to layer without clipping.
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
    master.gain.value = 0.44;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 20;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    master.connect(comp);
    comp.connect(ctx.destination);
  }

  function tone(freq, dur, type = 'sine', gain = 0.15, slide = null, delay = 0) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(dur, gain = 0.15, cutoff = 1400, delay = 0, hp = false) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = hp ? 'highpass' : 'lowpass';
    filter.frequency.value = cutoff;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    src.start(t0);
  }

  const effects = {
    dig: () => { noise(0.08, 0.2, 900); tone(150, 0.06, 'square', 0.04, 90); },
    digwood: () => { noise(0.07, 0.16, 600); tone(220, 0.05, 'triangle', 0.05, 170); },
    break: () => { noise(0.16, 0.24, 1500); tone(120, 0.1, 'square', 0.05, 70); },
    breakstone: () => { noise(0.2, 0.26, 2600); tone(90, 0.12, 'sawtooth', 0.05, 50); },
    place: () => { noise(0.07, 0.16, 2200); tone(280, 0.06, 'triangle', 0.07, 200); },
    hit: () => { noise(0.09, 0.2, 1800); tone(180, 0.08, 'sawtooth', 0.05, 120); },
    hitflesh: () => { noise(0.08, 0.16, 700); tone(140, 0.08, 'triangle', 0.05, 100); },
    hurt: () => { tone(190, 0.22, 'square', 0.11, 80); noise(0.18, 0.14, 500); },
    slay: () => { tone(330, 0.35, 'sawtooth', 0.07, 90); noise(0.25, 0.1, 700); },
    pop: () => { tone(520, 0.1, 'sine', 0.07, 780); noise(0.06, 0.08, 2500); },
    eat: () => { noise(0.12, 0.12, 900); tone(260, 0.12, 'sine', 0.06, 200); },
    craft: () => { tone(300, 0.09, 'square', 0.06); tone(450, 0.12, 'square', 0.06, 450, 0.07); noise(0.09, 0.08, 3000); },
    deny: () => { tone(140, 0.14, 'sawtooth', 0.05, 90); },
    chest: () => { [523, 659, 880].forEach((f, i) => tone(f, 0.18, 'triangle', 0.06, f, i * 0.07)); },
    jump: () => { tone(300, 0.08, 'sine', 0.04, 430); },
    swim: () => { noise(0.08, 0.04, 500); },
    shoot: () => { noise(0.07, 0.1, 3200); tone(700, 0.08, 'triangle', 0.04, 300); },
    squish: () => { tone(110, 0.12, 'sine', 0.06, 70); },
    night: () => { tone(220, 1.2, 'sine', 0.1, 200); tone(147, 1.6, 'sine', 0.06, 140, 0.1); },
    dawn: () => { [392, 523, 659].forEach((f, i) => tone(f, 0.5, 'sine', 0.05, f, i * 0.1)); },
    lose: () => { tone(200, 1.0, 'sawtooth', 0.08, 50); noise(0.6, 0.08, 400); },
    pick: () => { tone(660, 0.07, 'sine', 0.06, 880); },
  };

  return {
    unlock,
    play(name) {
      if (!ctx || muted) return;
      const fx = effects[name];
      if (fx) fx();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.44;
      return muted;
    },
  };
}
