import { useState } from "react";
import { motion } from "framer-motion";
import { CircleCheck, CircleX } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LEAK_ORDER, MODELS, type ModelKey, type ResultRow } from "@/lib/data";
import { fadeUp } from "@/lib/motion";
import { cn } from "@/lib/utils";

const LEAK_LABEL: Record<string, string> = { "18 Apr": "18 Apr", "29 May": "29 May", "05 Jun": "5 Jun", "15 Jul": "15 Jul" };

export function Results({ results }: { results: ResultRow[] }) {
  const [set, setSet] = useState<ModelKey>("cheap");
  const rows = MODELS.map((name) => {
    const r = results.filter((x) => x.sensor_set === set && x.model === name);
    const byLeak = Object.fromEntries(r.map((x) => [x.test_leak, x]));
    const caught = r.filter((x) => x.caught).length;
    const prauc = r.length ? r.reduce((a, x) => a + x.pr_auc, 0) / r.length : 0;
    const fa = r.length ? r.reduce((a, x) => a + x.false_alarm_windows_per_day, 0) / r.length : 0;
    return { name, byLeak, caught, prauc, fa, n: r.length };
  });
  const SHORT: Record<string, string> = { "Resonax (ours)": "Resonax", "Gradient boosting": "Boosting", "Decision tree": "Tree", "Random forest": "Forest" };
  const chart = rows.filter((r) => r.name !== "Majority baseline").map((r) => ({ name: SHORT[r.name], caught: r.caught, ours: r.name.includes("ours") }));

  return (
    <section id="results" className="relative border-t border-white/5 py-32">
      <div className="container">
        <motion.div {...fadeUp} className="mx-auto max-w-3xl text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Results</div>
          <h2 className="mt-3 text-4xl font-semibold md:text-5xl md:leading-[1.12]">
            Tested on <span className="text-primary">every</span> leak
          </h2>
          <p className="mt-4 text-muted-foreground">
            Four real air leaks are on record. Each model was trained on three and tested on the fourth, four times over, so every leak was an
            unseen exam. Threshold 50%, balanced class weights, same features for every model.
          </p>
          <div className="mt-6 flex justify-center">
            <Tabs value={set} onValueChange={(v) => setSet(v as ModelKey)}>
              <TabsList>
                <TabsTrigger value="cheap">3 cheap sensors</TabsTrigger>
                <TabsTrigger value="full">All 15 sensors</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </motion.div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          <motion.div {...fadeUp} className="lg:col-span-2">
            <Card className="p-3 md:p-6">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Model</TableHead>
                    {LEAK_ORDER.map((l) => (
                      <TableHead key={l} className="text-center">Leak · {LEAK_LABEL[l]}</TableHead>
                    ))}
                    <TableHead className="text-center">Caught</TableHead>
                    <TableHead className="text-right">PR-AUC</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const ours = r.name.includes("ours");
                    return (
                      <TableRow key={r.name} className={cn(ours && "bg-primary/[0.07] hover:bg-primary/10")}>
                        <TableCell className="font-medium">
                          <span className="flex items-center gap-2">
                            {r.name.replace(" (ours)", "")}
                            {ours && <Badge variant="red">ours</Badge>}
                          </span>
                        </TableCell>
                        {LEAK_ORDER.map((l) => {
                          const x = r.byLeak[l];
                          if (!x) return <TableCell key={l} className="text-center text-muted-foreground">–</TableCell>;
                          return (
                            <TableCell key={l} className="text-center">
                              <div className="flex flex-col items-center gap-0.5">
                                {x.caught ? <CircleCheck size={17} className={ours ? "text-primary" : "text-foreground/80"} /> : <CircleX size={17} className="text-muted-foreground/60" />}
                                <span className="text-[10px] text-muted-foreground">
                                  {x.caught && x.minutes_to_detect != null ? `${Math.round(x.minutes_to_detect)} min` : "missed"}
                                </span>
                              </div>
                            </TableCell>
                          );
                        })}
                        <TableCell className={cn("text-center font-heading text-base font-semibold", ours && "text-primary")}>
                          {r.caught}/{r.n}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{r.prauc.toFixed(2)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <p className="px-3 pb-2 pt-3 text-[11px] text-muted-foreground">
                Minutes = time from the start of the leak to the first alarm. PR-AUC is averaged over the four tests (1.0 is perfect); the majority
                baseline shows the chance level.
              </p>
            </Card>
          </motion.div>
          <motion.div {...fadeUp}>
            <Card className="h-full border-primary bg-primary p-8 text-primary-foreground">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-white/80">Leaks caught out of 4</div>
              <div className="mt-2 font-heading text-2xl font-semibold leading-tight">
                {set === "cheap" ? "Only Resonax caught all four with cheap sensors" : "With all sensors, the top models tie at 3 of 4"}
              </div>
              <div className="mt-6 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
                    <YAxis domain={[0, 4]} ticks={[0, 1, 2, 3, 4]} tick={{ fill: "rgba(255,255,255,0.7)", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Bar dataKey="caught" radius={[6, 6, 0, 0]} animationDuration={1200}>
                      {chart.map((c) => (
                        <Cell key={c.name} fill={c.ours ? "#0a0a0a" : "rgba(0,0,0,0.35)"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
