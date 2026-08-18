import { createFileRoute } from "@tanstack/react-router";
import { json, errorResponse } from "@/lib/http.server";
import { ApiError, geocode, getCurrentWeather, getDailyForecast } from "@/lib/weather.server";

/** GET /api/public/weather/current?location=London — live lookup, no DB write. */
export const Route = createFileRoute("/api/public/weather/current")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const location = new URL(request.url).searchParams.get("location");
          if (!location) throw new ApiError("Missing required 'location' query parameter.", 400);
          const resolved = await geocode(location);
          const [current, forecast] = await Promise.all([
            getCurrentWeather(resolved),
            getDailyForecast(resolved),
          ]);
          return json({ location: resolved, current, forecast: forecast.slice(0, 5) });
        } catch (error) {
          return errorResponse(error);
        }
      },
    },
  },
});
