"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAdmin } from "../hooks/useAdmin";
import { useConfirm } from "../hooks/useConfirm";
import EditableText from "./EditableText";
import EditablePhoto from "./EditablePhoto";
import SectionSkeleton from "./SectionSkeleton";
import { slugify, uniqueSlugSuffix } from "../lib/slugify";
import "./Divisi.css";

const ANGKA_KATA = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh"];

export default function Divisi() {
  const { isAdmin } = useAdmin();
  const { confirm, ConfirmDialog } = useConfirm();
  const [pimpinan, setPimpinan] = useState([]);
  const [bidangList, setBidangList] = useState([]);
  const [anggotaMap, setAnggotaMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(""); // pesan galat/peringatan untuk admin

  async function load() {
    const [{ data: p }, { data: b }, { data: a }] = await Promise.all([
      supabase.from("pimpinan_inti").select("*").order("sort_order"),
      supabase.from("bidang").select("*").order("sort_order"),
      supabase.from("bidang_anggota").select("*").order("sort_order"),
    ]);
    setPimpinan(p || []);
    setBidangList(b || []);
    const map = {};
    (a || []).forEach((row) => {
      map[row.bidang_id] = map[row.bidang_id] || [];
      map[row.bidang_id].push(row);
    });
    setAnggotaMap(map);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function updatePimpinan(id, field, value) {
    await supabase.from("pimpinan_inti").update({ [field]: value }).eq("id", id);
    setPimpinan((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)));
  }
  async function addPimpinan() {
    const { data } = await supabase
      .from("pimpinan_inti")
      .insert({ name: "Nama", role: "Jabatan", sort_order: pimpinan.length })
      .select()
      .single();
    if (data) setPimpinan((prev) => [...prev, data]);
  }
  async function removePimpinan(id) {
    if (!(await confirm("Hapus dari pimpinan inti?"))) return;
    await supabase.from("pimpinan_inti").delete().eq("id", id);
    setPimpinan((prev) => prev.filter((p) => p.id !== id));
  }

  async function updateBidang(id, field, value) {
    await supabase.from("bidang").update({ [field]: value }).eq("id", id);
    setBidangList((prev) => prev.map((b) => (b.id === id ? { ...b, [field]: value } : b)));
  }

  // --- Tambah / hapus bidang (admin) ---
  async function addBidang() {
    setNotice("");
    const next = bidangList.length + 1;
    // Ikuti format kolom index_no yang sudah ada ("01" bila teks, 1 bila angka).
    const sample = bidangList[bidangList.length - 1]?.index_no;
    const indexNo = typeof sample === "number" ? next : String(next).padStart(2, "0");
    const { data, error } = await supabase
      .from("bidang")
      .insert({
        title: "Nama bidang",
        description: "Deskripsi singkat bidang ini.",
        ketua: "Nama ketua",
        slug: `bidang-baru-${uniqueSlugSuffix()}`,
        index_no: indexNo,
        sort_order: bidangList.length,
      })
      .select()
      .single();
    if (error || !data) {
      setNotice(
        `Gagal menambah bidang${error?.message ? `: ${error.message}` : ""}. ` +
          "Jika pesannya soal policy/RLS, tabel bidang perlu izin INSERT untuk admin."
      );
      return;
    }
    setBidangList((prev) => [...prev, data]);
  }

  async function updateSlug(id, value) {
    setNotice("");
    const slug = slugify(value);
    if (!slug) {
      setNotice("Slug tidak boleh kosong dan hanya boleh berisi huruf, angka, dan tanda hubung.");
      return;
    }
    const { error } = await supabase.from("bidang").update({ slug }).eq("id", id);
    if (error) {
      setNotice(`Slug tidak dapat disimpan: ${error.message}. Mungkin sudah dipakai bidang lain.`);
      return;
    }
    setBidangList((prev) => prev.map((b) => (b.id === id ? { ...b, slug } : b)));
  }

  async function removeBidang(b) {
    setNotice("");
    // Bidang yang masih punya program atau anggota tidak boleh dihapus,
    // supaya data tidak yatim.
    const [{ count: progCount }, { count: memberCount }] = await Promise.all([
      supabase.from("programs").select("id", { count: "exact", head: true }).eq("division_id", b.id),
      supabase.from("bidang_anggota").select("id", { count: "exact", head: true }).eq("bidang_id", b.id),
    ]);
    if ((progCount || 0) > 0 || (memberCount || 0) > 0) {
      setNotice(
        `Bidang "${b.title}" masih memiliki ${progCount || 0} program dan ${memberCount || 0} anggota. ` +
          "Hapus atau pindahkan dulu sebelum menghapus bidang."
      );
      return;
    }
    if (!(await confirm(`Hapus bidang "${b.title}"?`))) return;
    const { error } = await supabase.from("bidang").delete().eq("id", b.id);
    if (error) {
      setNotice(`Gagal menghapus bidang: ${error.message}`);
      return;
    }
    setBidangList((prev) => prev.filter((x) => x.id !== b.id));
  }

  async function addAnggota(bidangId) {
    const { data } = await supabase
      .from("bidang_anggota")
      .insert({ bidang_id: bidangId, name: "Nama anggota", sort_order: (anggotaMap[bidangId]?.length || 0) })
      .select()
      .single();
    if (data) {
      setAnggotaMap((prev) => ({
        ...prev,
        [bidangId]: [...(prev[bidangId] || []), data],
      }));
    }
  }
  async function updateAnggota(bidangId, id, value) {
    await supabase.from("bidang_anggota").update({ name: value }).eq("id", id);
    setAnggotaMap((prev) => ({
      ...prev,
      [bidangId]: prev[bidangId].map((m) => (m.id === id ? { ...m, name: value } : m)),
    }));
  }
  async function removeAnggota(bidangId, id) {
    await supabase.from("bidang_anggota").delete().eq("id", id);
    setAnggotaMap((prev) => ({
      ...prev,
      [bidangId]: prev[bidangId].filter((m) => m.id !== id),
    }));
  }

  if (loading) return <SectionSkeleton theme="paper" minHeight={640} />;

  // Teks jumlah bidang mengikuti data, tidak lagi ditulis manual.
  const jumlah = bidangList.length;
  const jumlahKata = ANGKA_KATA[jumlah] || String(jumlah);
  const bidangIntro =
    jumlah > 0
      ? `${jumlahKata} bidang menjalankan program kerja RISPI di bawah koordinasi pimpinan inti.`
      : "Bidang-bidang menjalankan program kerja RISPI di bawah koordinasi pimpinan inti.";
  // 2 dan 4 bidang ditata 2 kolom agar tidak ada kotak abu-abu kosong di baris terakhir.
  const gridModifier = jumlah === 2 || jumlah === 4 ? " div-grid--2col" : "";

  return (
    <section className="divisi" id="divisi">
      <div className="divisi-inner">
        <div className="bso-head">
          <span className="section-eyebrow on-paper">Struktur</span>
          <h2 className="section-title on-paper reveal">Pengurus dan bidang</h2>
          <p className="section-sub on-paper reveal reveal-delay-1">{bidangIntro}</p>
        </div>

        <div className="anggota-sub" id="pimpinan" style={{ marginTop: 0, scrollMarginTop: 90 }}>
          <div className="anggota-head">
            <h3 className="reveal">Pimpinan inti</h3>
            <span className="reveal">Periode 2026/2027</span>
          </div>
          <div className="anggota-grid reveal">
            {pimpinan.map((m) => (
              <div className="anggota-card" key={m.id}>
                <div className={`anggota-avatar${m.photo_url ? "" : " no-photo"}`}>
                  <EditablePhoto
                    className="avatar-photo-inner"
                    url={m.photo_url}
                    alt={m.name}
                    isAdmin={isAdmin}
                    pathPrefix="members"
                    aspect={1}
                    entityType="pimpinan_inti"
                    entityId={m.id}
                    onSaved={(url) => updatePimpinan(m.id, "photo_url", url)}
                  />
                  <span className="initial-badge">{(m.name || "?")[0]}</span>
                </div>
                <EditableText
                  as="div"
                  className="anggota-name"
                  value={m.name}
                  isAdmin={isAdmin}
                  onSave={(v) => updatePimpinan(m.id, "name", v)}
                />
                <EditableText
                  as="div"
                  className="anggota-role"
                  value={m.role}
                  isAdmin={isAdmin}
                  onSave={(v) => updatePimpinan(m.id, "role", v)}
                />
                {isAdmin && (
                  <button className="edit-btn small danger" onClick={() => removePimpinan(m.id)}>
                    Hapus
                  </button>
                )}
              </div>
            ))}
          </div>
          {isAdmin && (
            <div className="admin-add-card">
              <button className="edit-btn" onClick={addPimpinan}>
                + Tambah pimpinan inti
              </button>
            </div>
          )}
        </div>

        <div className="anggota-sub" id="bidang" style={{ scrollMarginTop: 90 }}>
          <div className="anggota-head">
            <h3 className="reveal">Bidang</h3>
          </div>
          <div className={`div-grid reveal${gridModifier}`}>
            {bidangList.map((b) => (
              <div className="div-card" key={b.id}>
                <div className="div-top">
                  <div className="div-index">{b.index_no}</div>
                  {(isAdmin || b.photo_url) && (
                  <EditablePhoto
                    className="div-photo"
                    url={b.photo_url}
                    alt={b.title}
                    isAdmin={isAdmin}
                    pathPrefix="bidang"
                    aspect={1}
                    entityType="bidang"
                    entityId={b.id}
                    onSaved={(url) => updateBidang(b.id, "photo_url", url)}
                  />
                  )}
                </div>
                <EditableText
                  as="div"
                  className="div-title"
                  value={b.title}
                  isAdmin={isAdmin}
                  onSave={(v) => updateBidang(b.id, "title", v)}
                />
                <EditableText
                  as="div"
                  className="div-desc"
                  value={b.description}
                  isAdmin={isAdmin}
                  multiline
                  onSave={(v) => updateBidang(b.id, "description", v)}
                />
                <div className="div-ketua">
                  <span className="k-label">Ketua bidang</span>
                  <EditableText
                    className="k-name"
                    value={b.ketua}
                    isAdmin={isAdmin}
                    onSave={(v) => updateBidang(b.id, "ketua", v)}
                  />
                </div>
                <div className="div-anggota">
                  <span className="k-label">Anggota</span>
                  <ul>
                    {(anggotaMap[b.id] || []).map((m) => (
                      <li key={m.id}>
                        <EditableText
                          value={m.name}
                          isAdmin={isAdmin}
                          onSave={(v) => updateAnggota(b.id, m.id, v)}
                        />
                        {isAdmin && (
                          <button
                            className="edit-btn small danger"
                            style={{ marginLeft: 8 }}
                            onClick={() => removeAnggota(b.id, m.id)}
                          >
                            &times;
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                  {isAdmin && (
                    <button className="edit-btn small outline" onClick={() => addAnggota(b.id)}>
                      + Tambah anggota
                    </button>
                  )}
                </div>
                {b.slug && (
                  <a className="div-program-link" href={`/program/${b.slug}`}>
                    Lihat Program &rarr;
                  </a>
                )}
                {isAdmin && (
                  <div className="div-admin-tools">
                    <span className="k-label">Slug URL (/program/…)</span>
                    <EditableText
                      className="k-name"
                      value={b.slug || ""}
                      isAdmin={isAdmin}
                      onSave={(v) => updateSlug(b.id, v)}
                    />
                    <button className="edit-btn small danger" onClick={() => removeBidang(b)}>
                      Hapus bidang
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
          {isAdmin && (
            <div className="admin-add-card">
              <button className="edit-btn" onClick={addBidang}>
                + Tambah bidang
              </button>
              {notice && (
                <p className="admin-empty-note" role="alert" style={{ marginTop: 10 }}>
                  {notice}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      {ConfirmDialog}
    </section>
  );
}