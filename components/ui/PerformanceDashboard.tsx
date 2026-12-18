"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { paths } from "@/lib/ai";
import type { Algorithm, Cell } from "@/lib/ai";
import { grid } from "@/lib/world";
import { COMPARISON_ALGORITHMS, downloadFile, readLocalJSON } from "./shared";

type BenchmarkRow = {
  problem: number;
  algorithm: Algorithm;
  rep: number;
  execution_time: number;
  nodes_expanded: number;
  path_length: number;
  path_cost: number;
  success: number;
};
type ChartMetric = "milliseconds" | "expanded" | "cost" | "steps";
const CHART_TITLES: Record<ChartMetric, string> = {
  milliseconds: "Mean execution time (ms)",
  expanded: "Mean nodes expanded",
  cost: "Mean weighted path cost · solved routes",
  steps: "Mean path length · solved routes",
};

/** These exported benchmark files contain plain numeric columns and algorithm names. */
function parseMeasurements(csv: string): BenchmarkRow[] {
  const [header, ...lines] = csv.trim().split(/\r?\n/); // Keep the header so native and browser column order can differ.
  if (!header) return [];
  const names = header.split(",");
  return lines.flatMap((line) => {
    const values = line.split(",");
    const value = (name: string) => values[names.indexOf(name)]; // Read by column name instead of a hardcoded position.
    const algorithm = value("algorithm") as Algorithm;
    const row: BenchmarkRow = {
      problem: Number(value("problem")),
      algorithm,
      rep: Number(value("rep")),
      execution_time: Number(value("execution_time")),
      nodes_expanded: Number(value("nodes_expanded")),
      path_length: Number(value("path_length")),
      path_cost: Number(value("path_cost")),
      success: Number(value("success")),
    };
    const numbers = Object.values(row).filter(
      (item) => typeof item === "number",
    );
    return COMPARISON_ALGORITHMS.includes(algorithm) &&
      numbers.every((value) => Number.isFinite(value) && value >= 0) &&
      [0, 1].includes(row.success)
      ? [row]
      : []; // Reject malformed rows instead of drawing fabricated zeroes.
  });
}

function NativeChart({ name, title }: { name: string; title: string }) {
  const [missing, setMissing] = useState(false);
  return (
    <article className="panel">
      <h3>{title}</h3>
      {missing ? (
        <p className="muted">
          This chart is not packaged. Generate it with the native benchmark
          scripts.
        </p>
      ) : (
        <a href={`/results/charts/${name}.png`} download>
          <img
            loading="lazy"
            src={`/results/charts/${name}.png`}
            alt={`Measured native experiment: ${title}`}
            onError={() => setMissing(true)}
            className="native-chart"
          />
        </a>
      )}
      <p className="muted">
        Native measured experiment, using the inputs documented in the report.
        Select the chart to save its PNG.
      </p>
    </article>
  );
}

