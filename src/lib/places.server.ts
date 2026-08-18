/**
 * Stand-apart integration: YouTube Data API v3 video search for a resolved
 * location, with a Google Maps fallback built from lat/lng when no YouTube key
 * is configured (or the quota/key fails).
 */

export type RelatedVideo = {
  video_id: string;
  title: string;
  channel: string;
  published_at: string;
  thumbnail: string;
  url: string;
};

export type MapLinks = {
  maps_url: string;
  directions_url: string;
  embed_url: string;
  static_preview_url: string;
  latitude: number;
  longitude: number;
};

export function buildMapLinks(name: string, latitude: number, longitude: number): MapLinks {
  const query = encodeURIComponent(`${latitude},${longitude}`);
  return {
    maps_url: `https://www.google.com/maps/search/?api=1&query=${query}`,
    directions_url: `https://www.google.com/maps/dir/?api=1&destination=${query}`,
    embed_url: `https://maps.google.com/maps?q=${query}&z=11&output=embed`,
    static_preview_url: `https://www.openstreetmap.org/export/embed.html?bbox=${longitude - 0.3}%2C${
      latitude - 0.2
    }%2C${longitude + 0.3}%2C${latitude + 0.2}&marker=${latitude}%2C${longitude}`,
    latitude,
    longitude,
  };
}

export async function searchLocationVideos(
  locationName: string,
): Promise<{ videos: RelatedVideo[]; source: "youtube" | "unavailable"; message: string | null }> {
  const key = process.env["YOUTUBE_API_KEY"];
  if (!key) {
    return {
      videos: [],
      source: "unavailable",
      message: "YouTube API key is not configured - showing the map link instead.",
    };
  }

  const url =
    `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=6` +
    `&q=${encodeURIComponent(`${locationName} travel weather`)}&key=${key}`;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) {
      return {
        videos: [],
        source: "unavailable",
        message: "YouTube search is unavailable right now - showing the map link instead.",
      };
    }
    const payload = (await response.json()) as {
      items?: {
        id: { videoId: string };
        snippet: {
          title: string;
          channelTitle: string;
          publishedAt: string;
          thumbnails: { medium?: { url: string }; default?: { url: string } };
        };
      }[];
    };

    const videos = (payload.items ?? [])
      .filter((item) => item.id?.videoId)
      .map((item) => ({
        video_id: item.id.videoId,
        title: item.snippet.title,
        channel: item.snippet.channelTitle,
        published_at: item.snippet.publishedAt,
        thumbnail: item.snippet.thumbnails?.medium?.url ?? item.snippet.thumbnails?.default?.url ?? "",
        url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
      }));

    return { videos, source: "youtube", message: null };
  } catch {
    return {
      videos: [],
      source: "unavailable",
      message: "Could not reach YouTube - showing the map link instead.",
    };
  }
}
