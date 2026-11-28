import { useEffect } from "react";
import { useReplay, useResults } from "@/lib/useData";
import { Explain } from "@/sections/Explain";
import { Hero } from "@/sections/Hero";
import { HowItWorks } from "@/sections/HowItWorks";
import { Footer, Limits } from "@/sections/Limits";
import { Navbar } from "@/sections/Navbar";
import { Paper } from "@/sections/Paper";
import { Results } from "@/sections/Results";

export default function Home() {
  const data = useReplay();
  const results = useResults();
  useEffect(() => { document.title = "Resonax · Explainable fault warning"; }, []);
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <Navbar />
      <main>
        <Hero data={data} />
        <Explain data={data} />
        <Results results={results} />
        <HowItWorks />
        <Paper />
        <Limits />
      </main>
      <Footer />
    </div>
  );
}
