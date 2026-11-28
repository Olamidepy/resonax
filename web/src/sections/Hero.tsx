import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Clock, Cpu, Database, Target } from "lucide-react";
import { Area, AreaChart, ReferenceArea, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GITHUB, THRESHOLD, timeAt, fmtShort, type ReplayData } from "@/lib/data";
import { stagger } from "@/lib/motion";
import { PaperButton } from "./Paper";

function Stat({ icon: Icon, label, value, note, i }: { icon: typeof Clock; label: string; value: string; note: string; i: number }) {
  return (
    <motion.div {...stagger(i)} className="h-full">
      <Card className="h-full p-7">
        <div className="mb-8 grid h-10 w-10 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-red-400">
          <Icon size={18} />
        </div>
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="mt-2 font-heading text-4xl font-semibold">{value}</div>
        <div className="mt-2 text-xs text-muted-foreground">{note}</div>
      </Card>
    </motion.div>
  );
}

export function Hero({ data }: { data: ReplayData | null }) {
  const leak = data?.leaks[2];
  const series =
    data && leak
      ? data.t
          .map((_, i) => ({ ts: timeAt(data, i), p: data.models.cheap.prob[i] }))
          .filter((r) => r.ts >= leak.start - 26 * 3600 && r.ts <= leak.start + 10 * 3600)
      : [];

  return (
    <section id="top" className="relative overflow-hidden pb-28 pt-44">
      {/* 3D background: dark, black-and-white, fading into the page */}
      <motion.div
        aria-hidden
        initial={{ opacity: 0, scale: 1.06 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-x-0 top-0 h-[980px]"
      >
        <img src="/hero-bg.webp" alt="" className="h-full w-full object-cover object-center opacity-80" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_50%_38%,hsl(var(--background)/0.85),transparent_75%)]" />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-background to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-background via-background/80 to-transparent" />
        <div className="absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-background/80 to-transparent" />
        <div className="absolute inset-y-0 right-0 w-1/4 bg-gradient-to-l from-background/80 to-transparent" />
      </motion.div>
      <div className="container relative">
        <motion.h1 {...stagger(1)} className="mx-auto max-w-4xl text-center text-5xl font-semibold leading-[1.12] md:text-7xl md:leading-[1.1]">
          Fault warnings
          <br />
          you can <span className="text-primary">trust</span>
        </motion.h1>
        <motion.p {...stagger(2)} className="mx-auto mt-8 max-w-2xl text-center text-base font-light leading-relaxed text-muted-foreground md:text-lg">
          Resonax watches a machine&apos;s sensors, raises an alarm the moment something goes wrong, and tells you exactly why.
          Tested on 1.5 million real readings from the air compressor of a Porto metro train.
        </motion.p>
        <motion.div {...stagger(3)} className="mt-11 flex flex-wrap items-center justify-center gap-4">
          <Button size="lg" asChild>
            <Link to="/dashboard">
              Open the live dashboard
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <a href={GITHUB} target="_blank" rel="noreferrer">
              View the code
            </a>
          </Button>
          <PaperButton />
        </motion.div>

        <div className="mt-24 grid gap-6 md:grid-cols-3 lg:grid-cols-12">
          <div className="lg:col-span-3"><Stat i={0} icon={Target} label="Leaks caught" value="4 / 4" note="with only 3 cheap sensors" /></div>
          <div className="lg:col-span-3"><Stat i={1} icon={Clock} label="First alarm" value="≤ 20 min" note="after each leak began" /></div>
          <div className="lg:col-span-3"><Stat i={2} icon={Database} label="Real readings" value="1.5 M" note="every 10 s, Feb – Sep 2020" /></div>
          <div className="hidden lg:col-span-3 lg:block">
            <Stat i={3} icon={Cpu} label="Model size" value="16" note="numbers, cheap-sensor version" />
          </div>
        </div>

        <motion.div {...stagger(4)} className="mt-6">
          <Card className="p-7 md:p-9">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-sm text-muted-foreground">Leak probability around a real leak, on data the model never saw</div>
                <div className="mt-2 font-heading text-3xl font-semibold">5 June 2020 · alarm at 10:00, the minute the leak began</div>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/dashboard">Replay it</Link>
              </Button>
            </div>
            <div className="mt-8 h-44">
              {series.length > 0 && leak && (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                    <defs>
                      <linearGradient id="heroFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(355 82% 50%)" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="hsl(355 82% 50%)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="ts" type="number" domain={["dataMin", "dataMax"]} hide />
                    <YAxis domain={[0, 1]} hide />
                    <ReferenceArea x1={leak.start} x2={Math.min(leak.end, series[series.length - 1].ts)} fill="hsl(0 0% 100%)" fillOpacity={0.04} />
                    <ReferenceLine y={THRESHOLD} stroke="hsl(0 0% 100% / 0.25)" strokeDasharray="4 4" />
                    <Area type="monotone" dataKey="p" stroke="hsl(355 82% 55%)" strokeWidth={2} fill="url(#heroFill)" animationDuration={1800} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="mt-3 flex justify-between text-xs text-muted-foreground">
              <span>{series.length ? fmtShort(series[0].ts) : ""}</span>
              <span>shaded = leak on record · dashed = alarm level</span>
              <span>{series.length ? fmtShort(series[series.length - 1].ts) : ""}</span>
            </div>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}
