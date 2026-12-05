import { notFound, permanentRedirect } from "next/navigation";
import { supabase } from "../../../lib/supabaseClient";
import { getArticle, getRelatedPosts } from "../../../lib/blogger";
import { parseArticleSlug } from "../../../lib/bloggerUtils";
import ArticleDetailClient from "./ArticleDetailClient";
import LegacyArticleClient from "./LegacyArticleClient";

export const revalidate = 300;

export async function generateStaticParams() {
  return [];
}

const FALLBACK_IMAGE = { url: "/logo-rispi.png", width: 180, height: 180, alt: "Logo UKK RISPI" };

export async function generateMetadata({ params }) {
  const id = parseArticleSlug(params.slug);
  if (!id) return legacyMetadata(params.slug);

  let article;
  try {
    article = await getArticle(id);
  } catch (err) {
    if (err?.code === "not_found") {
      return { title: "Berita tidak ditemukan", robots: { index: false, follow: false } };
    }
    return { title: "Berita" };
  }

  const canonical = `/berita/${article.slug}`;
  const description = article.excerpt || undefined;
  const image = article.coverImage ? { url: article.coverImage } : FALLBACK_IMAGE;

  return {
    title: article.title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      url: canonical,
      title: article.title,
      description,
      publishedTime: article.publishedAt || undefined,
      modifiedTime: article.updatedAt || undefined,
      authors: article.author ? [article.author] : undefined,
      tags: article.labels.length ? article.labels : undefined,
      images: [image],
    },
    twitter: {
      card: article.coverImage ? "summary_large_image" : "summary",
      title: article.title,
      description,
      images: [image.url],
    },
  };
}

export default async function ArticleDetailPage({ params }) {
  const id = parseArticleSlug(params.slug);

  if (!id) return <LegacyArticleClient slug={params.slug} />;

  let article;
  try {
    article = await getArticle(id);
  } catch (err) {
    if (err?.code === "not_found") notFound();
    throw err;
  }

  if (params.slug !== article.slug) permanentRedirect(`/berita/${article.slug}`);

  const relatedPosts = await getRelatedPosts({
    currentId: article.id,
    labels: article.labels,
    limit: 3,
  });

  return <ArticleDetailClient article={article} relatedPosts={relatedPosts} />;
}

async function legacyMetadata(slug) {
  if (!supabase) return { title: "Berita" };
  const { data: article } = await supabase
    .from("articles")
    .select("title, excerpt, thumbnail_url, category")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (!article) {
    return { title: "Berita" };
  }

  const description = article.excerpt || undefined;

  return {
    title: article.title,
    description,
    alternates: { canonical: `/berita/${slug}` },
    openGraph: {
      type: "article",
      title: article.title,
      description,
      images: article.thumbnail_url ? [{ url: article.thumbnail_url }] : undefined,
    },
    twitter: {
      card: article.thumbnail_url ? "summary_large_image" : "summary",
      title: article.title,
      description,
      images: article.thumbnail_url ? [article.thumbnail_url] : undefined,
    },
  };
}
