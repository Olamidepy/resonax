import { motion } from "framer-motion";
import { ArrowRight, MessageSquareText, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { THRESHOLD, timeAt, fmtShort, type ReplayData } from "@/lib/data";
import { fadeUp, stagger } from "@/lib/motion";

export function Explain({ data }: { data: ReplayData | null }) {
  const m = data?.models.cheap;
  const weights = m?.weights ?? [];
  const max = Math.max(...weights.map((w) => Math.abs(w[1])), 0.001);
  let example: { ts: number; p: number; reason: string } | null = null;
  if (data && m) {
    const leak = data.leaks[2];
    for (let i = 0; i < data.t.length; i++) {
      const ts = timeAt(data, i);
      if (ts >= leak.start && m.prob[i] >= THRESHOLD) {
        example = { ts, p: m.prob[i], reason: data.reasons[m.reason[i]] };
        break;
      }
    }
  }

  return (
    <section id="explain" className="relative py-24">
      <div className="container grid items-center gap-12 lg:grid-cols-2">
        <motion.div {...fadeUp}>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Explainable by design</div>
          <h2 className="mt-3 text-4xl font-bold leading-tight md:text-5xl">
            Every alarm comes
            <br />
            with a <span className="text-primary">reason</span>
          </h2>
          <p className="mt-5 max-w-xl text-muted-foreground">
            Resonax is a logistic regression written from scratch in NumPy. Its score is a weighted sum of sensor summaries, so it can always
            show which parts of the sum pushed an alarm over the line. A technician sees not just <i>that</i> something is wrong, but{" "}
            <i>where to look</i>.
          </p>
          <div className="mt-7 grid max-w-xl grid-cols-2 gap-3 text-sm">
            {[
              ["Same weights as scikit-learn", "checked in the test suite"],
              ["16 numbers in total", "with the 3 cheap sensors"],
              ["No black box", "every weight is readable"],
              ["Trains in seconds", "Newton's method"],
            ].map(([a, b], i) => (
              <motion.div key={a} {...stagger(i)} className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
                <div className="font-medium">{a}</div>
                <div className="text-xs text-muted-foreground">{b}</div>
              </motion.div>
            ))}
          </div>
          <Button variant="outline" className="mt-8" asChild>
            <a href="#how">
              How it decides <ArrowRight />
            </a>
          </Button>
        </motion.div>

        <motion.div {...fadeUp} className="space-y-4">
          {example && (
            <Card className="glow-card border-primary/30 p-5">
              <div className="flex items-center justify-between">
                <Badge variant="red"><TriangleAlert /> Alarm</Badge>
                <span className="text-xs text-muted-foreground">{fmtShort(example.ts)} · 3 cheap sensors</span>
              </div>
              <div className="mt-4 font-heading text-4xl font-bold text-primary">{Math.round(example.p * 100)}%</div>
              <div className="text-sm text-muted-foreground">leak probability, the first block of the 5 June leak</div>
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-white/[0.03] p-3 text-sm">
                <MessageSquareText size={16} className="mt-0.5 shrink-0 text-red-400" />
                <span><span className="text-muted-foreground">Because of: </span>{example.reason}</span>
              </div>
            </Card>
          )}
          <Card className="p-5">
            <div className="font-heading text-sm font-semibold">What the cheap-sensor model learned</div>
            <div className="text-xs text-muted-foreground">Largest weights. Red pushes towards "leak", grey away from it.</div>
            <div className="mt-4 space-y-2.5">
              {weights.map(([name, w], i) => (
                <div key={name} className="grid grid-cols-[1fr_1.2fr] items-center gap-3 text-xs">
                  <span className="truncate text-muted-foreground">{name}</span>
                  <div className="h-2 rounded-full bg-white/5">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${(Math.abs(w) / max) * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.9, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                      className={w > 0 ? "h-2 rounded-full bg-primary" : "h-2 rounded-full bg-white/30"}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}
