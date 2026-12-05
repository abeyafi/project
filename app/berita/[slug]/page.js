import { notFound, permanentRedirect } from "next/navigation";
import { supabase } from "../../../lib/supabaseClient";
import { getArticle } from "../../../lib/blogger";
import { parseArticleSlug } from "../../../lib/bloggerUtils";
import ArticleDetailClient from "./ArticleDetailClient";
import LegacyArticleClient from "./LegacyArticleClient";

// ISR: halaman artikel di-cache lalu dibangun ulang di latar belakang
// paling cepat tiap 5 menit. Kalau Blogger sedang error saat revalidasi,
// halaman lama yang sudah ter-cache tetap dilayani.
export const revalidate = 300;

// Tanpa generateStaticParams, route dinamis di Next 14 tidak ikut ISR dan
// dirender ulang di setiap request. Daftar kosong = tidak ada yang
// di-prerender saat build; tiap artikel dibangun saat pertama kali dibuka,
// lalu di-cache dan disegarkan sesuai `revalidate`.
export async function generateStaticParams() {
  return [];
}

const FALLBACK_IMAGE = { url: "/logo-rispi.png", width: 180, height: 180, alt: "Logo UKK RISPI" };

// Slug artikel Blogger berakhiran ID (…-123456789). Slug lain dianggap
// slug lama dari Supabase.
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

  // Slug lama (Supabase) -> renderer lama, termasuk pratinjau draft admin.
  if (!id) return <LegacyArticleClient slug={params.slug} />;

  let article;
  try {
    article = await getArticle(id);
  } catch (err) {
    if (err?.code === "not_found") notFound();
    throw err; // ditangkap app/berita/error.js
  }

  // Judul berubah di Blogger -> arahkan URL lama ke slug kanonik terbaru
  // supaya tidak ada duplikat URL untuk artikel yang sama.
  if (params.slug !== article.slug) permanentRedirect(`/berita/${article.slug}`);

  return <ArticleDetailClient article={article} />;
}

// ---------------------------------------------------------------
// Metadata untuk slug lama dari Supabase (logika asli dipertahankan)
// ---------------------------------------------------------------
async function legacyMetadata(slug) {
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
