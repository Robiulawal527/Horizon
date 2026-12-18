"use client";

import { useEffect, useRef, useState } from "react";
import World from "./World";
import PlayHUD from "./PlayHUD";
import AudioDirector from "./game/AudioDirector";
import { configureAudio, unlockAudio } from "@/lib/audio";
import AlgorithmArena from "./ui/AlgorithmArena";
import PerformanceDashboard from "./ui/PerformanceDashboard";
import { useGame } from "@/lib/store";
import type { Algorithm } from "@/lib/ai";
import {
  ALGORITHMS,
  ALGORITHM_NAMES,
  readLocalJSON,
  writeLocalJSON,
} from "./ui/shared";

const TEAM = [
  ["Robiul Awal", "0112320108"],
  ["Sumaiya Akter", "0112230065"],
  ["Radowana Islam", "0112330205"],
  ["Sadman Sakib", "0112330403"],
];
const GAME_SCREENS = ["game", "pause", "victory", "defeat"]; // Keep the same scene mounted while a mission is paused.

function Header() {
  const screen = useGame((state) => state.screen);
  const setGame = useGame((state) => state.set);
  return (
    <header>
      <button
        className="wordmark"
        onClick={() => setGame({ screen: "menu" })}
        aria-label="Deadzone home"
      >
        <span className="mark">D/</span> DEADZONE <small>3D AI</small>
      </button>
      <nav aria-label="Main navigation">
        {[
          ["menu", "Overview"],
          ["arena", "Algorithm Arena"],
          ["dashboard", "Analytics"],
        ].map(([value, text]) => (
          <button
            className={screen === value ? "active" : ""}
            aria-current={screen === value ? "page" : undefined}
            key={value}
            onClick={() => setGame({ screen: value })}
          >
            {text}
          </button>
        ))}
      </nav>
      <span className="course">
        UIU / CSE 3812 <b>FALL 2026</b>
      </span>
    </header>
  );
}

function MainMenu({ best }: { best: number }) {
  const setGame = useGame((state) => state.set);
  const start = useGame((state) => state.start);
  return (
    <>
      <section className="hero">
        <div className="eyebrow">
          <span /> CLASSICAL AI. REAL-TIME SURVIVAL.
        </div>
        <h1>
          SURVIVE THE CITY.
          <br />
          OUTSMART THE
          <br />
          <em>OUTBREAK.</em>
        </h1>
        <p>
          The streets are gone. The pursuit is intelligent.
          <br />
          Chain eliminations, collect supplies, and make
          <br className="desktop" /> the rescue flight. Every clean shot counts.
        </p>
        <div className="hero-actions">
          <button className="primary large" onClick={start}>
            <span aria-hidden="true">▶</span> Quick play
          </button>
          <button
            className="menu-secondary"
            onClick={() => setGame({ screen: "setup" })}
          >
            Mission setup
          </button>
          <button
            className="subtle"
            onClick={() => setGame({ screen: "help" })}
          >
            How to survive
          </button>
        </div>
        <div className="hero-meta">
          <span>
            <b>04</b> PRIMARY SEARCHES
          </span>
          <span>
            <b>03</b> HOSTILE WAVES
          </span>
          <span>
            <b>01</b> WAY OUT
          </span>
        </div>
        <p className="menu-control-note">
          DESKTOP KEYBOARD + MOUSE · DRAG OR ARROW KEYS TO AIM · CLICK / F TO
          FIRE
        </p>
      </section>
      <div className="sector-tag">
        <span className="cross">+</span>
        <div>
          QUARANTINE SECTOR 07
          <small>SUPPLIES MARKED · EXTRACTION STANDBY</small>
        </div>
        <b>THREAT LEVEL: HIGH</b>
      </div>
      <section className="bottom-strip">
        <div>
          <span className="tiny">YOUR MISSION</span>
          <h3>Scavenge. Survive. Evacuate.</h3>
          <p>Collect 3 supply crates, clear 3 waves, and board extraction.</p>
        </div>
        <button onClick={() => setGame({ screen: "arena" })}>
          <span className="tile-icon" aria-hidden="true">
            ⌘
          </span>
          <div>
            <h3>Inside the intelligence</h3>
            <p>See Python search decisions in the Algorithm Arena.</p>
          </div>
        </button>
        <div className="record">
          <span className="tiny">LOCAL PERSONAL BEST</span>
          <strong>
            {String(best).padStart(5, "0")} <small>PTS</small>
          </strong>
        </div>
      </section>
    </>
  );
}

