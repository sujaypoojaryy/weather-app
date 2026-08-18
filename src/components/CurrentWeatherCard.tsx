import { Droplets, Gauge, Eye, Wind } from "lucide-react";
import type { CurrentWeather } from "@/lib/client-types";

export function CurrentWeatherCard({ data }: { data: CurrentWeather }) {
  const stats = [
    { icon: Droplets, label: "Humidity", value: `${data.humidity_pct}%` },
    { icon: Wind, label: "Wind", value: `${data.wind_speed_ms} m/s` },
    { icon: Gauge, label: "Pressure", value: `${data.pressure_hpa} hPa` },
    {
      icon: Eye,
      label: "Visibility",
      value: data.visibility_m ? `${(data.visibility_m / 1000).toFixed(1)} km` : "—",
    },
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
      <div className="flex flex-col gap-6 p-6 md:flex-row md:items-center md:justify-between md:p-8">
        <div>
          <p className="text-sm uppercase tracking-widest text-muted-foreground">Current weather</p>
          <h2 className="mt-1 text-2xl font-semibold text-foreground md:text-3xl">
            {data.location.resolved_name}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.location.latitude.toFixed(3)}, {data.location.longitude.toFixed(3)} · observed{" "}
            {new Date(data.observed_at).toLocaleString()}
          </p>
          {!data.location.matched_exactly && (
            <p className="mt-2 text-sm text-primary">
              Closest match used. Other options: {data.location.alternatives.slice(0, 3).join(" · ") || "none"}
            </p>
          )}
        </div>
        <div className="flex items-center gap-4">
          <img
            src={data.icon_url}
            alt={data.description}
            width={96}
            height={96}
            className="h-24 w-24"
            loading="lazy"
          />
          <div>
            <p className="text-5xl font-semibold text-foreground">{Math.round(data.temperature_c)}°C</p>
            <p className="mt-1 capitalize text-muted-foreground">{data.description}</p>
            <p className="text-sm text-muted-foreground">
              Feels like {Math.round(data.feels_like_c)}° · {Math.round(data.temp_min_c)}° /{" "}
              {Math.round(data.temp_max_c)}°
            </p>
          </div>
        </div>
      </div>
      <dl className="grid grid-cols-2 border-t border-border/70 md:grid-cols-4">
        {stats.map(({ icon: Icon, label, value }) => (
          <div key={label} className="border-b border-r border-border/50 px-6 py-4 last:border-r-0 md:border-b-0">
            <dt className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {label}
            </dt>
            <dd className="mt-1 text-lg font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
