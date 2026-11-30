/**
 * Töne und Vibration zu den Ereignissen der Engine. Die Töne entstehen im Code
 * mit der Web Audio API; es gibt keine Audiodateien. Beides ist Zugabe: Fehlt
 * die Unterstützung, bleibt das Spiel still.
 */
import type { GameEvent } from "./engine/types.ts";

export type Cue =
  | "matched"
  | "mismatch"
  | "blocked"
  | "hint"
  | "undone"
  | "shuffled"
  | "peek"
  | "won"
  | "lost";

export interface Note {
  /** Hertz */
  pitch: number;
  /** Sekunden nach dem Beginn */
  at: number;
  /** Sekunden */
  length: number;
  wave: "sine" | "triangle";
}

/** leise, damit die Töne nicht über Musik oder Gespräche hinweggehen */
export const VOLUME = 0.08;

const notes = (wave: Note["wave"], length: number, step: number, ...pitches: number[]): Note[] =>
  pitches.map((pitch, i) => ({ pitch, wave, length, at: i * step }));

export const TONES: Record<Cue, readonly Note[]> = {
  matched: notes("sine", 0.1, 0.06, 660, 880),
  mismatch: notes("triangle", 0.12, 0.09, 220, 185),
  blocked: notes("sine", 0.07, 0, 150),
  hint: notes("triangle", 0.14, 0.1, 988, 1319),
  undone: notes("sine", 0.1, 0.06, 880, 660),
  shuffled: notes("triangle", 0.07, 0.045, 440, 587, 494, 659, 523),
  peek: notes("sine", 0.25, 0, 784),
  won: notes("sine", 0.3, 0.11, 523, 659, 784, 1047),
  lost: notes("triangle", 0.3, 0.16, 392, 330, 262),
};

/** Vorrang von oben nach unten: Ein Zug klingt nur einmal. */
const PRIORITY: readonly Cue[] = [
  "won",
  "lost",
  "matched",
  "mismatch",
  "blocked",
  "hint",
  "undone",
  "shuffled",
  "peek",
];

export function cueFor(events: readonly GameEvent[]): Cue | null {
  return PRIORITY.find((cue) => events.some((event) => event.type === cue)) ?? null;
}

/** Millisekunden für `navigator.vibrate`; nur bei Paar und Fehlgriff */
export function vibrationFor(events: readonly GameEvent[]): number[] | null {
  if (events.some((event) => event.type === "matched")) return [15];
  if (events.some((event) => event.type === "mismatch")) return [30, 40, 30];
  return null;
}

export interface Devices {
  /** erst beim ersten Ton aufrufen: Browser verlangen dafür eine Geste */
  audio: () => AudioContext | null;
  vibrate: (pattern: number[]) => void;
}

const browserDevices = (): Devices => ({
  audio: () => (typeof AudioContext === "undefined" ? null : new AudioContext()),
  vibrate: (pattern) => void navigator.vibrate?.(pattern),
});

function sound(context: AudioContext, tones: readonly Note[]): void {
  for (const { pitch, at, length, wave } of tones) {
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = pitch;
    // weich ein- und ausblenden, sonst knackt es
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(VOLUME, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
}

/** Gibt die Rückmeldung zu den Ereignissen einer Aktion. */
export function createFeedback(devices: Devices = browserDevices()) {
  let context: AudioContext | null = null;
  return (events: readonly GameEvent[]): void => {
    const cue = cueFor(events);
    const pattern = vibrationFor(events);
    try {
      if (pattern) devices.vibrate(pattern);
      if (!cue) return;
      context ??= devices.audio();
      if (!context) return;
      // nach einem Wechsel in den Hintergrund hält der Browser den Ton an
      if (context.state !== "running") context.resume().catch(() => {});
      sound(context, TONES[cue]);
    } catch {
      /* ohne Ton weiterspielen */
    }
  };
}
