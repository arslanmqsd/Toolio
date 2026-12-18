# Toolio health and recovery

The [Toolio health workflow](https://github.com/arslanmqsd/Toolio/actions/workflows/toolio-health.yml) runs hourly on the default branch and supports manual runs. Open the failed job for the specific check. Configure [GitHub Actions failure notifications](https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs) for the account that owns the schedule.

## Setup

1. Set the Actions repository variable `TOOLIO_SUPABASE_PUBLISHABLE_KEY` to the production project's publishable key. A legacy anon key also works.
2. Create a dedicated ordinary Toolio account with email and password. Confirm its email, sign in, and save JSON Formatter as a favorite. Store its credentials as Actions secrets `TOOLIO_MONITOR_EMAIL` and `TOOLIO_MONITOR_PASSWORD`. Keep the account limited to synthetic monitor data.
3. Run **Toolio health** manually and confirm all three jobs pass. Missing credentials cause an explicit failure.

## Respond to a failed check

| Job | What to check and how to recover |
| --- | --- |
| `public-tools` | The monitor loads JSON Formatter and CSV Cleaner in fresh mobile Chromium contexts with browser requests to Supabase blocked. It enters fixtures and compares the rendered output. Reproduce the failing tool in a private window on [Toolio](https://toolio-theta.vercel.app). Check the latest Vercel deployment and its logs for page, JavaScript, or worker errors. Verify a fix on a preview or roll back to the last healthy deployment if the outage followed a release. |
| `supabase` | The Auth probe expects a version. The Data API probe expects PostgreSQL error `42501` on an anonymous zero-row read of favorites. That expected 401/403 confirms PostgreSQL responded and refused anonymous access. Check [Supabase status](https://status.supabase.com/) and [project health](https://supabase.com/dashboard/project/uxnzogywebqmfavevwul). If the project is paused, restore it, then rerun the job. If the project is healthy, check the configured public key and deployed grants. |
| `account` | Guest redirects and the account recovery page are checked on Toolio. The monitor then signs in through Supabase, reads the dedicated account's saved JSON Formatter favorite, and ends its session. If Supabase also failed, restore it first, then rerun both jobs. If Supabase passed, check the failing route in Vercel or check Auth logs, the dedicated credentials, the favorite, and authenticated RLS in Supabase. |

Rerun all three jobs after recovery. The public tools check can pass while Supabase or account features are down.

For a local or preview route-only check, set `TOOLIO_SITE_URL` and run `node scripts/monitor/check.mjs account --routes-only`. This covers the guest redirects and recovery page. Run the full `account` command with the dedicated credentials to verify sign-in and the favorites read.
