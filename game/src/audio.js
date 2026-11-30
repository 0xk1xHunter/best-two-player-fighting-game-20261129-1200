// Synthesised sound effects with WebAudio — no audio files. Every effect is a
// short oscillator or filtered-noise burst built on the fly. The context is
// created lazily on the first user gesture so headless screenshot runs stay
// silent and never throw.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const length = Math.floor(ctx.sampleRate * 0.25);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Audio is decoration; a failure must never break the fight.
    }
  }

  function noise(dur, vol, filterFreq) {
    const ac = ensure();
    if (!ac || !noiseBuffer || muted) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start();
      src.stop(ac.currentTime + dur);
    } catch {
      // See above.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    play(name) {
      switch (name) {
        case 'punch': noise(0.09, 0.5, 900); tone(160, 0.08, 'square', 0.25, 70); break;
        case 'kick': noise(0.12, 0.55, 500); tone(120, 0.1, 'square', 0.3, 55); break;
        case 'block': tone(520, 0.06, 'triangle', 0.3, 380); noise(0.05, 0.25, 2400); break;
        case 'jump': tone(280, 0.12, 'sine', 0.18, 520); break;
        case 'special': noise(0.3, 0.4, 1600); tone(220, 0.3, 'sawtooth', 0.2, 880); break;
        case 'ko': tone(320, 0.7, 'sawtooth', 0.35, 60); noise(0.4, 0.4, 300); break;
        case 'bell': tone(880, 0.5, 'sine', 0.35); tone(1320, 0.4, 'sine', 0.18); break;
        case 'round': tone(660, 0.18, 'square', 0.25, 660); break;
        case 'win': tone(523, 0.16, 'triangle', 0.3); tone(659, 0.16, 'triangle', 0.3); tone(784, 0.34, 'triangle', 0.3); break;
        default: break;
      }
    },
  };
}
