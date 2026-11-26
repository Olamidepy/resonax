import { useEffect, useState } from "react";
import { Activity, Github } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GITHUB } from "@/lib/data";
import { cn } from "@/lib/utils";

const links = [
  ["Live replay", "#replay"],
  ["Explainability", "#explain"],
  ["Results", "#results"],
  ["How it works", "#how"],
  ["Limits", "#limits"],
];

export function Logo() {
  return (
    <a href="#top" className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary shadow-[0_0_24px_-4px_hsl(var(--primary))]">
        <Activity className="h-4.5 w-4.5 text-white" strokeWidth={2.6} size={18} />
      </span>
      <span className="font-heading text-lg font-bold tracking-tight">RESONAX</span>
    </a>
  );
}

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on);
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="fixed inset-x-0 top-4 z-50 px-4">
      <nav
        className={cn(
          "container flex h-14 items-center justify-between rounded-full border border-white/10 px-3 pl-5 transition-all duration-300",
          scrolled ? "bg-black/70 backdrop-blur-xl" : "bg-black/30 backdrop-blur-md",
        )}
      >
        <Logo />
        <div className="hidden items-center gap-7 text-sm text-muted-foreground lg:flex">
          {links.map(([label, href]) => (
            <a key={href} href={href} className="transition-colors hover:text-foreground">
              {label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
            <a href={GITHUB} target="_blank" rel="noreferrer">
              <Github /> GitHub
            </a>
          </Button>
          <Button size="sm" asChild>
            <a href="#replay">Watch replay</a>
          </Button>
        </div>
      </nav>
    </header>
  );
}
