import { checkAccountRoutes, checkAccountSession, checkSupabase, readOrigin, supabaseConfig } from "./health.mjs";

try {
  const [check, ...options] = process.argv.slice(2);
  switch (check) {
    case "public-tools": {
      const site = readOrigin(process.env.TOOLIO_SITE_URL, "TOOLIO_SITE_URL");
      const backend = process.env.NEXT_PUBLIC_SUPABASE_URL
        ? readOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL")
        : undefined;
      const { checkPublicTools } = await import("./public-tools.mjs");
      await checkPublicTools(site, backend, {
        executablePath: process.env.TOOLIO_CHROMIUM_PATH || undefined,
      });
      break;
    }
    case "supabase":
      await checkSupabase(supabaseConfig(process.env));
      break;
    case "account":
      await checkAccountRoutes(readOrigin(process.env.TOOLIO_SITE_URL, "TOOLIO_SITE_URL"));
      if (options.includes("--routes-only")) {
        console.log("Routes-only run. The signed-in account check was skipped.");
      } else {
        await checkAccountSession(supabaseConfig(process.env), {
          email: process.env.TOOLIO_MONITOR_EMAIL,
          password: process.env.TOOLIO_MONITOR_PASSWORD,
        });
      }
      break;
    default:
      throw new Error("Choose public-tools, supabase, or account.");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
