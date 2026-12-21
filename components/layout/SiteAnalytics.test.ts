import { afterEach, describe, expect, it, vi } from "vitest";
import { filterPageView } from "./SiteAnalytics";

const toolUrl = "https://toolio.example/tools/data/csv-cleaner";

afterEach(() => vi.unstubAllGlobals());

describe("Vercel page views", () => {
  it("removes query values and fragments from public tool URLs", () => {
    vi.stubGlobal("navigator", {});
    const event = { type: "pageview", url: toolUrl + "?example=value#result" } as const;
    expect(filterPageView(event)).toEqual({ ...event, url: toolUrl });
  });

  it("does not report account routes or custom events", () => {
    vi.stubGlobal("navigator", {});
    expect(filterPageView({ type: "pageview", url: "https://toolio.example/dashboard" })).toBeNull();
    expect(filterPageView({ type: "event", url: toolUrl })).toBeNull();
  });

  it.each([{ globalPrivacyControl: true }, { doNotTrack: "1" }])(
    "respects browser privacy preferences (%j)",
    (preferences) => {
      vi.stubGlobal("navigator", preferences);
      expect(filterPageView({ type: "pageview", url: toolUrl })).toBeNull();
    },
  );
});
