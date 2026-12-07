// audio.js — synthesised SFX only (WebAudio, no audio files).
// Kick thump, whistle, crowd roar, rain loop, slide swish, save thud.

export function createAudio() {
  let ctx = null;
  let rainGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      started = true;
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function noiseBuffer(seconds = 1) {
    const ac = ensure();
    if (!ac) return null;
    const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function blip(freq, dur, type, vol, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq, type = 'lowpass') {
    const ac = ensure();
    if (!ac || muted) return;
    const buf = noiseBuffer(dur + 0.1);
    if (!buf) return;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    const t = ac.currentTime;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  return {
    // Unlock on the first user gesture (browsers block audio before it).
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },

    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (rainGain) rainGain.gain.value = muted ? 0 : 0.05;
      return muted;
    },

    kick(power = 0.6) {
      blip(120, 0.12, 'sine', 0.5 * power + 0.2, 55);
      noiseBurst(0.06, 0.25 * power, 900);
    },

    whistle(times = 1) {
      for (let i = 0; i < times; i++) {
        setTimeout(() => blip(2350, 0.28, 'square', 0.12, 2100), i * 340);
      }
    },

    goal() {
      // Crowd roar: filtered noise swell + a whistle.
      noiseBurst(1.8, 0.5, 700);
      noiseBurst(1.2, 0.35, 1400, 'bandpass');
      blip(523, 0.3, 'triangle', 0.15, 784);
      this.whistle(1);
    },

    save() {
      noiseBurst(0.5, 0.35, 500);
      blip(90, 0.2, 'sine', 0.4, 50);
    },

    slide() {
      noiseBurst(0.25, 0.2, 2400, 'highpass');
    },

    click() { blip(660, 0.06, 'triangle', 0.15); },

    // Rain loop: looping filtered noise, gain follows the rain state.
    startRain() {
      const ac = ensure();
      if (!ac || rainGain) return;
      const buf = noiseBuffer(2);
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 0.6;
      rainGain = ac.createGain();
      rainGain.gain.value = muted ? 0 : 0.05;
      src.connect(filter).connect(rainGain).connect(ac.destination);
      src.start();
    },

    setRainLevel(level) {
      if (rainGain && !muted) {
        rainGain.gain.setTargetAtTime(0.02 + level * 0.05, rainGain.context.currentTime, 0.4);
      }
    },
  };
}
