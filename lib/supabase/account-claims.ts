import { isAuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";

const ACCOUNT_AUTH_TIMEOUT_MS = 3_000;

/** Verify claims within a single deadline, including any retries by Supabase Auth. */
export async function readAccountClaims(createClient: (signal: AbortSignal) => SupabaseClient) {
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    timeout = setTimeout(() => {
      resolve(null);
      controller.abort();
    }, ACCOUNT_AUTH_TIMEOUT_MS);
  });

  try {
    const result = await Promise.race([createClient(controller.signal).auth.getClaims(), deadline]);
    return result && !isAuthRetryableFetchError(result.error) ? result : null;
  } finally {
    clearTimeout(timeout);
  }
}
