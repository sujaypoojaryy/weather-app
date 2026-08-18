import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2, MapPin, Pencil, Plus, Trash2, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorBanner } from "@/components/ErrorBanner";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  createWeatherRecord,
  deleteWeatherRecord,
  getRecordExtras,
  listWeatherRecords,
  updateWeatherRecord,
} from "@/lib/weather.functions";
import type { MapLinks, RelatedVideos, WeatherRecord } from "@/lib/client-types";

const FORMATS = ["csv", "json", "xml", "pdf", "md"] as const;

export const Route = createFileRoute("/records")({
  head: () => ({
    meta: [
      { title: "Saved Weather Records — Create, Edit & Export | SkyLedger" },
      {
        name: "description",
        content:
          "Save a location and date range, re-validate on edit, delete records, view related videos and map links, and export everything as CSV, JSON, XML, PDF or Markdown.",
      },
      { property: "og:title", content: "Saved Weather Records — SkyLedger" },
      {
        property: "og:description",
        content:
          "Full CRUD over stored weather lookups with multi-format export and location enrichment.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RecordsPage,
});

function todayIso(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function RecordsPage() {
  const list = useServerFn(listWeatherRecords);
  const create = useServerFn(createWeatherRecord);
  const update = useServerFn(updateWeatherRecord);
  const remove = useServerFn(deleteWeatherRecord);
  const extras = useServerFn(getRecordExtras);

  const [records, setRecords] = useState<WeatherRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    location: "",
    start_date: todayIso(),
    end_date: todayIso(2),
    notes: "",
  });
  const [openExtras, setOpenExtras] = useState<
    Record<
      string,
      {
        loading: boolean;
        videos: RelatedVideos["videos"];
        map: MapLinks | null;
        message?: string | undefined;
      }
    >
  >({});

  async function refresh() {
    setLoading(true);
    const result = await list();
    if (!result.ok) setError(result.error);
    setRecords(result.records);
    setLoading(false);
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setEditingId(null);
    setForm({ location: "", start_date: todayIso(), end_date: todayIso(2), notes: "" });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      location: form.location.trim(),
      start_date: form.start_date,
      end_date: form.end_date,
      notes: form.notes.trim() || null,
    };
    try {
      const result = editingId
        ? await update({ data: { id: editingId, ...payload } })
        : await create({ data: payload });
      if (!result.ok) setError(result.error);
      else {
        resetForm();
        await refresh();
      }
    } catch {
      setError("The request failed. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id: string) {
    setError(null);
    const result = await remove({ data: { id } });
    if (!result.ok) setError(result.error);
    await refresh();
  }

  async function toggleExtras(record: WeatherRecord) {
    if (openExtras[record.id]) {
      setOpenExtras((state) => {
        const next = { ...state };
        delete next[record.id];
        return next;
      });
      return;
    }
    setOpenExtras((state) => ({
      ...state,
      [record.id]: { loading: true, videos: [], map: null },
    }));
    const result = await extras({ data: { id: record.id } });
    setOpenExtras((state) => ({
      ...state,
      [record.id]: result.ok
        ? {
            loading: false,
            videos: result.videos.videos,
            map: result.map,
            ...(result.videos.message ? { message: result.videos.message } : {}),
          }
        : { loading: false, videos: [], map: null, message: result.error },
    }));
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          Saved weather records
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Every record stores the resolved location, coordinates, date range and the forecast
          fetched for it. Editing re-validates the location and re-fetches the data.
        </p>

        <form
          onSubmit={submit}
          className="mt-6 grid gap-4 rounded-2xl border border-border/70 bg-card p-6 shadow-sm md:grid-cols-4"
        >
          <div className="md:col-span-2">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              required
              value={form.location}
              onChange={(event) => setForm({ ...form, location: event.target.value })}
              placeholder="City, postal code, landmark or lat,lon"
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="start">Start date</Label>
            <Input
              id="start"
              type="date"
              required
              value={form.start_date}
              onChange={(event) => setForm({ ...form, start_date: event.target.value })}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="end">End date</Label>
            <Input
              id="end"
              type="date"
              required
              value={form.end_date}
              onChange={(event) => setForm({ ...form, end_date: event.target.value })}
              className="mt-1"
            />
          </div>
          <div className="md:col-span-4">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              rows={2}
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
              className="mt-1"
            />
          </div>
          <div className="flex gap-3 md:col-span-4">
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : editingId ? (
                <Pencil className="h-4 w-4" aria-hidden />
              ) : (
                <Plus className="h-4 w-4" aria-hidden />
              )}
              {editingId ? "Update record" : "Save record"}
            </Button>
            {editingId && (
              <Button type="button" variant="ghost" onClick={resetForm}>
                Cancel
              </Button>
            )}
            <a
              href="/api/public/weather/all/export?format=csv"
              className="ml-auto inline-flex items-center gap-2 rounded-md border border-input px-4 py-2 text-sm text-foreground transition-colors hover:bg-accent"
            >
              <Download className="h-4 w-4" aria-hidden />
              Export all (CSV)
            </a>
          </div>
        </form>

        {error && (
          <div className="mt-6">
            <ErrorBanner message={error} />
          </div>
        )}

        <div className="mt-8 space-y-4">
          {loading && <p className="text-sm text-muted-foreground">Loading records…</p>}
          {!loading && records.length === 0 && (
            <p className="rounded-xl border border-dashed border-border bg-card/40 p-8 text-center text-sm text-muted-foreground">
              No records saved yet. Add one above to get started.
            </p>
          )}

          {records.map((record) => {
            const detail = openExtras[record.id];
            return (
              <article
                key={record.id}
                className="rounded-2xl border border-border/70 bg-card p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-foreground">{record.resolved_name}</h2>
                    <p className="text-sm text-muted-foreground">
                      Query “{record.location_query}” · {record.latitude.toFixed(3)},{" "}
                      {record.longitude.toFixed(3)} · {record.start_date} → {record.end_date}
                    </p>
                    {record.notes && <p className="mt-1 text-sm text-foreground">{record.notes}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditingId(record.id);
                        setForm({
                          location: record.location_query,
                          start_date: record.start_date,
                          end_date: record.end_date,
                          notes: record.notes ?? "",
                        });
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                      Edit
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => void toggleExtras(record)}>
                      <Youtube className="h-4 w-4" aria-hidden />
                      Videos &amp; map
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => void onDelete(record.id)}>
                      <Trash2 className="h-4 w-4" aria-hidden />
                      Delete
                    </Button>
                  </div>
                </div>

                {record.weather_data.length > 0 ? (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[560px] text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="py-2">Date</th>
                          <th>Min</th>
                          <th>Max</th>
                          <th>Avg</th>
                          <th>Humidity</th>
                          <th>Wind</th>
                          <th>Condition</th>
                        </tr>
                      </thead>
                      <tbody>
                        {record.weather_data.map((day) => (
                          <tr key={day.date} className="border-t border-border/50">
                            <td className="py-2">{day.date}</td>
                            <td>{day.temp_min_c}°</td>
                            <td>{day.temp_max_c}°</td>
                            <td>{day.temp_avg_c}°</td>
                            <td>{day.humidity_avg_pct}%</td>
                            <td>{day.wind_avg_ms} m/s</td>
                            <td className="capitalize">{day.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-muted-foreground">
                    No forecast days fall inside this range (only the next 5 days are available).
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/50 pt-4">
                  <span className="text-xs uppercase tracking-wide text-muted-foreground">Export</span>
                  {FORMATS.map((format) => (
                    <a
                      key={format}
                      href={`/api/public/weather/${record.id}/export?format=${format}`}
                      className="rounded-md border border-input px-3 py-1 text-xs uppercase text-foreground transition-colors hover:bg-accent"
                    >
                      {format}
                    </a>
                  ))}
                </div>

                {detail && (
                  <div className="mt-4 rounded-xl border border-border/60 bg-background/60 p-4">
                    {detail.loading && (
                      <p className="text-sm text-muted-foreground">Loading related content…</p>
                    )}
                    {!detail.loading && (
                      <>
                        {detail.message && (
                          <p className="text-sm text-muted-foreground">{detail.message}</p>
                        )}
                        {detail.videos.length > 0 && (
                          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {detail.videos.map((video) => (
                              <li key={video.video_id}>
                                <a
                                  href={video.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="block rounded-lg border border-border/60 p-2 transition-colors hover:bg-accent"
                                >
                                  {video.thumbnail && (
                                    <img
                                      src={video.thumbnail}
                                      alt={video.title}
                                      className="mb-2 w-full rounded"
                                      loading="lazy"
                                    />
                                  )}
                                  <p className="text-sm font-medium text-foreground">{video.title}</p>
                                  <p className="text-xs text-muted-foreground">{video.channel}</p>
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                        {detail.map && (
                          <a
                            href={detail.map.maps_url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-3 inline-flex items-center gap-2 text-sm text-primary hover:underline"
                          >
                            <MapPin className="h-4 w-4" aria-hidden />
                            Open {record.resolved_name} in Google Maps
                          </a>
                        )}
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
