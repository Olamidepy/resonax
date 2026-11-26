import { useEffect, useState } from "react";
import { loadReplay, loadResults, type ReplayData, type ResultRow } from "@/lib/data";
import { Explain } from "@/sections/Explain";
import { Hero } from "@/sections/Hero";
import { HowItWorks } from "@/sections/HowItWorks";
import { Footer, Limits } from "@/sections/Limits";
import { LiveReplay } from "@/sections/LiveReplay";
import { Navbar } from "@/sections/Navbar";
import { Pillars } from "@/sections/Pillars";
import { Results } from "@/sections/Results";

export default function App() {
  const [data, setData] = useState<ReplayData | null>(null);
  const [results, setResults] = useState<ResultRow[]>([]);
  useEffect(() => {
    loadReplay().then(setData);
    loadResults().then(setResults);
  }, []);
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <Navbar />
      <main>
        <Hero data={data} />
        <LiveReplay data={data} />
        <Explain data={data} />
        <Results results={results} />
        <Pillars results={results} />
        <HowItWorks />
        <Limits />
      </main>
      <Footer />
    </div>
  );
}
