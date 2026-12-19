import Link from "next/link";
import CategoryDot from "@/components/catalog/CategoryDot";
import HomeSearch from "@/components/home/HomeSearch";
import CategoryTools from "@/components/catalog/CategoryTools";
import { IconTile } from "@/components/catalog/icons";
import { categories } from "@/registry";
import PageTitle from "@/components/ui/PageTitle";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata(
  "All tools",
  "Browse free browser tools for files, text, data, development, and calculations. Find a tool and start using it without an account.",
  "/tools",
);

export default function AllToolsPage() {
  const toolCategories = Object.values(categories);
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <PageTitle>All tools</PageTitle>
      <div className="mt-6 max-w-xl">
        <HomeSearch showExamples={false} />
      </div>
      <nav aria-label="Jump to a tool category" className="mt-4">
        <ul className="flex flex-wrap gap-2">
          {toolCategories.map(({ id, label }) => (
            <li key={id}>
              <a
                href={`#category-${id}`}
                className="touch-target inline-flex items-center gap-2 rounded-md border border-[color:var(--border)] px-3 py-2 text-sm hover:border-[color:var(--accent)] hover:underline"
              >
                <CategoryDot category={id} />
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-10 space-y-14">
        {toolCategories.map((category) => (
          <section
            key={category.id}
            id={`category-${category.id}`}
            aria-labelledby={`cat-${category.id}`}
            tabIndex={-1}
            className="scroll-mt-24"
          >
            <Link href={`/tools/${category.id}`} className="mb-5 flex items-center gap-3 hover:underline">
              <IconTile category={category.id} size="sm" />
              <h2 id={`cat-${category.id}`} className="text-xl font-semibold">
                {category.label}
              </h2>
            </Link>
            <CategoryTools category={category.id} />
          </section>
        ))}
      </div>
    </main>
  );
}
