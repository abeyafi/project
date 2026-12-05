import { Suspense } from "react";
import { notFound } from "next/navigation";
import BeritaListClient from "./BeritaListClient";
import BeritaListSkeleton from "./BeritaListSkeleton";
import { getLabels, getPosts } from "../../lib/blogger";
import { parsePageParam, publicErrorMessage } from "../../lib/bloggerUtils";

const DESCRIPTION =
  "Kabar terbaru dari UKK RISPI — kegiatan, capaian, dan pengumuman dari Unit Kegiatan Khusus Riset dan Publikasi Ilmiah UIN Ar-Raniry.";

// Layout root menetapkan canonical ke beranda untuk semua halaman, jadi
// halaman ini wajib menetapkan canonical-nya sendiri.
export function generateMetadata({ searchParams }) {
  const page = parsePageParam(searchParams?.page);
  return {
    title: page > 1 ? `Berita (Halaman ${page})` : "Berita",
    description: DESCRIPTION,
    alternates: { canonical: page > 1 ? `/berita?page=${page}` : "/berita" },
  };
}

export default function BeritaListPage({ searchParams }) {
  const page = parsePageParam(searchParams?.page);
  return (
    // key = page: pindah halaman memunculkan skeleton lagi, bukan layar kosong.
    <Suspense key={page} fallback={<BeritaListSkeleton />}>
      <BeritaListContent page={page} />
    </Suspense>
  );
}

async function BeritaListContent({ page }) {
  let result = null;
  let labels = [];
  let errorMessage = null;
  try {
    const [posts, labelList] = await Promise.all([
      getPosts({ page }),
      // Daftar label hanya pelengkap: kalau gagal, daftar berita tetap tampil.
      getLabels().catch(() => []),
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
      page={page}
      hasNext={Boolean(result?.hasNext)}
      basePath="/berita"
      errorMessage={errorMessage}
    />
  );
}
