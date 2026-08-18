import { createFileRoute } from "@tanstack/react-router";
import { errorResponse } from "@/lib/http.server";
import { getRecord, listRecords } from "@/lib/records.server";
import {
  EXPORT_FORMATS,
  contentTypeFor,
  exportFilename,
  renderExport,
  type ExportFormat,
} from "@/lib/export.server";
import { ApiError } from "@/lib/weather.server";

/**
 * GET /api/public/weather/{id}/export?format=csv|json|xml|pdf|md
 * Use the literal id "all" to export every stored record in one file.
 */
export const Route = createFileRoute("/api/public/weather/$id/export")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        try {
          const format = (new URL(request.url).searchParams.get("format") ?? "json").toLowerCase();
          if (!EXPORT_FORMATS.includes(format as ExportFormat)) {
            throw new ApiError(`Unsupported format. Use one of: ${EXPORT_FORMATS.join(", ")}.`, 400);
          }
          const records =
            params.id === "all" ? await listRecords() : [await getRecord(params.id)];
          const body = renderExport(records, format as ExportFormat);

          return new Response(body as BodyInit, {
            status: 200,
            headers: {
              "Content-Type": contentTypeFor(format as ExportFormat),
              "Content-Disposition": `attachment; filename="${exportFilename(
                format as ExportFormat,
                params.id === "all" ? undefined : params.id,
              )}"`,
              "Cache-Control": "no-store",
            },
          });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});
