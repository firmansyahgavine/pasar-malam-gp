'use strict';
/* Tiny WebAudio synth: engine hum, pickups, boosts, stuns, lap chimes.
   No audio files, no network. Starts on first user gesture. */
const SND = (() => {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engine = ctx.createOscillator(); engine.type = 'sawtooth';
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 620;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filt).connect(engineGain).connect(ctx.destination);
    engine.start();
    return true;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  return {
    ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    engine(speedRatio, racing) {
      if (!ctx || muted) return;
      const target = racing ? 0.028 + speedRatio * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engine.frequency.setTargetAtTime(58 + speedRatio * 168, ctx.currentTime, 0.06);
    },
    count(final) { tone(final ? 880 : 440, final ? 0.42 : 0.16, 'square', 0.10); },
    pickup() { tone(720, 0.10, 'sine', 0.12, 1180); tone(1180, 0.14, 'sine', 0.10, 1560, 0.07); },
    coin() { tone(1320, 0.07, 'triangle', 0.09, 1760); },
    boost() { tone(220, 0.38, 'sawtooth', 0.10, 880); },
    shield() { tone(520, 0.22, 'triangle', 0.11, 780); },
    drop() { tone(340, 0.14, 'square', 0.07, 190); },
    stun() { tone(620, 0.30, 'square', 0.10, 140); },
    bump() { tone(120, 0.10, 'triangle', 0.12, 70); },
    lap() { [660, 880, 1100].forEach((f, i) => tone(f, 0.16, 'triangle', 0.11, null, i * 0.09)); },
    finish(win) {
      const seq = win ? [523, 659, 784, 1046, 1318] : [392, 440, 523, 659];
      seq.forEach((f, i) => tone(f, 0.26, 'triangle', 0.12, null, i * 0.13));
    },
  };
})();
