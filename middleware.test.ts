import { getMiddlewareMatchers } from "next/dist/build/analysis/get-page-static-info";
import { getMiddlewareRouteMatcher } from "next/dist/shared/lib/router/utils/middleware-route-matcher";
import { WebNextRequest } from "next/dist/server/base-http/web";
import { NextRequestHint } from "next/dist/server/web/adapter";
import { describe, expect, it } from "vitest";
import { config } from "./middleware";

const matchesMiddleware = getMiddlewareRouteMatcher(getMiddlewareMatchers(config.matcher, {}));

function matches(path: string) {
  const request = new WebNextRequest(new NextRequestHint({
    input: new URL(path, "https://toolio.example").href,
    page: "/middleware",
    init: { headers: { cookie: "sb-test-auth-token=existing-session" } },
  }));
  return matchesMiddleware(path, request, {});
}

describe("account middleware routing", () => {
  it.each([
    "/", "/tools", "/tools/developer", "/tools/developer/json-formatter",
    "/tools/data/csv-cleaner", "/tools/files/pdf-compressor",
    "/auth/callback", "/auth/unavailable", "/robots.txt", "/sitemap.xml",
  ])("keeps %s outside auth middleware even with a session cookie", (path) => {
    expect(matches(path)).toBe(false);
  });

  it.each(["/dashboard", "/dashboard/settings"])("keeps %s in auth middleware", (path) => {
    expect(matches(path)).toBe(true);
  });
});
