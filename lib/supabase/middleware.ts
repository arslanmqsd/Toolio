import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseEnv, supabaseEnv } from "./env";
import { readAccountClaims } from "./account-claims";

/**
 * Refreshes the Supabase session on dashboard requests and writes the renewed auth cookies to both the
 * request (for Server Components rendering it) and the response (for the browser).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Nothing to refresh without Supabase configured, or for visitors who never signed in.
  const hasAuthCookie = request.cookies.getAll().some(({ name }) => name.startsWith("sb-"));
  if (!hasSupabaseEnv || !hasAuthCookie) return response;

  const { url, key } = supabaseEnv();
  const claims = await readAccountClaims((signal) => createServerClient(url, key, {
    global: { fetch: (input, init) => fetch(input, { ...init, signal }) },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        if (signal.aborted) return;
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // Keeps CDNs from caching a response that carries one user's session cookies.
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  }));

  if (!claims) {
    const unavailable = NextResponse.redirect(new URL("/auth/unavailable", request.url));
    unavailable.headers.set("Cache-Control", "private, no-store");
    return unavailable;
  }

  return response;
}
