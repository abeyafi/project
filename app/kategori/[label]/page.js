import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import BeritaListClient from "../../berita/BeritaListClient";
import BeritaListSkeleton from "../../berita/BeritaListSkeleton";
import { findLabel, getLabels, getPosts } from "../../../lib/blogger";
import { pageHref, parsePageParam, publicErrorMessage } from "../../../lib/bloggerUtils";

// Param URL boleh slug ("karya-tulis-ilmiah") atau nama label ter-encode
// ("Karya%20Tulis%20Ilmiah"); keduanya dicocokkan lewat slug, lalu URL
// dinormalkan ke slug lewat redirect permanen.

export async function generateMetadata({ params, searchParams }) {
  const page = parsePageParam(searchParams?.page);

  let label = null;
  try {
    label = await findLabel(params.label);
  } catch {
    return { title: "Kategori" };
  }
  if (!label) {
    return { title: "Kategori tidak ditemukan", robots: { index: false, follow: false } };
  }

  return {
    title: page > 1 ? `Kategori ${label.name} (Halaman ${page})` : `Kategori ${label.name}`,
    description: `Berita dan artikel UKK RISPI dengan kategori ${label.name}.`,
    alternates: { canonical: pageHref(`/kategori/${label.slug}`, page) },
  };
}

export default async function KategoriPage({ params, searchParams }) {
  const page = parsePageParam(searchParams?.page);

  // Validasi label SEBELUM ada Suspense, supaya 404 dan redirect kanonik
  // keluar sebagai status HTTP yang benar (404 / 308), bukan 200.
  let label = null;
  let errorMessage = null;
  try {
    label = await findLabel(params.label);
  } catch (err) {
    errorMessage = publicErrorMessage(err?.code);
  }

  if (!errorMessage && !label) notFound();
  if (label && params.label !== label.slug) {
    permanentRedirect(pageHref(`/kategori/${label.slug}`, page));
  }

  if (errorMessage) {
    return (
      <BeritaListClient
        eyebrow="Kategori"
        heading="Kategori"
        basePath="/berita"
        errorMessage={errorMessage}
      />
    );
  }

  return (
    <Suspense key={`${label.slug}-${page}`} fallback={<BeritaListSkeleton />}>
      <KategoriContent label={label} page={page} />
    </Suspense>
  );
}

async function KategoriContent({ label, page }) {
  let result = null;
  let labels = [];
  let errorMessage = null;
  try {
    const [posts, labelList] = await Promise.all([
      getPosts({ page, label: label.name }),
      getLabels(),
    ]);
    result = posts;
    labels = labelList;
  } catch (err) {
    errorMessage = publicErrorMessage(err?.code);
  }

  if (result?.outOfRange) notFound();

  return (
    <BeritaListClient
      articles={result?.posts || []}
      labels={labels}
      activeLabelSlug={label.slug}
      page={page}
      hasNext={Boolean(result?.hasNext)}
      basePath={`/kategori/${label.slug}`}
      eyebrow="Kategori"
      heading={label.name}
      emptyMessage="Belum ada berita dalam kategori ini."
      errorMessage={errorMessage}
    />
  );
}
