import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CategoryTools from "@/components/catalog/CategoryTools";
import { IconTile } from "@/components/catalog/icons";
import { categories, categoryHasTools, getTool, toolHref, type CategoryId } from "@/registry";
import { pageMetadata } from "@/lib/seo";
import PageTitle from "@/components/ui/PageTitle";

interface CategoryPageProps {
  params: Promise<{ category: string }>;
}

const commonTasks: Partial<Record<CategoryId, readonly { toolId: string; description: string }[]>> = {
  files: [
    { toolId: "ocr-pdf", description: "Make a scan searchable when you can’t select its text." },
    { toolId: "pdf-to-markdown", description: "Turn selectable PDF text into Markdown for notes or docs." },
  ],
  developer: [
    { toolId: "json-formatter", description: "Format a compact API response and find invalid JSON." },
  ],
  data: [
    { toolId: "csv-cleaner", description: "Trim fields and remove blank rows before importing a CSV." },
  ],
};

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(categories).map((category) => ({ category }));
}

function getCategory(id: string) {
  return Object.hasOwn(categories, id) ? categories[id as CategoryId] : undefined;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const category = getCategory((await params).category);
  if (!category) return {};

  const metadata = pageMetadata(`${category.label} tools`, category.description, `/tools/${category.id}`);
  if (!categoryHasTools(category.id)) metadata.robots = { index: false };
  return metadata;
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const category = getCategory((await params).category);
  if (!category) notFound();

  const taskLinks = (commonTasks[category.id] ?? []).flatMap(({ toolId, description }) => {
    const tool = getTool(category.id, toolId);
    return tool ? [{ tool, description }] : [];
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex items-center gap-4">
        <IconTile category={category.id} />
        <div>
          <PageTitle>{category.label}</PageTitle>
          <p className="mt-1 text-[color:var(--text-muted)]">{category.description}</p>
        </div>
      </div>
      {taskLinks.length > 0 && (
        <nav aria-labelledby="common-tasks-title" className="mt-8 max-w-3xl">
          <h2 id="common-tasks-title" className="mb-2 text-lg font-semibold">Common tasks</h2>
          <ul className="divide-y divide-[color:var(--border)] border-y border-[color:var(--border)]">
            {taskLinks.map(({ tool, description }) => (
              <li key={tool.id}>
                <Link href={toolHref(tool)} prefetch={false} className="block rounded-sm py-3 text-sm transition-colors hover:bg-[color:var(--surface-raised)]">
                  <span className="font-medium text-[color:var(--accent-text)]">{tool.title}</span>
                  <span className="mt-0.5 block text-[color:var(--text-muted)]">{description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="mt-10">
        <CategoryTools category={category.id} />
      </div>
    </main>
  );
}
