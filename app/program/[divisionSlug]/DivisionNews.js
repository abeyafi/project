// Berita terbaru untuk satu divisi, diambil dari Blogger lewat LABEL.
// Cocokkan label Blogger dengan slug atau judul bidang, mis. bidang
// "Humas" (slug "humas") <- label Blogger "Humas".
// Kalau label tidak ada, belum ada artikel, atau Blogger gagal diakses,
// bagian ini tidak ditampilkan sama sekali (halaman program tetap normal).

import { findLabel, getPosts } from "../../../lib/blogger";
import { formatDateID } from "../../../lib/bloggerUtils";
import "../../berita/blogger.css";

const MAX_ITEMS = 3;

async function loadDivisionNews(division) {
  try {
    const label =
      (division.slug && (await findLabel(division.slug))) ||
      (division.title && (await findLabel(division.title))) ||
      null;
    if (!label) return null;
    const { posts } = await getPosts({ page: 1, label: label.name });
    if (!posts.length) return null;
    return { label, posts: posts.slice(0, MAX_ITEMS) };
  } catch {
    return null;
  }
}

export default async function DivisionNews({ division }) {
  const news = await loadDivisionNews(division);
  if (!news) return null;

  return (
    <div style={{ marginTop: 72 }}>
      <span className="section-eyebrow on-paper">Berita</span>
      <h2 className="section-title on-paper reveal">Kabar dari {division.title}</h2>

      <div className="berita-grid">
        {news.posts.map((a) => (
          <a className="berita-card reveal" href={`/berita/${a.slug}`} key={a.id}>
            <div className="berita-card-thumb">
              {a.thumbnail && (
                <img src={a.thumbnail} alt="" loading="lazy" decoding="async" draggable="false" />
              )}
            </div>
            <div className="berita-card-body">
              <span className="berita-card-category">{a.labels[0] || "Berita"}</span>
              <div className="berita-card-title">{a.title}</div>
              {a.excerpt && <p className="berita-card-excerpt">{a.excerpt}</p>}
              {a.publishedAt && (
                <time className="berita-card-date" dateTime={a.publishedAt}>
                  {formatDateID(a.publishedAt)}
                </time>
              )}
            </div>
          </a>
        ))}
      </div>

      <div className="berita-state-actions">
        <a href={`/kategori/${news.label.slug}`} className="berita-page-link">
          Semua berita {division.title} &rarr;
        </a>
      </div>
    </div>
  );
}