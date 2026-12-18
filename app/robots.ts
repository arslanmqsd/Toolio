import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/** Served at /robots.txt; points crawlers at the sitemap. */
export default function robots(): MetadataRoute.Robots {
  return {
    // Crawlers can read the noindex metadata on the public auth error and recovery pages.
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/auth/callback"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
