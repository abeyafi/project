"use client";

import { useEffect, useState } from "react";
import { formatDateID } from "../../lib/bloggerUtils";

const QUICK_TOPICS = ["Riset", "Publikasi", "Kompetisi", "Kajian", "Pengumuman"];

export default function BeritaSearchBar({ initialQuery = "" }) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      setError(null);
      setLoading(false);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/berita/search?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Gagal mencari berita.");
          setResults([]);
        } else {
          setResults(Array.isArray(data.posts) ? data.posts : []);
        }
      } catch {
        if (!active) return;
        setError("Terjadi gangguan jaringan saat mencari berita.");
        setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 320);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="berita-search-wrap">
      <form
        className="berita-search-box"
        role="search"
        onSubmit={(e) => e.preventDefault()}
      >
        <span className="berita-search-icon" aria-hidden="true">&#128269;</span>
        <input
          type="search"
          className="berita-search-input"
          placeholder="Cari judul, topik riset, atau kegiatan..."
          aria-label="Cari berita"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="berita-search-clear"
            aria-label="Hapus pencarian"
            onClick={() => setQuery("")}
          >
            &times;
          </button>
        )}
      </form>

      {!query.trim() && (
        <div className="berita-quick-topics" aria-label="Topik pencarian cepat">
          <span className="berita-quick-label">Topik:</span>
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              className="berita-quick-chip"
              onClick={() => setQuery(topic)}
            >
              {topic}
            </button>
          ))}
        </div>
      )}

      {query.trim() !== "" && (
        <div className="berita-search-panel" aria-live="polite">
          <div className="berita-search-toolbar">
            {loading ? (
              <p className="berita-search-status">Mencari &ldquo;{query.trim()}&rdquo;...</p>
            ) : error ? (
              <p className="berita-search-status is-error">{error}</p>
            ) : results && results.length === 0 ? (
              <p className="berita-search-status">
                Tidak ditemukan berita yang cocok dengan &ldquo;{query.trim()}&rdquo;.
              </p>
            ) : (
              results && (
                <p className="berita-search-status">
                  Menampilkan <b>{results.length}</b> hasil untuk &ldquo;{query.trim()}&rdquo;
                </p>
              )
            )}
            <button
              type="button"
              className="berita-search-reset"
              onClick={() => setQuery("")}
            >
              Tutup hasil
            </button>
          </div>

          {!loading && !error && results && results.length > 0 && (
            <div className="berita-grid" style={{ marginTop: 18 }}>
              {results.map((a) => (
                <a className="berita-card" href={`/berita/${a.slug}`} key={a.id}>
                  <div className="berita-card-thumb">
                    {a.thumbnail ? (
                      <img
                        src={a.thumbnail}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable="false"
                      />
                    ) : (
                      <div className="berita-card-thumb-empty" aria-hidden="true">
                        {a.labels?.[0] || "UKK RISPI"}
                      </div>
                    )}
                  </div>
                  <div className="berita-card-body">
                    <span className="berita-card-category">
                      {a.labels?.[0] || "Berita"}
                    </span>
                    <div className="berita-card-title">{a.title}</div>
                    {a.excerpt && <p className="berita-card-excerpt">{a.excerpt}</p>}
                    <div className="berita-card-meta-line">
                      {a.publishedAt && (
                        <time className="berita-card-date" dateTime={a.publishedAt}>
                          {formatDateID(a.publishedAt)}
                        </time>
                      )}
                      {a.readMinutes > 0 && (
                        <span className="berita-card-date">
                          &middot; {a.readMinutes} mnt baca
                        </span>
                      )}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
