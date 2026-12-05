"use client";

import { useEffect, useState } from "react";
import { formatDateID } from "../../lib/bloggerUtils";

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
    }, 380);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="berita-search-wrap">
      <div className="berita-search-box" role="search">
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
      </div>

      {query.trim() !== "" && (
        <div className="berita-search-panel" aria-live="polite">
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
              <>
                <p className="berita-search-status">
                  Menampilkan {results.length} hasil untuk &ldquo;{query.trim()}&rdquo;
                </p>
                <div className="berita-grid" style={{ marginTop: 18 }}>
                  {results.map((a) => (
                    <a className="berita-card" href={`/berita/${a.slug}`} key={a.id}>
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
                        <span className="berita-card-category">
                          {a.labels?.[0] || "Berita"}
                        </span>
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
              </>
            )
          )}
        </div>
      )}
    </div>
  );
}
