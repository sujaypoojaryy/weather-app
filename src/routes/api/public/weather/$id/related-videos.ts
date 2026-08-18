import { createFileRoute } from "@tanstack/react-router";
import { errorResponse, json } from "@/lib/http.server";
import { getRecord } from "@/lib/records.server";
import { buildMapLinks, searchLocationVideos } from "@/lib/places.server";

/** Stand-apart feature: YouTube videos for the resolved location (map fallback). */
export const Route = createFileRoute("/api/public/weather/$id/related-videos")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const record = await getRecord(params.id);
          const result = await searchLocationVideos(record.resolved_name);
          return json({
            location: record.resolved_name,
            ...result,
            fallback_map:
              result.source === "youtube"
                ? null
                : buildMapLinks(record.resolved_name, record.latitude, record.longitude),
          });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});
