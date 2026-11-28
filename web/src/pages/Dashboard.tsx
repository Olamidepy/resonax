import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Area, AreaChart, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { episodes, fmtDate, fmtShort, fmtTime, GITHUB, inLeak, THRESHOLD, timeAt, type ModelKey } from "@/lib/data";
import { useReplay } from "@/lib/useData";
import { Logo } from "@/sections/Navbar";
import { cn } from "@/lib/utils";

const RED = "hsl(355 82% 52%)";
const AXIS = { fill: "#7a7a7a", fontSize: 11 };
const SENSORS = [
  { key: "Oil_temperature", label: "Oil temperature", unit: "°C", digits: 1 },
  { key: "Motor_current", label: "Motor current", unit: "A", digits: 2 },
  { key: "TP2", label: "Compressor pressure", unit: "bar", digits: 2 },
  { key: "DV_pressure", label: "Air-dryer valve pressure", unit: "bar", digits: 2 },
];
const WINDOWS = { "12h": 12, "24h": 24, "3d": 72 } as const;
type Win = keyof typeof WINDOWS;

function Ring({ value }: { value: number }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
      <circle cx="32" cy="32" r={r} fill="none" stroke="hsl(0 0% 100% / 0.08)" strokeWidth="6" />
      <motion.circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" strokeLinecap="round"
        stroke={value >= THRESHOLD ? RED : "hsl(152 55% 45%)"} strokeDasharray={c}
        animate={{ strokeDashoffset: c * (1 - value) }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
    </svg>
  );
}

function Panel({ title, right, children, className }: { title: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Card className={cn("p-6", className)}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-heading text-sm font-semibold">
          {title}
        </div>
        {right}
      </div>
      {children}
    </Card>
  );
}

