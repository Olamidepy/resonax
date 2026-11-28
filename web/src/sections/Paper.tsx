import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GITHUB, PAPER } from "@/lib/data";
import { fadeUp } from "@/lib/motion";

export function PaperButton({ size = "lg", variant = "default" }: { size?: "lg" | "default" | "sm"; variant?: "default" | "outline" }) {
  if (!PAPER.url) {
    return (
      <Button size={size} variant="outline" disabled>
        Paper · coming soon
      </Button>
    );
  }
  return (
    <Button size={size} variant={variant} asChild>
      <a href={PAPER.url} target="_blank" rel="noreferrer">Read the paper</a>
    </Button>
  );
}

export function Paper() {
  const [copied, setCopied] = useState(false);
  const cite = `${PAPER.authors} (${PAPER.year}). ${PAPER.title}.${PAPER.url ? ` ${PAPER.url}` : " Manuscript in preparation."} Code: ${GITHUB}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cite);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the text stays visible to select by hand */
    }
  };

  return (
    <section id="paper" className="border-t border-white/5 py-32">
      <div className="container">
        <motion.div {...fadeUp} className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Paper</div>
          <h2 className="mt-3 text-4xl font-semibold md:text-5xl md:leading-[1.12]">Read the research</h2>
        </motion.div>

        <motion.div {...fadeUp} className="mt-14">
          <Card className="p-8 md:p-12">
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="rounded-full border border-white/10 px-3 py-1">{PAPER.url ? "Published" : PAPER.status}</span>
              <span>{PAPER.year}</span>
              <span>·</span>
              <span>{PAPER.authors}</span>
            </div>
            <h3 className="mt-6 max-w-4xl text-2xl font-semibold leading-snug md:text-3xl">{PAPER.title}</h3>
            <p className="mt-6 max-w-3xl leading-relaxed text-muted-foreground">
              We test an explainable logistic-regression model, written from scratch, on the MetroPT-3 recordings of a Porto metro train&apos;s
              air compressor. Predicting leaks hours ahead was no better than chance for any model. Detecting a leak as it starts worked well:
              tested on each of the four recorded leaks in turn, Resonax with only three low-cost sensors caught all four within 20 minutes,
              and every alarm names the sensors behind it.
            </p>

            <div className="mt-10 flex flex-wrap gap-4">
              <PaperButton />
              <Button size="lg" variant="outline" asChild>
                <a href={GITHUB} target="_blank" rel="noreferrer">Code and data pipeline</a>
              </Button>
            </div>

            <div className="mt-12 border-t border-white/5 pt-8">
              <div className="flex items-center justify-between gap-4">
                <div className="text-sm font-medium">Cite this work</div>
                <Button size="sm" variant="outline" onClick={copy}>{copied ? "Copied" : "Copy citation"}</Button>
              </div>
              <p className="mt-4 select-all rounded-xl border border-white/5 bg-white/[0.02] p-5 font-mono text-xs leading-relaxed text-muted-foreground">
                {cite}
              </p>
            </div>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}
