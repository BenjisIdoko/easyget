import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CategoryBrowser } from "@/components/category-browser";
import { getCatalog } from "@/lib/catalog";
import {
  CATEGORY_TONE_BADGE,
  CATEGORY_TONE_GRADIENT,
  DEFAULT_CATEGORIES,
} from "@/lib/categories";

export async function generateStaticParams() {
  const { categories = DEFAULT_CATEGORIES } = await getCatalog();
  return categories.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const { categories = DEFAULT_CATEGORIES } = await getCatalog();
  const category = categories.find((c) => c.slug === slug);
  return {
    title: category ? `${category.name} — EasyGet` : "Category — EasyGet",
  };
}

export default async function CustomCategoryPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  if (slug === "pharmacy") redirect("/pharmacy");
  if (slug === "food") redirect("/food-market");

  const { products: all, categories = DEFAULT_CATEGORIES } = await getCatalog();
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  const products = all.filter((p) => p.category === category.slug);

  return (
    <section className="container-page py-6 md:py-12">
      <div
        className={`rounded-3xl bg-gradient-to-br ${CATEGORY_TONE_GRADIENT[category.tone]} p-6 ring-1 ring-border/60 md:p-8`}
      >
        <span
          className={`inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-semibold ${CATEGORY_TONE_BADGE[category.tone]}`}
        >
          <span aria-hidden>{category.emoji}</span>
          EasyGet Category
        </span>
        <h1 className="mt-3 font-display text-3xl font-semibold">{category.name}</h1>
        {category.description && (
          <p className="mt-2 max-w-xl text-sm text-muted">{category.description}</p>
        )}
      </div>

      <div className="mt-6">
        <CategoryBrowser products={products} />
      </div>
    </section>
  );
}
