"use client";

import { useState } from "react";
import { FOCUS_ROLES } from "./constants";

export default function TeamResponsibilitiesPanel({
  members = [],
  canManage = false,
  onSaveMember,
}) {
  const [userIdInput, setUserIdInput] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [focusRole, setFocusRole] = useState("writer");
  const [canApprove, setCanApprove] = useState(false);
  const [canManagePr, setCanManagePr] = useState(false);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function handleAddOrUpdate(e) {
    e.preventDefault();
    setErr("");
    if (!canManage) {
      setErr("Pengaturan peran dan penugasan anggota dilakukan oleh Ketua Divisi atau Super Admin.");
      return;
    }
    if (!userIdInput.trim() || !displayName.trim()) {
      setErr("User ID (UUID Supabase Auth) dan nama anggota wajib diisi.");
      return;
    }
    setBusy(true);
    try {
      await onSaveMember({
        user_id: userIdInput.trim(),
        display_name: displayName.trim(),
        focus_role: focusRole,
        can_approve: focusRole === "head" ? true : canApprove,
        can_manage_pr: focusRole === "head" || focusRole === "research_pr" ? true : canManagePr,
        is_active: true,
        notes: notes.trim(),
      });
      setUserIdInput("");
      setDisplayName("");
      setNotes("");
    } catch (ex) {
      setErr(ex.message || "Gagal menyimpan peran anggota.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pub-two-col">
      <div className="admin-section-block">
        <h2>Pembagian Tanggung Jawab Divisi Publikasi</h2>
        <p className="pub-section-desc">
          Penugasan bersifat dinamis dan dapat diubah kapan saja sesuai kebutuhan kepengurusan.
          Tidak dikunci pada akun atau nama tertentu.
        </p>

        {members.length === 0 ? (
          <p className="admin-empty-note">Belum ada anggota Divisi Publikasi yang terdaftar.</p>
        ) : (
          <div className="pub-member-list">
            {members.map((m) => (
              <div className="pub-member-card" key={m.id || m.user_id}>
                <div className="pub-history-top">
                  <div>
                    <strong>{m.display_name}</strong>
                    <div className="pub-muted-sub">
                      Peran: <b>{m.focus_role}</b> ·{" "}
                      {m.is_active ? "Aktif" : "Nonaktif"}
                    </div>
                  </div>
                  <span className={`role-badge ${m.focus_role === "head" ? "super" : "admin"}`}>
                    {m.focus_role}
                  </span>
                </div>
                <div className="pub-member-caps">
                  <span>Approve: {m.can_approve ? "Ya" : "Tidak"}</span>
                  <span>·</span>
                  <span>Humas: {m.can_manage_pr ? "Ya" : "Tidak"}</span>
                </div>
                {m.notes && <p className="pub-feedback-text">{m.notes}</p>}
                {canManage && (
                  <div className="pub-member-actions">
                    <select
                      aria-label={`Ubah peran ${m.display_name}`}
                      value={m.focus_role}
                      onChange={(e) =>
                        onSaveMember({
                          ...m,
                          focus_role: e.target.value,
                          can_approve: e.target.value === "head" ? true : m.can_approve,
                          can_manage_pr:
                            e.target.value === "head" || e.target.value === "research_pr"
                              ? true
                              : m.can_manage_pr,
                        })
                      }
                    >
                      {FOCUS_ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="admin-section-block">
        <h2>Tambah / Perbarui Penugasan Anggota</h2>
        {err && (
          <div className="draft-preview-banner" role="alert">
            {err}
          </div>
        )}
        <form onSubmit={handleAddOrUpdate} className="pub-form-stack">
          <label>
            <span>User ID (UUID Auth Supabase) *</span>
            <input
              type="text"
              value={userIdInput}
              onChange={(e) => setUserIdInput(e.target.value)}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              disabled={!canManage}
              required
            />
          </label>
          <label>
            <span>Nama Anggota *</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nama lengkap / panggilan"
              disabled={!canManage}
              required
            />
          </label>
          <label>
            <span>Tanggung Jawab Fokus</span>
            <select
              value={focusRole}
              onChange={(e) => setFocusRole(e.target.value)}
              disabled={!canManage}
            >
              {FOCUS_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className="pub-check-row">
            <input
              type="checkbox"
              checked={focusRole === "head" ? true : canApprove}
              onChange={(e) => setCanApprove(e.target.checked)}
              disabled={!canManage || focusRole === "head"}
            />
            <span>Hak persetujuan akhir naskah (Approve)</span>
          </label>
          <label className="pub-check-row">
            <input
              type="checkbox"
              checked={
                focusRole === "head" || focusRole === "research_pr" ? true : canManagePr
              }
              onChange={(e) => setCanManagePr(e.target.checked)}
              disabled={
                !canManage || focusRole === "head" || focusRole === "research_pr"
              }
            />
            <span>Hak akses direktori &amp; pencatatan Humas eksternal</span>
          </label>
          <label>
            <span>Catatan Penugasan</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={!canManage}
            />
          </label>
          <button type="submit" className="btn-primary" disabled={!canManage || busy}>
            {busy ? "Menyimpan..." : "Simpan Penugasan"}
          </button>
        </form>
      </div>
    </div>
  );
}