function CommonSettings() {
  const s = useGame();
  return (
    <>
      <label>
        LOOK SENSITIVITY · {s.sensitivity.toFixed(1)}×
        <input
          type="range"
          min="0.4"
          max="2"
          step="0.1"
          value={s.sensitivity}
          onChange={(event) =>
            s.set({ sensitivity: Number(event.target.value) })
          }
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={s.showPaths}
          onChange={(event) => s.set({ showPaths: event.target.checked })}
        />{" "}
        Show zombie search paths
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={s.sound}
          onChange={(event) => {
            s.set({ sound: event.target.checked });
            configureAudio({ enabled: event.target.checked });
            if (event.target.checked) void unlockAudio();
          }}
        />{" "}
        Game sounds and adaptive music
      </label>
      <div className="settings-audio-mix">
        <label>
          MASTER VOLUME · {Math.round(s.masterVolume * 100)}%
          <input
            aria-label="Master volume"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={s.masterVolume}
            onChange={(event) => {
              s.set({ masterVolume: Number(event.target.value) });
              configureAudio({ masterVolume: Number(event.target.value) });
              void unlockAudio();
            }}
          />
        </label>
        <label>
          MUSIC & ATMOSPHERE ·{" "}
          {s.musicVolume ? `${Math.round(s.musicVolume * 100)}%` : "Off"}
          <input
            aria-label="Music and atmosphere volume"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={s.musicVolume}
            onChange={(event) => {
              s.set({ musicVolume: Number(event.target.value) });
              configureAudio({ musicVolume: Number(event.target.value) });
              void unlockAudio();
            }}
          />
        </label>
        <p className="muted">
          Original generated soundscape. Turn music to zero to keep only combat
          and reward cues.
        </p>
      </div>
    </>
  );
}

function MissionSetup() {
  const s = useGame();
  return (
    <div className="setup panel">
      <label>
        AI SEARCH
        <select
          value={s.algorithm}
          onChange={(event) =>
            s.set({ algorithm: event.target.value as Algorithm })
          }
        >
          {ALGORITHMS.map((algorithm) => (
            <option key={algorithm} value={algorithm}>
              {ALGORITHM_NAMES[algorithm]}
            </option>
          ))}
        </select>
      </label>
      <label>
        DIFFICULTY
        <select
          value={s.difficulty}
          onChange={(event) => s.set({ difficulty: event.target.value })}
        >
          {["Easy", "Normal", "Hard"].map((difficulty) => (
            <option key={difficulty}>{difficulty}</option>
          ))}
        </select>
      </label>
      <label>
        INITIAL ZOMBIES · {s.count}
        <input
          type="range"
          min="1"
          max="8"
          value={s.count}
          onChange={(event) => s.set({ count: Number(event.target.value) })}
        />
      </label>
      <div className="setup-map">
        <span>SECTOR 07</span>
        <p>
          Quarantine City · 20 × 20 weighted navigation cells. Each later wave
          adds one hostile, up to the available spawn points.
        </p>
      </div>
      <CommonSettings />
      <label className="check">
        <input
          type="checkbox"
          checked={s.consent}
          onChange={(event) => s.set({ consent: event.target.checked })}
        />{" "}
        Consent to browser-local gameplay research logs
      </label>
      <p className="muted">
        Optional; no automatic upload. Export or delete records in Analytics.
        Learned adaptation is unavailable until sufficient genuine completed
        sessions exist.
      </p>
      <button className="primary" onClick={s.start}>
        Deploy into sector 07
      </button>
      <p className="muted">
        New to the game? Choose Easy and 1–3 initial zombies. You can read the
        controls safely in the deployment briefing.
      </p>
    </div>
  );
}

function HowToPlay() {
  return (
    <div className="panel controls">
      <div className="help-steps">
        <article>
          <span>SCAVENGE</span>
          <h3>Find the green crates</h3>
          <p>
            Collect all three supplies with E or the interaction prompt. Each
            crate restores up to 25 health.
          </p>
        </article>
        <article>
          <span>SURVIVE</span>
          <h3>Clear three waves</h3>
          <p>
            Aim at a zombie. Two body shots or one headshot defeats it. Keep
            moving and reload between encounters. Chain eliminations within six
            seconds to earn streak bonuses.
          </p>
        </article>
        <article>
          <span>EVACUATE</span>
          <h3>Reach the cyan pad</h3>
          <p>
            After all hostiles are eliminated and supplies are secured, press E
            on the extraction pad to finish. Your extraction earns a mission
            rank, real performance bonuses, and earned medals.
          </p>
        </article>
      </div>
      <div className="control-table">
        <div>
          <kbd>W A S D</kbd>
          <span>Move</span>
        </div>
        <div>
          <kbd>DRAG / ARROWS</kbd>
          <span>Aim without capturing your cursor</span>
        </div>
        <div>
          <kbd>CLICK / F</kbd>
          <span>Fire the equipped rifle</span>
        </div>
        <div>
          <kbd>R</kbd>
          <span>Reload · 1.25 seconds</span>
        </div>
        <div>
          <kbd>SHIFT / SPACE</kbd>
          <span>Sprint / jump</span>
        </div>
        <div>
          <kbd>E</kbd>
          <span>Collect / board extraction</span>
        </div>
        <div>
          <kbd>ESC / P</kbd>
          <span>Pause and release mouse capture</span>
        </div>
      </div>
      <p>
        Optional free mouse look is available during play. If the browser blocks
        capture, drag and arrow-key aiming still work.
      </p>
      <p className="muted">
        First use downloads Python into a dedicated worker. Network access is
        required for that initialization. Desktop keyboard and mouse gameplay is
        supported; touch movement is not implemented.
      </p>
      <p className="muted">
        A* and UCS minimize weighted path cost. BFS minimizes steps; Greedy and
        DFS have no shortest-path guarantee. DFS is included for course
        demonstration.
      </p>
    </div>
  );
}

