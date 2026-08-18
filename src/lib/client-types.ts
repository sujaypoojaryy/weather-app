/**
 * Client-safe type aliases derived from the server functions' return types.
 * Keeps the UI in sync with the API without importing any server-only module.
 */
import type { lookupWeather, listWeatherRecords, getRecordExtras } from "./weather.functions";

type Lookup = Extract<Awaited<ReturnType<typeof lookupWeather>>, { ok: true }>;
type Extras = Extract<Awaited<ReturnType<typeof getRecordExtras>>, { ok: true }>;

export type CurrentWeather = Lookup["current"];
export type DailySummary = Lookup["forecast"][number];
export type WeatherRecord = Awaited<ReturnType<typeof listWeatherRecords>>["records"][number];
export type RelatedVideos = Extras["videos"];
export type MapLinks = Extras["map"];
