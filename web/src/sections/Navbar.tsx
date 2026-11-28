import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { GITHUB } from "@/lib/data";
import { cn } from "@/lib/utils";

const links = [
  ["Overview", "#explain"],
  ["Results", "#results"],
  ["How it works", "#how"],
  ["Paper", "#paper"],
  ["Limits", "#limits"],
];

export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" aria-label="Resonax home" className={cn("flex items-center", className)}>
      <img src="/resonax-wordmark.svg" alt="Resonax" className="h-6 w-auto" />
    </Link>
  );
}

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 16);
    on();
    window.addEventListener("scroll", on);
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="pointer-events-none fixed inset-x-0 top-5 z-50 flex justify-center px-4">
      <nav
        className={cn(
          "pointer-events-auto flex h-14 w-full max-w-4xl items-center justify-between gap-6 rounded-full border px-2.5 pl-5 transition-all duration-300",
          scrolled
            ? "border-white/10 bg-neutral-950/85 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.9)] backdrop-blur-xl"
            : "border-white/[0.07] bg-neutral-950/50 backdrop-blur-md",
        )}
      >
        <Logo />
        <div className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
          {links.map(([label, href]) => (
            <a key={href} href={href} className="transition-colors hover:text-foreground">
              {label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <a href={GITHUB} target="_blank" rel="noreferrer" className="hidden px-3 text-sm text-muted-foreground transition-colors hover:text-foreground sm:block">
            GitHub
          </a>
          <Button size="sm" asChild>
            <Link to="/dashboard">
              Dashboard
            </Link>
          </Button>
        </div>
      </nav>
    </header>
  );
}
