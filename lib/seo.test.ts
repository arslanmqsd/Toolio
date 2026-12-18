import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { allTools, categories, getToolById, toolHref } from "@/registry";
import { pageMetadata, toolDescription, toolMetadata } from "./seo";
import { absoluteUrl } from "./site";

describe("toolMetadata", () => {
  it("builds title, description, keywords and canonical URL from the registry", () => {
    const tool = getToolById("jwt-decoder")!;
    const metadata = toolMetadata(tool);
    expect(metadata.title).toEqual({ absolute: "JWT Decoder | Toolio" });
    expect(metadata.description).toBe(toolDescription(tool));
    expect(metadata.description).toContain(tool.description);
    expect(metadata.keywords).toEqual(expect.arrayContaining([...tool.keywords, "developer"]));
    const canonical = absoluteUrl("/tools/developer/jwt-decoder");
    expect(metadata.alternates?.canonical).toBe(canonical);
    expect(metadata.openGraph?.url).toBe(canonical);
    expect(metadata.openGraph?.images).toEqual([
      expect.objectContaining({ url: absoluteUrl("/social-card.png"), width: 1200, height: 630 }),
    ]);
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image", images: metadata.openGraph?.images });
  });

  it("does not repeat keywords", () => {
    for (const tool of allTools) {
      const keywords = toolMetadata(tool).keywords as string[];
      expect(new Set(keywords).size).toBe(keywords.length);
    }
  });

  it("keeps every description within what search results show", () => {
    for (const tool of allTools) expect(toolDescription(tool).length, tool.id).toBeLessThanOrEqual(160);
  });
});

describe("public landing pages", () => {
  it("sets a matching canonical and social URL for the homepage", () => {
    const metadata = pageMetadata("Free Online Tools", "Toolio homepage", "/");
    expect(metadata.title).toEqual({ absolute: "Free Online Tools | Toolio" });
    expect(metadata.alternates?.canonical).toBe(absoluteUrl("/"));
    expect(metadata.openGraph?.url).toBe(absoluteUrl("/"));
  });

  it("lists each tool and populated category once on the same canonical origin", () => {
    const urls = sitemap().map(({ url }) => url);
    const expected = [
      absoluteUrl("/"),
      absoluteUrl("/tools"),
      ...Object.keys(categories).filter((id) => allTools.some(({ category }) => category === id))
        .map((id) => absoluteUrl(`/tools/${id}`)),
      ...allTools.map((tool) => absoluteUrl(toolHref(tool))),
    ];
    expect(urls).toEqual(expected);
    expect(new Set(urls).size).toBe(urls.length);
    for (const tool of allTools) {
      expect(toolMetadata(tool).alternates?.canonical).toBe(absoluteUrl(toolHref(tool)));
    }
  });

  it("exposes the canonical sitemap and allows crawlers to read auth recovery noindex", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/auth/callback"] },
      sitemap: absoluteUrl("/sitemap.xml"),
    });
  });
});
