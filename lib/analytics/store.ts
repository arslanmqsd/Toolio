import postgres, { type Sql } from "postgres";
import type { ToolEvent } from "./tool-events";

export function toolAnalyticsMode() {
  // Previews exercise the request validation without recording test traffic.
  if (process.env.VERCEL_ENV === "preview") return "preview";
  return process.env.TOOLIO_ANALYTICS_DATABASE_URL ? "store" : "off";
}

let sql: Sql | undefined;

export async function incrementToolEvent({ toolId, event }: ToolEvent) {
  const url = process.env.TOOLIO_ANALYTICS_DATABASE_URL;
  if (!url) throw new Error("Tool analytics database is unconfigured.");

  const ca = process.env.TOOLIO_ANALYTICS_DATABASE_CA;
  sql ??= postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 2,
    idle_timeout: 5,
    ...(ca ? { ssl: { ca, rejectUnauthorized: true } } : {}),
  });
  await sql`
    insert into toolio_analytics.daily_tool_events (tool_id, event)
    values (${toolId}, ${event})
    on conflict (day, tool_id, event)
    do update set event_count = daily_tool_events.event_count + 1
  `;
}
