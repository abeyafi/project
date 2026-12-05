"use client";

import { useMemo, useState } from "react";
import { EDITORIAL_STATUSES, RUBRIC_TYPES, statusBadgeClass } from "./constants";

export default function WritingArchive({ items = [], members = [] }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [rubricFilter, setRubricFilter] = useState("all");

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.user_id, m.display_name])),
    [members]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (rubricFilter !== "all" && item.rubric_type !== rubricFilter) return false;
      if (!q) return true;
      const hay = [
        item.title,
        item.summary,
        item.rubric_type,
        item.references_list,
        item.editorial_notes,
        item.blogger_post_url,
        memberMap.get(item.assignee_id) || "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, search, statusFilter, rubricFilter, memberMap]);

  return (
    <div className="admin-section-block">
      <h2>Arsip Penulisan, Referensi &amp; Publikasi</h2>
      <p className="pub-section-desc">
        Arsip terpusat untuk ide tulisan, draft, naskah revisi, naskah disetujui, artikel
        terbit (termasuk tautan Blogger), serta daftar referensi dan sumber bacaan.
      </p>

      <div className="pub-filter-bar">
        <input
          type="search"
          className="pub-search-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari judul, ringkasan, referensi, atau URL Blogger..."
          aria-label="Cari di arsip penulisan"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter status arsip"
        >
          <option value="all">Semua Tahap Arsip</option>
          {EDITORIAL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={rubricFilter}
          onChange={(e) => setRubricFilter(e.target.value)}
          aria-label="Filter jenis rubrik"
        >
          <option value="all">Semua Rubrik</option>
          {RUBRIC_TYPES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="admin-empty-note">
          Tidak ada naskah dalam arsip yang sesuai dengan pencarian atau filter.
        </p>
      ) : (
        <div className="pub-archive-list">
          {filtered.map((item) => (
            <article className="pub-archive-card" key={item.id}>
              <div className="pub-archive-top">
                <div>
                  <span className="pub-rubric-tag">{item.rubric_type}</span>
                  <h3 className="pub-archive-title">{item.title}</h3>
                </div>
                <span className={`status-badge ${statusBadgeClass(item.status)}`}>
                  {item.status}
                </span>
              </div>

              {item.summary && <p className="pub-archive-summary">{item.summary}</p>}

              <div className="pub-archive-meta">
                <span>
                  PJ: <b>{memberMap.get(item.assignee_id) || "Belum ditugaskan"}</b>
                </span>
                {item.deadline && <span>Deadline: {item.deadline}</span>}
                {item.published_at && (
                  <span>
                    Terbit: {new Date(item.published_at).toLocaleDateString("id-ID")}
                  </span>
                )}
              </div>

              {item.references_list && (
                <div className="pub-archive-box">
                  <strong>Referensi &amp; Sumber Bacaan:</strong>
                  <pre className="pub-ref-pre">{item.references_list}</pre>
                </div>
              )}

              <div className="pub-archive-links">
                {item.document_url && (
                  <a
                    href={item.document_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pub-link-chip"
                  >
                    Buka Dokumen Naskah
                  </a>
                )}
                {item.blogger_post_url && (
                  <a
                    href={item.blogger_post_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pub-link-chip is-published"
                  >
                    Artikel Blogger Terbit
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
