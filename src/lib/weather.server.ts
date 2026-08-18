/**
 * OpenWeatherMap service layer.
 *
 * Responsibilities:
 *  - geocode a free-form location (city, zip, landmark, "lat,lon") with fuzzy fallback
 *  - fetch current weather
 *  - fetch the 5 day / 3 hour forecast and aggregate it into per-day summaries
 *
 * Every outbound call is wrapped so callers get a typed ApiError instead of a
 * raw exception or a leaked provider payload.
 */

const GEO_BASE = "https://api.openweathermap.org/geo/1.0";
const DATA_BASE = "https://api.openweathermap.org/data/2.5";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export type ResolvedLocation = {
  resolved_name: string;
  country: string | null;
  state: string | null;
  latitude: number;
  longitude: number;
  matched_exactly: boolean;
  alternatives: string[];
};

export type CurrentWeather = {
  location: ResolvedLocation;
  observed_at: string;
  temperature_c: number;
  feels_like_c: number;
  temp_min_c: number;
  temp_max_c: number;
  condition: string;
  description: string;
  icon: string;
  icon_url: string;
  humidity_pct: number;
  pressure_hpa: number;
  wind_speed_ms: number;
  wind_deg: number;
  cloudiness_pct: number;
  visibility_m: number | null;
  sunrise: string | null;
  sunset: string | null;
};

export type DailySummary = {
  date: string;
  temp_min_c: number;
  temp_max_c: number;
  temp_avg_c: number;
  humidity_avg_pct: number;
  wind_avg_ms: number;
  condition: string;
  description: string;
  icon: string;
  icon_url: string;
};

function apiKey(): string {
  const key = process.env["OPENWEATHER_API_KEY"];
  if (!key) {
    throw new ApiError(
      "Weather service is not configured (missing OpenWeatherMap API key).",
      503,
    );
  }
  return key;
}

export function iconUrl(icon: string): string {
  return `https://openweathermap.org/img/wn/${icon}@2x.png`;
}

async function getJson(url: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  } catch {
    throw new ApiError("Could not reach the weather service. Please try again.", 504);
  }

  if (response.status === 401) {
    throw new ApiError("Weather service rejected the API key.", 502);
  }
  if (response.status === 404) {
    throw new ApiError("The weather service has no data for that location.", 404);
  }
  if (response.status === 429) {
    throw new ApiError("Weather service rate limit reached. Try again shortly.", 429);
  }
  if (!response.ok) {
    throw new ApiError("Weather service returned an unexpected error.", 502);
  }

  try {
    return await response.json();
  } catch {
    throw new ApiError("Weather service returned an unreadable response.", 502);
  }
}

type GeoHit = {
  name: string;
  country?: string;
  state?: string;
  lat: number;
  lon: number;
};

const COORD_RE = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;
const ZIP_RE = /^\s*([A-Za-z0-9][A-Za-z0-9\- ]{2,9})\s*(?:,\s*([A-Za-z]{2}))?\s*$/;

/**
 * Resolve any supported location input into coordinates + a canonical name.
 * Order of attempts: GPS coordinates -> zip/postal code -> direct name search.
 * When there is no exact string match we keep the closest fuzzy hit and report
 * `matched_exactly: false` plus the alternatives so the caller can confirm.
 */
