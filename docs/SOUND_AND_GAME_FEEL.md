# Sound and game feel

The sound layer is feedback for actual game events. It does not implement navigation, alter a search result, or generate gameplay/ML data. The browser still calculates paths in the shared Python worker.

## Audio architecture to explain in the viva

`lib/audio.ts` is the public sound interface. `configureAudio()` changes enabled/master/music preferences; `unlockAudio()` is called from a real user action; `sound()` plays a short effect; `setAudioScene()` changes the current musical/ambient scene; `disposeAudio()` releases the audio graph. `getAudioStatus()` exposes a small diagnostic view for lifecycle tests.

The implemented audio graph is:

```text
Real input or simulation event
       ↓
Controller / HUD event decision
       ↓
short sound effect → effects gain ┐
                                 ├→ master mix → browser output
procedural scene music → music gain┘
```

A short oscillator or generated noise buffer supplies a waveform. An envelope changes its amplitude over a brief lifetime to avoid abrupt clicks. The exported `weaponSound()` layers a fictional rifle shot and its result separately: a successful shot should still sound like a shot, followed by a hit/headshot/elimination confirmation. Master mute affects the complete mix; music volume can be zero while combat effects remain audible.

The audio context must be created/resumed only after an explicit user gesture. Browsers may deny audio, and that failure must never block movement, combat, AI, or the Start button. No external sound download, copyrighted audio file, paid API, microphone permission or speech service is required.

## Lifecycle and controls

- Preferences are clamped to finite values from zero to one.
- Scene changes are idempotent so a React rerender cannot replay a victory fanfare repeatedly. Hiding and restoring an ending screen preserves that deduplication; entering a new briefing permits the next mission's fanfare.
- A paused, hidden or abandoned game must cancel music scheduling. Returning to the menu must not leave the active combat soundscape running.
- Completed one-shot voices disconnect their nodes. Simultaneous voices have a finite upper bound, preventing sustained firing from allocating an unbounded audio graph.
- `disposeAudio()` can be called safely during cleanup; unsupported Web Audio is an optional capability, not a fatal error.
- Distance/pan parameters can make local enemy cues quieter or place them left/right. This is lightweight stereo feedback, not a claim of a full acoustic simulation or HRTF engine.

## Input and reward design

Aim smoothing must keep the visible camera and the firing ray in agreement. Smoothing only the camera while leaving the authoritative shot angles unchanged would make bullets miss the crosshair. Acceleration/deceleration should be bounded, diagonals normalized, and focus loss should clear held movement/fire keys. Drag/arrow aiming and click/F firing remain available when pointer capture is denied.

Rewards should be earned from actual simulation events and remain deterministic. A combo, wave award or extraction breakdown must not be applied repeatedly because the HUD rerendered or the player pressed E again after winning. Three supply crates and all required waves remain real objectives. A celebratory debrief is presentation; it must display the score the mission actually earned.

## Verification boundaries

`tests/audio.test.mjs` uses a fake browser audio context to inspect real module calls: lazy initialization, explicit unlock, gain bounds/mute behavior, finite effect lifetimes, scene scheduling and resource cleanup. It never renders audio samples to a device and cannot prove that a sound is pleasant or audible on a particular speaker. Browser listening and visual playtesting are separate checks and must be reported only when actually performed.

## Actual cue design

| Cue family | Audio behavior |
|---|---|
| Rifle / impact | Short filtered generated noise and a low pitch drop, with separate impact or headshot confirmation. A kill adds a rising reward chime. |
| Reload | Several short mechanical-like filtered bursts and a ready cue, keeping reload feedback different from damage. |
| Supply / combo / wave | Distinct rising note sequences communicate earned progress. They must be triggered from genuine event transitions. |
| Player damage / low health | A short low-frequency impact and a heartbeat cue help the player notice danger. |
| Footsteps / enemies | Reused filtered noise, distance attenuation and bounded stereo pan give local movement/threat feedback. |
| Music | Quiet original arpeggiated notes use a separate music bus. The active scene schedules faster notes than menu/briefing; pause cancels scheduling. |
| Victory / defeat | Scene-entry stingers play once per transition. Victory uses a longer ascending fanfare and supporting tones rather than replaying on every HUD update. |

The mix routes effects/music through their own gains, a master gain and a dynamics compressor. At most 24 sources remain active at once. Generated noise is initialized once per audio context and reused. Each finite voice owns its source, envelope and optional filter/panner nodes; an ended or stopped voice disconnects them. These are implementation facts visible in `lib/audio.ts`, not a subjective claim that every device will sound the same.

## Executed unit checks

`node --experimental-strip-types tests/audio.test.mjs` passed against the production module. It verified unsupported-platform handling, no allocation before explicit unlock, rejected-resume recovery, gain clamping, master mute, zero-music/active-effects separation, finite shot lifetimes, completed-node disconnection, no automatic resume from frame sounds, retained gunshot layers on hit/kill/headshot, stereo bounds, scene idempotence, pause cancellation, ending-cue deduplication across background restoration, a new mission's fanfare, the 24-voice bound, and repeat-safe disposal.

These checks inspect scheduled calls through a fake `AudioContext`. They do **not** establish real output audibility, musical taste, speaker quality or a completed rendered human playthrough. Listening/playtest observations belong in the release report only after they actually occur.
