import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { errorResponse, json, readJsonBody } from "@/lib/http.server";
import { createRecord, listRecords } from "@/lib/records.server";

const bodySchema = z.object({
  location: z.string().min(1).max(120),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  notes: z.string().max(500).nullable().default(null),
});

/** GET /api/public/weather (list all) and POST /api/public/weather (create). */
export const Route = createFileRoute("/api/public/weather/")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const records = await listRecords();
          return json({ count: records.length, records });
        } catch (error) {
          return errorResponse(error);
        }
      },
      POST: async ({ request }) => {
        try {
          const body = bodySchema.parse(await readJsonBody(request));
          return json({ record: await createRecord(body) }, 201);
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});
