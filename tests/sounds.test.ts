import assert from "node:assert/strict";
import { test } from "node:test";
import type { GameEvent } from "../src/lib/engine/types.ts";
import { parseSettings } from "../src/lib/settings.ts";
import { createFeedback, cueFor, TONES, vibrationFor, VOLUME } from "../src/lib/sounds.ts";

const pair: GameEvent = { type: "matched", tiles: [1, 2] };

test("Auswählen ist still, jedes andere Ereignis hat seinen Ton", () => {
  assert.equal(cueFor([{ type: "selected", tile: 1 }]), null);
  assert.equal(cueFor([{ type: "deselected", tile: 1 }]), null);
  assert.equal(cueFor([{ type: "bonus", help: "hint" }]), null);
  assert.equal(cueFor([]), null);
  assert.equal(cueFor([{ type: "blocked", tile: 1 }]), "blocked");
  assert.equal(cueFor([{ type: "mismatch", tiles: [1, 2] }]), "mismatch");
  assert.equal(cueFor([{ type: "shuffled" }]), "shuffled");
});

test("ein Zug klingt nur einmal: Sieg vor Paar, Sackgasse bleibt beim Paar", () => {
  assert.equal(cueFor([pair, { type: "won" }]), "won");
  assert.equal(cueFor([pair, { type: "stuck" }]), "matched");
});

test("vibriert nur bei Paar und Fehlgriff", () => {
  assert.deepEqual(vibrationFor([pair, { type: "won" }]), [15]);
  assert.deepEqual(vibrationFor([{ type: "mismatch", tiles: [1, 2] }]), [30, 40, 30]);
  assert.equal(vibrationFor([{ type: "hint", tiles: [1, 2] }]), null);
});

function fakeAudio() {
  const log = { contexts: 0, resumed: 0, pitches: [] as number[], peaks: [] as number[] };
  const context = {
    state: "suspended",
    currentTime: 0,
    destination: {},
    resume: async () => void log.resumed++,
    createOscillator: () => ({
      frequency: { value: 0 },
      connect: (node: unknown) => node,
      start() {
        log.pitches.push(this.frequency.value);
      },
      stop() {},
    }),
    createGain: () => ({
      gain: {
        setValueAtTime() {},
        exponentialRampToValueAtTime: (value: number) => void log.peaks.push(value),
      },
      connect() {},
    }),
  };
  return { log, open: () => (log.contexts++, context as unknown as AudioContext) };
}

test("der Audio-Kontext entsteht erst beim ersten Ton und nur einmal", () => {
  const { log, open } = fakeAudio();
  const feedback = createFeedback({ audio: open, vibrate: () => {} });
  feedback([{ type: "selected", tile: 1 }]);
  assert.equal(log.contexts, 0);
  feedback([pair]);
  feedback([pair]);
  assert.equal(log.contexts, 1);
  assert.equal(log.resumed, 2);
  assert.deepEqual(log.pitches, [...TONES.matched, ...TONES.matched].map((n) => n.pitch));
  assert.equal(Math.max(...log.peaks), VOLUME);
});

test("fehlende oder gesperrte Geräte stören das Spiel nicht", () => {
  createFeedback({ audio: () => null, vibrate: () => {} })([pair]);
  const broken = () => {
    throw new Error("not allowed");
  };
  createFeedback({ audio: broken, vibrate: broken })([pair]);
});

test("Einstellung: Töne an, auch bei einem Stand ohne das Feld", () => {
  assert.equal(parseSettings('{"theme":"dark","festive":false}').sound, true);
  assert.equal(parseSettings(null).sound, true);
  assert.equal(parseSettings('{"sound":false}').sound, false);
});
