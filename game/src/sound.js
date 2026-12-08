// sound.js -- every sound in Neon Nova Pinball is synthesised live with
// WebAudio: no audio files, no network. A tiny helper builds short
// oscillator blips with an exponential decay, and each named effect is
// one or two of those stacked.

export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        ctx = new AudioContext();
      } catch (err) {
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
      amp.gain.setValueAtTime(gain || 0.16, ac.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(amp);
      amp.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur + 0.02);
    } catch (err) {
      // A failed blip is never worth breaking the game over.
    }
  }

  function noise(dur, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const len = Math.floor(ac.sampleRate * dur);
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const amp = ac.createGain();
      amp.gain.setValueAtTime(gain || 0.2, ac.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      src.connect(amp);
      amp.connect(ac.destination);
      src.start();
    } catch (err) {
      // See above.
    }
  }

  return {
    unlock() { ensure(); },
    setMuted(value) { muted = Boolean(value); },
    isMuted() { return muted; },
    flipper() { noise(0.05, 0.22); tone(220, 0.06, 'square', 0.1, 90); },
    bumper() { tone(140, 0.16, 'sine', 0.3, 55); noise(0.08, 0.18); },
    sling() { tone(180, 0.09, 'square', 0.14, 90); noise(0.05, 0.12); },
    target() { tone(880, 0.12, 'triangle', 0.2, 1320); },
    rollover() { tone(660, 0.1, 'sine', 0.16, 990); },
    ramp() { tone(320, 0.35, 'sawtooth', 0.1, 980); },
    launch() { tone(180, 0.4, 'sawtooth', 0.12, 720); },
    drain() { tone(320, 0.5, 'sawtooth', 0.14, 70); },
    ballSave() { tone(523, 0.12, 'triangle', 0.18); tone(784, 0.2, 'triangle', 0.18); },
    fanfare() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((freq, i) => {
        window.setTimeout(() => tone(freq, 0.18, 'triangle', 0.18), i * 90);
      });
    },
    gameOver() {
      const notes = [392, 330, 262, 196];
      notes.forEach((freq, i) => {
        window.setTimeout(() => tone(freq, 0.3, 'sawtooth', 0.1), i * 160);
      });
    },
  };
}
