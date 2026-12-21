"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

export function filterPageView(event: BeforeSendEvent): BeforeSendEvent | null {
  const privacy = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (event.type !== "pageview" || privacy.globalPrivacyControl || privacy.doNotTrack === "1") {
    return null;
  }

  const url = new URL(event.url);
  const { pathname } = url;
  if (pathname !== "/" && pathname !== "/tools" && !pathname.startsWith("/tools/")) {
    return null;
  }

  // Share the page path, not values embedded in links or tool state.
  url.search = "";
  url.hash = "";
  return { ...event, url: url.href };
}

export default function SiteAnalytics() {
  return <Analytics beforeSend={filterPageView} />;
}
