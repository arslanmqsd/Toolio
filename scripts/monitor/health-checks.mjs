import assert from "node:assert/strict";
import { test } from "node:test";
import { checkAccountRoutes, checkAccountSession, checkSupabase, supabaseConfig } from "./health.mjs";

const origin = new URL("https://monitor.example");
const config = { origin, key: "sb_publishable_test" };
const credentials = { email: "monitor@example.test", password: "synthetic-password" };
const silent = () => {};
const json = (body, status = 200) => Response.json(body, { status });

test("Supabase requires a version and an actual PostgreSQL grant denial", async (t) => {
  const data = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.headers.apikey, config.key);
    assert.equal(url.origin, origin.origin);
    return url.pathname === "/auth/v1/health" ? json({ version: "test-version" }) : json({ code: "42501" }, 401);
  });
  await checkSupabase(config, silent);
  assert.equal(data.mock.callCount(), 2);
});

test("Supabase rejects a generic gateway 401 and unexpected anonymous access", async (t) => {
  const data = t.mock.method(globalThis, "fetch");
  for (const [response, expected] of [
    [() => json({ message: "Invalid API key" }, 401), /did not return PostgreSQL permission denial/],
    [() => json([]), /expected a denied anonymous query/],
  ]) {
    data.mock.mockImplementation(async (url) =>
      url.pathname === "/auth/v1/health" ? json({ version: "test-version" }) : response());
    await assert.rejects(checkSupabase(config, silent), expected);
  }
});

test("account routes require same-origin redirects and a non-cacheable dashboard", async (t) => {
  let location = "/";
  let cacheControl = "private, no-store";
  t.mock.method(globalThis, "fetch", async ({ pathname }) => {
    if (pathname === "/dashboard") return new Response(null, { status: 307, headers: { location, "cache-control": cacheControl } });
    if (pathname === "/auth/callback") return Response.redirect(new URL("/auth/error", origin), 307);
    return new Response("Account service temporarily unavailable");
  });
  await checkAccountRoutes(origin, silent);
  cacheControl = "public, max-age=60";
  await assert.rejects(checkAccountRoutes(origin, silent), /cacheable response/);
  location = "https://elsewhere.example/";
  await assert.rejects(checkAccountRoutes(origin, silent), /did not redirect/);
});

test("signed-in account checks its own favorite and ends the session on success or failure", async (t) => {
  let rows = [{ tool_id: "json-formatter" }];
  const calls = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url.origin, origin.origin);
    assert.equal(init.redirect, "manual");
    assert.equal(init.headers.apikey, config.key);
    if (url.pathname === "/auth/v1/token") {
      assert.equal(url.searchParams.get("grant_type"), "password");
      assert.deepEqual(JSON.parse(init.body), credentials);
      return json({ access_token: "synthetic-token", user: { id: "monitor-id" } });
    }
    assert.equal(init.headers.authorization, "Bearer synthetic-token");
    if (url.pathname === "/rest/v1/favorites") {
      assert.equal(url.searchParams.get("user_id"), "eq.monitor-id");
      assert.equal(url.searchParams.get("tool_id"), "eq.json-formatter");
      return json(rows);
    }
    assert.equal(url.pathname, "/auth/v1/logout");
    assert.equal(url.searchParams.get("scope"), "local");
    return new Response(null, { status: 204 });
  });

  await assert.rejects(checkAccountSession(config, {}, silent), /unconfigured/);
  assert.equal(calls.mock.callCount(), 0);
  await checkAccountSession(config, credentials, silent);
  rows = [];
  await assert.rejects(checkAccountSession(config, credentials, silent), /could not read its saved/);
  assert.deepEqual(calls.mock.calls.map(({ arguments: [url, init] }) =>
    [url.pathname, init.method ?? "GET"]), [
    ["/auth/v1/token", "POST"], ["/rest/v1/favorites", "GET"], ["/auth/v1/logout", "POST"],
    ["/auth/v1/token", "POST"], ["/rest/v1/favorites", "GET"], ["/auth/v1/logout", "POST"],
  ]);
});

test("monitor uses only a public Supabase key", () => {
  const env = { NEXT_PUBLIC_SUPABASE_URL: origin.href };
  const legacyKey = (role) => "fake." + Buffer.from(JSON.stringify({ role })).toString("base64url") + ".fake";
  assert.equal(supabaseConfig({ ...env, NEXT_PUBLIC_SUPABASE_ANON_KEY: legacyKey("anon") }).key, legacyKey("anon"));
  for (const key of ["sb_secret_test", legacyKey("service_role")]) {
    assert.throws(() => supabaseConfig({ ...env, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key }), /Privileged keys/);
  }
});
