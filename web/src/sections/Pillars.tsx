import { motion } from "framer-motion";
import { Cpu, ShieldCheck, Target } from "lucide-react";
import { Card } from "@/components/ui/card";
import { type ResultRow } from "@/lib/data";
import { stagger } from "@/lib/motion";

export function Pillars({ results }: { results: ResultRow[] }) {
  const ours = results.filter((r) => r.sensor_set === "cheap" && r.model === "Resonax (ours)");
  const prauc = ours.length ? ours.reduce((a, r) => a + r.pr_auc, 0) / ours.length : 0;
  const minutes = ours.filter((r) => r.minutes_to_detect != null).map((r) => r.minutes_to_detect as number);
  const r = 54;
  const c = 2 * Math.PI * r;

  return (
    <section className="py-24">
      <div className="container">
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Built for the plant floor</div>
          <h2 className="mt-3 text-4xl font-bold md:text-5xl">
            Small model, <span className="text-primary">serious</span> results
          </h2>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          <motion.div {...stagger(0)}>
            <Card className="h-full border-primary bg-primary p-6 text-primary-foreground">
              <div className="grid h-11 w-11 place-items-center rounded-full bg-black/80"><Target size={20} /></div>
              <div className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">Detection</div>
              <h3 className="mt-1 text-2xl font-bold">Fast first alarm</h3>
              <p className="mt-2 text-sm text-white/80">Minutes from leak start to first alarm, 3 cheap sensors, each leak unseen.</p>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {minutes.map((m, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, scale: 0.9 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: i * 0.1 }}
                    className="rounded-xl bg-black/85 p-3"
                  >
                    <div className="font-heading text-3xl font-bold">
                      {Math.round(m)}
                      <span className="ml-1 text-sm font-medium text-white/60">min</span>
                    </div>
                    <div className="text-[11px] text-white/70">Leak · {["18 Apr", "29 May", "5 Jun", "15 Jul"][i]}</div>
                  </motion.div>
                ))}
              </div>
            </Card>
          </motion.div>
          <motion.div {...stagger(1)}>
            <Card className="h-full p-6">
              <div className="grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-black"><Cpu size={20} /></div>
              <div className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Lightweight</div>
              <h3 className="mt-1 text-2xl font-bold">Tiny by design</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                The cheap-sensor model is 15 weights and one intercept. Scoring a block is a single weighted sum, small enough for a
                microcontroller.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-3">
                {[["16", "numbers in the model"], ["3", "sensors needed"], ["10 min", "per decision"], ["0", "GPUs required"]].map(([a, b]) => (
                  <div key={b} className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
                    <div className="font-heading text-2xl font-bold">{a}</div>
                    <div className="text-[11px] text-muted-foreground">{b}</div>
                  </div>
                ))}
              </div>
            </Card>
          </motion.div>
          <motion.div {...stagger(2)}>
            <Card className="h-full p-6">
              <div className="grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-black"><ShieldCheck size={20} /></div>
              <div className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Ranking quality</div>
              <h3 className="mt-1 text-2xl font-bold">Leaks ranked first</h3>
              <p className="mt-2 text-sm text-muted-foreground">Average PR-AUC over the four unseen leaks, with only 3 cheap sensors.</p>
              <div className="mt-6 flex justify-center">
                <div className="relative h-40 w-40">
                  <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
                    <circle cx="64" cy="64" r={r} fill="none" stroke="hsl(0 0% 100% / 0.08)" strokeWidth="14" />
                    <motion.circle
                      cx="64" cy="64" r={r} fill="none" stroke="hsl(355 82% 50%)" strokeWidth="14" strokeLinecap="round"
                      strokeDasharray={c}
                      initial={{ strokeDashoffset: c }}
                      whileInView={{ strokeDashoffset: c * (1 - prauc) }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </svg>
                  <div className="absolute inset-0 grid place-items-center text-center">
                    <div>
                      <div className="font-heading text-3xl font-bold">{prauc.toFixed(2)}</div>
                      <div className="text-[11px] text-muted-foreground">PR-AUC</div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
