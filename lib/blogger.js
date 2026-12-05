// Service server-side untuk membaca artikel dari Blogger API v3 (read-only).
//
// - Hanya jalan di server: BLOGGER_API_KEY tidak pernah dikirim ke browser.
//   `import "server-only"` membuat build GAGAL kalau file ini tidak sengaja
//   diimpor dari Client Component.
// - Tidak ada fungsi tulis/hapus/publikasi: semua request adalah GET.
// - Respons di-cache lewat Data Cache Next.js (revalidate berbasis waktu).

import "server-only";
import { cache } from "react";
import { slugify } from "./slugify";
import {
  MAX_PAGE,
  POSTS_PER_PAGE,
  buildArticleSlug,
  estimateReadMinutes,
  htmlToText,
  imageFileName,
  labelSlug,
  makeExcerpt,
  resizeBloggerImage,
  safeImageUrl,
} from "./bloggerUtils";

const API_BASE = (process.env.BLOGGER_API_BASE || "https://www.googleapis.com/blogger/v3").replace(/\/+$/, "");

const REVALIDATE_POSTS = 300; // 5 menit: daftar & detail artikel
const REVALIDATE_META = 900; // 15 menit: daftar label & sitemap
const REQUEST_TIMEOUT_MS = 8000;

// ---------------------------------------------------------------
// Error
// ---------------------------------------------------------------
// code: "not_configured" | "not_found" | "api_error" | "network"
export class BloggerError extends Error {
  constructor(code, message, status) {
    super(message);
    this.name = "BloggerError";
    this.code = code;
    this.status = status;
  }
}

function getConfig() {
  const apiKey = (process.env.BLOGGER_API_KEY || "").trim();
  const blogId = (process.env.BLOGGER_BLOG_ID || "").trim();
  if (!apiKey || !blogId) return null;
  return { apiKey, blogId };
}

export function isBloggerConfigured() {
  return getConfig() !== null;
}

