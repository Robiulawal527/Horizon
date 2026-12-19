# Release 1.2.0 — sound, control and earned completion

Integration record: 30 November 2026. This release improves the desktop browser survival game while preserving the Algorithm Arena, Analytics and shared Python worker. It is not a claim of defect-free software, subjective audio quality or a completed public launch. [Release 1.1 launch readiness](LAUNCH_READINESS.md) remains a historical record; its checks and 96.4-second mission duration are not the measurements for this revision.

## Implemented changes

- **Procedural sound:** original synthesized rifle/impact, reload, footsteps, nearby-enemy, low-health, supply, combo and wave cues; scene music and distinct victory/defeat stingers. No downloaded audio or microphone permission is needed. Master mute and independent master/music sliders are available in setup and briefing/pause. Setting music to zero preserves combat effects.
- **Browser audio lifecycle:** real input unlocks Web Audio; failure does not block play. Preferences are bounded, scheduling stops on pause/backgrounding, short voices disconnect their nodes and simultaneous voices are capped at 24. Ending stingers are deduplicated across repeated renders and background restoration.
- **Control:** short acceleration/deceleration, normalized diagonals, collision-aware velocity, same-frame camera position and shared camera/shot aim. Adjustable sensitivity, drag/arrow aiming and click/hold-F firing work without mandatory pointer capture. Held sprint recovers to a quarter stamina bar after exhaustion before rearming.
- **Readable progress:** actual earned-point headlines, a six-second streak timer, wave announcements, extraction guidance and clear desktop controls. The celebration uses bounded decorative elements and reduced-motion support.
- **Completion:** an animated display of the real score, S/A/B/C rank, earned medals, accuracy, headshot eliminations, best streak, category breakdown and a replay challenge. Presentation never grants points.

These are implemented feedback and replay incentives. No user study or measured enjoyment/balance result is claimed.

## Reward rules

| Event | Actual reward |
|---|---|
| Elimination | 100 points, or 150 for a headshot; 4 health |
| Streak | Continue within six seconds, capped at ×5; successive bonus 0/25/50/75/100 points; damage or timeout resets the current streak |
| Supply | 150 points and 25 health, once per crate |
| Wave 1 / 2 / 3 clear | 300 / 400 / 500 points, 15 health and a full magazine immediately, once per wave |
| Extraction | 1,000 points, once after the objectives and pad interaction |
| Performance | Accuracy up to 400, remaining health up to 200 and time up to 300; combined maximum 900 |

Health is capped at 100. The performance time component is `max(0, min(300, floor((180 - elapsed) * 2)))`; accuracy is the actual hit ratio, with zero accuracy contribution when no shots were fired. The six score categories are combat, combo, supplies, waves, extraction and performance. Tests verify that they sum to the earned total and that a repeated interaction cannot duplicate extraction points.

Only a completed victory can receive S/A/B. S requires zero cumulative damage and at least 70% accuracy. A requires at least 50% accuracy and cumulative damage at most 60. Other victories receive B; failed/incomplete missions receive C. Medals derive from actual extraction, damage, headshots, best streak, supplies and remaining health. Healing does not erase cumulative damage for rank/medal decisions.

## Executed validation for this revision

The following results were recorded during integration. Simulated mission time is game time, not wall-clock performance or human completion time.

| Check | Recorded result |
|---|---|
| `pnpm check` | Passed strict TypeScript, navigation, gameplay, AI-worker recovery, consent/persistence, reward and audio checks |
| Full default Normal mission acceptance | Victory: 12 eliminations, three waves, three supplies; 96.9 simulated seconds, using the real shared Python A* for player-driver and zombie routes |
| Native `python -m pytest -q` | 40 passed in 2.47 seconds |
| Reward regressions | Passed combo bounds/expiry/damage reset, actual shot statistics, once-only wave/extraction awards, score-category consistency, rank/medals, movement easing and sprint recovery |
| Audio regressions | Passed lazy unlock/rejected-resume recovery, gain bounds and mute, zero-music/effects separation, voice lifetime/cleanup, scene idempotence, pause cancellation, ending deduplication and the 24-voice bound |
| `pnpm build` | Passed optimized Next.js static export, including production TypeScript checks |
| `pnpm test:server` | Passed HTML, worker MIME, Python asset, HEAD, write rejection and path-boundary checks against the actual static export |
| Viva study copies | Regenerated exact-source, numbered annotations for 41 executable source files |
| Chrome rendered gameplay | Quick play reached Python-ready state; held F earned one elimination and 100 points; W reduced the supply distance from 24 to 21 metres; arrow aiming changed the view; reload completed at 18 rounds; pause/resume worked |
| Chrome settings and replay | Sound toggle/master mute and music at zero were exercised independently; master volume changed to 50% while paused and was retained after restart. Replay reset score to zero, health to 100, enemies to three and ammo to 18 while retaining the mix |
| Chrome actual defeat debrief | Displayed the earned 100 score, one elimination, 50% accuracy and category breakdown |

The audio tests execute the production module through a fake `AudioContext`. They inspect calls and resource behavior; they do not render sound to a device or establish pleasantness, audibility or speaker quality. Deterministic reward/gameplay fixtures are test inputs, not genuine player observations or supervised training records.

Rendered browser evidence is saved in [gameplay](../results/release-1.2-gameplay.jpg) and [the actual defeat debrief](../results/release-1.2-debrief.jpg). These checks did not complete a rendered victory or establish audio audibility. Browser logs later included generic asynchronous extension message-channel callback errors; no game exception was diagnosed from those messages. This is not a claim of a clean console.

## Remaining release checks

A complete rendered victory playthrough and speaker/headphone listening checks remain pending. Automated completion uses the real Python search and production game rules, while the Chrome checks cover the exercised controls and actual defeat debrief described above. No subjective enjoyment measurement is claimed. Hosted deployment status is reported separately; this release does not request a public access change.

Safari, Windows browser behavior, touch movement and prolonged human balance testing remain unverified or outside the playable scope. Desktop keyboard/mouse is required. One authored city is playable. Hill climbing, CSP, K-Means and supervised pipelines remain native lab extensions; there is no live trained difficulty model or fabricated accuracy claim. Final report PDF and demonstration video remain separate deliverables.

## Explain the implementation

Read [sound and game feel](SOUND_AND_GAME_FEEL.md) for audio architecture, [viva preparation](VIVA_PREPARATION.md) for equations and traceable questions, and [the README](../README.md) for controls and run commands. `lib/simulation.ts` owns rules/rewards; `lib/audio.ts` owns synthesis and audio resources; `components/game/AudioDirector.tsx` connects genuine transitions to cues; `components/game/GameController.tsx` owns input/camera integration; `components/PlayHUD.tsx` presents actual state. Python search remains in `public/python/ai.py`, shared by native and browser execution.

Coding-assistant support must be acknowledged honestly. No student authorship, contribution history, listening observation or completed validation is invented by this release note.
