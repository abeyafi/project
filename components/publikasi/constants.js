export const EDITORIAL_STATUSES = [
  "Idea",
  "Assigned",
  "Drafting",
  "Under Review",
  "Revision",
  "Approved",
  "Published",
  "Archived",
];

export const RUBRIC_TYPES = [
  "Artikel",
  "Opini",
  "Esai",
  "Resensi",
  "Press Release",
  "Kajian & Analisis",
  "Rekap Kegiatan",
  "Informasi Organisasi",
];

export const PRIORITIES = ["Rendah", "Normal", "Tinggi", "Mendesak"];

export const FOCUS_ROLES = [
  { value: "head", label: "Ketua Divisi (Prioritas, Penugasan, Review & Approve)" },
  { value: "review_recap", label: "Fokus Resensi & Rekap Kegiatan" },
  { value: "research_pr", label: "Fokus Kajian, Analisis, Informasi Resmi & Humas" },
  { value: "writer", label: "Penulis / Kontributor Naskah" },
];

export const PR_CATEGORIES = [
  "Media Kampus",
  "Media Eksternal",
  "Mitra Akademik",
  "Lembaga / Instansi",
  "Narasumber / Pakar",
  "Komunitas Riset",
];

export const PR_LOG_TYPES = [
  "Komunikasi",
  "Kerja Sama",
  "Surat & Dokumen",
  "Rilis Informasi",
];

export const REVIEW_CHECKLIST_ITEMS = [
  { key: "check_fact_accuracy", label: "Akurasi fakta & data pendukung" },
  { key: "check_clarity", label: "Kejelasan informasi & alur penyampaian" },
  { key: "check_structure", label: "Struktur tulisan (pembuka, isi, penutup)" },
  { key: "check_grammar", label: "Tata bahasa, ejaan, & keterbacaan" },
  { key: "check_org_identity", label: "Konsistensi identitas organisasi UKK RISPI" },
  { key: "check_references", label: "Validitas referensi & sitasi sumber" },
];

export function statusBadgeClass(status) {
  const s = (status || "").toLowerCase();
  if (s === "published" || s === "approved") return "published";
  if (s === "archived") return "archived";
  return "draft";
}

export function isValidUrl(val) {
  if (!val || !val.trim()) return true;
  try {
    const u = new URL(val.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
