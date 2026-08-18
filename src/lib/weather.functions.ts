import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const recordInputSchema = z.object({
  location: z.string().min(1).max(120),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(500).nullable().default(null),
});

const idSchema = z.object({ id: z.string().uuid() });

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export const lookupWeather = createServerFn({ method: "POST" })
  .inputValidator((data: { location: string }) =>
    z.object({ location: z.string().min(1).max(120) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { geocode, getCurrentWeather, getDailyForecast } = await import("./weather.server");
    try {
      const location = await geocode(data.location);
      const [current, forecast] = await Promise.all([
        getCurrentWeather(location),
        getDailyForecast(location),
      ]);
      return { ok: true as const, current, forecast: forecast.slice(0, 5) };
    } catch (error) {
      return { ok: false as const, error: message(error) };
    }
  });

export const listWeatherRecords = createServerFn({ method: "GET" }).handler(async () => {
  const { listRecords } = await import("./records.server");
  try {
    return { ok: true as const, records: await listRecords() };
  } catch (error) {
    return { ok: false as const, error: message(error), records: [] };
  }
});

export const createWeatherRecord = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => recordInputSchema.parse(data))
  .handler(async ({ data }) => {
    const { createRecord } = await import("./records.server");
    try {
      return { ok: true as const, record: await createRecord(data) };
    } catch (error) {
      return { ok: false as const, error: message(error) };
    }
  });

export const updateWeatherRecord = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => recordInputSchema.extend({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { updateRecord } = await import("./records.server");
    const { id, ...input } = data;
    try {
      return { ok: true as const, record: await updateRecord(id, input) };
    } catch (error) {
      return { ok: false as const, error: message(error) };
    }
  });

export const deleteWeatherRecord = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data }) => {
    const { deleteRecord } = await import("./records.server");
    try {
      await deleteRecord(data.id);
      return { ok: true as const };
    } catch (error) {
      return { ok: false as const, error: message(error) };
    }
  });

export const getRecordExtras = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => idSchema.parse(data))
  .handler(async ({ data }) => {
    const { getRecord } = await import("./records.server");
    const { searchLocationVideos, buildMapLinks } = await import("./places.server");
    try {
      const record = await getRecord(data.id);
      const [videos, map] = await Promise.all([
        searchLocationVideos(record.resolved_name),
        Promise.resolve(buildMapLinks(record.resolved_name, record.latitude, record.longitude)),
      ]);
      return { ok: true as const, videos, map, resolved_name: record.resolved_name };
    } catch (error) {
      return { ok: false as const, error: message(error) };
    }
  });
