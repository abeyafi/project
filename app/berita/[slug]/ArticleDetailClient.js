import Header from "../../../components/Header";
import Footer from "../../../components/Footer";
import ScrollReveal from "../../../components/ScrollReveal";
import { SITE_URL } from "../../../lib/site";
import { formatDateID, labelSlug } from "../../../lib/bloggerUtils";
import { ArticleShareBar, ReadingProgressBar } from "./ArticleReaderTools";
import "../blogger.css";

function toJsonLd(data) {
  return JSON.stringify(data).replace(/</g, "\u003c");
}

export default function ArticleDetailClient({ article, relatedPosts = [] }) {
  const url = `${SITE_URL}/berita/${article.slug}`;
  const showCover = Boolean(article.coverImage) && !article.coverInBody;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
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
      <ReadingProgressBar />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(jsonLd) }}
      />
      <ScrollReveal />
      <Header />
      <section className="berita-detail">
        <div className="berita-detail-inner">
          <div className="berita-detail-top-nav">
            <a href="/berita" className="berita-back">
              &larr; Kembali ke berita
            </a>
          </div>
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

          <ArticleShareBar title={article.title} url={url} />

          {showCover && (
            <div className="berita-detail-thumb reveal">
              <img src={article.coverImage} alt={article.title} draggable="false" />
            </div>
          )}

          {article.contentHtml ? (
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
            <ArticleShareBar title={article.title} url={url} />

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

          {relatedPosts.length > 0 && (
            <aside className="berita-related" aria-label="Baca juga">
              <div className="berita-related-head">Baca Juga</div>
              <div className="berita-grid" style={{ marginTop: 18 }}>
                {relatedPosts.map((rel) => (
                  <a className="berita-card" href={`/berita/${rel.slug}`} key={rel.id}>
                    <div className="berita-card-thumb">
                      {rel.thumbnail && (
                        <img
                          src={rel.thumbnail}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          draggable="false"
                        />
                      )}
                    </div>
                    <div className="berita-card-body">
                      <span className="berita-card-category">{rel.labels?.[0] || "Berita"}</span>
                      <div className="berita-card-title">{rel.title}</div>
                      {rel.publishedAt && (
                        <time className="berita-card-date" dateTime={rel.publishedAt}>
                          {formatDateID(rel.publishedAt)}
                        </time>
                      )}
                    </div>
                  </a>
                ))}
              </div>
            </aside>
          )}
        </div>
      </section>
      <Footer />
    </>
  );
}
