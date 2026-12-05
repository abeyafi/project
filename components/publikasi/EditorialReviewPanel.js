"use client";

import { useState } from "react";
import { REVIEW_CHECKLIST_ITEMS, statusBadgeClass } from "./constants";

export default function EditorialReviewPanel({
  items = [],
  reviews = [],
  history = [],
  canApprove = false,
  onSubmitReview,
}) {
  const reviewableItems = items.filter((i) => i.status !== "Archived");
  const [selectedId, setSelectedId] = useState(reviewableItems[0]?.id || "");
  const [checks, setChecks] = useState({
    check_fact_accuracy: false,
    check_clarity: false,
    check_structure: false,
    check_grammar: false,
    check_org_identity: false,
    check_references: false,
  });
  const [decisionStatus, setDecisionStatus] = useState("Under Review");
  const [revisionFeedback, setRevisionFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  const activeItem =
    reviewableItems.find((i) => i.id === selectedId) || reviewableItems[0] || null;

  const itemReviews = activeItem
    ? reviews.filter((r) => r.item_id === activeItem.id)
    : [];
  const itemHistory = activeItem
    ? history.filter((h) => h.item_id === activeItem.id)
    : [];

  const allChecked = REVIEW_CHECKLIST_ITEMS.every((c) => Boolean(checks[c.key]));

  function toggleCheck(key) {
    setChecks((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!activeItem || !onSubmitReview) return;
    if (decisionStatus === "Approved" && (!canApprove || !allChecked)) {
      return;
    }
    setBusy(true);
    try {
      await onSubmitReview({
        item: activeItem,
        checks,
        finalApproved: decisionStatus === "Approved",
        decisionStatus,
        revisionFeedback: revisionFeedback.trim(),
      });
      setRevisionFeedback("");
    } finally {
      setBusy(false);
    }
  }

  if (reviewableItems.length === 0) {
    return (
      <div className="admin-section-block">
        <h2>Editorial Review</h2>
        <p className="admin-empty-note">Belum ada naskah aktif untuk di-review.</p>
      </div>
    );
  }

  return (
    <div className="pub-two-col">
      <div className="admin-section-block">
        <h2>Checklist Editorial Review</h2>
        <form onSubmit={handleSave} className="pub-form-stack">
          <label>
            <span>Pilih Naskah</span>
            <select
              value={activeItem?.id || ""}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {reviewableItems.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.title} ({it.status})
                </option>
              ))}
            </select>
          </label>

          {activeItem?.document_url && (
            <div className="pub-doc-link-box">
              <span>Dokumen Naskah: </span>
              <a
                href={activeItem.document_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {activeItem.document_url}
              </a>
            </div>
          )}

          <div className="pub-checklist-box">
            {REVIEW_CHECKLIST_ITEMS.map((c) => (
              <label key={c.key} className="pub-check-row">
                <input
                  type="checkbox"
                  checked={Boolean(checks[c.key])}
                  onChange={() => toggleCheck(c.key)}
                />
                <span>{c.label}</span>
              </label>
            ))}
          </div>

          <label>
            <span>Keputusan Review</span>
            <select
              value={decisionStatus}
              onChange={(e) => setDecisionStatus(e.target.value)}
            >
              <option value="Under Review">Under Review</option>
              <option value="Revision">Revision (Perlu Revisi)</option>
              <option value="Approved" disabled={!canApprove || !allChecked}>
                Approved (Persetujuan Akhir)
              </option>
              <option value="Published" disabled={!canApprove}>
                Published (Tandai Terbit)
              </option>
            </select>
          </label>

          {!canApprove && (
            <p className="pub-helper-warn">
              Persetujuan akhir (Approved) memerlukan wewenang Ketua Divisi Publikasi atau
              Super Admin. Kamu tetap dapat mencatat checklist dan catatan revisi.
            </p>
          )}
          {canApprove && !allChecked && (
            <p className="pub-helper-note">
              Lengkapi seluruh 6 poin checklist sebelum memilih keputusan Approved.
            </p>
          )}

          <label>
            <span>Catatan Revisi / Masukan Editor</span>
            <textarea
              rows={3}
              value={revisionFeedback}
              onChange={(e) => setRevisionFeedback(e.target.value)}
              placeholder="Tuliskan catatan perbaikan struktur, data, referensi, atau gaya bahasa..."
            />
          </label>

          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Menyimpan review..." : "Simpan Hasil Review"}
          </button>
        </form>
      </div>

      <div className="admin-section-block">
        <h2>Riwayat Review &amp; Status</h2>
        {activeItem && (
          <div className="pub-active-item-banner">
            <strong>{activeItem.title}</strong>
            <span className={`status-badge ${statusBadgeClass(activeItem.status)}`}>
              {activeItem.status}
            </span>
          </div>
        )}

        <h3 className="pub-sub-heading">Catatan Review ({itemReviews.length})</h3>
        {itemReviews.length === 0 ? (
          <p className="admin-empty-note">Belum ada catatan review untuk naskah ini.</p>
        ) : (
          <ul className="pub-simple-list">
            {itemReviews.map((rv) => (
              <li key={rv.id} className="pub-history-entry">
                <div className="pub-history-top">
                  <strong>{rv.reviewer_name || "Editor"}</strong>
                  <span className="pub-mono-muted">
                    {new Date(rv.created_at).toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="pub-muted-sub">
                  Keputusan: <b>{rv.decision_status}</b> · Persetujuan akhir:{" "}
                  {rv.final_approved ? "Ya" : "Belum"}
                </div>
                {rv.revision_feedback && <p className="pub-feedback-text">{rv.revision_feedback}</p>}
              </li>
            ))}
          </ul>
        )}

        <h3 className="pub-sub-heading" style={{ marginTop: 20 }}>
          Riwayat Perubahan Status ({itemHistory.length})
        </h3>
        {itemHistory.length === 0 ? (
          <p className="admin-empty-note">Belum ada riwayat perubahan status.</p>
        ) : (
          <ul className="pub-simple-list">
            {itemHistory.map((h) => (
              <li key={h.id} className="pub-history-entry">
                <div className="pub-history-top">
                  <span>
                    {h.from_status ? `${h.from_status} -> ` : ""}
                    <b>{h.to_status}</b>
                  </span>
                  <span className="pub-mono-muted">
                    {new Date(h.created_at).toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="pub-muted-sub">
                  Oleh: {h.actor_label || "Sistem"}
                  {h.note ? ` · ${h.note}` : ""}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
