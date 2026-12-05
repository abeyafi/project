"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import { useAdmin } from "../../../hooks/useAdmin";
import { logActivity } from "../../../lib/activityLog";
import {
  EDITORIAL_STATUSES,
  PRIORITIES,
  RUBRIC_TYPES,
  isValidUrl,
  statusBadgeClass,
} from "../../../components/publikasi/constants";
import PublicationAnalytics from "../../../components/publikasi/PublicationAnalytics";
import EditorialCalendar from "../../../components/publikasi/EditorialCalendar";
import WritingArchive from "../../../components/publikasi/WritingArchive";
import EditorialReviewPanel from "../../../components/publikasi/EditorialReviewPanel";
import PublicRelationsPanel from "../../../components/publikasi/PublicRelationsPanel";
import TeamResponsibilitiesPanel from "../../../components/publikasi/TeamResponsibilitiesPanel";

const TABS = [
  { key: "workspace", label: "Editorial Workspace" },
  { key: "calendar", label: "Kalender Editorial" },
  { key: "archive", label: "Arsip Naskah & Referensi" },
  { key: "review", label: "Editorial Review" },
  { key: "pr", label: "Humas & Rilis" },
  { key: "analytics", label: "Analitik Publikasi" },
  { key: "team", label: "Pembagian Peran" },
];

const EMPTY_FORM = {
  title: "",
  summary: "",
  rubric_type: "Artikel",
  status: "Idea",
  priority: "Normal",
  assignee_id: "",
  deadline: "",
  scheduled_publish_at: "",
  document_url: "",
  references_list: "",
  editorial_notes: "",
  revision_notes: "",
  blogger_post_url: "",
  blogger_post_id: "",
  blogger_publish_status: "not_published",
};

