import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Clock, Database, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GITHUB } from "@/lib/data";
import { fadeUp, stagger } from "@/lib/motion";
import { PaperButton } from "./Paper";
import { Logo } from "./Navbar";

const limits = [
  { icon: Clock, title: "Detects, does not forecast", text: "We tried warning 2, 6 and 12 hours ahead. No model beat chance: these sensors do not show a leak coming." },
  { icon: Database, title: "Four leaks on record", text: "Every leak was tested unseen, but four events is a small sample. More failure data is the next step." },
  { icon: Radio, title: "Replayed, not deployed", text: "The live view replays recorded data. Resonax has not yet run on a train in service." },
];

export function Limits() {
  return (
    <section id="limits" className="border-t border-white/5 py-32">
      <div className="container">
        <motion.div {...fadeUp} className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Honest limits</div>
          <h2 className="mt-3 text-4xl font-semibold md:text-5xl md:leading-[1.12]">What it does not do (yet)</h2>
        </motion.div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {limits.map((l, i) => (
            <motion.div key={l.title} {...stagger(i)}>
              <Card className="h-full p-8">
                <l.icon size={20} className="text-red-400" />
                <h3 className="mt-6 text-lg font-semibold">{l.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{l.text}</p>
              </Card>
            </motion.div>
          ))}
        </div>

        <motion.div {...fadeUp} className="mt-28">
          <Card className="relative overflow-hidden p-10 text-center md:p-16">
            <div className="relative">
              <h2 className="text-3xl font-semibold md:text-5xl md:leading-[1.12]">See it work for yourself</h2>
              <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
                Replay three months of real compressor data in the live dashboard, read the paper, or read every line of the model, pipeline and experiments on GitHub.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button size="lg" asChild>
                  <Link to="/dashboard">Open the dashboard</Link>
                </Button>
                <PaperButton variant="outline" />
                <Button size="lg" variant="outline" asChild>
                  <a href={GITHUB} target="_blank" rel="noreferrer">View on GitHub</a>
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
    <footer className="border-t border-white/5 py-16">
      <div className="container grid gap-10 md:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">Explainable early fault warning from equipment sensors.</p>
        </div>
        <div className="text-sm text-muted-foreground">
          <div className="mb-2 font-medium text-foreground">Data</div>
          MetroPT-3 dataset, UCI Machine Learning Repository (Veloso et al., 2023). Introduced by Davari et al., IEEE DSAA 2021.
        </div>
        <div className="text-sm text-muted-foreground md:text-right">
          <a href={GITHUB} target="_blank" rel="noreferrer" className="hover:text-foreground">
            GitHub · Olamidepy/resonax
          </a>
          <div className="mt-2">MIT licence · © 2026 Resonax</div>
        </div>
      </div>
    </footer>
  );
}
