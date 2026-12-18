import type { Metadata } from "next";
import { categories, toolHref, type ToolConfig } from "@/registry";
import { absoluteUrl, SITE_NAME } from "./site";

const SOCIAL_IMAGE = {
  url: absoluteUrl("/social-card.png"),
  width: 1200,
  height: 630,
  alt: "Toolio — Free tools that run in your browser",
};

/** Every tool page says this, so the snippet tells searchers what's different about Toolio. */
const TOOL_DESCRIPTION_SUFFIX = "Free, runs in your browser, no sign-up.";

export function toolDescription(tool: ToolConfig): string {
  return `${tool.description} ${TOOL_DESCRIPTION_SUFFIX}`;
}

/** Keep the canonical URL and social cards in sync for public landing pages. */
export function pageMetadata(title: string, description: string, path: string): Metadata {
  const url = absoluteUrl(path);
  const socialTitle = `${title} | ${SITE_NAME}`;
  return {
    // The root layout's title template adds " | Toolio" to the browser title.
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: socialTitle,
      description,
      url,
      images: [SOCIAL_IMAGE],
    },
    twitter: { card: "summary_large_image", title: socialTitle, description, images: [SOCIAL_IMAGE] },
  };
}

export function toolMetadata(tool: ToolConfig): Metadata {
  return {
    ...pageMetadata(tool.title, toolDescription(tool), toolHref(tool)),
    keywords: [...new Set([...tool.keywords, categories[tool.category].label.toLowerCase(), "online tool"])],
  };
}
