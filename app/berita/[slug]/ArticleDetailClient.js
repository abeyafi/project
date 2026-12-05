// Tampilan detail artikel dari Blogger.
// `article.contentHtml` SUDAH disanitasi di server (lib/blogger.js ->
// sanitizeArticleHtml, memakai isomorphic-dompurify) sebelum sampai ke
// sini. Jangan pernah mengirim HTML mentah dari Blogger ke komponen ini.
//
// Tidak ada state/efek di browser, jadi komponen ini dirender di server.
// Artikel lama dari Supabase memakai LegacyArticleClient.js.

import Header from "../../../components/Header";
import Footer from "../../../components/Footer";
import ScrollReveal from "../../../components/ScrollReveal";
import { SITE_URL } from "../../../lib/site";
import { formatDateID, labelSlug } from "../../../lib/bloggerUtils";
import "../blogger.css";

// "<" di-escape agar teks artikel tidak bisa menutup tag <script>.
function toJsonLd(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default function ArticleDetailClient({ article }) {
  const url = `${SITE_URL}/berita/${article.slug}`;
  const showCover = Boolean(article.coverImage) && !article.coverInBody;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.excerpt || undefined,
    image: article.coverImage ? [article.coverImage] : undefined,
    datePublished: article.publishedAt || undefined,
    dateModified: article.updatedAt || undefined,
    mainEntityOfPage: url,
    articleSection: article.labels[0] || undefined,
    keywords: article.labels.length ? article.labels.join(", ") : undefined,
    author: article.author
      ? { "@type": "Person", name: article.author }
      : { "@type": "Organization", name: "UKK RISPI" },
    publisher: {
      "@type": "Organization",
      name: "UKK RISPI",
      logo: { "@type": "ImageObject", url: `${SITE_URL}/logo-rispi.png` },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(jsonLd) }}
      />
      <ScrollReveal />
      <Header />
      <section className="berita-detail">
        <div className="berita-detail-inner">
          <span className="section-eyebrow on-paper">{article.labels[0] || "Berita"}</span>
          <h1 className="section-title on-paper reveal berita-detail-title">{article.title}</h1>

          <div className="berita-byline">
            {article.author && <span className="berita-byline-author">{article.author}</span>}
            {article.publishedAt && (
              <span>
                <time dateTime={article.publishedAt}>{formatDateID(article.publishedAt)}</time>
              </span>
            )}
            {article.readMinutes > 0 && <span>{article.readMinutes} menit baca</span>}
          </div>

          {showCover && (
            <div className="berita-detail-thumb reveal">
              <img src={article.coverImage} alt={article.title} draggable="false" />
            </div>
          )}

          {article.contentHtml ? (
            // Sengaja TANPA kelas "reveal": ScrollReveal memakai threshold 15%,
            // sehingga artikel yang tinggi tidak akan pernah dianggap terlihat
            // dan isinya tetap transparan.
            <div
              className="berita-detail-content"
              dangerouslySetInnerHTML={{ __html: article.contentHtml }}
            />
          ) : (
            <p className="admin-empty-note berita-detail-content-empty">
              Isi artikel ini belum tersedia.
            </p>
          )}

          <div className="berita-detail-footer">
            {article.labels.length > 0 && (
              <nav className="berita-detail-labels" aria-label="Kategori artikel">
                {article.labels.map((name) => {
                  const slug = labelSlug(name);
                  return slug ? (
                    <a key={name} href={`/kategori/${slug}`} className="berita-label-chip">
                      {name}
                    </a>
                  ) : (
                    <span key={name} className="berita-label-chip">
                      {name}
                    </span>
                  );
                })}
              </nav>
            )}
            <a href="/berita" className="berita-back">
              &larr; Semua berita
            </a>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
