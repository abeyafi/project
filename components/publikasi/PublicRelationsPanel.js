"use client";

import { useState } from "react";
import { PR_CATEGORIES, PR_LOG_TYPES, isValidUrl } from "./constants";

export default function PublicRelationsPanel({
  contacts = [],
  logs = [],
  canAccessContacts = false,
  onAddContact,
  onAddLog,
}) {
  const [contactSearch, setContactSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formErr, setFormErr] = useState("");
  const [busyContact, setBusyContact] = useState(false);
  const [busyLog, setBusyLog] = useState(false);

  const [contactForm, setContactForm] = useState({
    full_name: "",
    organization: "",
    role_title: "",
    category: "Media Kampus",
    email: "",
    phone: "",
    cooperation_notes: "",
    is_restricted: true,
  });

  const [logForm, setLogForm] = useState({
    contact_id: "",
    log_type: "Rilis Informasi",
    subject: "",
    summary: "",
    document_url: "",
    release_url: "",
    interaction_date: new Date().toISOString().slice(0, 10),
  });

  const filteredContacts = contacts.filter((c) => {
    if (categoryFilter !== "all" && c.category !== categoryFilter) return false;
    const q = contactSearch.trim().toLowerCase();
    if (!q) return true;
    return [c.full_name, c.organization, c.category, c.cooperation_notes]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  async function handleCreateContact(e) {
    e.preventDefault();
    setFormErr("");
    if (!canAccessContacts) {
      setFormErr("Akses kontak eksternal dibatasi untuk role Humas / Ketua Divisi.");
      return;
    }
    if (!contactForm.full_name.trim()) {
      setFormErr("Nama kontak wajib diisi.");
      return;
    }
    setBusyContact(true);
    try {
      await onAddContact({
        ...contactForm,
        full_name: contactForm.full_name.trim(),
        organization: contactForm.organization.trim(),
        role_title: contactForm.role_title.trim(),
        email: contactForm.email.trim(),
        phone: contactForm.phone.trim(),
        cooperation_notes: contactForm.cooperation_notes.trim(),
      });
      setContactForm({
        full_name: "",
        organization: "",
        role_title: "",
        category: "Media Kampus",
        email: "",
        phone: "",
        cooperation_notes: "",
        is_restricted: true,
      });
    } finally {
      setBusyContact(false);
    }
  }

  async function handleCreateLog(e) {
    e.preventDefault();
    setFormErr("");
    if (!canAccessContacts) {
      setFormErr("Pencatatan komunikasi & rilis dibatasi untuk role Humas / Ketua Divisi.");
      return;
    }
    if (!logForm.subject.trim()) {
      setFormErr("Judul / subjek catatan komunikasi atau rilis wajib diisi.");
      return;
    }
    if (!isValidUrl(logForm.document_url) || !isValidUrl(logForm.release_url)) {
      setFormErr("Tautan dokumen atau rilis harus menggunakan http:// atau https://.");
      return;
    }
    setBusyLog(true);
    try {
      await onAddLog({
        contact_id: logForm.contact_id || null,
        log_type: logForm.log_type,
        subject: logForm.subject.trim(),
        summary: logForm.summary.trim(),
        document_url: logForm.document_url.trim(),
        release_url: logForm.release_url.trim(),
        interaction_date: logForm.interaction_date || new Date().toISOString().slice(0, 10),
      });
      setLogForm((prev) => ({
        ...prev,
        subject: "",
        summary: "",
        document_url: "",
        release_url: "",
      }));
    } finally {
      setBusyLog(false);
    }
  }

  const contactNameMap = new Map(contacts.map((c) => [c.id, c.full_name]));

  return (
    <div className="pub-pr-wrap">
      {formErr && (
        <div className="draft-preview-banner" role="alert">
          {formErr}
        </div>
      )}

      <div className="pub-two-col">
        <div className="admin-section-block">
          <h2>Direktori Kontak Eksternal &amp; Kerja Sama</h2>
          {!canAccessContacts ? (
            <p className="admin-empty-note">
              Informasi detail kontak eksternal dibatasi sesuai prinsip privasi dan hanya
              ditampilkan untuk anggota dengan tanggung jawab Humas / Ketua Divisi / Super
              Admin.
            </p>
          ) : (
            <>
              <div className="pub-filter-bar" style={{ marginBottom: 16 }}>
                <input
                  type="search"
                  className="pub-search-input"
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                  placeholder="Cari nama, instansi, atau catatan kerja sama..."
                />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">Semua Kategori</option>
                  {PR_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {filteredContacts.length === 0 ? (
                <p className="admin-empty-note">Belum ada kontak eksternal tersimpan.</p>
              ) : (
                <div className="pub-pr-contact-list">
                  {filteredContacts.map((c) => (
                    <div className="pub-pr-card" key={c.id}>
                      <div className="pub-history-top">
                        <strong>{c.full_name}</strong>
                        <span className="pub-rubric-tag">{c.category}</span>
                      </div>
                      <div className="pub-muted-sub">
                        {[c.role_title, c.organization].filter(Boolean).join(" · ") ||
                          "Mitra eksternal"}
                      </div>
                      {(c.email || c.phone) && (
                        <div className="pub-contact-meta">
                          {c.email && <span>Email: {c.email}</span>}
                          {c.phone && <span>Kontak: {c.phone}</span>}
                        </div>
                      )}
                      {c.cooperation_notes && (
                        <p className="pub-feedback-text">{c.cooperation_notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleCreateContact} className="pub-form-stack" style={{ marginTop: 20 }}>
                <h3 className="pub-sub-heading">Tambah Kontak Eksternal</h3>
                <div className="pub-form-grid-2">
                  <label>
                    <span>Nama Lengkap / PIC *</span>
                    <input
                      type="text"
                      value={contactForm.full_name}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, full_name: e.target.value })
                      }
                      required
                    />
                  </label>
                  <label>
                    <span>Kategori</span>
                    <select
                      value={contactForm.category}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, category: e.target.value })
                      }
                    >
                      {PR_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Instansi / Media / Organisasi</span>
                    <input
                      type="text"
                      value={contactForm.organization}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, organization: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    <span>Jabatan / Peran</span>
                    <input
                      type="text"
                      value={contactForm.role_title}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, role_title: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    <span>Email</span>
                    <input
                      type="email"
                      value={contactForm.email}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, email: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    <span>No. Telepon / WhatsApp</span>
                    <input
                      type="text"
                      value={contactForm.phone}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, phone: e.target.value })
                      }
                    />
                  </label>
                </div>
                <label>
                  <span>Catatan Kerja Sama &amp; Privasi</span>
                  <textarea
                    rows={2}
                    value={contactForm.cooperation_notes}
                    onChange={(e) =>
                      setContactForm({
                        ...contactForm,
                        cooperation_notes: e.target.value,
                      })
                    }
                  />
                </label>
                <button type="submit" className="btn-primary" disabled={busyContact}>
                  {busyContact ? "Menyimpan..." : "Simpan Kontak"}
                </button>
              </form>
            </>
          )}
        </div>

        <div className="admin-section-block">
          <h2>Riwayat Komunikasi, Surat &amp; Rilis Informasi</h2>
          {logs.length === 0 ? (
            <p className="admin-empty-note">
              Belum ada riwayat komunikasi, arsip surat, atau dokumentasi rilis informasi.
            </p>
          ) : (
            <ul className="pub-simple-list">
              {logs.map((lg) => (
                <li key={lg.id} className="pub-history-entry">
                  <div className="pub-history-top">
                    <strong>{lg.subject}</strong>
                    <span className="pub-rubric-tag">{lg.log_type}</span>
                  </div>
                  <div className="pub-muted-sub">
                    Tanggal: {lg.interaction_date}
                    {lg.contact_id && contactNameMap.get(lg.contact_id)
                      ? ` · Kontak: ${contactNameMap.get(lg.contact_id)}`
                      : ""}
                  </div>
                  {lg.summary && <p className="pub-feedback-text">{lg.summary}</p>}
                  <div className="pub-archive-links">
                    {lg.document_url && (
                      <a
                        href={lg.document_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pub-link-chip"
                      >
                        Dokumen / Surat
                      </a>
                    )}
                    {lg.release_url && (
                      <a
                        href={lg.release_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pub-link-chip is-published"
                      >
                        Tautan Rilis
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {canAccessContacts && (
            <form onSubmit={handleCreateLog} className="pub-form-stack" style={{ marginTop: 20 }}>
              <h3 className="pub-sub-heading">Catat Komunikasi / Surat / Rilis</h3>
              <div className="pub-form-grid-2">
                <label>
                  <span>Jenis Catatan</span>
                  <select
                    value={logForm.log_type}
                    onChange={(e) =>
                      setLogForm({ ...logForm, log_type: e.target.value })
                    }
                  >
                    {PR_LOG_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Tanggal</span>
                  <input
                    type="date"
                    value={logForm.interaction_date}
                    onChange={(e) =>
                      setLogForm({ ...logForm, interaction_date: e.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                <span>Kontak Terkait (Opsional)</span>
                <select
                  value={logForm.contact_id}
                  onChange={(e) =>
                    setLogForm({ ...logForm, contact_id: e.target.value })
                  }
                >
                  <option value="">— Tanpa kontak spesifik —</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} {c.organization ? `(${c.organization})` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Judul / Subjek *</span>
                <input
                  type="text"
                  value={logForm.subject}
                  onChange={(e) => setLogForm({ ...logForm, subject: e.target.value })}
                  required
                />
              </label>
              <label>
                <span>Ringkasan / Catatan</span>
                <textarea
                  rows={2}
                  value={logForm.summary}
                  onChange={(e) => setLogForm({ ...logForm, summary: e.target.value })}
                />
              </label>
              <div className="pub-form-grid-2">
                <label>
                  <span>URL Surat / Dokumen</span>
                  <input
                    type="url"
                    value={logForm.document_url}
                    onChange={(e) =>
                      setLogForm({ ...logForm, document_url: e.target.value })
                    }
                    placeholder="https://..."
                  />
                </label>
                <label>
                  <span>URL Rilis / Publikasi</span>
                  <input
                    type="url"
                    value={logForm.release_url}
                    onChange={(e) =>
                      setLogForm({ ...logForm, release_url: e.target.value })
                    }
                    placeholder="https://..."
                  />
                </label>
              </div>
              <button type="submit" className="btn-primary" disabled={busyLog}>
                {busyLog ? "Menyimpan..." : "Simpan Catatan Humas"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
