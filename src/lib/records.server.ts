/**
 * Persistence layer for stored weather records (Lovable Cloud / Postgres).
 * Shared by the typed server functions used by the UI and the raw HTTP API routes.
 */
import { ApiError, buildRecordPayload } from "./weather.server";
import type { WeatherRecordRow } from "./export.server";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertId(id: string) {
  if (!UUID_RE.test(id ?? "")) throw new ApiError("That record id is not valid.", 400);
}

export async function listRecords(): Promise<WeatherRecordRow[]> {
  const client = await db();
  const { data, error } = await client
    .from("weather_records")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new ApiError("Could not load saved records.", 500);
  return (data ?? []) as unknown as WeatherRecordRow[];
}

export async function getRecord(id: string): Promise<WeatherRecordRow> {
  assertId(id);
  const client = await db();
  const { data, error } = await client.from("weather_records").select("*").eq("id", id).maybeSingle();
  if (error) throw new ApiError("Could not load that record.", 500);
  if (!data) throw new ApiError("No record found with that id.", 404);
  return data as unknown as WeatherRecordRow;
}

export type RecordInput = {
  location: string;
  start_date: string;
  end_date: string;
  notes?: string | null;
};

export async function createRecord(input: RecordInput): Promise<WeatherRecordRow> {
  const payload = await buildRecordPayload(input);
  const client = await db();
  const { data, error } = await client
    .from("weather_records")
    .insert({
      location_query: input.location,
      resolved_name: payload.location.resolved_name,
      country: payload.location.country,
      latitude: payload.location.latitude,
      longitude: payload.location.longitude,
      start_date: input.start_date,
      end_date: input.end_date,
      weather_data: payload.days as unknown as never,
      raw_payload: { current: payload.current } as unknown as never,
      notes: input.notes ?? null,
    })
    .select("*")
    .single();

  if (error || !data) throw new ApiError("Could not save that record.", 500);
  return data as unknown as WeatherRecordRow;
}

export async function updateRecord(id: string, input: RecordInput): Promise<WeatherRecordRow> {
  assertId(id);
  await getRecord(id); // 404 before doing any outbound work
  const payload = await buildRecordPayload(input);
  const client = await db();
  const { data, error } = await client
    .from("weather_records")
    .update({
      location_query: input.location,
      resolved_name: payload.location.resolved_name,
      country: payload.location.country,
      latitude: payload.location.latitude,
      longitude: payload.location.longitude,
      start_date: input.start_date,
      end_date: input.end_date,
      weather_data: payload.days as unknown as never,
      raw_payload: { current: payload.current } as unknown as never,
      notes: input.notes ?? null,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) throw new ApiError("Could not update that record.", 500);
  return data as unknown as WeatherRecordRow;
}

export async function deleteRecord(id: string): Promise<{ id: string; deleted: true }> {
  assertId(id);
  await getRecord(id);
  const client = await db();
  const { error } = await client.from("weather_records").delete().eq("id", id);
  if (error) throw new ApiError("Could not delete that record.", 500);
  return { id, deleted: true };
}
