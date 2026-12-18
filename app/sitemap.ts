import type { MetadataRoute } from "next";
import { allTools, categories, categoryHasTools, toolHref } from "@/registry";
import { absoluteUrl } from "@/lib/site";

/** List canonical landing pages with live tools. */
export default function sitemap(): MetadataRoute.Sitemap {
  const categoryPaths = Object.values(categories)
    .filter(({ id }) => categoryHasTools(id))
    .map(({ id }) => `/tools/${id}`);

  return ["/", "/tools", ...categoryPaths, ...allTools.map(toolHref)].map((path) => ({
    url: absoluteUrl(path),
  }));
}
