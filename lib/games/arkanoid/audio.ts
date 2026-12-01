export type SoundName = "bounce" | "break";

export interface ArkanoidAudio {
  play(name: SoundName): void;
  setMuted(muted: boolean): void;
  destroy(): void;
}

export const SOUND_KEY = "arkanoid-sound"; // 'on' | 'off'

const SOURCES: Record<SoundName, string> = {
  bounce: "/games/arkanoid/sounds/ball-bounce.mp3",
  break: "/games/arkanoid/sounds/break-sound.mp3",
};

export function createAudio(): ArkanoidAudio {
  let muted = false;
  const sounds: Record<SoundName, HTMLAudioElement> = {
    bounce: new Audio(SOURCES.bounce),
    break: new Audio(SOURCES.break),
  };

  return {
    play(name) {
      if (muted) return;
      const sound = sounds[name];
      sound.currentTime = 0;
      // El navegador puede rechazar la reproducción antes de un gesto del usuario
      sound.play()?.catch(() => {});
    },
    setMuted(value) {
      muted = value;
      if (muted) for (const sound of Object.values(sounds)) sound.pause();
    },
    destroy() {
      for (const sound of Object.values(sounds)) sound.pause();
    },
  };
}
