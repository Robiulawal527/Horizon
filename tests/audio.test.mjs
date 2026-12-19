import assert from "node:assert/strict"; // Test the production audio lifecycle without claiming to listen to synthesized sound.

const contexts = []; // Observe only contexts actually created by production code.
const nodes = []; // Track connection and cleanup of fake browser audio nodes.
class FakeParam {
  constructor(value = 0) {
    this.value = value;
    this.events = [];
  } // Represent an AudioParam's scheduled values.
  record(method, value, time) {
    this.value = value;
    this.events.push({ method, value, time });
  } // Preserve evidence of real gain/frequency scheduling.
  setValueAtTime(value, time) {
    this.record("set", value, time);
  }
  linearRampToValueAtTime(value, time) {
    this.record("linear", value, time);
  }
  exponentialRampToValueAtTime(value, time) {
    this.record("exponential", value, time);
  }
  setTargetAtTime(value, time, constant) {
    this.record("target", value, time);
    this.constant = constant;
  }
  cancelScheduledValues(time) {
    this.events.push({ method: "cancel", time });
  }
  cancelAndHoldAtTime(time) {
    this.events.push({ method: "hold", time });
  }
}
class FakeNode {
  constructor(kind) {
    this.kind = kind;
    this.connections = [];
    this.disconnected = false;
    this.gain = new FakeParam(1);
    this.frequency = new FakeParam(440);
    this.detune = new FakeParam(0);
    this.Q = new FakeParam(1);
    this.pan = new FakeParam(0);
    this.playbackRate = new FakeParam(1);
    this.threshold = new FakeParam(-24);
    this.knee = new FakeParam(30);
    this.ratio = new FakeParam(12);
    this.attack = new FakeParam(0.003);
    this.release = new FakeParam(0.25);
    nodes.push(this);
  } // Supply the browser fields needed by synthesis, not an implementation of audio rendering.
  connect(node) {
    this.connections.push(node);
    return node;
  } // Record graph routing such as effects → master → destination.
  disconnect() {
    this.disconnected = true;
    this.connections = [];
  } // Make teardown observable.
  start(time = 0) {
    this.startedAt = time;
  }
  stop(time = 0) {
    this.stoppedAt = time;
  } // Tests explicitly invoke onended after the scheduled lifetime.
}
class FakeAudioContext {
  constructor() {
    this.state = "suspended";
    this.currentTime = 10;
    this.sampleRate = 48000;
    this.destination = new FakeNode("destination");
    this.resumeCalls = 0;
    this.closeCalls = 0;
    this.suspendCalls = 0;
    contexts.push(this);
  }
  createGain() {
    return new FakeNode("gain");
  }
  createOscillator() {
    return new FakeNode("oscillator");
  }
  createBufferSource() {
    return new FakeNode("bufferSource");
  }
  createBiquadFilter() {
    return new FakeNode("filter");
  }
  createStereoPanner() {
    return new FakeNode("stereoPanner");
  }
  createDynamicsCompressor() {
    return new FakeNode("compressor");
  }
  createBuffer(channels, length, sampleRate) {
    const buffers = Array.from(
      { length: channels },
      () => new Float32Array(length),
    );
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      getChannelData: (channel) => buffers[channel],
    };
  } // Synthesis fills genuine sample arrays, but no sound reaches a device during this test.
  async resume() {
    this.resumeCalls++;
    if (this.rejectResume) throw new Error("autoplay denied");
    this.state = "running";
  }
  async suspend() {
    this.suspendCalls++;
    this.state = "suspended";
  }
  async close() {
    this.closeCalls++;
    this.state = "closed";
  }
}

// Importing or requesting a sound on an unsupported platform is never fatal.
const unsupported = await import("../lib/audio.ts?unsupported-audio-test");
assert.doesNotThrow(() => unsupported.sound("shot"));
assert.equal(await unsupported.unlockAudio(), false);
unsupported.disposeAudio();

const saved = {
  AudioContext: globalThis.AudioContext,
  window: globalThis.window,
  setTimeout: globalThis.setTimeout,
  clearTimeout: globalThis.clearTimeout,
  setInterval: globalThis.setInterval,
  clearInterval: globalThis.clearInterval,
};
const timers = new Map(); // A controlled clock verifies scheduling cleanup without waiting or playing music.
let timerId = 0;
globalThis.AudioContext = FakeAudioContext;
globalThis.window = globalThis;
globalThis.setTimeout = (callback, milliseconds) => {
  const id = ++timerId;
  timers.set(id, { callback, milliseconds, repeat: false });
  return id;
};
globalThis.setInterval = (callback, milliseconds) => {
  const id = ++timerId;
  timers.set(id, { callback, milliseconds, repeat: true });
  return id;
};
globalThis.clearTimeout = (id) => timers.delete(id);
globalThis.clearInterval = (id) => timers.delete(id);
const audio = await import("../lib/audio.ts");
const countSources = () =>
  nodes.filter((node) => node.startedAt !== undefined).length;
