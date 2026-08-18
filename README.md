# SkyLedger — Weather App (AI Engineer Intern Technical Assessment)

Built by **Sujay Poojary**.

SkyLedger is a full-stack weather application: live current conditions and a 5-day forecast for
any location, plus a persistent weather-records store with full CRUD, location enrichment
(related videos + map links) and export in five formats.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | TanStack Start (React 19 + Vite 7, SSR-capable) |
| Server logic | `createServerFn` server functions + REST server routes |
| Database | Lovable Cloud (Postgres) — table `weather_records` |
| Weather data | OpenWeatherMap Geocoding + Current Weather + 5-day/3-hour Forecast |
| Extras | YouTube Data API v3 (optional), Google Maps links/embeds |
| Styling | Tailwind CSS v4 with semantic design tokens |

## Screens

- **`/` Live weather** — search by city, town, landmark, postal/ZIP code, or `lat,lon`, or use
  browser geolocation. Shows current conditions and a 5-day forecast with icons.
- **`/records` Saved records** — create, read, update and delete stored lookups, view the stored
  forecast table, fetch related videos and map links, and export any record.

## Location input handling

Accepted formats, resolved in this order:

1. `lat,lon` decimal pairs (e.g. `48.85,2.29`) → reverse geocoding.
2. Postal/ZIP codes, optionally with a country (`94103`, `SW1A 1AA,GB`) → ZIP geocoding.
3. Free text — cities, towns, landmarks (`Eiffel Tower`) → direct geocoding with fuzzy matching;
   near-matches are returned as alternatives and the closest one is used.

Invalid or unknown locations return a clear, human-readable error instead of a crash.

## Date-range validation

- Both dates must be `YYYY-MM-DD`.
- `start_date` must not be after `end_date`.
- Ranges longer than 30 days are rejected.
- Only days inside the provider's available 5-day window are stored; if none fall inside the
  requested range, the record is still saved and the UI states that no forecast days are available.

## REST API

All endpoints live under `/api/public/*` and return JSON unless noted.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/public/health` | Service + provider configuration status |
| GET | `/api/public/weather/current?location=` | Live current weather + 5-day forecast (no persistence) |
| GET | `/api/public/weather` | List stored records |
| POST | `/api/public/weather` | Create a record (`location`, `start_date`, `end_date`, `notes?`) |
| GET | `/api/public/weather/:id` | Read one record |
| PUT | `/api/public/weather/:id` | Full update (re-validates location, re-fetches weather) |
| PATCH | `/api/public/weather/:id` | Partial update (same validation) |
| DELETE | `/api/public/weather/:id` | Delete a record |
| GET | `/api/public/weather/:id/related-videos` | YouTube results for the record's location |
| GET | `/api/public/weather/:id/map` | Google Maps search, directions and embed URLs |
| GET | `/api/public/weather/:id/export?format=` | Export `csv` \| `json` \| `xml` \| `pdf` \| `md` |
| GET | `/api/public/weather/all/export?format=` | Export every stored record |

Example:

```bash
curl "$BASE/api/public/weather/current?location=Mumbai"
curl -X POST "$BASE/api/public/weather" -H 'Content-Type: application/json' \
  -d '{"location":"Paris","start_date":"2026-08-18","end_date":"2026-08-20"}'
curl -o record.pdf "$BASE/api/public/weather/<id>/export?format=pdf"
```

## Configuration

Secrets are stored in the encrypted backend secret store (never in the repo):

- `OPENWEATHER_API_KEY` — required for all weather lookups.
- `YOUTUBE_API_KEY` — optional. Without it, the related-videos endpoint returns an empty list with
  an explanatory message and the Google Maps link is still provided.

`GET /api/public/health` reports which providers are configured.

## Data model

`weather_records` stores the original query, the resolved location name, country/state,
latitude/longitude, the validated date range, optional notes, and the aggregated per-day forecast
(`date`, min/max/avg temperature, average humidity, average wind, condition, icon) as JSON.

## Export formats

CSV, JSON, XML and Markdown are generated from the stored record. PDF is produced by a small
dependency-free generator so it runs in the edge server runtime without native binaries.

