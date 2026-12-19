// Synthesized sound with the Web Audio API, no files: an engine drone whose pitch follows
// airspeed, filtered wind noise, ring chimes that climb with the combo, a krill sparkle, a
// crash thud, gust whoosh, thunder, a countdown blip and a finish fanfare. Created on the first
// user gesture (browsers require one) and silenced by the mute toggle.

export function createAudio() {
  let ac = null;
  let master = null;
  let engine = null;
  let engineGain = null;
  let engineFilter = null;
  let windGain = null;
  let windFilter = null;
  let noiseBuf = null;
  let muted = false;

  function init() {
    if (ac) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;

    engine = ac.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 70;
    const sub = ac.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 35;
    engineFilter = ac.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ac.createGain();
    engineGain.gain.value = 0;
    const subGain = ac.createGain();
    subGain.gain.value = 0.35;
    engine.connect(engineFilter);
    sub.connect(subGain).connect(engineFilter);
    engineFilter.connect(engineGain).connect(master);
    engine.start();
    sub.start();
    engine.sub = sub;

    const wind = ac.createBufferSource();
    wind.buffer = noiseBuf;
    wind.loop = true;
    windFilter = ac.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 600;
    windFilter.Q.value = 0.7;
    windGain = ac.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(master);
    wind.start();
  }

  function tone(freq, dur, type = 'sine', vol = 0.3, delay = 0, slide = 0) {
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function noise(dur, freq, vol, type = 'lowpass', delay = 0) {
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  return {
    init,
    get muted() { return muted; },
    setMuted(m) {
      muted = m;
      if (master) master.gain.setTargetAtTime(m ? 0 : 0.55, ac.currentTime, 0.05);
    },
    resume() { if (ac && ac.state === 'suspended') ac.resume(); },
    /** Continuous layers: `flying` engine on/off, airspeed, boosting, wind strength 0..1. */
    update(flying, speed, boosting, wind) {
      if (!ac) return;
      const t = ac.currentTime;
      engineGain.gain.setTargetAtTime(flying ? 0.13 : 0.03, t, 0.2);
      const f = 52 + speed * 0.75 + (boosting ? 22 : 0);
      engine.frequency.setTargetAtTime(f, t, 0.15);
      engine.sub.frequency.setTargetAtTime(f / 2, t, 0.15);
      engineFilter.frequency.setTargetAtTime(boosting ? 900 : 480, t, 0.2);
      windGain.gain.setTargetAtTime(flying ? 0.05 + speed / 1400 + wind * 0.12 : 0.03, t, 0.3);
      windFilter.frequency.setTargetAtTime(400 + speed * 6, t, 0.3);
    },
    event(e) {
      if (!ac) return;
      switch (e.type) {
        case 'ring': {
          const base = 523.25 * 2 ** (Math.min(9, e.mult) / 12);
          tone(base, 0.35, 'sine', 0.28);
          tone(base * 1.5, 0.4, 'triangle', 0.16, 0.06);
          if (e.perfect) tone(base * 2, 0.45, 'sine', 0.12, 0.12);
          break;
        }
        case 'star': tone(1568, 0.12, 'triangle', 0.14); tone(2093, 0.14, 'sine', 0.1, 0.04); break;
        case 'miss': tone(220, 0.3, 'square', 0.08, 0, 0.6); break;
        case 'near': tone(880, 0.1, 'sawtooth', 0.06, 0, 1.6); noise(0.25, 2400, 0.12, 'highpass'); break;
        case 'hit': noise(0.5, 500, 0.5); tone(90, 0.4, 'sine', 0.4, 0, 0.5); break;
        case 'crash': noise(1.4, 300, 0.7); tone(70, 1.2, 'sawtooth', 0.3, 0, 0.3); break;
        case 'splash': noise(0.5, 1800, 0.25, 'bandpass'); break;
        case 'gust': noise(1.4, 700, 0.22, 'bandpass'); break;
        case 'wake': noise(0.6, 300, 0.18); break;
        case 'thunder': noise(2.2, 160, 0.5, 'lowpass', 0.25); break;
        case 'count': tone(e.go ? 1046.5 : 523.25, e.go ? 0.5 : 0.18, 'square', 0.12); break;
        case 'click': tone(880, 0.06, 'triangle', 0.12); break;
        case 'finish': {
          [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => tone(n, 0.5, 'triangle', 0.2, i * 0.14));
          tone(1318.5, 0.9, 'sine', 0.16, 0.6);
          break;
        }
        default: break;
      }
    },
  };
}
