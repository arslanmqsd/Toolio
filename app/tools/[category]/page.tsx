import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CategoryTools from "@/components/catalog/CategoryTools";
import { IconTile } from "@/components/catalog/icons";
import { categories, categoryHasTools, type CategoryId } from "@/registry";
import { pageMetadata } from "@/lib/seo";
import PageTitle from "@/components/ui/PageTitle";

interface CategoryPageProps {
  params: Promise<{ category: string }>;
}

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

  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex items-center gap-4">
        <IconTile category={category.id} />
        <div>
          <PageTitle>{category.label}</PageTitle>
          <p className="mt-1 text-[color:var(--text-muted)]">{category.description}</p>
        </div>
      </div>
      <div className="mt-10">
        <CategoryTools category={category.id} />
      </div>
    </main>
  );
}
