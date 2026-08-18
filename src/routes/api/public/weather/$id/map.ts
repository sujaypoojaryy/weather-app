import { createFileRoute } from "@tanstack/react-router";
import { errorResponse, json } from "@/lib/http.server";
import { getRecord } from "@/lib/records.server";
import { buildMapLinks } from "@/lib/places.server";

/** Stand-apart feature: map links / embed data for the record's coordinates. */
export const Route = createFileRoute("/api/public/weather/$id/map")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const record = await getRecord(params.id);
          return json({
            location: record.resolved_name,
            ...buildMapLinks(record.resolved_name, record.latitude, record.longitude),
          });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});
