// These are deterministic rule fixtures, never exported gameplay or ML training records.
import assert from "node:assert/strict";
import {
  createMission,
  tick,
  shoot,
  interact,
  missionSummary,
  COMBO_SECONDS,
} from "../lib/simulation.ts";
import { evacuation, UNIT, walkable } from "../lib/world.ts";
const idle = { forward: 0, right: 0, sprint: false, jump: false };
function advance(state, seconds) {
  for (let time = 0; time < seconds; time += 0.05)
    tick(state, 0.05, idle, "Normal", 3);
}
function targets(state, count, health = 35) {
  state.zombies = Array.from({ length: count }, (_, index) => ({
    id: 100 + index,
    x: 15,
    z: 6,
    health,
    path: [],
    step: 0,
    state: "detect",
    hurt: 0,
    fireCooldown: 0,
  }));
}
function sumBreakdown(state) {
  return Object.values(state.scoreBreakdown).reduce(
    (sum, value) => sum + value,
    0,
  );
}

let state = createMission(3);
state.health = 40;
targets(state, 3);
for (let index = 0; index < 3; index++) {
  if (index) advance(state, 0.25);
  assert.equal(shoot(state), "kill");
}
assert.equal(state.combo, 3);
assert.equal(state.bestCombo, 3);
assert.equal(state.scoreBreakdown.combat, 300);
assert.equal(state.scoreBreakdown.combo, 75);
assert.equal(state.scoreBreakdown.waves, 300);
assert.equal(state.score, 675);
assert.equal(
  state.health,
  67,
  "Three small kill heals and one wave heal are bounded and explicit",
);
assert.equal(state.waveCleared, 1);
assert.match(state.rewardText, /WAVE 1 CLEARED/);
assert.match(state.rewardText, /KILL STREAK ×3/);
assert.equal(
  state.lastRewardPoints,
  450,
  "Final kill (100 base + 50 streak) and clear (300) share one honest headline",
);
assert.equal(state.ammo, 18);
assert.equal(state.reloading, 0);
advance(state, 0.5);
assert.equal(state.score, 675, "Quiet frames never duplicate a clear reward");
assert.equal(state.health, 67, "Quiet frames never duplicate clear healing");
assert.equal(sumBreakdown(state), state.score);
while (state.wave === 1) advance(state, 0.05);
assert.equal(
  state.health,
  67,
  "Spawning the next wave does not heal the same clear twice",
);
assert.equal(state.wave, 2);

state = createMission(3);
targets(state, 8);
for (let index = 0; index < 7; index++) {
  if (index) advance(state, 0.25);
  assert.equal(shoot(state), "kill");
}
assert.equal(state.combo, 5, "Streak multiplier has a small readable cap");
assert.equal(
  state.scoreBreakdown.combo,
  450,
  "Later streaks cannot grow points without a bound",
);
assert.equal(state.bestCombo, 5);
assert.equal(state.score, 1150);
assert.equal(
  state.waveCleared,
  0,
  "One remaining target keeps the wave active",
);
advance(state, COMBO_SECONDS + 0.1);
assert.equal(state.combo, 0);
assert.equal(shoot(state), "kill");
assert.equal(state.combo, 1, "A kill after expiry starts a new streak");
assert.equal(
  state.scoreBreakdown.combo,
  450,
  "An expired streak grants no extra points",
);
assert.equal(sumBreakdown(state), state.score);

state = createMission(3);
state.combo = state.bestCombo = 3;
state.comboTime = 5;
state.grace = 0;
state.zombies[0].x = state.x;
state.zombies[0].z = state.z;
tick(state, 0.05, idle);
assert.equal(state.combo, 0, "Taking a hit ends the current streak");
assert.equal(state.comboTime, 0);
assert.equal(
  state.bestCombo,
  3,
  "Damage does not erase a genuinely earned best streak",
);

state = createMission(3);
targets(state, 2, 60);
state.pitch = 0.03;
assert.equal(shoot(state), "kill");
assert.equal(state.headshots, 1);
assert.equal(state.shotsFired, 1);
assert.equal(state.shotsHit, 1);
assert.equal(state.lastKillHeadshot, true);
advance(state, 0.3);
state.ammo = 0;
assert.equal(shoot(state), "empty");
assert.equal(shoot(state), "blocked");
assert.equal(
  state.shotsFired,
  1,
  "Empty triggers and reload-blocked attempts are not shots",
);
advance(state, 1.4);
state.pitch = 0.9;
assert.equal(shoot(state), "miss");
assert.equal(state.shotsFired, 2);
assert.equal(state.shotsHit, 1);
assert.equal(missionSummary(state).accuracy, 50);

