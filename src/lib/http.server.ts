import { ZodError } from "zod";
import { ApiError } from "./weather.server";

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

/** Never leaks a stack trace: everything becomes a clean JSON error body. */
export function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return json({ error: error.message, status: error.status }, error.status);
  }
  if (error instanceof ZodError) {
    return json(
      {
        error: "Invalid request body.",
        status: 422,
        details: error.issues.map((issue) => ({
          field: issue.path.join(".") || "(root)",
          message: issue.message,
        })),
      },
      422,
    );
  }
  console.error("Unhandled API error:", error);
  return json({ error: "Unexpected server error.", status: 500 }, 500);
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("Request body must be valid JSON.", 400);
  }
}
