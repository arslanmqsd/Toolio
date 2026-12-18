import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "./env";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers. Create one per request;
 * never share it between requests, since it carries that request's session.
 */
export async function createClient(signal?: AbortSignal) {
  const { url, key } = supabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    global: signal ? { fetch: (input, init) => fetch(input, { ...init, signal }) } : undefined,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components can't set cookies. Safe to ignore: the dashboard proxy refreshes the session.
        }
      },
    },
  });
}
