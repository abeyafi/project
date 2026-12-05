"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import EditableText from "../../../components/EditableText";
import EditablePhoto from "../../../components/EditablePhoto";
import { logActivity } from "../../../lib/activityLog";
import { slugify, uniqueSlugSuffix } from "../../../lib/slugify";
import { useConfirm } from "../../../hooks/useConfirm";

const FILTERS = [
  { key: "all", label: "Semua" },
  { key: "draft", label: "Draft" },
  { key: "published", label: "Published" },
  { key: "archived", label: "Archived" },
];

export default function AdminProgramPage() {
  const { confirm, ConfirmDialog } = useConfirm();
  const [divisions, setDivisions] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [divisionFilter, setDivisionFilter] = useState("all");
  const [toast, setToast] = useState("");

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  }

  async function triggerRevalidate(divisionId, programSlug) {
    const divSlug = divisions.find((d) => d.id === divisionId)?.slug;
    const paths = ["/"];
    if (divSlug) {
      paths.push(`/program/${divSlug}`);
      if (programSlug) paths.push(`/program/${divSlug}/${programSlug}`);
    }
    fetch("/api/revalidate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paths }),
    }).catch(() => {});
  }

  async function load() {
    const [{ data: div }, { data: progs }] = await Promise.all([
      supabase.from("bidang").select("id, title, slug").order("sort_order"),
      supabase.from("programs").select("*").order("sort_order").order("created_at"),
    ]);
    setDivisions(div || []);
    setPrograms(progs || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function updateField(id, field, value) {
    const target = programs.find((p) => p.id === id);
    const patch = { [field]: value, updated_at: new Date().toISOString() };

    if (field === "title" && value && target) {
      const suffix = (target.slug || "").split("-").pop() || uniqueSlugSuffix();
      patch.slug = `${slugify(value)}-${suffix}`;
    }

    const { error } = await supabase.from("programs").update(patch).eq("id", id);
    if (error) {
      alert("Gagal menyimpan perubahan: " + error.message);
      return;
    }

    setPrograms((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    showToast("Perubahan program kerja tersimpan");
    if (target) {
      triggerRevalidate(patch.division_id || target.division_id, patch.slug || target.slug);
    }
  }

  async function moveOrder(program, direction) {
    const list = [...programs];
    const idx = list.findIndex((p) => p.id === program.id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return;

    const other = list[swapIdx];
    const orderA = idx;
    const orderB = swapIdx;

    list[idx] = { ...other, sort_order: orderA };
    list[swapIdx] = { ...program, sort_order: orderB };
    setPrograms(list);

    await Promise.all([
      supabase.from("programs").update({ sort_order: orderA }).eq("id", other.id),
      supabase.from("programs").update({ sort_order: orderB }).eq("id", program.id),
    ]);
    showToast("Urutan program diperbarui");
    triggerRevalidate(program.division_id, program.slug);
  }

  async function addProgram() {
    if (divisions.length === 0) {
      alert("Belum ada data Divisi/Bidang. Tambahkan dulu di section Divisi.");
      return;
    }
    const defaultDivId =
      divisionFilter !== "all" ? divisionFilter : divisions[0].id;
    const title = "Nama program baru";
    const { data, error } = await supabase
      .from("programs")
      .insert({
        division_id: defaultDivId,
        title,
        slug: `${slugify(title)}-${uniqueSlugSuffix()}`,
        status: "draft",
        sort_order: programs.length,
      })
      .select()
      .single();
    if (error) return alert(error.message);
    setPrograms((prev) => [...prev, data]);
    showToast("Draft program baru ditambahkan");
    logActivity({
      action: "create_program",
      entityType: "programs",
      entityId: data.id,
      description: `Membuat draft program: ${title}`,
    });
  }

  async function setStatus(program, status) {
    const { error } = await supabase
      .from("programs")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", program.id);
    if (error) return alert(error.message);

    setPrograms((prev) => prev.map((p) => (p.id === program.id ? { ...p, status } : p)));
    const actionMap = {
      published: "publish_program",
      draft: "unpublish_program",
      archived: "archive_program",
    };
    showToast(`Status program diubah menjadi ${status}`);
    triggerRevalidate(program.division_id, program.slug);
    logActivity({
      action: actionMap[status] || "update_program",
      entityType: "programs",
      entityId: program.id,
      description: `Program "${program.title}" diubah status ke ${status}`,
    });
  }

  async function removeProgram(program) {
    if (!(await confirm(`Hapus program "${program.title}"? Program ini akan dihapus dari sistem.`)))
      return;
    const { error } = await supabase.from("programs").delete().eq("id", program.id);
    if (error) return alert(error.message);

    setPrograms((prev) => prev.filter((p) => p.id !== program.id));
    showToast("Program kerja dihapus");
    triggerRevalidate(program.division_id, program.slug);
    logActivity({
      action: "delete_program",
      entityType: "programs",
      entityId: program.id,
      description: `Menghapus program: ${program.title}`,
    });
  }

  const filtered = programs.filter((p) => {
    const matchStatus = filter === "all" || p.status === filter;
    const matchDiv = divisionFilter === "all" || String(p.division_id) === String(divisionFilter);
    return matchStatus && matchDiv;
  });

  if (loading) return <div className="admin-loading">Memuat...</div>;

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <h1>Program Kerja</h1>
        <p>
          Kelola program kerja tiap divisi/bidang. Klik langsung pada teks atau gambar untuk
          mengedit secara real-time ke Supabase.
        </p>
      </div>

      {toast && (
        <div
          role="status"
          style={{
            position: "fixed",
            bottom: 20,
            right: 20,
            zIndex: 120,
            background: "var(--navy)",
            color: "var(--white)",
            padding: "10px 16px",
            borderRadius: 4,
            fontSize: 13,
            boxShadow: "0 8px 24px rgba(11,31,58,0.25)",
          }}
        >
          {toast}
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 20 }}>
        <button className="edit-btn" onClick={addProgram}>
          + Tambah Program
        </button>

        {divisions.length > 0 && (
          <select
            className="admin-select"
            aria-label="Filter berdasarkan divisi"
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            style={{ minHeight: 38 }}
          >
            <option value="all">Semua Divisi ({programs.length})</option>
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="admin-filter-row">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`admin-filter-chip${filter === f.key ? " active" : ""}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="admin-section-block">
          <p className="admin-empty-note">Belum ada program kerja pada filter ini.</p>
        </div>
      ) : (
        <div className="admin-article-list">
          {filtered.map((p, idx) => (
            <div className="admin-article-card" key={p.id}>
              <EditablePhoto
                className="admin-article-thumb"
                url={p.image_url}
                alt={p.title}
                isAdmin={true}
                pathPrefix="programs"
                aspect={16 / 9}
                cornerButton
                entityType="programs"
                entityId={p.id}
                onSaved={(url) => updateField(p.id, "image_url", url)}
              />
              <div className="admin-article-body">
                <div className="admin-article-top">
                  <span className={`status-badge ${p.status}`}>{p.status}</span>
                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <button
                      type="button"
                      className="edit-btn small outline"
                      title="Naikkan urutan"
                      disabled={idx === 0}
                      onClick={() => moveOrder(p, -1)}
                    >
                      &uarr;
                    </button>
                    <button
                      type="button"
                      className="edit-btn small outline"
                      title="Turunkan urutan"
                      disabled={idx === filtered.length - 1}
                      onClick={() => moveOrder(p, 1)}
                    >
                      &darr;
                    </button>
                    {divisions.length > 0 && (
                      <a
                        href={`/program/${divisions.find((d) => d.id === p.division_id)?.slug || ""}/${p.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="admin-preview-link"
                      >
                        Lihat Halaman &#8599;
                      </a>
                    )}
                  </div>
                </div>

                <EditableText
                  as="div"
                  className="admin-article-title"
                  value={p.title}
                  isAdmin={true}
                  onSave={(v) => updateField(p.id, "title", v)}
                />

                <label className="admin-select-label">
                  Divisi
                  <select
                    className="admin-select"
                    value={p.division_id || ""}
                    onChange={(e) => updateField(p.id, "division_id", e.target.value)}
                  >
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </label>

                <EditableText
                  as="div"
                  className="admin-article-excerpt"
                  value={p.description}
                  isAdmin={true}
                  multiline
                  placeholder="(klik untuk mengisi deskripsi program)"
                  onSave={(v) => updateField(p.id, "description", v)}
                />
                <EditableText
                  as="div"
                  className="admin-article-excerpt"
                  value={p.objective}
                  isAdmin={true}
                  multiline
                  placeholder="(klik untuk mengisi tujuan & sasaran program)"
                  onSave={(v) => updateField(p.id, "objective", v)}
                />

                <div className="admin-article-meta-row" style={{ flexWrap: "wrap" }}>
                  <EditableText
                    value={p.person_in_charge}
                    isAdmin={true}
                    placeholder="(penanggung jawab)"
                    onSave={(v) => updateField(p.id, "person_in_charge", v)}
                  />
                  <label className="admin-date-label">
                    Mulai
                    <input
                      type="date"
                      className="admin-select"
                      value={p.start_date || ""}
                      onChange={(e) => updateField(p.id, "start_date", e.target.value)}
                    />
                  </label>
                  <label className="admin-date-label">
                    Selesai
                    <input
                      type="date"
                      className="admin-select"
                      value={p.end_date || ""}
                      onChange={(e) => updateField(p.id, "end_date", e.target.value)}
                    />
                  </label>
                </div>

                <div className="admin-article-actions">
                  {p.status !== "draft" && (
                    <button className="edit-btn small outline" onClick={() => setStatus(p, "draft")}>
                      Jadikan Draft
                    </button>
                  )}
                  {p.status !== "published" && (
                    <button className="edit-btn small" onClick={() => setStatus(p, "published")}>
                      Publish
                    </button>
                  )}
                  {p.status !== "archived" && (
                    <button
                      className="edit-btn small outline"
                      onClick={() => setStatus(p, "archived")}
                    >
                      Arsipkan
                    </button>
                  )}
                  <button className="edit-btn small danger" onClick={() => removeProgram(p)}>
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {ConfirmDialog}
    </div>
  );
}
