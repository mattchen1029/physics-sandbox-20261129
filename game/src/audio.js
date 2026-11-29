// Tiny WebAudio synth: no sound files, every blip is an oscillator. Created lazily on
// the first user gesture (browsers block audio before one); the mute button toggles it.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
    } catch {
      return null;
    }
    return context;
  }

  function blip(freq, duration, type = 'sine', volume = 0.12) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.5), ctx.currentTime + duration);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Audio is decoration; a failure here must never break the game.
    }
  }

  return {
    unlock() { ensure(); },
    click() { blip(660, 0.06, 'triangle', 0.08); },
    place() { blip(440, 0.08, 'triangle', 0.1); },
    snap() { blip(140, 0.18, 'sawtooth', 0.14); },
    pop() { blip(880, 0.12, 'sine', 0.12); },
    blast() { blip(70, 0.35, 'sawtooth', 0.18); },
    win() {
      blip(523, 0.12, 'triangle', 0.12);
      setTimeout(() => blip(659, 0.12, 'triangle', 0.12), 110);
      setTimeout(() => blip(784, 0.2, 'triangle', 0.14), 220);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
  };
}
