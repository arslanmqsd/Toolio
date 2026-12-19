# Tool usage analytics

Each tool visit can send one start, one successful completion, and one download. For most tools, starting means editing an input, adding a file, or using a processing control. Completion requires the current successful result. A valid result with zero matches can count. Opening a tool and seeing its initial example do not count.

JSON Formatter, CSV Cleaner, and Word Counter start on nonempty input other than their built-in samples. OCR PDF starts when the visitor selects **Make searchable** and completes when it creates a searchable PDF. For HTML to PDF, successful completion means the browser print dialog was invoked. A download means Toolio started the browser download. The static OCR practice PDF is separate from tool output downloads.

Requests carry a registered tool ID and an event name. Browser privacy signals suppress tracking. Postgres retains daily UTC totals without visitor identifiers, filenames, file contents, pasted inputs, or per-event rows.

## Production activation

1. Apply the analytics migration using the project's established Supabase migration workflow.
2. Create a dedicated Postgres login, grant it membership in `toolio_analytics_writer`, and set a short statement timeout on that login. Set its password through your database admin session. Use its TLS-enabled Supabase transaction pooler connection string with `sslmode=verify-full` as the production-only Vercel secret `TOOLIO_ANALYTICS_DATABASE_URL`. Set `TOOLIO_ANALYTICS_DATABASE_CA` to the PEM certificate downloaded from the Supabase Dashboard’s Database Settings. [Supabase connection options](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. Redeploy production after adding the variable. Preview deployments validate accepted events without incrementing production totals. Production pages without the variable keep event collection disabled.

Read totals in the Supabase SQL Editor using an administrative account.

```sql
select day, tool_id, event, event_count
from toolio_analytics.daily_tool_events
where day >= current_date - 14
order by day desc, tool_id, event;
```

These are aggregate tool visits, so totals can include repeat visitors and automated traffic. Use the collection dates when comparing tools. Earlier production data has starts and completions only for JSON Formatter, CSV Cleaner, Word Counter, and OCR PDF. Downloads were already available across the catalog.