state = createMission(3);
state.wave = 3;
state.waveCleared = 2;
state.zombies = [];
state.picked = [0, 1, 2];
state.collected = 3;
state.kills = 12;
state.shotsFired = state.shotsHit = 24;
state.bestCombo = 3;
state.scoreBreakdown = {
  combat: 1200,
  combo: 100,
  supplies: 450,
  waves: 700,
  extraction: 0,
  performance: 0,
};
state.score = 2450;
state.elapsed = 100;
state.x = evacuation[1] * UNIT;
state.z = evacuation[0] * UNIT;
assert.equal(interact(state), true);
assert.equal(state.phase, "victory");
assert.equal(state.waveCleared, 3);
assert.equal(state.scoreBreakdown.waves, 1200);
assert.equal(state.scoreBreakdown.extraction, 1000);
assert.equal(state.scoreBreakdown.performance, 760);
assert.equal(state.score, 4710);
const summary = missionSummary(state);
assert.equal(summary.rank, "S");
assert.equal(summary.rankTitle, "DEADZONE LEGEND");
assert.equal(summary.accuracy, 100);
assert.ok(summary.medals.includes("EXTRACTION COMPLETE"));
assert.ok(summary.medals.includes("UNTOUCHABLE"));
assert.ok(summary.medals.includes("STREAK HUNTER"));
assert.equal(sumBreakdown(state), state.score);
assert.equal(interact(state), false);
assert.equal(state.score, 4710, "Repeated extraction cannot farm rewards");
summary.breakdown.combat = -100;
assert.equal(
  state.scoreBreakdown.combat,
  1200,
  "Reading a summary must not expose mutable score categories",
);

state = createMission(3);
const before = state.x;
tick(state, 0.05, { ...idle, forward: 1 });
assert.ok(
  state.x > before && state.x - before < 4.8 * 0.05,
  "Movement ramps up briefly rather than teleporting to full speed",
);
const runningSpeed = state.vx;
for (let i = 0; i < 10; i++) tick(state, 0.05, { ...idle, forward: 1 });
assert.ok(state.vx > runningSpeed && state.vx <= 4.8);
const releaseX = state.x;
tick(state, 0.05, idle);
assert.ok(
  state.x > releaseX && state.x - releaseX < 0.08,
  "A short bounded easing removes abrupt stops",
);
advance(state, 0.5);
assert.equal(state.vx, 0);
assert.equal(state.vz, 0);
assert.ok(walkable(state.x, state.z));
// Holding Shift through an empty bar must regenerate to 25 rather than flicker between speeds near 2.
state = createMission(3);
state.stamina = 2;
const heldSprint = { ...idle, forward: 1, sprint: true };
tick(state, 0.05, heldSprint);
assert.equal(state.sprintExhausted, true);
let recoveryFrames = 0;
while (state.stamina < 25) {
  const energy = state.stamina;
  tick(state, 0.05, heldSprint);
  assert.ok(
    state.stamina > energy,
    "Walking really regenerates stamina while held Shift remains locked",
  );
  assert.equal(state.sprintExhausted, true);
  assert.ok(
    Math.hypot(state.vx, state.vz) <= 4.8,
    "Recovery movement stays at walking speed while Shift remains held",
  );
  assert.ok(
    ++recoveryFrames < 50,
    "Recovery remains bounded at the documented regeneration rate",
  );
}
const recoveredEnergy = state.stamina;
tick(state, 0.05, heldSprint);
assert.equal(
  state.sprintExhausted,
  false,
  "A quarter bar of recovery re-arms held sprint",
);
assert.ok(
  state.stamina < recoveredEnergy,
  "Sprinting resumes and consumes actual energy after recovery",
);
// Releasing Shift explicitly re-arms the next deliberate burst when enough energy is already present.
state = createMission(3);
state.stamina = 10;
state.sprintExhausted = true;
tick(state, 0.05, { ...idle, forward: 1 });
assert.equal(state.sprintExhausted, false);
const releasedEnergy = state.stamina;
tick(state, 0.05, heldSprint);
assert.ok(state.stamina < releasedEnergy);
assert.equal(
  createMission(3).sprintExhausted,
  false,
  "Restarting cannot inherit exhausted sprint state",
);
console.log(
  "Reward checks passed: capped streaks, expiry/damage reset, once-only wave rewards, real accuracy/headshots, score breakdown/rank/medals, terminal idempotence and smooth collision-safe movement with exhausted-sprint hysteresis.",
);
