begin;

create role toolio_analytics_writer nologin;
create schema toolio_analytics;
revoke all on schema toolio_analytics from public;
grant usage on schema toolio_analytics to toolio_analytics_writer;

create table toolio_analytics.daily_tool_events (
  day date not null default (pg_catalog.timezone('UTC', current_timestamp)::date),
  tool_id text not null check (tool_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(tool_id) <= 64),
  event text not null check (event in ('start', 'complete', 'download')),
  event_count bigint not null default 1 check (event_count > 0),
  primary key (day, tool_id, event)
);

revoke all on toolio_analytics.daily_tool_events from public;
alter table toolio_analytics.daily_tool_events enable row level security;
grant select, insert (tool_id, event), update (event_count)
  on toolio_analytics.daily_tool_events to toolio_analytics_writer;
create policy analytics_writer on toolio_analytics.daily_tool_events
  for all to toolio_analytics_writer using (true) with check (true);

commit;
