import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addressFor, canReload, worthTrying, type Moment } from "./update.ts";

const calm: Moment = { unsaved: false, dialog: false, draft: false, typing: false, resting: false, quietMs: Infinity };

describe("updating by itself", () => {
  it("goes ahead when nothing would be lost", () => {
    assert.equal(canReload(calm), true);
  });

  it("waits for anything a reload would lose", () => {
    for (const busy of ["unsaved", "dialog", "draft", "typing", "resting"] as const) assert.equal(canReload({ ...calm, [busy]: true }), false, busy);
    assert.equal(canReload({ ...calm, quietMs: 500 }), false);
  });

  it("never loops on a page that stays old", () => {
    assert.equal(worthTrying("b", "b", null, 0), false);
    assert.equal(worthTrying("b", "a", null, 0), true);
    assert.equal(worthTrying("b", "a", { build: "b", at: 1_000 }, 2_000), false);
    assert.equal(worthTrying("b", "a", { build: "b", at: 1_000 }, 1_000 + 5 * 60_000), true);
    assert.equal(worthTrying("c", "a", { build: "b", at: 1_000 }, 2_000), true);
  });

  it("comes back to the same screen", () => {
    assert.equal(addressFor("b", "https://example.com/app/#/session"), "https://example.com/app/?v=b#/session");
    assert.equal(addressFor("c", "https://example.com/app/?v=b#/library/db-row"), "https://example.com/app/?v=c#/library/db-row");
  });
});
