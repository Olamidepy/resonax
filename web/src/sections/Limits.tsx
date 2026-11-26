import { motion } from "framer-motion";
import { BookOpen, Clock, Database, FileText, Github, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GITHUB } from "@/lib/data";
import { fadeUp, stagger } from "@/lib/motion";
import { Logo } from "./Navbar";

const limits = [
  { icon: Clock, title: "Detects, does not forecast", text: "We tried warning 2, 6 and 12 hours ahead. No model beat chance: these sensors do not show a leak coming." },
  { icon: Database, title: "Four leaks on record", text: "Every leak was tested unseen, but four events is a small sample. More failure data is the next step." },
  { icon: Radio, title: "Replayed, not deployed", text: "The live view replays recorded data. Resonax has not yet run on a train in service." },
];

export function Limits() {
  return (
    <section id="limits" className="py-24">
      <div className="container">
        <motion.div {...fadeUp} className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Honest limits</div>
          <h2 className="mt-3 text-4xl font-bold md:text-5xl">What it does not do (yet)</h2>
        </motion.div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {limits.map((l, i) => (
            <motion.div key={l.title} {...stagger(i)}>
              <Card className="h-full p-6">
                <l.icon size={20} className="text-red-400" />
                <h3 className="mt-4 text-lg font-semibold">{l.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{l.text}</p>
              </Card>
            </motion.div>
          ))}
        </div>

        <motion.div {...fadeUp} className="mt-20">
          <Card className="glow-card relative overflow-hidden p-10 text-center md:p-14">
            <div className="pointer-events-none absolute inset-0 bg-grid opacity-60" />
            <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[600px] -translate-x-1/2 rounded-full bg-primary/25 blur-[100px]" />
            <div className="relative">
              <h2 className="text-3xl font-bold md:text-5xl">Read the code. Rerun the results.</h2>
              <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
                Everything is open: the model, the pipeline, the tests and the experiments. The paper is in preparation.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button size="lg" asChild>
                  <a href={GITHUB} target="_blank" rel="noreferrer"><Github /> View on GitHub</a>
                </Button>
                <Button size="lg" variant="outline" disabled>
                  <FileText /> Paper · coming soon
                </Button>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-white/5 py-12">
      <div className="container grid gap-8 md:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">Explainable early fault warning from equipment sensors.</p>
        </div>
        <div className="text-sm text-muted-foreground">
          <div className="mb-2 flex items-center gap-2 font-medium text-foreground"><BookOpen size={15} /> Data</div>
          MetroPT-3 dataset, UCI Machine Learning Repository (Veloso et al., 2023). Introduced by Davari et al., IEEE DSAA 2021.
        </div>
        <div className="text-sm text-muted-foreground md:text-right">
          <a href={GITHUB} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-foreground">
            <Github size={15} /> Olamidepy/resonax
          </a>
          <div className="mt-2">MIT licence · © 2026 Resonax</div>
        </div>
      </div>
    </footer>
  );
}
