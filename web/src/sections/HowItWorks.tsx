import { motion } from "framer-motion";
import { Calculator, Gauge, MessageSquareText, Sigma } from "lucide-react";
import { Card } from "@/components/ui/card";
import { fadeUp, stagger } from "@/lib/motion";

const steps = [
  { icon: Gauge, title: "Sense", text: "Sensors on the compressor report pressure, temperature, motor current and valve signals every 10 seconds." },
  { icon: Sigma, title: "Summarise", text: "Every 10 minutes, each sensor is summarised by its average, variation, lowest, highest and change." },
  { icon: Calculator, title: "Score", text: "Each summary is multiplied by a learned weight and added up. The total becomes a leak probability from 0 to 100%." },
  { icon: MessageSquareText, title: "Explain", text: "At 50% an alarm is raised, listing the summaries that contributed most, so a technician knows where to look." },
];

export function HowItWorks() {
  return (
    <section id="how" className="relative py-24">
      <div className="container">
        <motion.div {...fadeUp} className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">How it works</div>
          <h2 className="mt-3 text-4xl font-bold md:text-5xl">
            From raw signal to <span className="text-primary">reasoned alarm</span>
          </h2>
        </motion.div>
        <div className="relative mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="pointer-events-none absolute left-0 right-0 top-[52px] hidden h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent lg:block" />
          {steps.map((s, i) => (
            <motion.div key={s.title} {...stagger(i)}>
              <Card className="group relative h-full p-6 transition-colors hover:border-primary/40">
                <div className="flex items-center justify-between">
                  <div className="grid h-12 w-12 place-items-center rounded-xl border border-primary/30 bg-black text-red-400 shadow-[0_0_30px_-8px_hsl(var(--primary))] transition-transform group-hover:scale-105">
                    <s.icon size={22} />
                  </div>
                  <span className="font-heading text-4xl font-extrabold text-white/[0.06]">0{i + 1}</span>
                </div>
                <h3 className="mt-6 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
