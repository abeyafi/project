// Tampilan daftar berita (dipakai oleh /berita dan /kategori/[label]).
// Data datang dari Blogger lewat props -- komponen ini tidak mengambil
// data sendiri dan tidak butuh state di browser, jadi dirender di server.

import Header from "../../components/Header";
import Footer from "../../components/Footer";
import ScrollReveal from "../../components/ScrollReveal";
import { formatDateID, pageHref } from "../../lib/bloggerUtils";
import "./blogger.css";

export default function BeritaListClient({
  articles = [],
  labels = [],
  activeLabelSlug = null,
  page = 1,
  hasNext = false,
  basePath = "/berita",
  eyebrow = "Berita",
  heading = "Kabar dari RISPI",
  emptyMessage = "Belum ada berita yang dipublikasikan.",
  errorMessage = null,
}) {
  return (
    <>
      <ScrollReveal />
      <Header />
      <section className="berita-page">
        <div className="berita-page-inner">
          <span className="section-eyebrow on-paper">{eyebrow}</span>
          <h1 className="section-title on-paper reveal">{heading}</h1>

          {labels.length > 0 && (
            <nav className="berita-labels" aria-label="Kategori berita">
              <a
                href="/berita"
                className={`berita-label-chip${activeLabelSlug ? "" : " is-active"}`}
                aria-current={activeLabelSlug ? undefined : "page"}
              >
                Semua
              </a>
              {labels.map((l) => (
                <a
                  key={l.slug}
                  href={`/kategori/${l.slug}`}
                  className={`berita-label-chip${activeLabelSlug === l.slug ? " is-active" : ""}`}
                  aria-current={activeLabelSlug === l.slug ? "page" : undefined}
                >
                  {l.name}
                </a>
              ))}
            </nav>
          )}

          {errorMessage ? (
            <div className="berita-state berita-state-error" role="alert">
              <div className="berita-state-title">Berita belum dapat ditampilkan</div>
              <p>{errorMessage}</p>
              <div className="berita-state-actions">
                <a href={pageHref(basePath, page)} className="berita-btn">
                  Muat ulang
                </a>
              </div>
            </div>
          ) : articles.length === 0 ? (
            <div className="berita-state">
              <div className="berita-state-title">Belum ada berita</div>
              <p>{emptyMessage}</p>
            </div>
          ) : (
            <div className="berita-grid">
              {articles.map((a) => (
                <a className="berita-card reveal" href={`/berita/${a.slug}`} key={a.id}>
                  <div className="berita-card-thumb">
                    {a.thumbnail && (
                      <img
                        src={a.thumbnail}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable="false"
                      />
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
          )}

          {!errorMessage && (page > 1 || hasNext) && (
            <nav className="berita-pagination" aria-label="Halaman berita">
              {page > 1 ? (
                <a href={pageHref(basePath, page - 1)} rel="prev" className="berita-page-link">
                  &larr; Sebelumnya
                </a>
              ) : (
                <span className="berita-page-link is-disabled" aria-disabled="true">
                  &larr; Sebelumnya
                </span>
              )}
              <span>Halaman {page}</span>
              {hasNext ? (
                <a href={pageHref(basePath, page + 1)} rel="next" className="berita-page-link">
                  Berikutnya &rarr;
                </a>
              ) : (
                <span className="berita-page-link is-disabled" aria-disabled="true">
                  Berikutnya &rarr;
                </span>
              )}
            </nav>
          )}
        </div>
      </section>
      <Footer />
    </>
  );
}
