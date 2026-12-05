import { supabase } from "../lib/supabaseClient";
import { getAllPostSummaries, getLabels, isBloggerConfigured } from "../lib/blogger";
import { SITE_URL } from "../lib/site";

// Selalu ambil data terbaru saat sitemap diminta (bukan cuma snapshot
// waktu build), supaya artikel baru langsung ikut muncul tanpa perlu
// redeploy. Pemanggilan ke Blogger tetap di-cache 15 menit (lib/blogger.js).
export const dynamic = "force-dynamic";

export default async function sitemap() {
  const staticRoutes = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/berita`, changeFrequency: "daily", priority: 0.8 },
  ].map((r) => ({ ...r, lastModified: new Date() }));

  // --- Artikel & kategori dari Blogger ---
  // Kalau env var belum diset atau Blogger gagal diakses, bagian ini
  // dilewati; sitemap tetap jalan dengan rute lain.
  let bloggerRoutes = [];
  let labelRoutes = [];
  if (isBloggerConfigured()) {
    const [postsResult, labelsResult] = await Promise.allSettled([
      getAllPostSummaries(),
      getLabels(),
    ]);

    if (postsResult.status === "fulfilled") {
      bloggerRoutes = postsResult.value.map((p) => ({
        url: `${SITE_URL}/berita/${p.slug}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        changeFrequency: "monthly",
        priority: 0.6,
      }));
    }
    if (labelsResult.status === "fulfilled") {
      labelRoutes = labelsResult.value.map((l) => ({
        url: `${SITE_URL}/kategori/${l.slug}`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.5,
      }));
    }
  }

  // --- Artikel lama dari Supabase (URL lama tetap hidup) ---
  let legacyRoutes = [];
  try {
    const { data } = await supabase
      .from("articles")
      .select("slug, updated_at")
      .eq("status", "published");
    legacyRoutes = (data || []).map((a) => ({
      url: `${SITE_URL}/berita/${a.slug}`,
      lastModified: a.updated_at ? new Date(a.updated_at) : new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    }));
  } catch (err) {
    // Kalau Supabase belum siap / env var belum diisi saat build,
    // sitemap tetap jalan dengan rute lain, tidak sampai gagal.
  }

  return [...staticRoutes, ...labelRoutes, ...bloggerRoutes, ...legacyRoutes];
}
