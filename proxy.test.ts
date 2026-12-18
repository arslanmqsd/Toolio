import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import { config } from "./proxy";

function matches(path: string) {
  return unstable_doesMiddlewareMatch({
    config,
    url: new URL(path, "https://toolio.example").href,
    headers: { cookie: "sb-test-auth-token=existing-session" },
  });
}

describe("account proxy routing", () => {
  it.each([
    "/", "/tools", "/tools/developer", "/tools/developer/json-formatter",
    "/tools/data/csv-cleaner", "/tools/files/pdf-compressor",
    "/auth/callback", "/auth/unavailable", "/robots.txt", "/sitemap.xml",
  ])("keeps %s outside auth proxy even with a session cookie", (path) => {
    expect(matches(path)).toBe(false);
  });

  it.each(["/dashboard", "/dashboard/settings"])("keeps %s in auth proxy", (path) => {
    expect(matches(path)).toBe(true);
  });
});