export default function DivisiPublikasiPage() {
  const {
    session,
    isSuperAdmin,
    isPublikasiMember,
    isPublikasiLead,
    canAccessPrContacts,
  } = useAdmin();

  const [activeTab, setActiveTab] = useState("workspace");
  const [items, setItems] = useState([]);
  const [members, setMembers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [history, setHistory] = useState([]);
  const [prContacts, setPrContacts] = useState([]);
  const [prLogs, setPrLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [noticeMsg, setNoticeMsg] = useState("");

  // Form & Filter Workspace
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [rubricFilter, setRubricFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  async function loadAll() {
    setLoading(true);
    setErrorMsg("");
    try {
      const [
        { data: itemsData, error: itemsErr },
        { data: membersData, error: membersErr },
        { data: revData },
        { data: histData },
        { data: prLogData },
      ] = await Promise.all([
        supabase
          .from("publikasi_items")
          .select("*")
          .order("updated_at", { ascending: false }),
        supabase
          .from("publikasi_members")
          .select("*")
          .order("created_at", { ascending: true }),
        supabase
          .from("publikasi_reviews")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("publikasi_status_history")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(150),
        supabase
          .from("publikasi_pr_logs")
          .select("*")
          .order("interaction_date", { ascending: false })
          .limit(100),
      ]);

      if (itemsErr) throw itemsErr;
      if (membersErr) throw membersErr;

      setItems(itemsData || []);
      setMembers(membersData || []);
      setReviews(revData || []);
      setHistory(histData || []);
      setPrLogs(prLogData || []);

      if (canAccessPrContacts) {
        const { data: contactsData } = await supabase
          .from("publikasi_pr_contacts")
          .select("*")
          .order("created_at", { ascending: false });
        setPrContacts(contactsData || []);
      } else {
        setPrContacts([]);
      }
    } catch (err) {
      setErrorMsg(
        err?.message ||
          "Gagal memuat data Publication Workspace. Pastikan migrasi SQL Divisi Publikasi sudah dijalankan."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [canAccessPrContacts]);

  const memberNameMap = useMemo(
    () => new Map(members.map((m) => [m.user_id, m.display_name])),
    [members]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (statusFilter !== "all" && it.status !== statusFilter) return false;
      if (rubricFilter !== "all" && it.rubric_type !== rubricFilter) return false;
      if (!q) return true;
      return [
        it.title,
        it.summary,
        it.rubric_type,
        it.editorial_notes,
        memberNameMap.get(it.assignee_id) || "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [items, statusFilter, rubricFilter, searchQuery, memberNameMap]);

  function startEdit(item) {
    setEditingId(item.id);
    setActiveTab("workspace");
    setForm({
      title: item.title || "",
      summary: item.summary || "",
      rubric_type: item.rubric_type || "Artikel",
      status: item.status || "Idea",
      priority: item.priority || "Normal",
      assignee_id: item.assignee_id || "",
      deadline: item.deadline || "",
      scheduled_publish_at: item.scheduled_publish_at
        ? item.scheduled_publish_at.slice(0, 16)
        : "",
      document_url: item.document_url || "",
      references_list: item.references_list || "",
      editorial_notes: item.editorial_notes || "",
      revision_notes: item.revision_notes || "",
      blogger_post_url: item.blogger_post_url || "",
      blogger_post_id: item.blogger_post_id || "",
      blogger_publish_status: item.blogger_publish_status || "not_published",
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrorMsg("");
  }

  async function handleSaveItem(e) {
    e.preventDefault();
    setErrorMsg("");
    setNoticeMsg("");

    if (!form.title.trim()) {
      setErrorMsg("Judul tulisan / pekerjaan editorial wajib diisi.");
      return;
    }
    if (
      !isValidUrl(form.document_url) ||
      !isValidUrl(form.blogger_post_url)
    ) {
      setErrorMsg("URL dokumen atau URL Blogger harus diawali http:// atau https://.");
      return;
    }

    const isPublished = form.status === "Published";
    if (isPublished && form.blogger_post_url.trim() && !isValidUrl(form.blogger_post_url)) {
      setErrorMsg("URL artikel Blogger tidak valid.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        summary: form.summary.trim(),
        rubric_type: form.rubric_type,
        status: form.status,
        priority: form.priority,
        assignee_id: form.assignee_id || null,
        deadline: form.deadline || null,
        scheduled_publish_at: form.scheduled_publish_at
          ? new Date(form.scheduled_publish_at).toISOString()
          : null,
        document_url: form.document_url.trim(),
        references_list: form.references_list.trim(),
        editorial_notes: form.editorial_notes.trim(),
        revision_notes: form.revision_notes.trim(),
        blogger_post_url: form.blogger_post_url.trim(),
        blogger_post_id: form.blogger_post_id.trim(),
        blogger_publish_status: isPublished
          ? "published"
          : form.blogger_publish_status || "not_published",
        published_at: isPublished ? new Date().toISOString() : null,
      };

      if (editingId) {
        const { data, error } = await supabase
          .from("publikasi_items")
          .update(payload)
          .eq("id", editingId)
          .select()
          .single();
        if (error) throw error;
        setItems((prev) => prev.map((it) => (it.id === editingId ? data : it)));
        await logActivity({
          action: isPublished ? "publish" : "update",
          entityType: "publikasi_items",
          entityId: data.id,
          description: `Memperbarui naskah editorial "${data.title}" (status: ${data.status})`,
        });
        setNoticeMsg("Naskah editorial berhasil diperbarui.");
      } else {
        const { data, error } = await supabase
          .from("publikasi_items")
          .insert({ ...payload, created_by: session?.user?.id || null })
          .select()
          .single();
        if (error) throw error;
        setItems((prev) => [data, ...prev]);
        await logActivity({
          action: "create",
          entityType: "publikasi_items",
          entityId: data.id,
          description: `Menambahkan ide/naskah "${data.title}" (${data.rubric_type})`,
        });
        setNoticeMsg("Ide / naskah editorial baru berhasil disimpan.");
      }

      const { data: histData } = await supabase
        .from("publikasi_status_history")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(150);
      setHistory(histData || []);
      resetForm();
    } catch (err) {
      setErrorMsg(err?.message || "Gagal menyimpan naskah editorial.");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatusChange(item, nextStatus) {
    setErrorMsg("");
    setNoticeMsg("");
    if (nextStatus === "Approved" && !isPublikasiLead) {
      setErrorMsg("Persetujuan (Approved) hanya dapat dilakukan oleh Ketua Divisi atau Super Admin.");
      return;
    }
    const { data, error } = await supabase
      .from("publikasi_items")
      .update({
        status: nextStatus,
        blogger_publish_status:
          nextStatus === "Published" ? "published" : item.blogger_publish_status,
        published_at:
          nextStatus === "Published"
            ? item.published_at || new Date().toISOString()
            : item.published_at,
      })
      .eq("id", item.id)
      .select()
      .single();
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setItems((prev) => prev.map((it) => (it.id === item.id ? data : it)));
    await logActivity({
      action: nextStatus === "Published" ? "publish" : "update",
      entityType: "publikasi_items",
      entityId: item.id,
      description: `Mengubah status "${item.title}" menjadi ${nextStatus}`,
    });
    const { data: histData } = await supabase
      .from("publikasi_status_history")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(150);
    setHistory(histData || []);
    setNoticeMsg(`Status "${item.title}" diubah menjadi ${nextStatus}.`);
  }

  async function handleDeleteItem(item) {
    setErrorMsg("");
    const { error } = await supabase
      .from("publikasi_items")
      .delete()
      .eq("id", item.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== item.id));
    await logActivity({
      action: "delete",
      entityType: "publikasi_items",
      entityId: item.id,
      description: `Menghapus naskah editorial "${item.title}"`,
    });
    setNoticeMsg(`Naskah "${item.title}" dihapus.`);
  }

  async function handleSubmitReview({
    item,
    checks,
    finalApproved,
    decisionStatus,
    revisionFeedback,
  }) {
    setErrorMsg("");
    setNoticeMsg("");
    const reviewerLabel = session?.user?.email || "Editor";
    const { data: revRow, error: revErr } = await supabase
      .from("publikasi_reviews")
      .insert({
        item_id: item.id,
        reviewer_id: session?.user?.id || null,
        reviewer_name: reviewerLabel,
        ...checks,
        final_approved: Boolean(finalApproved),
        decision_status: decisionStatus,
        revision_feedback: revisionFeedback,
      })
      .select()
      .single();
    if (revErr) {
      setErrorMsg(revErr.message);
      return;
    }

    const { data: updatedItem, error: updErr } = await supabase
      .from("publikasi_items")
      .update({
        status: decisionStatus,
        revision_notes: revisionFeedback || item.revision_notes,
        published_at:
          decisionStatus === "Published"
            ? item.published_at || new Date().toISOString()
            : item.published_at,
        blogger_publish_status:
          decisionStatus === "Published" ? "published" : item.blogger_publish_status,
      })
      .eq("id", item.id)
      .select()
      .single();
    if (updErr) {
      setErrorMsg(updErr.message);
      return;
    }

    setReviews((prev) => [revRow, ...prev]);
    setItems((prev) => prev.map((it) => (it.id === item.id ? updatedItem : it)));
    const { data: histData } = await supabase
      .from("publikasi_status_history")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(150);
    setHistory(histData || []);

    await logActivity({
      action: "update",
      entityType: "publikasi_reviews",
      entityId: revRow.id,
      description: `Review naskah "${item.title}" -> ${decisionStatus}`,
    });
    setNoticeMsg(`Hasil review untuk "${item.title}" tersimpan (${decisionStatus}).`);
  }

  async function handleAddContact(payload) {
    const { data, error } = await supabase
      .from("publikasi_pr_contacts")
      .insert({ ...payload, owner_id: session?.user?.id || null })
      .select()
      .single();
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setPrContacts((prev) => [data, ...prev]);
    await logActivity({
      action: "create",
      entityType: "publikasi_pr_contacts",
      entityId: data.id,
      description: `Menambahkan kontak Humas: ${data.full_name} (${data.category})`,
    });
    setNoticeMsg("Kontak eksternal berhasil disimpan.");
  }

  async function handleAddPrLog(payload) {
    const { data, error } = await supabase
      .from("publikasi_pr_logs")
      .insert({ ...payload, created_by: session?.user?.id || null })
      .select()
      .single();
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setPrLogs((prev) => [data, ...prev]);
    await logActivity({
      action: "create",
      entityType: "publikasi_pr_logs",
      entityId: data.id,
      description: `Mencatat ${data.log_type}: ${data.subject}`,
    });
    setNoticeMsg("Catatan komunikasi / rilis berhasil disimpan.");
  }

  async function handleSaveMember(memberPayload) {
    const { data, error } = await supabase
      .from("publikasi_members")
      .upsert(
        {
          user_id: memberPayload.user_id,
          display_name: memberPayload.display_name,
          focus_role: memberPayload.focus_role,
          can_approve: Boolean(memberPayload.can_approve),
          can_manage_pr: Boolean(memberPayload.can_manage_pr),
          is_active: memberPayload.is_active !== false,
          notes: memberPayload.notes || "",
          assigned_by: session?.user?.id || null,
        },
        { onConflict: "user_id" }
      )
      .select()
      .single();
    if (error) throw error;
    setMembers((prev) => {
      const idx = prev.findIndex((m) => m.user_id === data.user_id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = data;
        return copy;
      }
      return [...prev, data];
    });
    await logActivity({
      action: "role_change",
      entityType: "publikasi_members",
      entityId: data.id,
      description: `Mengatur peran Divisi Publikasi untuk ${data.display_name} (${data.focus_role})`,
    });
    setNoticeMsg(`Penugasan ${data.display_name} berhasil disimpan.`);
  }

  if (loading) {
    return <div className="admin-loading">Memuat Publication Workspace...</div>;
  }

  if (!isPublikasiMember && !isSuperAdmin) {
    return (
      <div className="admin-page">
        <div className="admin-page-head">
          <h1>Publication Workspace — Divisi Publikasi</h1>
          <p>Akses terbatas untuk anggota terdaftar Divisi Publikasi dan Super Admin.</p>
        </div>
        <div className="admin-section-block">
          <h2>Akses Belum Diaktifkan</h2>
          <p className="admin-empty-note">
            Akun kamu belum terdaftar sebagai anggota aktif pada tabel{" "}
            <code>publikasi_members</code>. Hubungi Ketua Divisi Publikasi atau Super Admin
            untuk mengaktifkan akses workspace.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <h1>Publication Workspace — Divisi Publikasi</h1>
        <p>
          Manajemen editorial, kalender, arsip naskah &amp; referensi, review, humas eksternal,
          analitik, serta pelacakan metadata terbit Blogger.
        </p>
      </div>

      {errorMsg && (
        <div className="draft-preview-banner" role="alert">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="pub-notice-banner" role="status">
          {noticeMsg}
        </div>
      )}

      <div className="pub-tab-row" role="tablist" aria-label="Navigasi Divisi Publikasi">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={activeTab === t.key}
            className={`admin-filter-chip${activeTab === t.key ? " active" : ""}`}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === "workspace" && (
        <div className="pub-workspace-stack">
          <div className="admin-section-block">
            <h2>{editingId ? "Edit Naskah / Ide Editorial" : "Ajukan Ide / Naskah Baru"}</h2>
            <form onSubmit={handleSaveItem} className="pub-form-stack">
              <div className="pub-form-grid-2">
                <label>
                  <span>Judul Tulisan / Rilis *</span>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Contoh: Opini Literasi Riset Mahasiswa..."
                    required
                  />
                </label>

                <label>
                  <span>Jenis Rubrik</span>
                  <select
                    value={form.rubric_type}
                    onChange={(e) => setForm({ ...form, rubric_type: e.target.value })}
                  >
                    {RUBRIC_TYPES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Status Pengerjaan</span>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    {EDITORIAL_STATUSES.map((st) => (
                      <option
                        key={st}
                        value={st}
                        disabled={st === "Approved" && !isPublikasiLead}
                      >
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Prioritas</span>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Penanggung Jawab</span>
                  <select
                    value={form.assignee_id}
                    onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}
                  >
                    <option value="">— Belum ditugaskan —</option>
                    {members.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.display_name} ({m.focus_role})
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Deadline Naskah</span>
                  <input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                  />
                </label>

                <label>
                  <span>Jadwal Terbit (Opsional)</span>
                  <input
                    type="datetime-local"
                    value={form.scheduled_publish_at}
                    onChange={(e) =>
                      setForm({ ...form, scheduled_publish_at: e.target.value })
                    }
                  />
                </label>

                <label>
                  <span>Tautan Dokumen Kerja (Docs / Drive)</span>
                  <input
                    type="url"
                    value={form.document_url}
                    onChange={(e) => setForm({ ...form, document_url: e.target.value })}
                    placeholder="https://docs.google.com/..."
                  />
                </label>
              </div>

              <label>
                <span>Deskripsi / Ringkasan Gagasan</span>
                <textarea
                  rows={2}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Ringkasan angle, tujuan tulisan, atau poin utama..."
                />
              </label>

              <div className="pub-form-grid-2">
                <label>
                  <span>Catatan Editorial</span>
                  <textarea
                    rows={2}
                    value={form.editorial_notes}
                    onChange={(e) =>
                      setForm({ ...form, editorial_notes: e.target.value })
                    }
                    placeholder="Arahan gaya bahasa, struktur, atau catatan editor..."
                  />
                </label>

                <label>
                  <span>Referensi &amp; Sumber Bacaan</span>
                  <textarea
                    rows={2}
                    value={form.references_list}
                    onChange={(e) =>
                      setForm({ ...form, references_list: e.target.value })
                    }
                    placeholder="Daftar jurnal, buku, data resmi, atau tautan rujukan..."
                  />
                </label>
              </div>

              <div className="pub-form-grid-2">
                <label>
                  <span>URL Artikel Blogger (Setelah Terbit di Blogger)</span>
                  <input
                    type="url"
                    value={form.blogger_post_url}
                    onChange={(e) =>
                      setForm({ ...form, blogger_post_url: e.target.value })
                    }
                    placeholder="https://...blogspot.com/..."
                  />
                </label>

                <label>
                  <span>ID Post Blogger (Opsional)</span>
                  <input
                    type="text"
                    value={form.blogger_post_id}
                    onChange={(e) =>
                      setForm({ ...form, blogger_post_id: e.target.value })
                    }
                    placeholder="Contoh: 1234567890123456789"
                  />
                </label>
              </div>

              <div className="pub-form-actions">
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving
                    ? "Menyimpan..."
                    : editingId
                    ? "Simpan Perubahan"
                    : "Simpan Pekerjaan Editorial"}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={resetForm}
                  >
                    Batal Edit
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="admin-section-block">
            <h2>Daftar Pekerjaan Editorial ({filteredItems.length})</h2>
            <div className="pub-filter-bar" style={{ marginBottom: 16 }}>
              <input
                type="search"
                className="pub-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul, rubrik, atau penanggung jawab..."
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">Semua Status</option>
                {EDITORIAL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <select
                value={rubricFilter}
                onChange={(e) => setRubricFilter(e.target.value)}
              >
                <option value="all">Semua Rubrik</option>
                {RUBRIC_TYPES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {filteredItems.length === 0 ? (
              <p className="admin-empty-note">
                Belum ada pekerjaan editorial yang sesuai dengan filter saat ini.
              </p>
            ) : (
              <div className="admin-list-table-wrap">
                <table className="admin-log-table">
                  <thead>
                    <tr>
                      <th>Judul &amp; Rubrik</th>
                      <th>Penanggung Jawab</th>
                      <th>Prioritas &amp; Deadline</th>
                      <th>Status</th>
                      <th>Blogger &amp; Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.title}</strong>
                          <div className="pub-muted-sub">
                            {item.rubric_type}
                            {item.summary ? ` · ${item.summary}` : ""}
                          </div>
                          {item.document_url && (
                            <div style={{ marginTop: 4 }}>
                              <a
                                href={item.document_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="admin-preview-link"
                              >
                                Dokumen Naskah &rarr;
                              </a>
                            </div>
                          )}
                        </td>
                        <td>{memberNameMap.get(item.assignee_id) || "Belum ditugaskan"}</td>
                        <td>
                          <div>Prioritas: {item.priority}</div>
                          <div className="pub-muted-sub">
                            Deadline: {item.deadline || "—"}
                          </div>
                        </td>
                        <td>
                          <span className={`status-badge ${statusBadgeClass(item.status)}`}>
                            {item.status}
                          </span>
                          <div style={{ marginTop: 6 }}>
                            <select
                              aria-label={`Ubah status ${item.title}`}
                              value={item.status}
                              onChange={(e) =>
                                handleQuickStatusChange(item, e.target.value)
                              }
                            >
                              {EDITORIAL_STATUSES.map((st) => (
                                <option
                                  key={st}
                                  value={st}
                                  disabled={st === "Approved" && !isPublikasiLead}
                                >
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td>
                          <div className="pub-row-actions">
                            {item.blogger_post_url && (
                              <a
                                href={item.blogger_post_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="pub-link-chip is-published"
                              >
                                Link Blogger
                              </a>
                            )}
                            <button
                              type="button"
                              className="btn-outline"
                              onClick={() => startEdit(item)}
                            >
                              Edit
                            </button>
                            {isPublikasiLead && (
                              <button
                                type="button"
                                className="btn-outline"
                                onClick={() => handleDeleteItem(item)}
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "calendar" && (
        <EditorialCalendar
          items={items}
          members={members}
          onSelectItem={(item) => startEdit(item)}
        />
      )}

      {activeTab === "archive" && (
        <WritingArchive items={items} members={members} />
      )}

      {activeTab === "review" && (
        <EditorialReviewPanel
          items={items}
          reviews={reviews}
          history={history}
          canApprove={isPublikasiLead}
          onSubmitReview={handleSubmitReview}
        />
      )}

      {activeTab === "pr" && (
        <PublicRelationsPanel
          contacts={prContacts}
          logs={prLogs}
          canAccessContacts={canAccessPrContacts}
          onAddContact={handleAddContact}
          onAddLog={handleAddPrLog}
        />
      )}

      {activeTab === "analytics" && (
        <PublicationAnalytics items={items} members={members} />
      )}

      {activeTab === "team" && (
        <TeamResponsibilitiesPanel
          members={members}
          canManage={isPublikasiLead}
          onSaveMember={handleSaveMember}
        />
      )}
    </div>
  );
}