export default function Dashboard() {
  const data = useReplay();
  const [model, setModel] = useState<ModelKey>("cheap");
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const [win, setWin] = useState<Win>("24h");
  const [filter, setFilter] = useState<"all" | "real" | "false">("all");

  useEffect(() => { document.title = "Live dashboard · Resonax"; window.scrollTo(0, 0); }, []);

  const indexAt = useCallback((ts: number) => {
    if (!data) return 0;
    let lo = 0, hi = data.t.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (timeAt(data, mid) < ts) lo = mid + 1; else hi = mid; }
    return lo;
  }, [data]);

  useEffect(() => {
    if (data) { setPos(indexAt(data.leaks[2].start - 3 * 3600)); setPlaying(true); }
  }, [data, indexAt]);

  useEffect(() => {
    if (!playing || !data) return;
    const id = setInterval(() => setPos((p) => {
      const n = p + speed;
      if (n >= data.t.length - 1) { setPlaying(false); return data.t.length - 1; }
      return n;
    }), 140);
    return () => clearInterval(id);
  }, [playing, speed, data]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.code === "Space") { e.preventDefault(); setPlaying((p) => !p); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const eps = useMemo(() => (data ? episodes(data, model) : []), [data, model]);
  const overview = useMemo(() => {
    if (!data) return [];
    const p = data.models[model].prob, out = [];
    for (let i = 0; i < p.length; i += 6) {
      let mx = 0;
      for (let j = i; j < Math.min(i + 6, p.length); j++) mx = Math.max(mx, p[j]);
      out.push({ ts: timeAt(data, i), p: mx });
    }
    return out;
  }, [data, model]);

  if (!data) return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading MetroPT-3 replay…</div>;

  const m = data.models[model];
  const now = timeAt(data, pos);
  const prob = m.prob[pos];
  const alarm = prob >= THRESHOLD;
  const realLeak = inLeak(data, now);
  const seen = eps.filter((e) => e.start <= now);
  const testLeaks = data.leaks.filter((l) => l.test);
  const start = timeAt(data, 0), end = timeAt(data, data.t.length - 1);
  const hours = WINDOWS[win];
  const from = now - hours * 3600;
  const fromIdx = Math.max(0, indexAt(from));
  const probSeries = [];
  for (let i = fromIdx; i <= pos; i++) probSeries.push({ ts: timeAt(data, i), p: m.prob[i] });
  const bands = (a: number, b: number) => data.leaks.filter((l) => l.end >= a && l.start <= b);
  const seek = (ts: number) => setPos(indexAt(ts));
  const listed = eps.filter((e) => (filter === "all" ? true : filter === "real" ? e.real : !e.real));
  const jumps = [
    { label: "Leak · 5 Jun 10:00", note: "long leak, about 2 days", ts: data.leaks[2].start },
    { label: "Leak · 15 Jul 14:30", note: "short leak, 4.5 hours", ts: data.leaks[3].start },
    { label: "Mystery · 22 Jun", note: "alarm burst, no leak on record", ts: Date.UTC(2020, 5, 22, 16) / 1000 },
  ];

  return (
    <div className="min-h-screen pb-16">
      {/* app bar */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1480px] items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-5">
            <Logo />
            <span className="hidden h-5 w-px bg-white/10 sm:block" />
            <span className="hidden text-sm text-muted-foreground sm:block">Live dashboard</span>
          </div>
          <div className="flex items-center gap-3">
            <Tabs value={model} onValueChange={(v) => setModel(v as ModelKey)}>
              <TabsList>
                <TabsTrigger value="cheap">3 cheap sensors</TabsTrigger>
                <TabsTrigger value="full">All 15 sensors</TabsTrigger>
              </TabsList>
            </Tabs>
            <a href={GITHUB} target="_blank" rel="noreferrer" className="hidden px-2 text-sm text-muted-foreground transition-colors hover:text-foreground md:block">GitHub</a>
            <Button variant="outline" size="sm" asChild className="hidden md:inline-flex">
              <Link to="/">Overview</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1480px] space-y-6 px-6 pt-8">
        {/* page title */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold">MetroPT-3 · air compressor</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
              Resonax learned from February to May 2020 ({data.train.windows.toLocaleString()} ten-minute blocks, {data.train.leak_windows} during
              leaks). Below, June to September is replayed 10 minutes at a time, as if live. It has never seen this data. Press space to play or pause.
            </p>
          </div>
          <Badge variant="outline" className="py-1">
            <span className={cn("h-1.5 w-1.5 rounded-full", playing ? "animate-pulse bg-primary" : "bg-white/40")} />
            {playing ? "Replaying" : "Paused"} · {m.n_features} features per block
          </Badge>
        </div>

        {/* timeline overview + transport */}
        <Card className="p-6">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2">
              <Button onClick={() => setPlaying((p) => !p)} className="w-28">
                {playing ? "Pause" : "Play"}
              </Button>
              <Button variant="outline" onClick={() => { setPos(0); setPlaying(false); }}>
                Restart
              </Button>
            </div>
            <div className="min-w-[96px]">
              <div className="font-heading text-2xl font-semibold tabular-nums">{fmtTime(now)}</div>
              <div className="text-xs text-muted-foreground">{fmtDate(now)}</div>
            </div>
            <div className="flex min-w-[220px] flex-1 items-center gap-4">
              <span className="text-xs text-muted-foreground">Speed</span>
              <Slider min={1} max={36} step={1} value={[speed]} onValueChange={(v) => setSpeed(v[0])} className="max-w-[220px]" />
              <span className="w-24 text-xs tabular-nums">{((speed * 10) / 60).toFixed(1)} h / step</span>
            </div>
          </div>
          <div className="mt-6 text-xs text-muted-foreground">Whole replay · hourly peak probability · click anywhere to jump</div>
          <div className="mt-2 h-24 cursor-pointer">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={overview} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}
                onClick={(e) => { if (e && e.activeLabel != null) seek(Number(e.activeLabel)); }}>
                <XAxis dataKey="ts" type="number" domain={[start, end]} tickFormatter={(v) => fmtShort(v).slice(0, 6)} tick={AXIS} axisLine={false} tickLine={false} minTickGap={60} />
                <YAxis domain={[0, 1]} hide />
                {data.leaks.filter((l) => l.test).map((l) => (
                  <ReferenceArea key={l.start} x1={l.start} x2={l.end} fill="#fff" fillOpacity={0.08} />
                ))}
                <ReferenceLine y={THRESHOLD} stroke="hsl(0 0% 100% / 0.15)" strokeDasharray="3 3" />
                <Area type="stepAfter" dataKey="p" stroke={RED} strokeWidth={1} fill={RED} fillOpacity={0.18} isAnimationActive={false} />
                <ReferenceLine x={now} stroke="#fff" strokeWidth={1.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="grid gap-6 xl:grid-cols-12">
          {/* main column */}
          <div className="space-y-6 xl:col-span-8">
            <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
              <Card className="p-6">
                <div className="text-xs text-muted-foreground">Leak probability</div>
                <div className="mt-2 flex items-center justify-between">
                  <div className={cn("font-heading text-3xl font-semibold tabular-nums", alarm && "text-primary")}>{Math.round(prob * 100)}%</div>
                  <Ring value={prob} />
                </div>
              </Card>
              <Card className="p-6">
                <div className="text-xs text-muted-foreground">Resonax says</div>
                <div className={cn("mt-3 font-heading text-2xl font-semibold", alarm ? "text-primary" : "text-emerald-400")}>{alarm ? "ALARM" : "Normal"}</div>
                <div className="mt-1 text-xs text-muted-foreground">alarm level {THRESHOLD * 100}%</div>
              </Card>
              <Card className="p-6">
                <div className="text-xs text-muted-foreground">Repair records say</div>
                <div className={cn("mt-3 font-heading text-2xl font-semibold", realLeak ? "text-primary" : "text-foreground")}>{realLeak ? "Leak" : "No leak"}</div>
                <div className="mt-1 text-xs text-muted-foreground">hidden from the model</div>
              </Card>
              <Card className="p-6">
                <div className="text-xs text-muted-foreground">Alarms so far</div>
                <div className="mt-3 font-heading text-2xl font-semibold tabular-nums">{seen.length}</div>
                <div className="mt-1 text-xs text-muted-foreground">{seen.filter((e) => e.real).length} real · {seen.filter((e) => !e.real).length} false</div>
              </Card>
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={alarm ? "a" : "n"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}
                className={cn("flex items-start gap-3 rounded-xl border px-6 py-4 text-sm",
                  alarm ? "border-primary/40 bg-primary/10 text-red-100" : "border-white/10 bg-white/[0.02] text-muted-foreground")}>
                <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", alarm ? "animate-pulse bg-primary" : "bg-emerald-400")} />
                {alarm ? (
                  <div>
                    <div className="font-semibold text-foreground">Air leak suspected</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(data.reasons[m.reason[pos]] || "").split(" · ").filter(Boolean).map((r) => (
                        <span key={r} className="rounded-full border border-primary/30 bg-black/40 px-3 py-1 text-xs text-red-100">{r}</span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <span>No leak detected in this 10-minute block.</span>
                )}
              </motion.div>
            </AnimatePresence>

            <Panel title="Leak probability" right={
              <Tabs value={win} onValueChange={(v) => setWin(v as Win)}>
                <TabsList className="h-8">
                  {Object.keys(WINDOWS).map((k) => <TabsTrigger key={k} value={k} className="px-3 py-1">{k}</TabsTrigger>)}
                </TabsList>
              </Tabs>
            }>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={probSeries} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dashFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={RED} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={RED} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="ts" type="number" domain={[from, now]} tickFormatter={hours > 24 ? (v) => fmtShort(v) : fmtTime} tick={AXIS} axisLine={false} tickLine={false} minTickGap={50} />
                    <YAxis domain={[0, 1]} ticks={[0, 0.5, 1]} tickFormatter={(v) => `${v * 100}%`} tick={AXIS} axisLine={false} tickLine={false} />
                    {bands(from, now).map((l) => <ReferenceArea key={l.start} x1={Math.max(l.start, from)} x2={Math.min(l.end, now)} fill="#fff" fillOpacity={0.06} />)}
                    <ReferenceLine y={THRESHOLD} stroke="hsl(0 0% 100% / 0.3)" strokeDasharray="4 4" />
                    <Tooltip contentStyle={{ background: "#0d0d0d", border: "1px solid #262626", borderRadius: 10, fontSize: 12 }}
                      labelFormatter={(v) => fmtShort(Number(v))} formatter={(v) => [`${Math.round(Number(v) * 100)}%`, "Leak probability"]} />
                    <Area type="monotone" dataKey="p" stroke={RED} strokeWidth={2} fill="url(#dashFill)" isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex gap-6 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-2"><span className="h-0.5 w-4 bg-primary" /> Resonax</span>
                <span className="flex items-center gap-2"><span className="w-4 border-t border-dashed border-white/40" /> alarm level</span>
                <span className="flex items-center gap-2"><span className="h-2.5 w-3 rounded-sm bg-white/15" /> leak on record</span>
              </div>
            </Panel>

            <div className="grid gap-6 md:grid-cols-2">
              {SENSORS.map((s) => {
                const vals = data.sensors[s.key];
                const series = [];
                for (let i = fromIdx; i <= pos; i++) series.push({ ts: timeAt(data, i), v: vals[i] });
                const cur = vals[pos];
                return (
                  <Panel key={s.key} title={s.label} right={
                    <span className="font-heading text-lg font-semibold tabular-nums">
                      {cur == null ? "–" : cur.toFixed(s.digits)} <span className="text-xs font-normal text-muted-foreground">{s.unit}</span>
                    </span>
                  }>
                    <div className="h-32">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={series} margin={{ top: 2, right: 4, left: 0, bottom: 0 }}>
                          <XAxis dataKey="ts" type="number" domain={[from, now]} tickFormatter={hours > 24 ? (v) => fmtShort(v).slice(0, 6) : fmtTime} tick={AXIS} axisLine={false} tickLine={false} minTickGap={50} />
                          <YAxis domain={["auto", "auto"]} tick={AXIS} axisLine={false} tickLine={false} width={40} tickFormatter={(v) => (Math.abs(Number(v)) < 10 ? Number(v).toFixed(1) : Number(v).toFixed(0))} />
                          {bands(from, now).map((l) => <ReferenceArea key={l.start} x1={Math.max(l.start, from)} x2={Math.min(l.end, now)} fill="#fff" fillOpacity={0.06} />)}
                          <Line type="monotone" dataKey="v" stroke="hsl(0 0% 90%)" strokeWidth={1.3} dot={false} isAnimationActive={false} connectNulls />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Panel>
                );
              })}
            </div>
          </div>

          {/* side column */}
          <div className="space-y-6 xl:col-span-4">
            <Panel title="Jump to an event">
              <div className="space-y-3">
                {jumps.map((j) => (
                  <button key={j.label} onClick={() => { seek(j.ts - 3 * 3600); setPlaying(true); }}
                    className="flex w-full items-center gap-4 rounded-xl border border-white/5 bg-white/[0.02] p-3.5 text-left transition-colors hover:border-primary/40 hover:bg-primary/5">
                    <span>
                      <span className="block text-sm font-medium">{j.label}</span>
                      <span className="block text-xs text-muted-foreground">{j.note}</span>
                    </span>
                  </button>
                ))}
              </div>
            </Panel>

            <Panel title="Scorecard">
              <div className="space-y-3">
                {testLeaks.map((l) => {
                  let text = "not reached yet", tone = "text-muted-foreground/70";
                  if (l.start <= now) {
                    let first = -1;
                    for (let i = indexAt(l.start); i <= pos && timeAt(data, i) <= l.end; i++) if (m.prob[i] >= THRESHOLD) { first = i; break; }
                    if (first >= 0) { text = `caught after ${Math.round((timeAt(data, first) - l.start) / 60)} min`; tone = "text-primary"; }
                    else { text = l.end < now ? "missed" : "not caught yet"; tone = "text-muted-foreground"; }
                  }
                  return (
                    <div key={l.start} className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] p-3.5 text-sm">
                      <span>Leak · {fmtShort(l.start)}</span>
                      <span className={cn("font-medium", tone)}>{text}</span>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between px-1 pt-2 text-sm text-muted-foreground">
                  <span>False alarms so far</span>
                  <span className="font-heading text-xl font-semibold text-foreground">{seen.filter((e) => !e.real).length}</span>
                </div>
              </div>
            </Panel>

            <Panel title={`All alarms · ${eps.length}`} right={
              <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
                <TabsList className="h-8">
                  <TabsTrigger value="all" className="px-3 py-1">All</TabsTrigger>
                  <TabsTrigger value="real" className="px-3 py-1">Real</TabsTrigger>
                  <TabsTrigger value="false" className="px-3 py-1">False</TabsTrigger>
                </TabsList>
              </Tabs>
            }>
              <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
                {listed.map((e) => {
                  const past = e.start <= now;
                  return (
                    <button key={e.start} onClick={() => { seek(e.start - 3600); setPlaying(false); }}
                      className={cn("flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors hover:border-white/20",
                        past ? "border-white/10 bg-white/[0.03]" : "border-white/5 opacity-50")}>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium tabular-nums">{fmtShort(e.start)}</span>
                          <span className="text-xs text-muted-foreground">{((e.end - e.start) / 3600).toFixed(1)} h</span>
                          {e.real ? <Badge variant="red">real leak</Badge> : <Badge variant="outline">false alarm</Badge>}
                        </span>
                        <span className="mt-1 block truncate text-xs text-muted-foreground">{e.reason}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-4 text-[11px] text-muted-foreground">Click an alarm to jump to it. Faded alarms are still ahead of the replay clock.</p>
            </Panel>
          </div>
        </div>
      </main>
    </div>
  );
}
