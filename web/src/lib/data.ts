export type ModelKey = "full" | "cheap";

export interface ReplayModel {
  prob: number[];
  reason: number[];
  n_features: number;
  weights: [string, number][];
}

export interface ReplayData {
  t0: number;
  step: number;
  t: number[];
  leak: number[];
  sensors: Record<string, (number | null)[]>;
  models: Record<ModelKey, ReplayModel>;
  reasons: string[];
  leaks: { start: number; end: number; test: boolean }[];
  train: { windows: number; leak_windows: number };
}

export interface ResultRow {
  sensor_set: ModelKey;
  test_leak: string;
  model: string;
  pr_auc: number;
  chance: number;
  caught: boolean;
  minutes_to_detect: number | null;
  leak_windows_flagged: number;
  false_alarm_windows_per_day: number;
}

export interface Episode {
  start: number;
  end: number;
  real: boolean;
  reason: string;
}

export const THRESHOLD = 0.5;
export const GITHUB = "https://github.com/Olamidepy/resonax";
export const MODELS = ["Resonax (ours)", "Gradient boosting", "Decision tree", "Random forest", "Majority baseline"];
export const LEAK_ORDER = ["18 Apr", "29 May", "05 Jun", "15 Jul"];

const base = import.meta.env.BASE_URL;
export async function loadReplay(): Promise<ReplayData> {
  return (await fetch(`${base}data/replay.json`)).json();
}
export async function loadResults(): Promise<ResultRow[]> {
  return (await fetch(`${base}data/results.json`)).json();
}

/** Unix seconds of the i-th replay window. */
export const timeAt = (d: ReplayData, i: number) => d.t0 + d.t[i] * d.step;

export function inLeak(d: ReplayData, ts: number) {
  return d.leaks.some((l) => ts >= l.start && ts <= l.end);
}

/** Alarms less than one hour apart are grouped into one episode. */
export function episodes(d: ReplayData, m: ModelKey): Episode[] {
  const out: Episode[] = [];
  const p = d.models[m].prob;
  let last = -Infinity;
  for (let i = 0; i < p.length; i++) {
    if (p[i] < THRESHOLD) continue;
    const ts = timeAt(d, i);
    if (out.length && ts - last <= 3600) out[out.length - 1].end = ts + d.step;
    else out.push({ start: ts, end: ts + d.step, real: false, reason: d.reasons[d.models[m].reason[i]] });
    last = ts;
  }
  for (const e of out) e.real = d.leaks.some((l) => l.start <= e.end && l.end >= e.start);
  return out;
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts });
export const fmtDate = (ts: number) => fmt({ day: "2-digit", month: "short", year: "numeric" }).format(ts * 1000);
export const fmtTime = (ts: number) => fmt({ hour: "2-digit", minute: "2-digit", hour12: false }).format(ts * 1000);
export const fmtShort = (ts: number) => fmt({ day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(ts * 1000);

/**
 * The paper. When it is published, paste its link into `url` (e.g. arXiv, ResearchGate or the journal page)
 * and the "Read the paper" buttons go live everywhere on the site.
 */
export const PAPER = {
  url: "",
  title: "Resonax: Explainable Air-Leak Detection from Low-Cost Sensors on Real Metro Compressor Data",
  authors: "Opeoluwa M. O.",
  status: "In preparation",
  year: 2026,
};
