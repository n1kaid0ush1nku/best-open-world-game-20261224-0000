// Tiny synthesized chimes — no audio files, nothing fetched. Sound starts
// only after a real key press or click, as browsers require.

export function createAudio() {
  let context = null;
  const ensure = () => {
    if (!context) {
      const Factory = window.AudioContext || window.webkitAudioContext;
      if (Factory) context = new Factory();
    }
    if (context && context.state === "suspended") context.resume();
    return context;
  };
  const tone = (frequency, seconds, type = "sine", gainValue = 0.06, delay = 0) => {
    const ctx = ensure();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds);
  };
  return {
    unlock: ensure,
    pickup: () => { tone(880, 0.16); tone(1318, 0.22, "sine", 0.05, 0.07); },
    shard: () => { tone(523, 0.3); tone(784, 0.34, "sine", 0.05, 0.1); tone(1046, 0.44, "sine", 0.05, 0.2); },
    swing: () => tone(220, 0.09, "triangle", 0.035),
    hurt: () => tone(160, 0.18, "sawtooth", 0.04),
    discover: () => { tone(659, 0.2); tone(988, 0.3, "sine", 0.045, 0.09); },
    fanfare: () => [523, 659, 784, 1046].forEach((note, i) => tone(note, 0.42, "triangle", 0.06, i * 0.13)),
  };
}
