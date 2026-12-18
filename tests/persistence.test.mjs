import assert from "node:assert/strict";
import {
  appendGameplay,
  completeGameplay,
  readGameplay,
} from "../lib/persistence.ts";
const memory = new Map();
const storage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
};
const observation = {
  session: "current",
  elapsed: 5,
  health: 80,
  stamina: 90,
  distance: 10,
  supplies: 0,
  nearby: 1,
  damage: 20,
  collisions: 0,
  kills: 0,
  difficulty: "Normal",
  algorithm: "astar",
};
assert.ok(appendGameplay({ ...observation, session: "abandoned" }, storage));
assert.ok(appendGameplay(observation, storage));
assert.ok(completeGameplay("current", 1, storage));
assert.equal(
  readGameplay(storage)[0].survived,
  undefined,
  "An abandoned session must not get another session’s outcome",
);
assert.equal(readGameplay(storage)[1].survived, 1);
assert.equal(
  completeGameplay("missing", 0, storage),
  false,
  "Never invent a training record",
);
storage.setItem("deadzone-gameplay", "broken JSON");
assert.deepEqual(readGameplay(storage), []);
const denied = {
  getItem: () => {
    throw new Error("storage denied");
  },
  setItem: () => {
    throw new Error("quota");
  },
};
assert.deepEqual(readGameplay(denied), []);
assert.equal(appendGameplay(observation, denied), false);
assert.equal(completeGameplay("current", 1, denied), false);
assert.doesNotThrow(() => readGameplay());
assert.equal(appendGameplay(observation), false);
console.log(
  "Consent-log storage: session ownership, no invented labels, malformed JSON and denied/quota failures passed.",
);