function Credits() {
  return (
    <div className="panel credits-panel">
      <span className="eyebrow">TYPE A · ALGORITHM-BASED PROJECT</span>
      <h3>United International University</h3>
      <p>
        CSE 3812 — Artificial Intelligence Laboratory
        <br />
        Fall 2026 · Section M<br />
        Instructor: Md. Tamim Iqbal
      </p>
      <div className="team-grid">
        {TEAM.map(([name, id]) => (
          <div key={id}>
            <strong>{name}</strong>
            <span>{id}</span>
          </div>
        ))}
      </div>
      <p className="muted">
        Developed with coding-assistant support. Proposed responsibilities are
        documented separately from verified student contributions. Each team
        member must understand, improve, test and commit their own assigned
        work.
      </p>
    </div>
  );
}

function InformationScreen() {
  const screen = useGame((state) => state.screen);
  const setGame = useGame((state) => state.set);
  const title =
    screen === "setup"
      ? "Prepare for deployment"
      : screen === "credits"
        ? "The team behind the project"
        : screen === "settings"
          ? "Field settings"
          : "Stay alive. Think ahead.";
  return (
    <section className="modal-page">
      <div className="eyebrow">DEADZONE FIELD MANUAL</div>
      <h1>{title}</h1>
      {screen === "setup" ? (
        <MissionSetup />
      ) : screen === "credits" ? (
        <Credits />
      ) : screen === "settings" ? (
        <div className="panel settings-panel">
          <CommonSettings />
          <p>
            Your preferences stay active while this page is open. You can also
            tune the audio and aiming sensitivity from the pause menu. Press
            Escape or P to take a break.
          </p>
        </div>
      ) : (
        <HowToPlay />
      )}
      <button className="subtle" onClick={() => setGame({ screen: "menu" })}>
        Return to overview
      </button>
    </section>
  );
}

function Footer() {
  const setGame = useGame((state) => state.set);
  return (
    <footer>
      <span>
        DEADZONE 3D AI <i /> INTELLIGENT ZOMBIE SURVIVAL
      </span>
      <div>
        <button onClick={() => setGame({ screen: "settings" })}>
          Settings
        </button>
        <button onClick={() => setGame({ screen: "credits" })}>
          Team & credits
        </button>
        <span>AN AI LAB EXPERIMENT</span>
      </div>
    </footer>
  );
}

/** Top-level routing is deliberately small: menus, experiments, or one persistent game scene. */
export default function App() {
  const s = useGame(); // The store is the shared bridge between HUD and render-loop state.
  const [best, setBest] = useState(0);
  const savedRun = useRef(-1); // A terminal screen must not record the same run more than once.
  const game = GAME_SCREENS.includes(s.screen);

  useEffect(() => {
    const stored = Number(readLocalJSON<unknown>("deadzone-best", 0));
    setBest(Number.isFinite(stored) && stored >= 0 ? stored : 0); // Reject malformed browser storage safely.
  }, []);

  useEffect(() => {
    if (
      !["victory", "defeat"].includes(s.screen) ||
      savedRun.current === s.runId
    )
      return;
    savedRun.current = s.runId;
    const stored = Number(readLocalJSON<unknown>("deadzone-best", 0));
    const previous = Number.isFinite(stored) && stored >= 0 ? stored : 0;
    const next = Math.max(previous, s.score); // Mission score already includes supplies; never add them a second time.
    writeLocalJSON("deadzone-best", next);
    setBest(next);
    // Session outcome labels belong to the collector's exact session ID, not to whichever log happens to be last.
  }, [s.screen, s.runId, s.score]);

  return (
    <main className={game ? "is-game" : ""}>
      <AudioDirector />
      <div className="scene">
        <World key={game ? `play-${s.runId}` : "preview"} preview={!game} />
      </div>
      {!game && <div className="vignette" />}
      {game ? (
        <PlayHUD />
      ) : (
        <>
          <Header />
          {s.screen === "menu" ? (
            <MainMenu best={best} />
          ) : s.screen === "arena" ? (
            <AlgorithmArena />
          ) : s.screen === "dashboard" ? (
            <PerformanceDashboard />
          ) : (
            <InformationScreen />
          )}
          <Footer />
        </>
      )}
    </main>
  );
}