export async function geocode(rawInput: string): Promise<ResolvedLocation> {
  const query = (rawInput ?? "").trim();
  if (!query) throw new ApiError("Please provide a location.", 422);
  if (query.length > 120) throw new ApiError("That location name is too long.", 422);

  const key = apiKey();

  // 1. GPS coordinates -> reverse geocode
  const coords = query.match(COORD_RE);
  if (coords) {
    const lat = Number(coords[1]);
    const lon = Number(coords[2]);
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      throw new ApiError("Those coordinates are out of range.", 422);
    }
    const hits = (await getJson(
      `${GEO_BASE}/reverse?lat=${lat}&lon=${lon}&limit=5&appid=${key}`,
    )) as GeoHit[];
    const best = hits?.[0];
    return {
      resolved_name: best ? placeLabel(best) : `${lat.toFixed(3)}, ${lon.toFixed(3)}`,
      country: best?.country ?? null,
      state: best?.state ?? null,
      latitude: lat,
      longitude: lon,
      matched_exactly: true,
      alternatives: (hits ?? []).slice(1).map(placeLabel),
    };
  }

  // 2. Direct name / landmark search
  const hits = (await getJson(
    `${GEO_BASE}/direct?q=${encodeURIComponent(query)}&limit=5&appid=${key}`,
  )) as GeoHit[];

  if (Array.isArray(hits) && hits.length > 0) {
    const normalized = query.toLowerCase();
    const exact = hits.find((h) => h.name.toLowerCase() === normalized);
    const best = exact ?? hits[0]!;
    return {
      resolved_name: placeLabel(best),
      country: best.country ?? null,
      state: best.state ?? null,
      latitude: best.lat,
      longitude: best.lon,
      matched_exactly: Boolean(exact),
      alternatives: hits.filter((h) => h !== best).map(placeLabel),
    };
  }

  // 3. Zip / postal code fallback
  const zip = query.match(ZIP_RE);
  if (zip) {
    const code = zip[1]!.trim();
    const country = (zip[2] ?? "US").toUpperCase();
    try {
      const hit = (await getJson(
        `${GEO_BASE}/zip?zip=${encodeURIComponent(`${code},${country}`)}&appid=${key}`,
      )) as { name: string; lat: number; lon: number; country?: string };
      if (hit && typeof hit.lat === "number") {
        return {
          resolved_name: `${hit.name}${hit.country ? `, ${hit.country}` : ""}`,
          country: hit.country ?? null,
          state: null,
          latitude: hit.lat,
          longitude: hit.lon,
          matched_exactly: true,
          alternatives: [],
        };
      }
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
  }

  throw new ApiError(
    `We couldn't find a place matching "${query}". Try a city, "city, country", a postal code, or "lat,lon" coordinates.`,
    422,
  );
}

function placeLabel(hit: GeoHit): string {
  return [hit.name, hit.state, hit.country].filter(Boolean).join(", ");
}

export async function getCurrentWeather(location: ResolvedLocation): Promise<CurrentWeather> {
  const key = apiKey();
  const payload = (await getJson(
    `${DATA_BASE}/weather?lat=${location.latitude}&lon=${location.longitude}&units=metric&appid=${key}`,
  )) as {
    dt: number;
    visibility?: number;
    main: {
      temp: number;
      feels_like: number;
      temp_min: number;
      temp_max: number;
      humidity: number;
      pressure: number;
    };
    weather: { main: string; description: string; icon: string }[];
    wind: { speed: number; deg: number };
    clouds: { all: number };
    sys?: { sunrise?: number; sunset?: number };
  };

  const w = payload.weather?.[0];
  return {
    location,
    observed_at: new Date(payload.dt * 1000).toISOString(),
    temperature_c: round(payload.main.temp),
    feels_like_c: round(payload.main.feels_like),
    temp_min_c: round(payload.main.temp_min),
    temp_max_c: round(payload.main.temp_max),
    condition: w?.main ?? "Unknown",
    description: w?.description ?? "No description available",
    icon: w?.icon ?? "01d",
    icon_url: iconUrl(w?.icon ?? "01d"),
    humidity_pct: payload.main.humidity,
    pressure_hpa: payload.main.pressure,
    wind_speed_ms: round(payload.wind?.speed ?? 0),
    wind_deg: payload.wind?.deg ?? 0,
    cloudiness_pct: payload.clouds?.all ?? 0,
    visibility_m: payload.visibility ?? null,
    sunrise: payload.sys?.sunrise ? new Date(payload.sys.sunrise * 1000).toISOString() : null,
    sunset: payload.sys?.sunset ? new Date(payload.sys.sunset * 1000).toISOString() : null,
  };
}

