import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RecordToolVisit from "@/components/tool-shell/RecordToolVisit";
import RelatedPdfTools from "@/components/tool-shell/RelatedPdfTools";
import ToolComponent from "@/components/tool-shell/ToolComponent";
import ToolExample from "@/components/tool-shell/ToolExample";
import ToolShell from "@/components/tool-shell/ToolShell";
import { toolMetadata } from "@/lib/seo";
import { allTools, categories, getTool } from "@/registry";

interface ToolPageProps {
  params: Promise<{ category: string; tool: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return allTools.map((tool) => ({ category: tool.category, tool: tool.id }));
}

export async function generateMetadata({ params }: ToolPageProps): Promise<Metadata> {
  const { category, tool: toolId } = await params;
  const tool = getTool(category, toolId);
  return tool ? toolMetadata(tool) : {};
}

export default async function ToolPage({ params }: ToolPageProps) {
  const { category, tool: toolId } = await params;
  const tool = getTool(category, toolId);
  if (!tool) notFound();

  return (
    <ToolShell
      toolId={tool.id}
      category={categories[tool.category]}
      title={tool.title}
      description={tool.description}
      afterTool={
        <>
          <RelatedPdfTools toolId={tool.id} />
          <ToolExample toolId={tool.id} />
        </>
      }
    >
      <RecordToolVisit id={tool.id} />
      <ToolComponent id={tool.id} />
    </ToolShell>
  );
}
