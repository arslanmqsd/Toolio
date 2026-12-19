import { incrementToolEvent, toolAnalyticsMode } from "@/lib/analytics/store";
import { parseToolEvent, TOOL_EVENT_MAX_BYTES } from "@/lib/analytics/tool-events";

export const maxDuration = 5;

async function readEvent(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;

  const bytes = new Uint8Array(TOOL_EVENT_MAX_BYTES);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > bytes.length) {
        void reader.cancel().catch(() => {});
        return null;
      }
      bytes.set(value, size);
      size += value.length;
    }
    return parseToolEvent(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size))));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  // Browsers compute Fetch Metadata before deployment proxies rewrite the request URL.
  const fetchSite = request.headers.get("sec-fetch-site");
  const sameOrigin = fetchSite
    ? fetchSite === "same-origin"
    : request.headers.get("origin") === new URL(request.url).origin;
  if (!sameOrigin) {
    return new Response(null, { status: 403 });
  }
  if (request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1") {
    return new Response(null, { status: 204 });
  }
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") {
    return new Response(null, { status: 415 });
  }

  const event = await readEvent(request);
  if (!event) return new Response(null, { status: 400 });

  const mode = toolAnalyticsMode();
  if (mode === "off") return new Response(null, { status: 503 });
  if (mode === "preview") return new Response(null, { status: 202 });

  try {
    await incrementToolEvent(event);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