type ForecastEntry = {
  dt: number;
  main: { temp: number; temp_min: number; temp_max: number; humidity: number };
  weather: { main: string; description: string; icon: string }[];
  wind: { speed: number };
};

/** Raw 5 day / 3 hour forecast, aggregated into one summary per calendar day. */
export async function getDailyForecast(location: ResolvedLocation): Promise<DailySummary[]> {
  const key = apiKey();
  const payload = (await getJson(
    `${DATA_BASE}/forecast?lat=${location.latitude}&lon=${location.longitude}&units=metric&appid=${key}`,
  )) as { list: ForecastEntry[] };

  const buckets = new Map<string, ForecastEntry[]>();
  for (const entry of payload.list ?? []) {
    const day = new Date(entry.dt * 1000).toISOString().slice(0, 10);
    const bucket = buckets.get(day);
    if (bucket) bucket.push(entry);
    else buckets.set(day, [entry]);
  }

  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, entries]) => {
      const temps = entries.map((e) => e.main.temp);
      const counts = new Map<string, number>();
      for (const e of entries) {
        const c = e.weather?.[0]?.main ?? "Unknown";
        counts.set(c, (counts.get(c) ?? 0) + 1);
      }
      const dominant = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Unknown";
      const sample = entries.find((e) => (e.weather?.[0]?.main ?? "") === dominant) ?? entries[0]!;
      const icon = sample.weather?.[0]?.icon?.replace("n", "d") ?? "01d";

      return {
        date,
        temp_min_c: round(Math.min(...entries.map((e) => e.main.temp_min))),
        temp_max_c: round(Math.max(...entries.map((e) => e.main.temp_max))),
        temp_avg_c: round(avg(temps)),
        humidity_avg_pct: Math.round(avg(entries.map((e) => e.main.humidity))),
        wind_avg_ms: round(avg(entries.map((e) => e.wind?.speed ?? 0))),
        condition: dominant,
        description: sample.weather?.[0]?.description ?? dominant,
        icon,
        icon_url: iconUrl(icon),
      };
    });
}

/** Forecast horizon supported by the free OpenWeatherMap 5 day / 3 hour endpoint. */
export const FORECAST_DAYS = 5;

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function validateDateRange(startDate: string, endDate: string): void {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(startDate) || !iso.test(endDate)) {
    throw new ApiError("Dates must use the YYYY-MM-DD format.", 422);
  }
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new ApiError("Those dates are not valid calendar dates.", 422);
  }
  if (start > end) {
    throw new ApiError("The start date must be on or before the end date.", 422);
  }
  const spanDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (spanDays > 16) {
    throw new ApiError("Date ranges longer than 16 days are not supported.", 422);
  }
  const last = new Date(`${today()}T00:00:00Z`);
  last.setUTCDate(last.getUTCDate() + FORECAST_DAYS);
  if (end < new Date(`${today()}T00:00:00Z`)) {
    throw new ApiError(
      "Historical weather is not available on the free OpenWeatherMap plan. Choose a range that includes today or later.",
      422,
    );
  }
  if (start > last) {
    throw new ApiError(
      `Forecast data is only available up to ${FORECAST_DAYS} days ahead (through ${last.toISOString().slice(0, 10)}).`,
      422,
    );
  }
}

/** Validates the input, resolves the place, and fetches the days inside the range. */
export async function buildRecordPayload(input: {
  location: string;
  start_date: string;
  end_date: string;
}) {
  validateDateRange(input.start_date, input.end_date);
  const location = await geocode(input.location);
  const forecast = await getDailyForecast(location);
  const inRange = forecast.filter(
    (day) => day.date >= input.start_date && day.date <= input.end_date,
  );
  const current = await getCurrentWeather(location);

  return {
    location,
    days: inRange,
    current,
    coverage_note:
      inRange.length === 0
        ? `No forecast days fall inside ${input.start_date} to ${input.end_date}; only the next ${FORECAST_DAYS} days are available.`
        : null,
  };
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
