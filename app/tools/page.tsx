import Link from "next/link";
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
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <PageTitle>All tools</PageTitle>
      <div className="mt-12 space-y-14">
        {Object.values(categories).map((category) => (
          <section key={category.id} aria-labelledby={`cat-${category.id}`}>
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
