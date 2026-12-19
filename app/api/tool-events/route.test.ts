import { beforeEach, describe, expect, it, vi } from "vitest";
import { incrementToolEvent, toolAnalyticsMode } from "@/lib/analytics/store";
import { POST } from "./route";

vi.mock("@/lib/analytics/store", () => ({
  incrementToolEvent: vi.fn(),
  toolAnalyticsMode: vi.fn(),
}));

const origin = "https://toolio.example";
const valid = { toolId: "json-formatter", event: "start" };

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(new Request(origin + "/api/tool-events", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { origin, "content-type": "application/json", ...headers },
  }));
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(toolAnalyticsMode).mockReturnValue("store");
});

describe("tool event collection", () => {
  it("stores only the registered tool and allowed event", async () => {
    expect((await post(valid)).status).toBe(204);
    expect(incrementToolEvent).toHaveBeenCalledExactlyOnceWith(valid);
  });

  it.each([
    { ...valid, filename: "private.pdf" },
    { ...valid, input: "private text" },
    { ...valid, event: "private text" },
    { ...valid, toolId: "private.pdf" },
    { toolId: "pdf-merger", event: "complete" },
    { ...valid, input: "x".repeat(200) },
  ])("rejects unauthorized fields, tools, events and large bodies without writing", async (body) => {
    expect((await post(body)).status).toBe(400);
    expect(incrementToolEvent).not.toHaveBeenCalled();
  });

  it("accepts download events for other registered tools", async () => {
    const download = { toolId: "pdf-merger", event: "download" };
    expect((await post(download)).status).toBe(204);
    expect(incrementToolEvent).toHaveBeenCalledExactlyOnceWith(download);
  });

  it("accepts browser same-origin metadata when a platform proxy rewrites the URL", async () => {
    const publicOrigin = "https://toolio-preview.example";
    expect((await post(valid, { origin: publicOrigin, "sec-fetch-site": "same-origin" })).status).toBe(204);
    expect((await post(valid, { origin, "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect(incrementToolEvent).toHaveBeenCalledExactlyOnceWith(valid);
  });

  it("honours browser privacy signals and rejects cross-site submissions", async () => {
    expect((await post(valid, { "sec-gpc": "1" })).status).toBe(204);
    expect((await post(valid, { dnt: "1" })).status).toBe(204);
    expect((await post(valid, { origin: "https://other.example" })).status).toBe(403);
    expect(incrementToolEvent).not.toHaveBeenCalled();
  });

  it("validates previews without persisting events and returns an error when storage is unavailable", async () => {
    vi.mocked(toolAnalyticsMode).mockReturnValue("preview");
    expect((await post(valid)).status).toBe(202);
    vi.mocked(toolAnalyticsMode).mockReturnValue("off");
    expect((await post(valid)).status).toBe(503);
    expect(incrementToolEvent).not.toHaveBeenCalled();
    vi.mocked(toolAnalyticsMode).mockReturnValue("store");
    vi.mocked(incrementToolEvent).mockRejectedValueOnce(new Error("Database unavailable"));
    expect((await post(valid)).status).toBe(503);
  });
});
