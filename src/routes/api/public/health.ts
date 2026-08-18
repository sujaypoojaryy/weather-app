import { createFileRoute } from "@tanstack/react-router";
import { json } from "@/lib/http.server";

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () =>
        json({
          status: "ok",
          service: "weather-app-api",
          weather_provider_configured: Boolean(process.env["OPENWEATHER_API_KEY"]),
          youtube_configured: Boolean(process.env["YOUTUBE_API_KEY"]),
          timestamp: new Date().toISOString(),
        }),
    },
  },
});
