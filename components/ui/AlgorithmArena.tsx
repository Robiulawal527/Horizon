"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { paths } from "@/lib/ai";
import type { Algorithm, Cell, SearchResult } from "@/lib/ai";
import { useGame } from "@/lib/store";
import { grid } from "@/lib/world";
import {
  ALGORITHMS,
  ALGORITHM_NAMES,
  COMPARISON_ALGORITHMS,
  downloadFile,
} from "./shared";

type ComparisonRow = {
  algorithm: Algorithm;
  milliseconds: number;
  expanded: number;
  length: number;
  cost: number;
  success: boolean;
};

const cellKey = ([row, column]: Cell) => `${row},${column}`; // A stable key lets sets test membership quickly.

/** The Arena visualizes saved search results; animation never changes search timing. */
export default function AlgorithmArena() {
  const algorithm = useGame((state) => state.algorithm); // Share the selected algorithm with game setup.
  const setGame = useGame((state) => state.set);
  const [start, setStart] = useState<Cell>([2, 2]);
  const [goal, setGoal] = useState<Cell>([18, 18]);
  const [editing, setEditing] = useState<"start" | "goal">("goal");
  const [result, setResult] = useState<SearchResult>();
  const [frame, setFrame] = useState(0);
  const [speed, setSpeed] = useState(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<ComparisonRow[]>([]);
  const requestId = useRef(0); // Ignore an old worker response after Reset or navigation.

  useEffect(
    () => () => {
      requestId.current += 1;
    },
    [],
  ); // Invalidate pending work when this screen unmounts.

  useEffect(() => {
    if (!result || frame >= result.expansion_order.length) return;
    const timer = window.setTimeout(
      () => setFrame((previous) => previous + 1),
      1000 / speed,
    ); // Reveal the next expanded node.
    return () => window.clearTimeout(timer); // Avoid multiple animation timers after a speed change.
  }, [frame, result, speed]);

  const expanded = useMemo(
    () => new Set(result?.expansion_order.slice(0, frame).map(cellKey)),
    [result, frame],
  ); // Build membership once per animation frame.
  const finished = !!result && frame >= result.expansion_order.length;
  const finalPath = useMemo(() => new Set(result?.path.map(cellKey)), [result]);
  const frontier = useMemo(
    () => new Set(result?.frontier.map(cellKey)),
    [result],
  );

  function reset(): void {
    requestId.current += 1; // A result already in the worker is harmless when its ID no longer matches.
    setBusy(false);
    setResult(undefined);
    setRows([]);
    setFrame(0);
    setError("");
  }

  function selectCell(position: Cell, useStart: boolean): void {
    reset(); // Changing either endpoint makes old measurements invalid.
    if (useStart) setStart(position);
    else setGoal(position);
  }

  async function run(compare = false): Promise<void> {
    const id = ++requestId.current; // This experiment owns the following asynchronous responses.
    setBusy(true);
    setError("");
    setRows([]);
    setResult(undefined);
    const measured: ComparisonRow[] = [];
    try {
      for (const choice of compare ? COMPARISON_ALGORITHMS : [algorithm]) {
        const [search] = await paths(grid, [{ start, goal }], choice); // Execute the real Python implementation in the worker.
        if (id !== requestId.current) return;
        measured.push({
          algorithm: choice,
          milliseconds: search.execution_time * 1000,
          expanded: search.nodes_expanded,
          length: search.path_length,
          cost: search.path_cost,
          success: search.success,
        });
        if (!compare) {
          setResult(search); // Keep the measured result separate from its display animation.
          setFrame(0);
        }
      }
      setRows(measured);
    } catch (problem) {
      if (id === requestId.current)
        setError(
          problem instanceof Error
            ? problem.message
            : "Search failed. Check the network and retry.",
        );
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  }

  function exportRows(): void {
    const header =
      "algorithm,execution_ms,nodes_expanded,path_length,path_cost,success";
    const values = rows.map((row) =>
      [
        row.algorithm,
        row.milliseconds,
        row.expanded,
        row.length,
        row.cost,
        row.success,
      ].join(","),
    );
    downloadFile([header, ...values].join("\n"), "deadzone-arena.csv"); // Export actual measurements, never sample values.
  }

  function cellColor(position: Cell, terrain: number): string {
    const key = cellKey(position);
    if (key === cellKey(start)) return "#edfff0";
    if (key === cellKey(goal)) return "#ffb65c";
    if (!terrain) return "#101c24";
    if (finished && finalPath.has(key)) return "#b4f779";
    if (finished && frontier.has(key)) return "#ba9ae3";
    if (expanded.has(key)) return "#347e80";
    return terrain === 4 ? "#795944" : terrain === 2 ? "#3d5549" : "#263e4b";
  }

  return (
    <section className="lab">
      <div className="eyebrow">WATCH THE SEARCH THINK</div>
      <h1>
        Algorithm <em>Arena</em>
      </h1>
      <p>
        Change the endpoints, reveal each expansion, and compare real Python
        searches on the same weighted city grid.
      </p>
      <div className="lab-layout">
        <div>
          <div className="endpoint-tools" aria-label="Endpoint selection">
            <button
              className={editing === "start" ? "selected" : ""}
              onClick={() => setEditing("start")}
              aria-pressed={editing === "start"}
            >
              Place start
            </button>
            <button
              className={editing === "goal" ? "selected" : ""}
              onClick={() => setEditing("goal")}
              aria-pressed={editing === "goal"}
            >
              Place goal
            </button>
            <span>
              Start ({start.join(", ")}) · Goal ({goal.join(", ")})
            </span>
          </div>
          <div
            className="arena-grid"
            style={{ gridTemplateColumns: `repeat(${grid[0].length}, 1fr)` }}
          >
            {grid.flatMap((row, r) =>
              row.map((terrain, c) => {
                const position: Cell = [r, c]; // Grid coordinates always use row before column.
                const key = cellKey(position);
                return (
                  <button
                    key={key}
                    disabled={!terrain || busy}
                    aria-label={`Cell ${r}, ${c}, ${terrain ? `cost ${terrain}` : "wall"}`}
                    title={
                      terrain
                        ? `Cost ${terrain}; click to place ${editing}`
                        : "Impassable building"
                    }
                    onClick={(event) =>
                      selectCell(
                        position,
                        event.shiftKey || editing === "start",
                      )
                    }
                    style={{ background: cellColor(position, terrain) }}
                  >
                    {key === cellKey(start)
                      ? "S"
                      : key === cellKey(goal)
                        ? "G"
                        : ""}
                  </button>
                );
              }),
            )}
          </div>
          <div className="arena-legend">
            <span>
              <i style={{ background: "#347e80" }} />
              Expanded
            </span>
            <span>
              <i style={{ background: "#b4f779" }} />
              Path
            </span>
            <span>
              <i style={{ background: "#ba9ae3" }} />
              Final frontier
            </span>
            <span>
              <i style={{ background: "#795944" }} />
              Debris: cost 4
            </span>
          </div>
          <p className="muted">
            Grass costs 2, road costs 1. Shift-click is a shortcut for placing
            the start. The violet frontier is shown at search termination.
          </p>
        </div>
        <aside className="panel">
          <label>
            SEARCH ALGORITHM
            <select
              disabled={busy}
              value={algorithm}
              onChange={(event) =>
                setGame({ algorithm: event.target.value as Algorithm })
              }
            >
              {ALGORITHMS.map((choice) => (
                <option key={choice} value={choice}>
                  {ALGORITHM_NAMES[choice]}
                </option>
              ))}
            </select>
          </label>
          <label>
            ANIMATION · {speed} NODES / SECOND
            <input
              type="range"
              min="5"
              max="150"
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            />
          </label>
          <button
            className="primary"
            disabled={busy}
            onClick={() => void run()}
          >
            {busy ? "Loading Python / searching…" : "Run experiment"}
          </button>
          <button disabled={busy} onClick={() => void run(true)}>
            Compare four algorithms
          </button>
          {result && !finished && (
            <button onClick={() => setFrame(result.expansion_order.length)}>
              Show final result
            </button>
          )}
          <button onClick={reset}>Reset experiment</button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {result && (
            <div className="metrics" aria-live="polite">
              <span>
                Expanded{" "}
                <b>
                  {frame} / {result.nodes_expanded}
                </b>
              </span>
              <span>
                Search time{" "}
                <b>{(result.execution_time * 1000).toFixed(3)} ms</b>
              </span>
              <span>
                Path length <b>{result.path_length} steps</b>
              </span>
              <span>
                Weighted cost <b>{result.success ? result.path_cost : "—"}</b>
              </span>
              <span>
                Status <b>{result.success ? "Path found" : "Unreachable"}</b>
              </span>
            </div>
          )}
          <p className="muted">
            Search time excludes animation, message transfer and Python startup.
            A* and UCS optimize weighted cost; BFS optimizes steps; Greedy and
            DFS do not guarantee optimality.
          </p>
        </aside>
      </div>
      {rows.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Algorithm</th>
                <th>Time (ms)</th>
                <th>Expanded</th>
                <th>Steps</th>
                <th>Cost</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.algorithm}>
                  <td>{ALGORITHM_NAMES[row.algorithm]}</td>
                  <td>{row.milliseconds.toFixed(3)}</td>
                  <td>{row.expanded}</td>
                  <td>{row.length}</td>
                  <td>{row.success ? row.cost : "—"}</td>
                  <td>{row.success ? "Found" : "Unreachable"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button onClick={exportRows}>Export measured CSV</button>
        </div>
      )}
    </section>
  );
}
