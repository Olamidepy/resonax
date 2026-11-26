import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CircleCheck, CircleX, Crosshair, Droplets, Gauge, Pause, Play, Radio, RotateCcw, Thermometer, TrainFront, TriangleAlert, Wind, Zap,
} from "lucide-react";
import { Area, AreaChart, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { episodes, fmtDate, fmtShort, fmtTime, inLeak, THRESHOLD, timeAt, type ModelKey, type ReplayData } from "@/lib/data";
import { fadeUp } from "@/lib/motion";
import { cn } from "@/lib/utils";

const RED = "hsl(355 82% 52%)";
const SENSORS = [
  { key: "Oil_temperature", label: "Oil temperature", unit: "°C", icon: Thermometer },
  { key: "Motor_current", label: "Motor current", unit: "A", icon: Zap },
  { key: "TP2", label: "Compressor pressure", unit: "bar", icon: Gauge },
  { key: "DV_pressure", label: "Air-dryer valve", unit: "bar", icon: Wind },
];

function Ring({ value }: { value: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const alarm = value >= THRESHOLD;
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
      <circle cx="32" cy="32" r={r} fill="none" stroke="hsl(0 0% 100% / 0.08)" strokeWidth="6" />
      <motion.circle
        cx="32" cy="32" r={r} fill="none" strokeWidth="6" strokeLinecap="round"
        stroke={alarm ? RED : "hsl(152 60% 45%)"}
        strokeDasharray={c}
        animate={{ strokeDashoffset: c * (1 - value) }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
      />
    </svg>
  );
}

function Metric({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={cn("p-4", className)}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1.5">{children}</div>
    </Card>
  );
}

export function LiveReplay({ data }: { data: ReplayData | null }) {
  const [model, setModel] = useState<ModelKey>("cheap");
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const started = useRef(false);

  const indexAt = useCallback(
    (ts: number) => {
      if (!data) return 0;
      let lo = 0, hi = data.t.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (timeAt(data, mid) < ts) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    },
    [data],
  );

  const jumps = useMemo(() => {
    if (!data) return [];
    const [, , jun, jul] = data.leaks;
    return [
      { label: "Leak · 5 Jun 10:00", note: "long leak, 2 days", ts: jun.start, icon: TriangleAlert },
      { label: "Leak · 15 Jul 14:30", note: "short leak, 4.5 h", ts: jul.start, icon: TriangleAlert },
      { label: "Mystery · 22 Jun", note: "alarms, no leak on record", ts: Date.UTC(2020, 5, 22, 16) / 1000, icon: Crosshair },
    ];
  }, [data]);

  // first view: start 3 hours before the 5 June leak and play once the section is visible
  useEffect(() => {
    if (data && !started.current) setPos(indexAt(data.leaks[2].start - 3 * 3600));
  }, [data, indexAt]);
  useEffect(() => {
    const el = document.getElementById("replay");
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setInView(true), { rootMargin: "-200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [data]);
  useEffect(() => {
    if (inView && data && !started.current) {
      started.current = true;
      setPlaying(true);
    }
  }, [inView, data]);

  useEffect(() => {
    if (!playing || !data) return;
    const id = setInterval(() => {
      setPos((p) => {
        const n = p + speed;
        if (n >= data.t.length - 1) {
          setPlaying(false);
          return data.t.length - 1;
        }
        return n;
      });
    }, 140);
    return () => clearInterval(id);
  }, [playing, speed, data]);

  const eps = useMemo(() => (data ? episodes(data, model) : []), [data, model]);

  if (!data) {
    return (
      <section id="replay" className="relative py-24" ref={ref}>
        <div className="container">
          <Card className="grid h-[520px] place-items-center text-muted-foreground">Loading the MetroPT-3 replay…</Card>
        </div>
      </section>
    );
  }

  const m = data.models[model];
  const now = timeAt(data, pos);
  const prob = m.prob[pos];
  const alarm = prob >= THRESHOLD;
  const realLeak = inLeak(data, now);
  const seen = eps.filter((e) => e.start <= now);
  const testLeaks = data.leaks.filter((l) => l.test);

  const chartFrom = Math.max(0, indexAt(now - 24 * 3600));
  const probSeries = [];
  for (let i = chartFrom; i <= pos; i++) probSeries.push({ ts: timeAt(data, i), p: m.prob[i] });
  const sensFrom = Math.max(0, indexAt(now - 12 * 3600));
  const bands = data.leaks.filter((l) => l.end >= now - 24 * 3600 && l.start <= now);

  return (
    <section id="replay" className="relative py-24" ref={ref}>
      <div className="pointer-events-none absolute left-1/2 top-40 h-[480px] w-[1000px] -translate-x-1/2 rounded-full bg-primary/10 blur-[140px]" />
      <div className="container relative">
        <motion.div {...fadeUp} className="mx-auto max-w-3xl text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Live replay</div>
          <h2 className="mt-3 text-4xl font-bold md:text-5xl">
            Watch it catch a <span className="text-primary">real leak</span>
          </h2>
          <p className="mt-4 text-muted-foreground">
            Resonax learned from February to May 2020. Everything below is data it never saw, replayed 10 minutes at a time as if it were
            arriving live from the train. Red bands are the real leaks from the repair records.
          </p>
        </motion.div>

        <motion.div {...fadeUp} className="mt-12">
          <Card className="glow-card overflow-hidden border-white/10 bg-black/60 p-3 md:p-4">
            {/* top bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 px-2 pb-3">
              <div className="flex items-center gap-3">
                <span className="relative flex h-2.5 w-2.5">
                  {playing && <span className="absolute inline-flex h-full w-full animate-ping2 rounded-full bg-primary" />}
                  <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", playing ? "bg-primary" : "bg-white/30")} />
                </span>
                <span className="font-heading text-sm font-semibold">{playing ? "Replaying" : "Paused"}</span>
                <Badge variant="outline" className="hidden md:inline-flex">
                  <TrainFront /> MetroPT-3 · air compressor · 2 Jun – 1 Sep 2020
                </Badge>
              </div>
              <Tabs value={model} onValueChange={(v) => setModel(v as ModelKey)}>
                <TabsList>
                  <TabsTrigger value="cheap">3 cheap sensors</TabsTrigger>
                  <TabsTrigger value="full">All 15 sensors</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              {/* controls */}
              <div className="space-y-4 lg:col-span-3">
                <Card className="p-4">
                  <div className="flex gap-2">
                    <Button className="flex-1" onClick={() => setPlaying((p) => !p)}>
                      {playing ? <Pause /> : <Play />} {playing ? "Pause" : "Play"}
                    </Button>
                    <Button variant="outline" size="icon" aria-label="Restart" onClick={() => { setPos(0); setPlaying(false); }}>
                      <RotateCcw />
                    </Button>
                  </div>
                  <div className="mt-5 flex items-center justify-between text-xs text-muted-foreground">
                    <span>Speed</span>
                    <span className="font-medium text-foreground">{((speed * 10) / 60).toFixed(1)} h per step</span>
                  </div>
                  <Slider className="mt-3" min={1} max={36} step={1} value={[speed]} onValueChange={(v) => setSpeed(v[0])} />
                  <div className="mt-5 text-xs text-muted-foreground">Timeline</div>
                  <Slider className="mt-3" min={0} max={data.t.length - 1} step={1} value={[pos]} onValueChange={(v) => setPos(v[0])} />
                </Card>
                <Card className="p-4">
                  <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">Jump to</div>
                  <div className="space-y-2">
                    {jumps.map((j) => (
                      <button
                        key={j.label}
                        onClick={() => { setPos(indexAt(j.ts - 3 * 3600)); setPlaying(true); }}
                        className="group flex w-full items-center gap-3 rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-primary/5"
                      >
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary/10 text-red-400">
                          <j.icon size={15} />
                        </span>
                        <span>
                          <span className="block text-[13px] font-medium">{j.label}</span>
                          <span className="block text-[11px] text-muted-foreground">{j.note}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </Card>
                <p className="px-1 text-[11px] leading-relaxed text-muted-foreground">
                  Trained on {data.train.windows.toLocaleString()} ten-minute blocks, {data.train.leak_windows} of them during the two leaks on record.
                  This model reads {m.n_features} numbers per block.
                </p>
              </div>

              {/* live panel */}
              <div className="space-y-4 lg:col-span-9">
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                  <Metric label="Replay clock">
                    <div className="font-heading text-2xl font-bold tabular-nums">{fmtTime(now)}</div>
                    <div className="text-xs text-muted-foreground">{fmtDate(now)}</div>
                  </Metric>
                  <Metric label="Leak probability">
                    <div className="-my-2 flex items-center justify-between gap-2">
                      <div className={cn("font-heading text-2xl font-bold tabular-nums", alarm && "text-primary")}>{Math.round(prob * 100)}%</div>
                      <Ring value={prob} />
                    </div>
                  </Metric>
                  <Metric label="Real leak right now?">
                    {realLeak ? (
                      <Badge variant="red" className="mt-1 text-sm"><TriangleAlert /> Yes · on record</Badge>
                    ) : (
                      <Badge variant="outline" className="mt-1 text-sm">No</Badge>
                    )}
                    <div className="mt-2 text-[11px] text-muted-foreground">From the repair records. Resonax never sees this.</div>
                  </Metric>
                  <Metric label="Alarms so far">
                    <div className="font-heading text-2xl font-bold tabular-nums">{seen.length}</div>
                    <div className="text-xs text-muted-foreground">
                      {seen.filter((e) => e.real).length} real · {seen.filter((e) => !e.real).length} false
                    </div>
                  </Metric>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={alarm ? "alarm" : "ok"}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.25 }}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border px-4 py-3 text-sm",
                      alarm ? "border-primary/50 bg-primary/15 text-red-100 shadow-[0_0_40px_-10px_hsl(var(--primary))]" : "border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-200",
                    )}
                  >
                    {alarm ? <TriangleAlert className="h-5 w-5 shrink-0 animate-pulse text-primary" /> : <CircleCheck className="h-5 w-5 shrink-0 text-emerald-400" />}
                    {alarm ? (
                      <span>
                        <b className="font-semibold">Alarm · air leak suspected.</b> Main reasons: {data.reasons[m.reason[pos]] || "pattern match"}
                      </span>
                    ) : (
                      <span>Normal: no leak detected in this 10-minute block.</span>
                    )}
                  </motion.div>
                </AnimatePresence>

                <Card className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="font-heading text-sm font-semibold">Leak probability · last 24 hours</div>
                    <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-primary" /> Resonax</span>
                      <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t border-dashed border-white/40" /> alarm level</span>
                      <span className="flex items-center gap-1.5"><span className="h-2.5 w-3 rounded-sm bg-primary/25" /> real leak</span>
                    </div>
                  </div>
                  <div className="mt-3 h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={probSeries} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                        <defs>
                          <linearGradient id="probFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={RED} stopOpacity={0.5} />
                            <stop offset="100%" stopColor={RED} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="ts" type="number" domain={[now - 24 * 3600, now]} tickFormatter={fmtTime} tick={{ fill: "#8a8a8a", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={40} />
                        <YAxis domain={[0, 1]} ticks={[0, 0.5, 1]} tickFormatter={(v) => `${v * 100}%`} tick={{ fill: "#8a8a8a", fontSize: 11 }} axisLine={false} tickLine={false} />
                        {bands.map((l) => (
                          <ReferenceArea key={l.start} x1={Math.max(l.start, now - 24 * 3600)} x2={Math.min(l.end, now)} fill={RED} fillOpacity={0.14} />
                        ))}
                        <ReferenceLine y={THRESHOLD} stroke="hsl(0 0% 100% / 0.35)" strokeDasharray="4 4" />
                        <Tooltip
                          contentStyle={{ background: "#0d0d0d", border: "1px solid #262626", borderRadius: 10, fontSize: 12 }}
                          labelFormatter={(v) => fmtShort(Number(v))}
                          formatter={(v) => [`${Math.round(Number(v) * 100)}%`, "Leak probability"]}
                        />
                        <Area type="monotone" dataKey="p" stroke={RED} strokeWidth={2} fill="url(#probFill)" isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                  {SENSORS.map((s) => {
                    const vals = data.sensors[s.key];
                    const series = [];
                    for (let i = sensFrom; i <= pos; i++) series.push({ ts: timeAt(data, i), v: vals[i] });
                    const cur = vals[pos];
                    return (
                      <Card key={s.key} className="p-4">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <s.icon size={14} className="text-red-400" /> {s.label}
                        </div>
                        <div className="mt-1 font-heading text-xl font-bold tabular-nums">
                          {cur == null ? "–" : cur.toFixed(s.key === "Oil_temperature" ? 1 : 2)}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">{s.unit}</span>
                        </div>
                        <div className="mt-2 h-14">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={series} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                              <XAxis dataKey="ts" type="number" domain={[now - 12 * 3600, now]} hide />
                              <YAxis domain={["auto", "auto"]} hide />
                              <Line type="monotone" dataKey="v" stroke="hsl(0 0% 92%)" strokeWidth={1.4} dot={false} isAnimationActive={false} connectNulls />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="text-[10px] text-muted-foreground">10-min average · last 12 h</div>
                      </Card>
                    );
                  })}
                </div>

                <div className="grid gap-4 xl:grid-cols-5">
                  <Card className="p-4 xl:col-span-3">
                    <div className="mb-3 flex items-center gap-2 font-heading text-sm font-semibold">
                      <Radio size={15} className="text-primary" /> Alarm log
                    </div>
                    <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                      {seen.length === 0 && <div className="py-6 text-center text-sm text-muted-foreground">No alarms yet.</div>}
                      <AnimatePresence initial={false}>
                        {[...seen].reverse().map((e) => (
                          <motion.div
                            key={e.start}
                            layout
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="flex items-start gap-3 rounded-lg border border-white/5 bg-white/[0.02] p-2.5"
                          >
                            {e.real ? <CircleCheck size={16} className="mt-0.5 shrink-0 text-primary" /> : <CircleX size={16} className="mt-0.5 shrink-0 text-muted-foreground" />}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                                <span className="font-medium tabular-nums">{fmtShort(e.start)}</span>
                                <span className="text-muted-foreground">· {((Math.min(e.end, now) - e.start) / 3600).toFixed(1)} h</span>
                                {e.real ? <Badge variant="red">real leak</Badge> : <Badge variant="outline">false alarm</Badge>}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{e.reason}</div>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  </Card>
                  <Card className="p-4 xl:col-span-2">
                    <div className="mb-3 flex items-center gap-2 font-heading text-sm font-semibold">
                      <Droplets size={15} className="text-primary" /> Scorecard
                    </div>
                    <div className="space-y-3">
                      {testLeaks.map((l) => {
                        let status: { text: string; tone: "ok" | "miss" | "wait" };
                        if (l.start > now) status = { text: "not reached yet", tone: "wait" };
                        else {
                          let first = -1;
                          for (let i = indexAt(l.start); i <= pos && timeAt(data, i) <= l.end; i++)
                            if (m.prob[i] >= THRESHOLD) { first = i; break; }
                          status = first >= 0
                            ? { text: `caught after ${Math.round((timeAt(data, first) - l.start) / 60)} min`, tone: "ok" }
                            : { text: l.end < now ? "missed" : "not caught (so far)", tone: "miss" };
                        }
                        return (
                          <div key={l.start} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-[13px]">
                            <span>Leak · {fmtShort(l.start)}</span>
                            <span className={cn("font-medium", status.tone === "ok" && "text-primary", status.tone === "miss" && "text-muted-foreground", status.tone === "wait" && "text-muted-foreground/70")}>
                              {status.text}
                            </span>
                          </div>
                        );
                      })}
                      <div className="flex items-center justify-between px-1 pt-1 text-[13px] text-muted-foreground">
                        <span>False alarms</span>
                        <span className="font-heading text-lg font-bold text-foreground">{seen.filter((e) => !e.real).length}</span>
                      </div>
                    </div>
                  </Card>
                </div>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}
