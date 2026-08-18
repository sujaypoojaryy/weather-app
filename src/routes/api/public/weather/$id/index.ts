import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { errorResponse, json, readJsonBody } from "@/lib/http.server";
import { deleteRecord, getRecord, updateRecord } from "@/lib/records.server";

const bodySchema = z.object({
  location: z.string().min(1).max(120),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  notes: z.string().max(500).nullable().default(null),
});

/** GET / PUT / DELETE a single stored record. */
export const Route = createFileRoute("/api/public/weather/$id/")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          return json({ record: await getRecord(params.id) });
        } catch (error) {
          return errorResponse(error);
        }
      },
      PUT: async ({ params, request }) => {
        try {
          const body = bodySchema.parse(await readJsonBody(request));
          return json({ record: await updateRecord(params.id, body) });
        } catch (error) {
          return errorResponse(error);
        }
      },
      PATCH: async ({ params, request }) => {
        try {
          const existing = await getRecord(params.id);
          const patch = bodySchema.partial().parse(await readJsonBody(request));
          const merged = bodySchema.parse({
            location: patch.location ?? existing.location_query,
            start_date: patch.start_date ?? existing.start_date,
            end_date: patch.end_date ?? existing.end_date,
            notes: patch.notes === undefined ? existing.notes : patch.notes,
          });
          return json({ record: await updateRecord(params.id, merged) });
        } catch (error) {
          return errorResponse(error);
        }
      },
      DELETE: async ({ params }) => {
        try {
          return json(await deleteRecord(params.id));
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});
