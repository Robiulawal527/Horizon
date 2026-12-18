# Launch readiness — release 1.1.0

Checked on 30 November 2026 on macOS Apple Silicon, Node 25.6.1 and Python 3.13.3. This is a release candidate for the **desktop browser survival game and AI lab**, not a claim of zero defects on every device.

## Required checks and actual evidence
- Strict TypeScript (`strict`, unused locals/parameters): passed during integration.
- `pnpm check`: passed navigation, real-Python full gameplay, worker protocol/recovery and consent-log tests.
- Full default Normal mission: 12 eliminations, 3 waves, 3 supplies, victory at 96.4 simulated seconds using actual Python A* for both player-driver and zombie routes. This is automated acceptance testing, not human gameplay data or a statistical performance claim.
- Clean native scientific environment: **40 pytest tests passed**, latest parent run 5.52 seconds after warm-up.
- Native scientific experiments: 360 fresh search timing runs, separate memory instrumentation, 24 pursuit comparisons and 9 regenerated PNGs. Raw evidence/provenance is in results/ and mirrored public/results/.
- Chrome UI: Python-ready briefing, keyboard movement, firing with confirmed elimination, reload, pause/resume, real algorithm comparisons and native analytics checked.
- Production static export, static server tests and final package are recorded in the release check log when executed below; do not infer hosted publication from a successful build.

## Corrected defects
Terminal score duplication; post-defeat interaction; double-counted browser score; invalid delta/input; grounded velocity accumulation; reload/wave interference; incomplete agent spawns; worker promises hanging on crash/timeout; failed startup unable to recover; stale worker replies changing an old run; an asynchronous failure hiding terminal state; input/cursor remaining captured after AI failure; incorrect session outcome assignment; terminal-frame feature leakage; malformed/nonfinite Python inputs; unbounded CSP forward checks; disconnected group targets; K-Means zero-iteration failure; parser validation; unnecessary scientific imports before insufficient-data rejection.

## Rendering and usability
Procedural rifle and enemies, muzzle/hit/reload feedback, health bars, marked supplies, objective distance, mouse capture optional, arrow/drag aiming, late-afternoon lighting, weighted-debris visuals, instanced facade windows, and a rescue-aircraft extraction visual. The rifle's screen size is reduced to preserve peripheral visibility. Unsupported WebGL receives a clear fallback rather than an invisible running game.

## Scope boundaries
- Desktop keyboard and mouse are required; touch movement is intentionally not offered.
- One authored gameplay city; native experiments support larger maps.
- Hill climbing, bounded CSP, K-Means and supervised pipelines are native lab extensions. They are documented/tested but are not live learned difficulty or runtime multi-agent clustering in the browser.
- Insufficient genuine supervised gameplay data; no trained models or accuracy claims. Logging is optional, local, bounded and labels only its own completed session. Snapshot fixtures in unit tests are not training data.
- Moving AI parsers exist; no imported Moving AI measurements are claimed.
- No online leaderboard or external LLM API. No student contribution history is invented.
- Safari, Windows browsers and prolonged human balance testing remain unverified; Chrome was the interactive browser test target.
- Browser extensions can emit their own asynchronous-port errors. The observed Grammarly body-attribute hydration mismatch is handled only at the body boundary; game errors are not globally suppressed.

## Publishing and account access
Vercel can host the static `out/` export; no secret or environment variable is required. The connected Sites preview retains its existing owner-only audience. A previous public-audience change was rejected by automatic approval review; this release does not bypass that decision. A public university demo requires explicit owner authorization for public access or deployment through the owner's Vercel account.

## Viva preparation
Read VIVA_PREPARATION.md, then docs/code-walkthrough/README.md. The latter links exact-source, SHA-256-tagged copies with a note beside every physical source line. Runnable core algorithms/rules also have direct inline comments. JSX properties/closing tags are annotated in study copies to keep executable syntax clean. Always explain genuine assistant-assisted development honestly and demonstrate your own understanding, modifications and experiments.

## Final release checks
Production `pnpm build` passed (Webpack static export and TypeScript). `pnpm test:server` passed HTML, JavaScript/Python assets, MIME type, HEAD, rejected POST, malformed URL and directory-boundary checks. CI workflow is configured but has not been run on GitHub in this session. The source distribution includes the checked static export and excludes environments, credentials and genuine gameplay records.