const endSources = () => {
  for (const node of nodes)
    if (typeof node.onended === "function") node.onended();
};
try {
  assert.equal(
    contexts.length,
    0,
    "Importing the module must not autoplay or allocate a context",
  );
  audio.configureAudio({ enabled: true, masterVolume: 0.6, musicVolume: 0.25 });
  audio.setAudioScene("menu");
  audio.sound("shot");
  assert.equal(
    contexts.length,
    0,
    "Configuration, scene changes and effects before a user unlock must remain silent",
  );
  assert.equal(await audio.unlockAudio(), true);
  const context = contexts.at(-1);
  assert.equal(context.state, "running");
  assert.ok(
    context.resumeCalls > 0,
    "The explicit user action resumes a suspended context",
  );
  assert.equal(audio.getAudioStatus().unlocked, true);
  const compressor = nodes.find((node) => node.kind === "compressor");
  const master = nodes.find(
    (node) => node.kind === "gain" && node.connections.includes(compressor),
  ); // Identify the real shared mix bus from its routing rather than a fixed allocation order.
  assert.ok(master, "Both effect and music buses need a shared controllable master");

  audio.configureAudio({ masterVolume: -2, musicVolume: 4 });
  assert.equal(audio.getAudioStatus().masterVolume, 0);
  assert.equal(audio.getAudioStatus().musicVolume, 1);
  audio.configureAudio({ masterVolume: NaN, musicVolume: Infinity });
  for (const key of ["masterVolume", "musicVolume"])
    assert.ok(
      Number.isFinite(audio.getAudioStatus()[key]) &&
        audio.getAudioStatus()[key] >= 0 &&
        audio.getAudioStatus()[key] <= 1,
      "Preferences must never expose invalid audio gains",
    );

  audio.setAudioScene("silent");
  audio.configureAudio({ masterVolume: 0.6, musicVolume: 0 });
  audio.sound("shot");
  assert.ok(audio.getAudioStatus().activeVoices > 0);
  audio.configureAudio({ enabled: false, masterVolume: 0.6, musicVolume: 0 });
  assert.equal(master.gain.value, 0, "Mute must immediately silence the shared mix bus");
  assert.equal(
    audio.getAudioStatus().activeVoices,
    0,
    "Muting must also release sources that were already sounding",
  );
  const beforeMute = countSources();
  audio.sound("shot");
  assert.equal(
    countSources(),
    beforeMute,
    "Master mute must prevent a new effect from starting",
  );
  assert.equal(audio.getAudioStatus().enabled, false);
  audio.configureAudio({ enabled: true, masterVolume: 0.6, musicVolume: 0 });
  const beforeEffect = nodes.length;
  const sourceCount = countSources();
  audio.sound("shot", { distance: 3, pan: 0.3 });
  assert.ok(
    countSources() > sourceCount,
    "Muting music must not mute combat effects",
  );
  const effectNodes = nodes.slice(beforeEffect);
  const effectSources = effectNodes.filter(
    (node) => node.startedAt !== undefined,
  );
  assert.ok(effectSources.length > 0);
  for (const node of effectSources)
    assert.ok(
      Number.isFinite(node.stoppedAt) &&
        node.stoppedAt >= node.startedAt &&
        node.stoppedAt - node.startedAt <= 5,
      "A short shot effect must have a finite lifetime",
    );
  endSources();
  assert.ok(
    effectNodes.every((node) => node.disconnected),
    "Ended one-shot graph nodes must disconnect",
  );

  const layerCounts = new Map();
  for (const [result, headshot] of [
    ["miss", false],
    ["hit", false],
    ["kill", false],
    ["kill", true],
  ]) {
    endSources();
    const firstNode = nodes.length;
    audio.weaponSound(result, headshot);
    const started = nodes
      .slice(firstNode)
      .filter((node) => node.startedAt !== undefined);
    assert.ok(
      started.some((node) => node.kind === "bufferSource"),
      "A hit or kill must retain the noise layer of its gunshot",
    );
    layerCounts.set(headshot ? "headshot" : result, started.length);
  }
  assert.ok(
    layerCounts.get("hit") > layerCounts.get("miss"),
    "Hit confirmation layers over an actual shot",
  );
  assert.ok(
    layerCounts.get("kill") > layerCounts.get("hit"),
    "Elimination feedback adds a reward layer instead of replacing the shot",
  );
  assert.ok(
    layerCounts.get("headshot") > layerCounts.get("kill"),
    "A headshot has a distinct confirmation layer",
  );
  const beforeBlocked = countSources();
  audio.weaponSound("blocked");
  assert.equal(
    countSources(),
    beforeBlocked,
    "Cooldown/reload blockage cannot produce fake gunfire",
  );
  endSources();
  audio.sound("enemy", { distance: NaN, pan: Infinity });
  for (const node of nodes.filter((node) => node.kind === "stereoPanner"))
    assert.ok(
      Number.isFinite(node.pan.value) && Math.abs(node.pan.value) <= 1,
      "Spatial cues must remain finite and inside stereo bounds",
    );
  endSources();

  const beforeSuspended = context.resumeCalls;
  context.state = "suspended";
  audio.sound("shot");
  assert.equal(
    context.resumeCalls,
    beforeSuspended,
    "An animation-frame sound must not try to unlock browser audio automatically",
  );
  assert.equal(await audio.unlockAudio(), true); // A later real gesture may explicitly recover browser suspension.

  audio.configureAudio({ musicVolume: 0.3 });
  audio.setAudioScene("active");
  const activeTimerCount = timers.size;
  const beforeSameScene = countSources();
  audio.setAudioScene("active");
  assert.equal(
    countSources(),
    beforeSameScene,
    "The same scene must not restart its soundscape on every React update",
  );
  assert.equal(
    timers.size,
    activeTimerCount,
    "Repeated scene updates must not accumulate schedulers",
  );
  audio.setAudioScene("pause");
  assert.equal(timers.size, 0, "Pausing must cancel future musical scheduling");
  audio.setAudioScene("victory");
  const victoryCount = countSources();
  audio.setAudioScene("victory");
  assert.equal(
    countSources(),
    victoryCount,
    "A victory fanfare is a transition reward, not a rerender loop",
  );
  audio.setAudioScene("silent");
  assert.equal(timers.size, 0);
  audio.setAudioScene("victory");
  assert.equal(
    countSources(),
    victoryCount,
    "Returning from a hidden terminal screen must not replay the earned fanfare",
  );
  audio.setAudioScene("briefing");
  const beforeNextEnding = countSources();
  audio.setAudioScene("victory");
  assert.ok(
    countSources() > beforeNextEnding,
    "A later mission must still receive its own completion fanfare",
  );
  audio.setAudioScene("silent");
  endSources();

  for (let i = 0; i < 100; i++) audio.sound("shot");
  assert.ok(
    audio.getAudioStatus().activeVoices <= 24,
    "Sustained fire cannot allocate an unbounded active graph",
  );
  audio.disposeAudio();
  assert.equal(audio.getAudioStatus().unlocked, false);
  assert.equal(audio.getAudioStatus().activeVoices, 0);
  assert.equal(timers.size, 0, "Disposal must cancel every owned scheduler");
  assert.equal(context.closeCalls, 1);
  audio.disposeAudio();
  assert.equal(context.closeCalls, 1, "Repeated cleanup must be harmless");
  audio.configureAudio({ enabled: false });
  const beforeDisabledUnlock = contexts.length;
  assert.equal(await audio.unlockAudio(), false);
  assert.equal(
    contexts.length,
    beforeDisabledUnlock,
    "A muted preference must not create an audio context",
  );
  audio.configureAudio({ enabled: true });
  FakeAudioContext.prototype.rejectResume = true;
  assert.equal(
    await audio.unlockAudio(),
    false,
    "Denied browser audio must be a nonfatal false result",
  );
  assert.equal(audio.getAudioStatus().unlocked, false);
  audio.disposeAudio();
  delete FakeAudioContext.prototype.rejectResume;
  assert.equal(
    await audio.unlockAudio(),
    true,
    "A later explicit gesture can recover after a failed audio attempt",
  );
  audio.disposeAudio();
  console.log(
    "Audio lifecycle passed: lazy unlock, finite/clamped mix, mute, effect cleanup, scene idempotence, pause, voice bounds and disposal. No audible-output claim is made.",
  );
} finally {
  audio.disposeAudio();
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) delete globalThis[name];
    else globalThis[name] = value;
  }
}
