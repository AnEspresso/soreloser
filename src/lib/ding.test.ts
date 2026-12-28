import assert from "node:assert/strict";
import { describe, it } from "node:test";

const tones: { hertz: number; from: number; stopped: number[] }[] = [];

class FakeSound {
  state = "suspended";
  currentTime = 10;
  destination = {};
  resume() {
    this.state = "running";
    return Promise.resolve();
  }
  createGain() {
    return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (next: unknown) => next };
  }
  createOscillator() {
    const tone = { hertz: 0, from: -1, stopped: [] as number[] };
    tones.push(tone);
    return {
      type: "",
      frequency: { set value(hertz: number) { tone.hertz = hertz; } },
      connect: (next: unknown) => next,
      start: (at: number) => (tone.from = at),
      stop: (at = 0) => tone.stopped.push(at),
    };
  }
}
Object.defineProperty(globalThis, "window", { value: { AudioContext: FakeSound }, configurable: true });
const { dingIn } = await import("./ding.ts");

describe("the ding", () => {
  it("opens the sound, then books the bell for when the rest ends", async () => {
    dingIn(90_000);
    await new Promise((done) => setTimeout(done, 5));
    assert.equal(tones.length, 3);
    for (const { from } of tones) assert.ok(Math.abs(from - 100) < 0.1, String(from));
  });

  it("can be called off when the rest is skipped", () => {
    tones.length = 0;
    const cancel = dingIn(90_000);
    assert.equal(tones.length, 3);
    cancel();
    for (const { stopped } of tones) assert.equal(stopped.at(-1), 0);
  });
});