/** Display actual CSV data; experiments are asynchronous so the interface remains usable. */
export default function PerformanceDashboard() {
  const [rows, setRows] = useState<BenchmarkRow[]>([]);
  const [source, setSource] = useState("Packaged native CPython experiments");
  const [status, setStatus] = useState("Loading packaged measurements…");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cancelled = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController(); // Stop the CSV download when the user leaves Analytics.
    fetch("/results/search.csv", { signal: controller.signal })
      .then((response) => {
        if (!response.ok)
          throw new Error("No packaged search CSV is available.");
        return response.text();
      })
      .then((csv) => {
        const measured = parseMeasurements(csv);
        setRows(measured);
        setStatus(`${measured.length} measured native runs loaded.`);
      })
      .catch((problem) => {
        if (!controller.signal.aborted) {
          setStatus("No packaged measurements loaded.");
          setError(
            problem instanceof Error
              ? problem.message
              : "Could not load results.",
          );
        }
      });
    return () => {
      mounted.current = false;
      cancelled.current = true;
      controller.abort();
    }; // Do not publish results into an unmounted screen.
  }, []);

  const summary = useMemo(
    () =>
      COMPARISON_ALGORITHMS.map((algorithm) => {
        const subset = rows.filter((row) => row.algorithm === algorithm); // Each bar summarizes measurements of one algorithm.
        const mean = (key: keyof BenchmarkRow, solvedOnly = false) => {
          const selected = solvedOnly
            ? subset.filter((row) => row.success === 1)
            : subset; // Failed searches have no valid solution cost.
          return selected.length
            ? selected.reduce((sum, row) => sum + Number(row[key]), 0) /
                selected.length
            : null;
        };
        const seconds = mean("execution_time");
        return {
          algorithm: algorithm.toUpperCase(),
          milliseconds: seconds === null ? null : seconds * 1000,
          expanded: mean("nodes_expanded"),
          cost: mean("path_cost", true),
          steps: mean("path_length", true),
        };
      }),
    [rows],
  );

  async function runBenchmark(): Promise<void> {
    cancelled.current = false;
    setBusy(true);
    setError("");
    setRows([]);
    setSource("Browser Pyodide · current city · 30 fixed routes");
    const measured: BenchmarkRow[] = [];
    const walkable: Cell[] = grid.flatMap((row, r) =>
      row.flatMap((terrain, c) => (terrain ? [[r, c] as Cell] : [])),
    ); // Choose valid endpoints deterministically.
    try {
      for (let problem = 0; problem < 30 && !cancelled.current; problem++) {
        setStatus(
          `Route ${problem + 1} / 30 · ${measured.length} / 360 completed runs`,
        );
        const start = walkable[(problem * 37 + 13) % walkable.length];
        const goal = walkable[(problem * 71 + 125) % walkable.length];
        for (const algorithm of COMPARISON_ALGORITHMS) {
          for (let rep = 0; rep < 3; rep++) {
            if (cancelled.current) break;
            const [result] = await paths(grid, [{ start, goal }], algorithm); // All four algorithms receive the same route and cost grid.
            measured.push({
              problem,
              algorithm,
              rep,
              execution_time: result.execution_time,
              nodes_expanded: result.nodes_expanded,
              path_length: result.path_length,
              path_cost: result.path_cost,
              success: Number(result.success),
            });
          }
          if (cancelled.current) break;
        }
      }
      if (mounted.current) {
        setRows(measured); // Preserve completed measurements even when the user cancels the remaining work.
        setStatus(
          `${measured.length} measured browser runs ${cancelled.current ? "saved before cancellation" : "completed"}.`,
        );
      }
    } catch (problem) {
      if (mounted.current) {
        setRows(measured);
        setError(
          problem instanceof Error ? problem.message : "Benchmark interrupted.",
        );
        setStatus(`${measured.length} completed measurements retained.`);
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  function exportBenchmark(): void {
    const columns: (keyof BenchmarkRow)[] = [
      "problem",
      "algorithm",
      "rep",
      "execution_time",
      "nodes_expanded",
      "path_length",
      "path_cost",
      "success",
    ];
    downloadFile(
      [
        columns.join(","),
        ...rows.map((row) => columns.map((column) => row[column]).join(",")),
      ].join("\n"),
      "deadzone-search-measurements.csv",
    );
  }

  function exportGameplay(): void {
    const records = readLocalJSON<unknown[]>("deadzone-gameplay", []); // Reading/exporting never invents gameplay records.
    downloadFile(
      JSON.stringify(records, null, 2),
      "deadzone-gameplay.json",
      "application/json",
    );
  }

  function deleteGameplay(): void {
    try {
      localStorage.removeItem("deadzone-gameplay");
      setStatus("Gameplay logs deleted from this browser.");
    } catch {
      setError("Browser storage could not be accessed.");
    }
  }

  return (
    <section className="lab">
      <div className="eyebrow">MEASURE. COMPARE. EXPLAIN.</div>
      <h1>
        Performance <em>Dashboard</em>
      </h1>
      <p>
        Real measurements from shared inputs. Native CPython and browser Pyodide
        are separate experiments.
      </p>
      <div className="toolbar">
        <button
          className="primary"
          onClick={() => void runBenchmark()}
          disabled={busy}
        >
          {busy ? "Benchmark running…" : "Run 360 city search trials"}
        </button>
        {busy && (
          <button
            onClick={() => {
              cancelled.current = true;
            }}
          >
            Stop after current search
          </button>
        )}
        <button disabled={!rows.length || busy} onClick={exportBenchmark}>
          Export CSV
        </button>
      </div>
      <div className="experiment-status" aria-live="polite">
        <strong>{source}</strong>
        <span>{status}</span>
        {rows.length > 0 && (
          <span>
            Success: {rows.filter((row) => row.success === 1).length} /{" "}
            {rows.length} ·{" "}
            {(
              (rows.filter((row) => row.success === 1).length / rows.length) *
              100
            ).toFixed(1)}
            %
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {rows.length > 0 ? (
        <div className="charts">
          {(Object.keys(CHART_TITLES) as ChartMetric[]).map((metric) => (
            <article className="panel" key={metric}>
              <h3>{CHART_TITLES[metric]}</h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={summary}>
                  <CartesianGrid stroke="#2e454b" vertical={false} />
                  <XAxis dataKey="algorithm" stroke="#b2c5c8" />
                  <YAxis stroke="#b2c5c8" />
                  <Tooltip
                    contentStyle={{
                      background: "#112936",
                      border: "1px solid #6d8993",
                      color: "#e7f4eb",
                    }}
                  />
                  <Bar dataKey={metric} fill="#b2f779" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </article>
          ))}
        </div>
      ) : (
        <div className="panel">
          <h3>No measurements to chart yet</h3>
          <p>
            Run an experiment or restore the packaged native CSV to populate the
            charts.
          </p>
        </div>
      )}
      <p className="muted">
        Times exclude animation and Python initialization. Native memory uses a
        separate tracemalloc pass, not browser memory. Cost and length use
        successful searches only; missing measurements are not plotted as zero.
        Averages mix the documented routes and are not a statistical
        significance claim.
      </p>
      <div className="charts">
        <NativeChart name="peak_memory" title="Peak traced Python memory" />
        <NativeChart
          name="scalability"
          title="Performance versus native map size"
        />
        <NativeChart name="hill_climbing" title="Hill-climbing convergence" />
        <NativeChart name="clustering" title="K-Means spatial analysis" />
      </div>
      <article className="panel research-panel">
        <div>
          <span className="eyebrow">OPTIONAL RESEARCH EXTENSION</span>
          <h3>Supervised learning</h3>
          <p>
            Insufficient gameplay data. Browser model training and learned
            adaptation are disabled.
          </p>
          <p className="muted">
            Only consenting gameplay snapshots are saved locally. Exported
            completed sessions can be evaluated with the native grouped training
            pipeline; no artificial labelled records are generated.
          </p>
        </div>
        <div>
          <button onClick={exportGameplay}>Export genuine gameplay logs</button>
          <button onClick={deleteGameplay}>Delete local gameplay logs</button>
        </div>
      </article>
    </section>
  );
}
