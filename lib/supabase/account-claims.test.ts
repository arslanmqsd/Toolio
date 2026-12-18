import { AuthRetryableFetchError, AuthSessionMissingError, type SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readAccountClaims } from "./account-claims";

type GetClaims = SupabaseClient["auth"]["getClaims"];

function client(getClaims: GetClaims) {
  return { auth: { getClaims } } as SupabaseClient;
}

afterEach(() => vi.useRealTimers());

describe("readAccountClaims", () => {
  it("preserves an ordinary missing-session result", async () => {
    const error = new AuthSessionMissingError();
    const result = await readAccountClaims(async () => client(async () => ({ data: null, error })));
    expect(result).toEqual({ data: null, error });
  });

  it("reports a retryable auth outage as unavailable", async () => {
    const error = new AuthRetryableFetchError("Service unavailable", 503);
    await expect(readAccountClaims(() => client(async () => ({ data: null, error })))).resolves.toBeNull();
  });

  it("stops waiting and aborts the fetch signal when auth hangs", async () => {
    vi.useFakeTimers();
    const onAbort = vi.fn();
    const result = readAccountClaims((signal) => {
      signal.addEventListener("abort", onAbort);
      return client(() => new Promise(() => {}));
    });

    await vi.advanceTimersByTimeAsync(3_000);
    await expect(result).resolves.toBeNull();
    expect(onAbort).toHaveBeenCalledOnce();
  });
});
