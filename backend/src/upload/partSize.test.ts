import test from "node:test";
import assert from "node:assert/strict";
import { creatorPartSize } from "../upload/partSize.js";

const MB = 1024 * 1024;

test("uses 16MB parts for ordinary films", () => {
  assert.equal(creatorPartSize(500 * MB), 16 * MB);
  assert.equal(creatorPartSize(20 * 1024 * MB), 16 * MB);
});

test("keeps part counts far below the 10,000 cap, and a 17GB film well below the old ~2,100", () => {
  for (const gb of [1, 17, 64, 150]) {
    const size = gb * 1024 * MB;
    assert.ok(Math.ceil(size / creatorPartSize(size)) <= 4000);
  }
  assert.ok(Math.ceil(17 * 1024 * MB / creatorPartSize(17 * 1024 * MB)) < 1200);
});

test("is deterministic so a resume lines up with stored parts", () => {
  assert.equal(creatorPartSize(123456789012), creatorPartSize(123456789012));
});
