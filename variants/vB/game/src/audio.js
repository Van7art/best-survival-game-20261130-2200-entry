// Tiny WebAudio synth: every sound is an oscillator, no audio files are loaded.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Audio is decoration; a failure never stops the game.
    }
  }

  return {
    toggleMute() { muted = !muted; return muted; },
    chop() { tone(180, 0.08, 'square', 0.12, 90); },
    pickup() { tone(620, 0.1, 'sine', 0.14, 920); },
    build() { tone(240, 0.16, 'triangle', 0.16, 420); tone(360, 0.12, 'triangle', 0.1, 540); },
    hurt() { tone(140, 0.22, 'sawtooth', 0.16, 70); },
    eat() { tone(500, 0.09, 'sine', 0.12, 700); tone(700, 0.09, 'sine', 0.1, 900); },
    howl() { tone(420, 0.7, 'sine', 0.07, 640); },
    wolfDie() { tone(300, 0.25, 'sawtooth', 0.12, 90); },
    craftDeny() { tone(110, 0.14, 'square', 0.1, 80); },
    dawn() { tone(330, 0.4, 'sine', 0.08, 660); },
  };
}
