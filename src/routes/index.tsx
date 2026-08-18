import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CurrentWeatherCard } from "@/components/CurrentWeatherCard";
import { ForecastGrid } from "@/components/ForecastGrid";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LocationSearch } from "@/components/LocationSearch";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { lookupWeather } from "@/lib/weather.functions";
import type { CurrentWeather, DailySummary } from "@/lib/client-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SkyLedger — Live Weather Lookup & Saved Forecast Records" },
      {
        name: "description",
        content:
          "Search live weather by city, postal code, landmark or GPS coordinates, view a 5-day forecast, and save records you can export as CSV, JSON, XML, PDF or Markdown.",
      },
      { property: "og:title", content: "SkyLedger — Live Weather Lookup" },
      {
        property: "og:description",
        content:
          "Live current conditions and a 5-day forecast for any location, backed by a full CRUD weather records API.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const lookup = useServerFn(lookupWeather);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<CurrentWeather | null>(null);
  const [forecast, setForecast] = useState<DailySummary[]>([]);

  async function search(location: string) {
    setLoading(true);
    setError(null);
    try {
      const result = await lookup({ data: { location } });
      if (!result.ok) {
        setError(result.error);
        setCurrent(null);
        setForecast([]);
      } else {
        setCurrent(result.current);
        setForecast(result.forecast);
      }
    } catch {
      setError("The request failed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          Live weather for any place on earth
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Enter a city, town, landmark, postal code or GPS coordinates.
        </p>

        <div className="mt-6">
          <LocationSearch onSearch={search} loading={loading} onGeolocationError={setError} />
        </div>

        {error && (
          <div className="mt-6">
            <ErrorBanner message={error} />
          </div>
        )}

        {current && (
          <div className="mt-8 space-y-8">
            <CurrentWeatherCard data={current} />
            <ForecastGrid days={forecast} />
          </div>
        )}

        {!current && !error && !loading && (
          <p className="mt-10 rounded-xl border border-dashed border-border bg-card/40 p-8 text-center text-sm text-muted-foreground">
            Try “Mumbai”, “94103”, “Eiffel Tower” or “48.85,2.29”.
          </p>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
