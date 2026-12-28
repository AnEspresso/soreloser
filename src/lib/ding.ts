/**
 * The ding at the end of a rest. A phone only lets a page make sound after a tap, so the sound is opened on the first
 * tap and kept. The ding is booked ahead on the sound's own clock, which doesn't wait for a busy or slowed page.
 */
type AudioWindow = typeof window & { webkitAudioContext?: typeof AudioContext };

let context: AudioContext | null = null;

function open(): AudioContext | null {
  if (context && context.state !== "closed") return context;
  const Sound = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!Sound) return null;
  try {
    // Plays over music and podcasts instead of stopping them.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "ambient";
    context = new Sound();
  } catch {
    context = null;
  }
  return context;
}

/** Call once. Every tap makes sure the sound is ready, because a phone call or another app can close it. */
export function readySound(): void {
  const wake = () => {
    const sound = open();
    if (sound && sound.state !== "running") void sound.resume().catch(() => {});
  };
  for (const name of ["pointerup", "touchend", "keydown"]) window.addEventListener(name, wake, { passive: true });
}

/** A bell: one clear note with two quieter ones above it, fading over a second and a half. */
const NOTES = [
  { hertz: 1_175, loud: 0.5, seconds: 1.5 },
  { hertz: 2_350, loud: 0.22, seconds: 0.9 },
  { hertz: 3_525, loud: 0.1, seconds: 0.5 },
];

/** Books a ding for later and hands back a way to call it off. */
export function dingIn(ms: number): () => void {
  const sound = open();
  if (!sound) return () => {};
  let off = false;
  const playing: OscillatorNode[] = [];
  const due = performance.now() + ms;
  const book = () => {
    if (off) return;
    const at = sound.currentTime + Math.max(0, due - performance.now()) / 1_000;
    for (const { hertz, loud, seconds } of NOTES) {
      const tone = sound.createOscillator();
      const level = sound.createGain();
      tone.type = "sine";
      tone.frequency.value = hertz;
      level.gain.setValueAtTime(0.0001, at);
      level.gain.exponentialRampToValueAtTime(loud, at + 0.008);
      level.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      tone.connect(level).connect(sound.destination);
      tone.start(at);
      tone.stop(at + seconds + 0.05);
      playing.push(tone);
    }
  };
  if (sound.state === "running") book();
  else void sound.resume().then(book, () => {});
  return () => {
    off = true;
    for (const tone of playing) {
      try {
        tone.stop();
      } catch {
        /* already over */
      }
    }
  };
}
