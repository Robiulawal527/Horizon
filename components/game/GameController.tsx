"use client"; // This component uses keyboard, pointer and WebGL browser APIs.
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGame } from "@/lib/store";
import { grid, cell, evacuation } from "@/lib/world";
import { paths } from "@/lib/ai";
import { interact, reload, shoot, tick } from "@/lib/simulation";
import { weaponSound } from "@/lib/audio";
import { appendGameplay, completeGameplay } from "@/lib/persistence";

export default function GameController() {
  const { camera, gl } = useThree();

  const keys = useRef(new Set<string>());
  const look = useRef({ x: 0, y: 0 });
  const planning = useRef(false);
  const lastPlan = useRef(-1);
  const alive = useRef(true);
  const lastPublish = useRef(0);
  const lastSample = useRef(0);
  const completed = useRef(false);
  const session = useRef("");
  const pointer = useRef({
    down: false,
    button: 0,
    x: 0,
    y: 0,
    distance: 0,
  });

  // Separate controls for Player-to-Extraction path planning.
  const playerPlanning = useRef(false);
  const lastPlayerPlan = useRef(-1);
  const lastPlayerCell = useRef("");

  useEffect(() => {
    alive.current = true;
    session.current = crypto.randomUUID();
    camera.rotation.order = "YXZ";
    gl.domElement.tabIndex = 0;
    gl.domElement.setAttribute(
      "aria-label",
      "First-person game. WASD move; drag or arrows aim; F fires.",
    );

    const playShot = () => {
      const state = useGame.getState();
      if (!state.playing || state.screen !== "game") return;
      const result = shoot(state);
      weaponSound(result, state.lastKillHeadshot);
      state.set({ ...state });
    };

    const pause = () => {
      const state = useGame.getState();
      keys.current.clear();
      look.current = { x: 0, y: 0 };
      pointer.current.down = false;

      if (state.screen === "game" && state.playing)
        state.set({ screen: "pause", playing: false, vx: 0, vz: 0 });

      if (document.pointerLockElement) document.exitPointerLock();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const state = useGame.getState();
      if (!state.playing || state.screen !== "game") return;

      if (
        ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
          event.code,
        )
      )
        event.preventDefault();

      keys.current.add(event.code);

      if (event.code === "Escape" || event.code === "KeyP") pause();
      if (event.repeat) return;

      if (event.code === "KeyR" && reload(state)) {
        state.set({ reloading: state.reloading });
      }

      if (event.code === "KeyE") {
        interact(state);
        state.set({ ...state });
      }

      if (event.code === "KeyF") playShot();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      keys.current.delete(event.code);
    };

    const onPointerDown = (event: PointerEvent) => {
      const state = useGame.getState();
      if (!state.playing || state.screen !== "game") return;

      gl.domElement.focus({ preventScroll: true });

      pointer.current = {
        down: true,
        button: event.button,
        x: event.clientX,
        y: event.clientY,
        distance: 0,
      };

      if (state.locked && event.button === 0) playShot();
    };

    const onPointerMove = (event: PointerEvent) => {
      const state = useGame.getState();
      if (!state.playing || state.screen !== "game") return;

      const locked = document.pointerLockElement === gl.domElement;
      const p = pointer.current;

      if (!locked && !p.down) return;

      const dx = locked ? event.movementX : event.clientX - p.x;
      const dy = locked ? event.movementY : event.clientY - p.y;

      p.x = event.clientX;
      p.y = event.clientY;
      p.distance += Math.abs(dx) + Math.abs(dy);

      look.current.x += Number.isFinite(dx) ? dx : 0;
      look.current.y += Number.isFinite(dy) ? dy : 0;
    };

    const onPointerUp = () => {
      const p = pointer.current;

      if (
        p.down &&
        p.button === 0 &&
        p.distance < 8 &&
        !useGame.getState().locked
      )
        playShot();

      p.down = false;
    };

    const onLockChange = () => {
      const state = useGame.getState();
      const locked = document.pointerLockElement === gl.domElement;

      if (state.locked && !locked && state.playing) pause();

      state.set({ locked });
      pointer.current.down = false;
      look.current = { x: 0, y: 0 };
      keys.current.clear();
    };

    const onVisibility = () => {
      if (document.hidden) pause();
    };

    const onContextMenu = (event: Event) => event.preventDefault();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("blur", pause);

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("pointerlockchange", onLockChange);

    gl.domElement.addEventListener("pointerdown", onPointerDown);
    gl.domElement.addEventListener("contextmenu", onContextMenu);

    return () => {
      alive.current = false;

      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("blur", pause);

      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("pointerlockchange", onLockChange);

      gl.domElement.removeEventListener("pointerdown", onPointerDown);
      gl.domElement.removeEventListener("contextmenu", onContextMenu);
    };
  }, [camera, gl]);

  function finishMission(state: ReturnType<typeof useGame.getState>) {
    if (!completed.current && state.consent)
      completeGameplay(session.current, state.phase === "victory" ? 1 : 0);

    completed.current = true;

    state.set({ ...state, screen: state.phase, playing: false });

    if (document.pointerLockElement) document.exitPointerLock();
  }

  useFrame((_, rawDelta) => {
    const state = useGame.getState();
    const dt = Math.min(0.05, rawDelta);

    camera.position.set(state.x, state.y, state.z);
    camera.rotation.set(state.pitch, state.yaw, 0, "YXZ");

    if (
      state.phase !== "active" &&
      (state.screen === "game" || state.screen === "pause")
    ) {
      finishMission(state);
      return;
    }

    if (state.screen !== "game") {
      look.current = { x: 0, y: 0 };
      return;
    }

    // EXISTING ZOMBIE AI: Zombie follows Player.
    if (
      !planning.current &&
      (lastPlan.current < 0 || state.elapsed - lastPlan.current >= 0.85)
    ) {
      planning.current = true;
      lastPlan.current = state.elapsed;

      const runId = state.runId;
      const agents = state.zombies.slice();

      const starts = agents.map(
        (zombie) => zombie.path[zombie.step] || cell(zombie.x, zombie.z),
      );

      paths(
        grid,
        agents.map((_, index) => ({
          start: starts[index],
          goal: cell(state.x, state.z),
        })),
        state.algorithm,
      )
        .then((results) => {
          const current = useGame.getState();

          if (!alive.current || current.runId !== runId) return;

          agents.forEach((zombie, index) => {
            if (!current.zombies.includes(zombie)) return;

            const currentWaypoint =
              zombie.path[zombie.step] || cell(zombie.x, zombie.z);

            if (
              currentWaypoint[0] !== starts[index][0] ||
              currentWaypoint[1] !== starts[index][1]
            )
              return;

            zombie.path = results[index].path;
            zombie.step = 0;
          });

          current.set({ aiStatus: "Python AI online" });
        })
        .catch(() => {
          if (!alive.current || useGame.getState().runId !== runId) return;

          keys.current.clear();
          look.current = { x: 0, y: 0 };
          pointer.current.down = false;

          useGame.getState().set({
            aiStatus: "Python unavailable · retry AI before playing",
            playing: false,
            vx: 0,
            vz: 0,
          });

          if (document.pointerLockElement) document.exitPointerLock();
        })
        .finally(() => {
          planning.current = false;
        });
    }

    // NEW PLAYER AI: Player finds the best route to Extraction.
    const playerStart = cell(state.x, state.z);

    const playerCellKey = `${playerStart[0]},${playerStart[1]}`;

    const playerCellChanged = playerCellKey !== lastPlayerCell.current;

    if (
      !playerPlanning.current &&
      (
        lastPlayerPlan.current < 0 ||
        state.elapsed - lastPlayerPlan.current >= 0.85 ||
        playerCellChanged
      )
    ) {
      playerPlanning.current = true;

      lastPlayerPlan.current = state.elapsed;
      lastPlayerCell.current = playerCellKey;

      const runId = state.runId;

      paths(
        grid,
        [
          {
            start: playerStart,
            goal: evacuation,
          },
        ],
        state.algorithm,
      )
        .then((results) => {
          const current = useGame.getState();

          if (!alive.current || current.runId !== runId) return;

          const currentCell = cell(current.x, current.z);

          // Ignore an outdated route if Player has moved to another grid cell.
          if (
            currentCell[0] !== playerStart[0] ||
            currentCell[1] !== playerStart[1]
          )
            return;

          const result = results[0];

          current.set({
            playerPath: result?.success ? result.path : [],
          });
        })
        .catch(() => {
          const current = useGame.getState();

          if (!alive.current || current.runId !== runId) return;

          current.set({ playerPath: [] });
        })
        .finally(() => {
          playerPlanning.current = false;
        });
    }

    if (!state.playing || state.aiStatus !== "Python AI online") {
      look.current = { x: 0, y: 0 };
      return;
    }

    state.yaw -= look.current.x * 0.0023 * state.sensitivity;

    state.pitch = Math.max(
      -1.25,
      Math.min(
        1.25,
        state.pitch - look.current.y * 0.0023 * state.sensitivity,
      ),
    );

    look.current = { x: 0, y: 0 };

    if (keys.current.has("ArrowLeft")) state.yaw += dt * 1.8;
    if (keys.current.has("ArrowRight")) state.yaw -= dt * 1.8;

    if (keys.current.has("ArrowUp"))
      state.pitch = Math.min(1.2, state.pitch + dt);

    if (keys.current.has("ArrowDown"))
      state.pitch = Math.max(-1.2, state.pitch - dt);

    tick(
      state,
      dt,
      {
        forward:
          Number(keys.current.has("KeyW")) -
          Number(keys.current.has("KeyS")),

        right:
          Number(keys.current.has("KeyD")) -
          Number(keys.current.has("KeyA")),

        sprint:
          keys.current.has("ShiftLeft") ||
          keys.current.has("ShiftRight"),

        jump: keys.current.has("Space"),
      },
      state.difficulty,
      state.count,
    );

    camera.position.set(state.x, state.y, state.z);
    camera.rotation.set(state.pitch, state.yaw, 0, "YXZ");

    if (
      keys.current.has("KeyF") ||
      (pointer.current.down &&
        pointer.current.button === 0 &&
        state.locked)
    ) {
      const result = shoot(state);
      weaponSound(result, state.lastKillHeadshot);
    }

    if (
      state.consent &&
      state.phase === "active" &&
      state.elapsed - lastSample.current >= 5
    ) {
      lastSample.current = state.elapsed;

      appendGameplay({
        session: session.current,
        elapsed: state.elapsed,
        health: state.health,
        stamina: state.stamina,
        distance: state.distance,
        supplies: state.collected,

        nearby: state.zombies.filter(
          (z) => Math.hypot(z.x - state.x, z.z - state.z) < 10,
        ).length,

        damage: state.damage,
        collisions: state.collisions,
        kills: state.kills,
        difficulty: state.difficulty,
        algorithm: state.algorithm,
      });
    }

    if (state.phase !== "active") {
      finishMission(state);
    } else if (state.elapsed - lastPublish.current > 0.06) {
      lastPublish.current = state.elapsed;
      state.set({ ...state, fps: Math.round(1 / rawDelta) });
    }
  });

  return null;
}
