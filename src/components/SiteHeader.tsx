import { Link } from "@tanstack/react-router";
import { CloudSun } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="border-b border-border/60 bg-card/50 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <Link to="/" className="flex items-center gap-2 text-foreground">
          <CloudSun className="h-6 w-6 text-primary" aria-hidden />
          <span className="text-lg font-semibold tracking-tight">SkyLedger</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link
            to="/"
            activeOptions={{ exact: true }}
            className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&.active]:bg-accent [&.active]:text-foreground"
          >
            Live weather
          </Link>
          <Link
            to="/records"
            className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&.active]:bg-accent [&.active]:text-foreground"
          >
            Saved records
          </Link>
          <a
            href="/api/public/health"
            className="rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            API health
          </a>
        </nav>
      </div>
    </header>
  );
}
