const REQUEST_TIMEOUT_MS = 10_000;
const CANARY_TOOL = "json-formatter";

export function readOrigin(value, name) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(name + " must be an absolute URL.");
  }
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
      url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error(name + " must be an HTTPS origin or a loopback HTTP origin.");
  }
  return url;
}

export function supabaseConfig(env) {
  const origin = readOrigin(env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL");
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (key?.startsWith("sb_publishable_")) return { origin, key };
  try {
    const parts = key?.split(".");
    if (parts?.length === 3 && JSON.parse(Buffer.from(parts[1], "base64url").toString()).role === "anon") {
      return { origin, key };
    }
  } catch {
    // Fall through to the same redacted configuration error.
  }
  throw new Error("Configure a Supabase publishable or legacy anon key. Privileged keys are unsupported.");
}

async function request(origin, path, label, init = {}) {
  try {
    return await fetch(new URL(path, origin), {
      ...init,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new Error(label + " did not respond within the request budget.");
  }
}

async function readJson(response, label) {
  try {
    return await response.json();
  } catch {
    throw new Error(label + " did not return readable JSON.");
  }
}

export async function checkSupabase({ origin, key }, report = console.log) {
  const headers = { apikey: key };
  const results = await Promise.allSettled([
    (async () => {
      const label = "Supabase Auth health";
      const response = await request(origin, "/auth/v1/health", label, { headers });
      if (response.status !== 200) throw new Error(label + " returned HTTP " + response.status + ".");
      const health = await readJson(response, label);
      if (typeof health?.version !== "string" || !health.version) {
        throw new Error(label + " did not return an Auth version.");
      }
      report("Supabase Auth health passed.");
    })(),
    (async () => {
      // This read returns no account rows. SQLSTATE 42501 confirms PostgREST reached PostgreSQL
      // and the anonymous role was denied by the account-table grants.
      const label = "Supabase Data API/PostgreSQL probe";
      const path = "/rest/v1/favorites?select=tool_id&limit=0";
      const response = await request(origin, path, label, { headers });
      if (response.status !== 401 && response.status !== 403) {
        throw new Error(label + " returned HTTP " + response.status + ", expected a denied anonymous query.");
      }
      const body = await readJson(response, label);
      if (body?.code !== "42501") throw new Error(label + " did not return PostgreSQL permission denial.");
      report("Supabase Data API reached PostgreSQL and denied anonymous access.");
    })(),
  ]);

  const failures = results.filter((result) => result.status === "rejected").map((result) => result.reason.message);
  if (failures.length) throw new Error(failures.join(" "));
}

export async function checkAccountRoutes(site, report = console.log) {
  for (const [path, expected] of [["/dashboard", "/"], ["/auth/callback", "/auth/error"]]) {
    const label = "Account route " + path;
    const response = await request(site, path, label);
    const location = response.headers.get("location");
    const target = location && new URL(location, site);
    if (response.status !== 307 || target?.href !== new URL(expected, site).href) {
      throw new Error(label + " did not redirect to " + expected + " (HTTP " + response.status + ").");
    }
    if (path === "/dashboard" && !/\bno-store\b/i.test(response.headers.get("cache-control") ?? "")) {
      throw new Error(label + " returned a cacheable response.");
    }
  }
  const recovery = await request(site, "/auth/unavailable", "Account recovery page");
  if (recovery.status !== 200 || !(await recovery.text()).includes("Account service temporarily unavailable")) {
    throw new Error("Account recovery page did not return the expected content.");
  }
  report("Guest dashboard, auth callback, and account recovery routes passed.");
}

export async function checkAccountSession({ origin, key }, { email, password }, report = console.log) {
  if (!email || !password) {
    throw new Error("Signed-in account check is unconfigured. Set TOOLIO_MONITOR_EMAIL and TOOLIO_MONITOR_PASSWORD.");
  }
  const login = await request(origin, "/auth/v1/token?grant_type=password", "Monitor account sign-in", {
    method: "POST",
    headers: { apikey: key, "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (login.status !== 200) throw new Error("Monitor account sign-in returned HTTP " + login.status + ".");
  const session = await readJson(login, "Monitor account sign-in");
  if (typeof session?.access_token !== "string" || !session.access_token ||
      typeof session.user?.id !== "string" || !session.user.id) {
    throw new Error("Monitor account sign-in did not return an authenticated session.");
  }
  const headers = { apikey: key, authorization: "Bearer " + session.access_token };
  try {
    const path = "/rest/v1/favorites?" + new URLSearchParams({
      select: "tool_id",
      user_id: "eq." + session.user.id,
      tool_id: "eq." + CANARY_TOOL,
      limit: "1",
    });
    const response = await request(origin, path, "Monitor account sync read", { headers });
    if (response.status !== 200) throw new Error("Monitor account sync read returned HTTP " + response.status + ".");
    const rows = await readJson(response, "Monitor account sync read");
    if (!Array.isArray(rows) || rows.length !== 1 || rows[0]?.tool_id !== CANARY_TOOL) {
      throw new Error("Monitor account could not read its saved JSON Formatter favorite.");
    }
    report("Monitor account signed in and read its saved favorite.");
  } finally {
    try {
      const response = await request(origin, "/auth/v1/logout?scope=local", "Monitor account sign-out", {
        method: "POST", headers,
      });
      if (!response.ok) report("Warning: monitor account sign-out returned HTTP " + response.status + ".");
    } catch {
      report("Warning: monitor account sign-out timed out.");
    }
  }
}
