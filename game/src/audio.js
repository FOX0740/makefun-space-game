// Sound, synthesized live with WebAudio — no audio files, nothing to load.
// The context is created on the first user gesture, so it never blocks the
// page; in screenshot mode it is never created at all.
let context = null;
let muted = false;
let hum = null;

function ensureContext() {
  if (context) return context;
  if (typeof window === 'undefined') return null;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  context = new AudioContext();
  return context;
}

/** Start audio on a user gesture (key or click). Safe to call often. */
export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (hum) hum.gain.value = muted ? 0 : 0.02;
  return muted;
}

export function isMuted() {
  return muted;
}

function blip(frequency, seconds, type, volume, slideTo = null) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

/** A soft two-note chime for a discovery. */
export function playDiscovery() {
  blip(660, 0.18, 'sine', 0.12);
  setTimeout(() => blip(990, 0.3, 'sine', 0.1), 120);
}

/** A low thud for touching down. */
export function playLand() {
  blip(140, 0.25, 'triangle', 0.16, 70);
}

/** A short ping for a scan pulse. */
export function playScan() {
  blip(880, 0.12, 'sine', 0.09, 1320);
}

/** A dull knock for hitting a rock. */
export function playHit() {
  blip(90, 0.2, 'sawtooth', 0.14, 50);
}

/** A rising arpeggio for charting a world. */
export function playCharted() {
  blip(523, 0.15, 'sine', 0.1);
  setTimeout(() => blip(659, 0.15, 'sine', 0.1), 110);
  setTimeout(() => blip(784, 0.28, 'sine', 0.11), 220);
}

/** A quiet engine hum while thrusting; call every frame with `on`. */
export function setThrustHum(on) {
  const ctx = ensureContext();
  if (!ctx) return;
  if (on && !hum) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    gain.gain.value = muted ? 0 : 0.02;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    hum = { osc, gain };
  } else if (!on && hum) {
    try {
      hum.osc.stop();
    } catch {
      // Already stopped.
    }
    hum = null;
  }
}
