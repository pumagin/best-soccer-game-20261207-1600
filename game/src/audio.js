// Sunset Strikers — every sound is synthesized with WebAudio, no audio files.
// A tiny synth: short envelopes over oscillators and filtered noise bursts.
let ctx = null;
let muted = false;
let crowdGain = null;
let crowdSource = null;

export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, filterType = 'lowpass') {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

/** A boot kicked the ball: low thump plus a touch of turf noise. */
export function playKick(power = 1) {
  ensureAudio();
  tone(150 + 60 * power, 0.09, 'sine', 0.5 * power, 55);
  noiseBurst(0.06, 0.18 * power, 900);
}

/** A pass: softer and shorter than a shot. */
export function playPass() {
  ensureAudio();
  tone(190, 0.06, 'sine', 0.28, 90);
}

/** The ball hit a post or the frame: a metallic ping. */
export function playPost() {
  ensureAudio();
  tone(880, 0.18, 'triangle', 0.32, 620);
  tone(1320, 0.1, 'sine', 0.14, 1100);
}

/** The referee's whistle: two blasts, or one long blast for full time. */
export function playWhistle(blasts = 2) {
  ensureAudio();
  if (!ctx) return;
  for (let i = 0; i < blasts; i++) {
    const delay = i * 0.32;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 2350;
    lfo.type = 'sine';
    lfo.frequency.value = 32;
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
    gain.gain.setValueAtTime(0.16, t + (blasts > 1 ? 0.2 : 0.6));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (blasts > 1 ? 0.26 : 0.7));
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.8);
    lfo.start(t);
    lfo.stop(t + 0.8);
  }
}

/** The crowd roars after a goal: a swell of filtered noise that fades. */
export function playCrowdCheer() {
  ensureAudio();
  if (!ctx || muted) return;
  stopCrowd();
  const dur = 2.4;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const env = Math.min(1, i / (ctx.sampleRate * 0.25)) * (1 - i / len);
    data[i] = (Math.random() * 2 - 1) * env * 0.6;
  }
  crowdSource = ctx.createBufferSource();
  crowdSource.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 800;
  filter.Q.value = 0.6;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.5;
  crowdSource.connect(filter).connect(crowdGain).connect(ctx.destination);
  crowdSource.start();
  crowdSource.onended = () => { crowdSource = null; };
  tone(523, 0.5, 'triangle', 0.1, 784);
  tone(659, 0.5, 'triangle', 0.08, 988);
}

export function stopCrowd() {
  if (crowdSource) {
    try { crowdSource.stop(); } catch { /* already stopped */ }
    crowdSource = null;
  }
}

/** A soft UI click for menus and buttons. */
export function playClick() {
  ensureAudio();
  tone(660, 0.05, 'sine', 0.18, 520);
}

export function toggleMute() {
  muted = !muted;
  if (muted) stopCrowd();
  return muted;
}

export function isMuted() {
  return muted;
}
