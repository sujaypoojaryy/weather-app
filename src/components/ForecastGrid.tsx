import type { DailySummary } from "@/lib/client-types";

export function ForecastGrid({ days }: { days: DailySummary[] }) {
  if (days.length === 0) return null;

  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground">5-day forecast</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {days.map((day) => (
          <article
            key={day.date}
            className="rounded-xl border border-border/70 bg-card p-4 text-center shadow-sm transition-transform hover:-translate-y-0.5"
          >
            <p className="text-sm font-medium text-foreground">
              {new Date(`${day.date}T12:00:00Z`).toLocaleDateString(undefined, {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
            </p>
            <img
              src={day.icon_url}
              alt={day.description}
              width={64}
              height={64}
              className="mx-auto h-16 w-16"
              loading="lazy"
            />
            <p className="text-xl font-semibold text-foreground">{Math.round(day.temp_max_c)}°</p>
            <p className="text-sm text-muted-foreground">min {Math.round(day.temp_min_c)}°</p>
            <p className="mt-1 text-xs capitalize text-muted-foreground">{day.description}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              {day.humidity_avg_pct}% humidity · {day.wind_avg_ms} m/s
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
