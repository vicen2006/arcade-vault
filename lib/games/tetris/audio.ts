export interface TetrisAudio {
  playClear(n: number, combo: number, strong: boolean): void;
  playPerfect(): void;
  playBreak(): void;
  playTspinBlip(): void;
  setMuted(muted: boolean): void;
  close(): void;
}

const GAIN = 0.15;
const CLEAR_STEPS = [0, 4, 7, 12];
const PERFECT_NOTES = [523.25, 659.25, 783.99, 1046.5, 1318.5];

export function createAudio(): TetrisAudio {
  let audioCtx: AudioContext | null = null;
  let muted = false;

  // El contexto se crea en el primer sonido, ya tras una tecla del usuario (autoplay)
  function getAudio(): AudioContext | null {
    if (muted) return null;
    if (!audioCtx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") void audioCtx.resume();
    return audioCtx;
  }

  function playTone(freq: number, dur: number, type: OscillatorType = "triangle", delay = 0) {
    const ac = getAudio();
    if (!ac) return;
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(GAIN, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    // Arpegio de `n` notas; el tono sube ~2 semitonos por cada combo (tope en 12)
    playClear(n, combo, strong) {
      const base = 440 * 2 ** (Math.min(Math.max(combo, 1) - 1, 12) / 6);
      for (let i = 0; i < Math.max(n, 1); i++)
        playTone(base * 2 ** (CLEAR_STEPS[i] / 12), 0.18, strong ? "square" : "triangle", i * 0.07);
    },
    playPerfect() {
      PERFECT_NOTES.forEach((f, i) => playTone(f, 0.3, "triangle", i * 0.08));
    },
    playBreak() {
      playTone(110, 0.15, "sawtooth");
    },
    playTspinBlip() {
      playTone(330, 0.2, "square");
    },
    setMuted(value) {
      muted = value;
    },
    close() {
      void audioCtx?.close();
      audioCtx = null;
    },
  };
}
