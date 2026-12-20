// All sound is synthesised with WebAudio — no files, no network.
// Engine hum tracks throttle, wind tracks airspeed, and the one-shots
// (flare pop, ring chime, ski scrape, crash crunch) are short noise/tone
// envelopes. Starts on first interaction, mutable with M.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    const sub = ctx.createOscillator(); sub.type = 'triangle'; sub.frequency.value = 28;
    engineOsc.connect(lp); sub.connect(lp); lp.connect(engineGain); engineGain.connect(master);
    engineOsc.start(); sub.start();
    engineOsc._sub = sub; engineOsc._lp = lp;

    // Wind: looping filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(bp); bp.connect(windGain); windGain.connect(master);
    src.start();
    audio._noiseBuf = buf;
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(); const g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, freq, delay = 0) {
    if (!ctx || muted || !audio._noiseBuf) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = audio._noiseBuf;
    src.playbackRate.value = 0.7 + Math.random() * 0.6;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(lp); lp.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  const audio = {
    unlock() { ensure(); },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.8;
    },
    // Per-frame: engine and wind follow the aircraft.
    update(plane, flying) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const thr = flying ? plane.throttle : 0;
      engineOsc.frequency.setTargetAtTime(48 + thr * 96 + plane.speed * 0.22, t, 0.08);
      engineOsc._sub.frequency.setTargetAtTime(24 + thr * 48, t, 0.08);
      engineOsc._lp.frequency.setTargetAtTime(320 + thr * 900, t, 0.1);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + thr * 0.075 : 0, t, 0.12);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.16, plane.speed * 0.0016) : 0, t, 0.2);
    },
    ringChime() { tone(880, 0.5, 'sine', 0.22); tone(1318, 0.7, 'sine', 0.18, null, 0.09); },
    flarePop() { noiseBurst(0.18, 0.3, 2400); tone(1200, 0.35, 'sine', 0.08, 500, 0.02); },
    dropRelease() { tone(320, 0.3, 'triangle', 0.2, 140); },
    crateThud() { noiseBurst(0.35, 0.4, 300); tone(70, 0.4, 'sine', 0.3, 45); },
    skiScrape() { noiseBurst(0.8, 0.22, 1600); },
    hardKnock() { noiseBurst(0.3, 0.45, 500); tone(90, 0.35, 'sine', 0.35, 50); },
    crash() { noiseBurst(1.4, 0.7, 700); tone(60, 1.2, 'sine', 0.5, 30); },
    stallHorn() { tone(740, 0.16, 'square', 0.07); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, 'triangle', 0.22, null, i * 0.14)); },
    click() { tone(660, 0.08, 'triangle', 0.15); },
  };
  return audio;
}
