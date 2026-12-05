// Helper murni (tanpa akses jaringan, tanpa secret) untuk integrasi Blogger.
// Aman diimpor dari Server Component maupun Client Component.

import { slugify } from "./slugify";

export const POSTS_PER_PAGE = 9;
export const MAX_PAGE = 25; // batas wajar: 25 halaman x 9 artikel

// ---------------------------------------------------------------
// Slug artikel: "judul-artikel-123456789" -> ID Blogger = 123456789
// ---------------------------------------------------------------
// ID Blogger berupa angka panjang (belasan digit). Syarat minimal 8
// digit membuat slug lama dari Supabase (akhiran acak 5 karakter dari
// uniqueSlugSuffix) tidak pernah salah dikenali sebagai ID Blogger.
const POST_ID_PATTERN = /(?:^|-)(\d{8,})$/;

export function buildArticleSlug(title, id) {
  const base = slugify(title).slice(0, 80).replace(/-+$/, "");
  return base ? `${base}-${id}` : String(id);
}

export function parseArticleSlug(slug) {
  const match = POST_ID_PATTERN.exec(String(slug || ""));
  return match ? match[1] : null;
}

// Slug label untuk URL /kategori/[label]
export function labelSlug(label) {
  return slugify(label);
}

// ?page=3 -> 3. Nilai tidak valid jatuh ke halaman 1.
export function parsePageParam(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || !/^\d{1,4}$/.test(raw)) return 1;
  const n = Number.parseInt(raw, 10);
  return n >= 1 ? n : 1;
}

export function pageHref(basePath, page) {
  return page <= 1 ? basePath : `${basePath}?page=${page}`;
}

// ---------------------------------------------------------------
// Tanggal & waktu baca
// ---------------------------------------------------------------
export function formatDateID(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta", // server Vercel berjalan di UTC
  });
}

export function estimateReadMinutes(text) {
  if (!text) return 0;
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200)); // ~200 kata/menit
}

// ---------------------------------------------------------------
// Teks dari HTML (untuk ringkasan). Hasilnya dirender React sebagai
// teks biasa (otomatis di-escape), jadi pembersihan sederhana cukup.
// HTML artikel penuh TIDAK lewat jalur ini -- itu lewat DOMPurify.
// ---------------------------------------------------------------
const NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "\u2013",
  mdash: "\u2014",
  hellip: "\u2026",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201C",
  rdquo: "\u201D",
};

function decodeEntities(str) {
  return str.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, body) => {
    if (body[0] === "#") {
      const code =
        body[1] === "x" || body[1] === "X"
          ? Number.parseInt(body.slice(2), 16)
          : Number.parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code < 32 || code > 0x10ffff) return " ";
      try {
        return String.fromCodePoint(code);
      } catch {
        return " ";
      }
    }
    const named = NAMED_ENTITIES[body.toLowerCase()];
    return named !== undefined ? named : whole;
  });
}

export function htmlToText(html) {
  if (!html) return "";
  const stripped = String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    // tag blok/pemisah baris -> spasi; tag inline (b, i, a, span) -> dihapus
    // supaya "<b>RISPI</b>." tidak menjadi "RISPI ."
    .replace(
      /<\/?(?:p|div|li|ul|ol|h[1-6]|blockquote|tr|td|th|table|br|hr|figure|figcaption|section|article)\b[^>]*>/gi,
      " "
    )
    .replace(/<[^>]*>/g, "");
  return decodeEntities(stripped).replace(/\s+/g, " ").trim();
}

export function makeExcerpt(text, max = 170) {
  if (!text) return "";
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:!-]+$/, "")}\u2026`;
}

// ---------------------------------------------------------------
// Gambar
// ---------------------------------------------------------------
const BLOGGER_IMAGE_HOST = /(^|\.)(googleusercontent\.com|blogspot\.com|ggpht\.com)$/i;

// Hanya terima http(s); http dinaikkan ke https. Selain itu (data:,
// javascript:, dst.) ditolak.
export function safeImageUrl(url) {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (/^http:\/\//i.test(trimmed)) return trimmed.replace(/^http:/i, "https:");
  return null;
}

// URL gambar Blogger menyimpan ukuran di path (/s1600/ atau /w640-h360-c/)
// atau di akhir URL (=s1600). Fungsi ini menggantinya ke lebar tertentu
// supaya kartu daftar tidak memuat foto ukuran penuh. URL yang polanya
// tidak dikenali dikembalikan apa adanya.
export function resizeBloggerImage(url, width) {
  if (!url) return url;
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    return url;
  }
  if (!BLOGGER_IMAGE_HOST.test(host)) return url;

  const inPath = url.replace(
    /\/(?:s\d+|w\d+(?:-h\d+)?)(?:-[a-z0-9]+)*\/([^/?#]*)$/i,
    `/w${width}/$1`
  );
  if (inPath !== url) return inPath;

  return url.replace(/=(?:s|w)\d+(?:-[a-z0-9]+)*$/i, `=w${width}`);
}

// Nama berkas gambar tanpa ukuran, untuk mendeteksi apakah gambar
// sampul sudah ada di dalam isi artikel.
export function imageFileName(url) {
  if (!url) return "";
  const last = url.split("?")[0].split("#")[0].split("/").pop() || "";
  return last.split("=")[0];
}

// ---------------------------------------------------------------
// Pesan untuk pengunjung (tanpa detail teknis)
// ---------------------------------------------------------------
export function publicErrorMessage(code) {
  if (code === "not_configured") {
    return "Sumber berita belum dikonfigurasi. Silakan hubungi pengelola situs.";
  }
  return "Berita belum dapat dimuat saat ini. Silakan coba lagi dalam beberapa saat.";
}