// ---------------------------------------------------------------
// Request dasar
// ---------------------------------------------------------------
// `path` relatif terhadap blog, contoh "/posts" atau "/posts/123".
// URL (yang memuat API key) TIDAK PERNAH dimasukkan ke pesan error/log.
async function bloggerFetch(path, params = {}, revalidate = REVALIDATE_POSTS) {
  const config = getConfig();
  if (!config) {
    throw new BloggerError(
      "not_configured",
      "BLOGGER_API_KEY / BLOGGER_BLOG_ID belum diset di environment variables."
    );
  }

  const url = new URL(`${API_BASE}/blogs/${encodeURIComponent(config.blogId)}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  url.searchParams.set("key", config.apiKey);

  let res;
  try {
    res = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    console.error("[blogger] network", err?.name || "error");
    throw new BloggerError("network", "Tidak dapat menghubungi Blogger API.");
  }

  if (res.status === 404) {
    throw new BloggerError("not_found", "Data tidak ditemukan di Blogger.", 404);
  }
  if (!res.ok) {
    console.error("[blogger] api_error status", res.status);
    throw new BloggerError("api_error", `Blogger API membalas status ${res.status}.`, res.status);
  }

  try {
    return await res.json();
  } catch {
    throw new BloggerError("api_error", "Respons Blogger API bukan JSON yang valid.", res.status);
  }
}

// ---------------------------------------------------------------
// Sanitasi HTML (XSS) -- semua HTML dari Blogger WAJIB lewat sini
// sebelum dirender dengan dangerouslySetInnerHTML.
// ---------------------------------------------------------------
const ALLOWED_EMBED_HOSTS = new Set([
  "www.youtube.com",
  "www.youtube-nocookie.com",
]);

function isAllowedEmbed(src) {
  if (!src) return false;
  let u;
  try {
    u = new URL(src);
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  if (ALLOWED_EMBED_HOSTS.has(u.hostname)) return u.pathname.startsWith("/embed/");
  // Video yang diunggah langsung ke Blogger
  if (u.hostname === "www.blogger.com" && u.pathname.startsWith("/video.g")) return true;
  return false;
}

// Blogger menyimpan perataan/margin gambar di atribut style. Style
// dipertahankan, tapi hanya properti tata letak/teks yang aman; semuanya
// harus berupa nilai sederhana (tanpa url(), expression, dst).
const ALLOWED_CSS_PROPS = new Set([
  "text-align",
  "clear",
  "float",
  "margin",
  "margin-left",
  "margin-right",
  "margin-top",
  "margin-bottom",
  "width",
  "max-width",
  "height",
  "font-weight",
  "font-style",
  "font-size",
  "text-decoration",
  "text-indent",
  "line-height",
  "vertical-align",
  "color",
  "background-color",
]);
const SAFE_CSS_VALUE = /^[#\w\s.,%()+-]+$/;
const DANGEROUS_CSS = /url\s*\(|expression|javascript|@import|behavior|\\/i;

function filterStyle(styleText) {
  const kept = [];
  for (const declaration of String(styleText).split(";")) {
    const idx = declaration.indexOf(":");
    if (idx === -1) continue;
    const prop = declaration.slice(0, idx).trim().toLowerCase();
    const value = declaration.slice(idx + 1).trim();
    if (!ALLOWED_CSS_PROPS.has(prop)) continue;
    if (!value || !SAFE_CSS_VALUE.test(value) || DANGEROUS_CSS.test(value)) continue;
    kept.push(`${prop}: ${value}`);
  }
  return kept.join("; ");
}

const SANITIZE_CONFIG = {
  USE_PROFILES: { html: true },
  ADD_TAGS: ["iframe"],
  ADD_ATTR: ["allow", "allowfullscreen", "frameborder", "loading", "target", "referrerpolicy", "sandbox"],
  FORBID_TAGS: [
    "script", "style", "form", "input", "button", "textarea", "select", "option",
    "object", "embed", "link", "meta", "base", "svg", "math", "template",
  ],
  FORBID_ATTR: ["id", "name", "formaction"],
  ALLOW_DATA_ATTR: false,
};

// isomorphic-dompurify memuat jsdom (+-750 ms saat cold start), jadi baru
// diimpor ketika ada artikel yang perlu disanitasi -- halaman daftar dan
// sitemap tidak ikut menanggung biayanya.
let purifierPromise = null;

function addSanitizeHooks(DOMPurify) {
  // removeAllHooks() dulu supaya hook tidak menumpuk saat hot reload.
  DOMPurify.removeAllHooks();
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (!node || node.nodeType !== 1 || typeof node.getAttribute !== "function") return;
    const tag = node.nodeName;

    if (tag === "IFRAME") {
      if (!isAllowedEmbed(node.getAttribute("src"))) {
        if (node.parentNode) node.parentNode.removeChild(node);
        return;
      }
      node.setAttribute("loading", "lazy");
      node.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      node.setAttribute(
        "sandbox",
        "allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
      );
    }

    if (tag === "A") {
      const href = node.getAttribute("href") || "";
      if (/^https?:\/\//i.test(href)) {
        node.setAttribute("target", "_blank");
        node.setAttribute("rel", "noopener noreferrer");
      } else {
        node.removeAttribute("target");
      }
    }

    if (tag === "IMG") {
      node.setAttribute("loading", "lazy");
      node.setAttribute("decoding", "async");
    }

    if (node.hasAttribute("style")) {
      const safe = filterStyle(node.getAttribute("style"));
      if (safe) node.setAttribute("style", safe);
      else node.removeAttribute("style");
    }
  });
  return DOMPurify;
}

function loadPurifier() {
  if (!purifierPromise) {
    purifierPromise = import("isomorphic-dompurify")
      .then((mod) => addSanitizeHooks(mod.default))
      .catch((err) => {
        purifierPromise = null; // boleh dicoba lagi di request berikutnya
        throw err;
      });
  }
  return purifierPromise;
}

export async function sanitizeArticleHtml(html) {
  if (!html) return "";
  const DOMPurify = await loadPurifier();
  return String(DOMPurify.sanitize(String(html), SANITIZE_CONFIG));
}

// ---------------------------------------------------------------
// Normalisasi data post -> bentuk yang dipakai halaman
// ---------------------------------------------------------------
function pickThumbnail(post) {
  const fromApi = post.images && post.images[0] && post.images[0].url;
  const safe = safeImageUrl(fromApi);
  if (safe) return safe;
  const match = /<img[^>]+src=["']([^"']+)["']/i.exec(post.content || "");
  return safeImageUrl(match && match[1]);
}

async function normalizePost(post, { withHtml = false } = {}) {
  const id = String(post.id);
  const title = (post.title || "").trim() || "Tanpa judul";
  const rawHtml = post.content || "";
  const text = htmlToText(rawHtml);
  const thumbnail = pickThumbnail(post);

  const article = {
    id,
    slug: buildArticleSlug(title, id),
    title,
    excerpt: makeExcerpt(text),
    labels: Array.isArray(post.labels) ? post.labels : [],
    publishedAt: post.published || null,
    updatedAt: post.updated || post.published || null,
    author: (post.author && post.author.displayName) || null,
    readMinutes: estimateReadMinutes(text),
    thumbnail: thumbnail ? resizeBloggerImage(thumbnail, 640) : null,
  };

  if (withHtml) {
    const contentHtml = await sanitizeArticleHtml(rawHtml);
    const file = imageFileName(thumbnail);
    article.contentHtml = contentHtml;
    // Dipakai untuk foto sampul di halaman detail dan untuk og:image/twitter.
    article.coverImage = thumbnail ? resizeBloggerImage(thumbnail, 1200) : null;
    // Foto sampul biasanya juga ada di awal isi artikel; kalau begitu,
    // jangan ditampilkan dua kali.
    article.coverInBody = Boolean(file) && contentHtml.includes(file);
  }

  return article;
}

// ---------------------------------------------------------------
// Daftar artikel + pagination
// ---------------------------------------------------------------
// Blogger hanya mendukung pageToken (maju satu halaman). Untuk membuka
// halaman N, token tiap halaman ditelusuri berurutan dengan request
// kecil (hanya nextPageToken) -- semuanya ikut ter-cache.
function listParams(label) {
  return {
    status: "live",
    orderBy: "published",
    fetchBodies: "true",
    fetchImages: "true",
    maxResults: POSTS_PER_PAGE,
    labels: label || undefined,
  };
}

export async function getPosts({ page = 1, label } = {}) {
  if (page > MAX_PAGE) {
    return { posts: [], page, hasNext: false, outOfRange: true };
  }

  const base = listParams(label);
  let token;
  for (let i = 1; i < page; i++) {
    const hop = await bloggerFetch(
      "/posts",
      { ...base, pageToken: token, fields: "nextPageToken" },
      REVALIDATE_POSTS
    );
    token = hop.nextPageToken;
    if (!token) {
      return { posts: [], page, hasNext: false, outOfRange: true };
    }
  }

  const data = await bloggerFetch("/posts", { ...base, pageToken: token }, REVALIDATE_POSTS);
  const items = Array.isArray(data.items) ? data.items : [];
  return {
    posts: await Promise.all(items.map((p) => normalizePost(p))),
    page,
    hasNext: Boolean(data.nextPageToken) && page < MAX_PAGE,
    outOfRange: false,
  };
}

// ---------------------------------------------------------------
// Detail artikel (di-dedupe per request lewat React cache)
// ---------------------------------------------------------------
export const getArticle = cache(async (postId) => {
  if (!/^\d{1,30}$/.test(String(postId))) {
    throw new BloggerError("not_found", "ID artikel tidak valid.", 404);
  }
  const post = await bloggerFetch(
    `/posts/${postId}`,
    { fetchBodies: "true", fetchImages: "true" },
    REVALIDATE_POSTS
  );
  return await normalizePost(post, { withHtml: true });
});

// ---------------------------------------------------------------
// Label / kategori
// ---------------------------------------------------------------
// Blogger API v3 tidak punya endpoint daftar label, jadi label
// dikumpulkan dari semua post (tanpa isi artikel, jadi ringan).
async function walkPosts({ fields, pageSize = 500, maxPages = 40 }) {
  const items = [];
  let token;
  for (let i = 0; i < maxPages; i++) {
    const data = await bloggerFetch(
      "/posts",
      {
        status: "live",
        orderBy: "published",
        fetchBodies: "false",
        maxResults: pageSize,
        pageToken: token,
        fields,
      },
      REVALIDATE_META
    );
    if (Array.isArray(data.items)) items.push(...data.items);
    token = data.nextPageToken;
    if (!token) break;
  }
  return items;
}

export const getLabels = cache(async () => {
  const items = await walkPosts({ fields: "nextPageToken,items(labels)" });
  const counts = new Map();
  for (const item of items) {
    for (const name of item.labels || []) {
      counts.set(name, (counts.get(name) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, slug: labelSlug(name), count }))
    .filter((l) => l.slug)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "id"));
});

// Param URL (sudah/ belum ter-decode) -> objek label, atau null.
export async function findLabel(param) {
  let decoded = String(param || "");
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    /* pakai nilai apa adanya */
  }
  const wanted = slugify(decoded);
  if (!wanted) return null;
  const labels = await getLabels();
  return labels.find((l) => l.slug === wanted) || null;
}

// ---------------------------------------------------------------
// Untuk sitemap
// ---------------------------------------------------------------
export async function getAllPostSummaries() {
  const items = await walkPosts({
    fields: "nextPageToken,items(id,title,published,updated)",
  });
  return items.map((p) => ({
    slug: buildArticleSlug((p.title || "").trim(), String(p.id)),
    publishedAt: p.published || null,
    updatedAt: p.updated || p.published || null,
  }));
}


// ---------------------------------------------------------------
// Pencarian artikel (Blogger API v3 /posts/search)
// ---------------------------------------------------------------
export async function searchPosts(query, { maxResults = 18 } = {}) {
  const q = String(query || "").trim();
  if (!q) return [];

  const data = await bloggerFetch(
    "/posts/search",
    {
      q,
      fetchBodies: "true",
      fetchImages: "true",
      maxResults,
    },
    REVALIDATE_POSTS
  );

  const items = Array.isArray(data.items) ? data.items : [];
  return await Promise.all(items.map((p) => normalizePost(p)));
}

// ---------------------------------------------------------------
// Artikel terkait berdasarkan label pertama (untuk halaman detail)
// ---------------------------------------------------------------
export async function getRelatedPosts({ currentId, labels = [], limit = 3 } = {}) {
  const primaryLabel = Array.isArray(labels) && labels.length > 0 ? labels[0] : undefined;
  try {
    const data = await bloggerFetch(
      "/posts",
      {
        status: "live",
        orderBy: "published",
        fetchBodies: "true",
        fetchImages: "true",
        maxResults: limit + 1,
        labels: primaryLabel,
      },
      REVALIDATE_POSTS
    );
    const items = Array.isArray(data.items) ? data.items : [];
    const filtered = items.filter((p) => String(p.id) !== String(currentId)).slice(0, limit);
    return await Promise.all(filtered.map((p) => normalizePost(p)));
  } catch {
    return [];
  }
}
