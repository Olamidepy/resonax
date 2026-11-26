import { motion } from "framer-motion";
import { ArrowRight, Clock, Database, Github, Play, Sparkles, Target } from "lucide-react";
import { Area, AreaChart, ReferenceArea, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GITHUB, THRESHOLD, timeAt, fmtShort, type ReplayData } from "@/lib/data";
import { stagger } from "@/lib/motion";

function Stat({ icon: Icon, label, value, note, i }: { icon: typeof Clock; label: string; value: string; note: string; i: number }) {
  return (
    <motion.div {...stagger(i)}>
      <Card className="glow-card h-full p-5">
        <div className="mb-5 grid h-9 w-9 place-items-center rounded-lg border border-primary/30 bg-primary/10 text-red-400">
          <Icon size={18} />
        </div>
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="mt-1 font-heading text-3xl font-bold">{value}</div>
        <div className="mt-1 text-xs text-red-300/90">{note}</div>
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
    <section id="top" className="relative overflow-hidden pb-16 pt-36">
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute left-1/2 top-24 h-[520px] w-[900px] -translate-x-1/2 animate-glow rounded-full bg-primary/25 blur-[140px]" />

      <div className="container relative">
        <motion.div {...stagger(0)} className="flex justify-center">
          <Badge variant="red" className="px-3 py-1">
            <Sparkles /> Research preview · tested on real MetroPT-3 train data
          </Badge>
        </motion.div>
        <motion.h1 {...stagger(1)} className="mx-auto mt-6 max-w-4xl text-center text-5xl font-extrabold leading-[1.05] md:text-7xl">
          <span className="text-gradient">Fault warnings</span>
          <br />
          <span className="text-gradient">you can </span>
          <span className="bg-gradient-to-b from-red-400 to-primary bg-clip-text text-transparent">trust</span>
        </motion.h1>
        <motion.p {...stagger(2)} className="mx-auto mt-6 max-w-2xl text-center text-base font-light text-muted-foreground md:text-lg">
          Resonax watches a machine&apos;s sensors, raises an alarm the moment something goes wrong, and tells you exactly why.
          Tested on 1.5 million real readings from the air compressor of a Porto metro train.
        </motion.p>
        <motion.div {...stagger(3)} className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" asChild>
            <a href="#replay">
              <Play /> Watch the live replay <ArrowRight />
            </a>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <a href={GITHUB} target="_blank" rel="noreferrer">
              <Github /> View the code
            </a>
          </Button>
        </motion.div>

        <div className="mt-16 grid gap-4 md:grid-cols-3 lg:grid-cols-6">
          <div className="md:col-span-1 lg:col-span-1">
            <Stat i={0} icon={Target} label="Leaks caught" value="4 / 4" note="with only 3 cheap sensors" />
          </div>
          <div className="md:col-span-1 lg:col-span-1">
            <Stat i={1} icon={Clock} label="First alarm" value="≤ 20 min" note="after each leak began" />
          </div>
          <div className="md:col-span-1 lg:col-span-1">
            <Stat i={2} icon={Database} label="Real readings" value="1.5 M" note="every 10 s, Feb – Sep 2020" />
          </div>
          <motion.div {...stagger(3)} className="md:col-span-3 lg:col-span-3">
            <Card className="glow-card h-full p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm text-muted-foreground">Leak probability around a real leak</div>
                  <div className="mt-1 font-heading text-3xl font-bold">5 Jun 2020</div>
                  <div className="mt-1 text-xs text-red-300/90">Alarm raised at 10:00, the minute it started</div>
                </div>
                <Badge variant="red">unseen data</Badge>
              </div>
              <div className="mt-3 h-28">
                {series.length > 0 && leak && (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={series} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                      <defs>
                        <linearGradient id="heroFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="hsl(355 82% 50%)" stopOpacity={0.55} />
                          <stop offset="100%" stopColor="hsl(355 82% 50%)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="ts" type="number" domain={["dataMin", "dataMax"]} hide />
                      <YAxis domain={[0, 1]} hide />
                      <ReferenceArea x1={leak.start} x2={Math.min(leak.end, series[series.length - 1].ts)} fill="hsl(355 82% 50%)" fillOpacity={0.08} />
                      <ReferenceLine y={THRESHOLD} stroke="hsl(0 0% 100% / 0.25)" strokeDasharray="4 4" />
                      <Area type="monotone" dataKey="p" stroke="hsl(355 82% 55%)" strokeWidth={2} fill="url(#heroFill)" animationDuration={1800} />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                <span>{series.length ? fmtShort(series[0].ts) : ""}</span>
                <span>{series.length ? fmtShort(series[series.length - 1].ts) : ""}</span>
              </div>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
