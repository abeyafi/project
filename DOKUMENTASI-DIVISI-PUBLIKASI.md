# Dokumentasi Modul Divisi Publikasi (Publication Workspace) — UKK RISPI

## 1. Ringkasan Modul
Modul **Publication Workspace** ditambahkan pada panel admin di rute `/admin/publikasi` untuk mengelola alur kerja Divisi Publikasi UKK RISPI (artikel, opini, esai, resensi, press release, kajian & analisis, rekap kegiatan, informasi organisasi, serta komunikasi eksternal/humas), **tanpa** mencakup pengelolaan video dan **tanpa** membuat CMS artikel kedua di luar Blogger.

## 2. Struktur File & Perubahan
- `supabase/add_divisi_publikasi_module.sql` (dan tergabung di `supabase/combined_all_sql_editor.sql`): Skema tabel, relasi, trigger riwayat status, fungsi RBAC/Publikasi, index, dan kebijakan RLS.
- `app/admin/publikasi/page.js`: Halaman utama Publication Workspace dengan 7 tab modular.
- `components/publikasi/constants.js`: Konstanta rubrik, status alur (`Idea`, `Assigned`, `Drafting`, `Under Review`, `Revision`, `Approved`, `Published`, `Archived`), prioritas, checklist review, dan validasi URL.
- `components/publikasi/EditorialCalendar.js`: Kalender editorial bulanan, filter penanggung jawab & status, daftar deadline, jadwal publikasi, serta pengingat tenggat.
- `components/publikasi/WritingArchive.js`: Arsip naskah per tahap, daftar referensi/sumber bacaan, tautan dokumen & artikel Blogger terbit, serta pencarian/filter.
- `components/publikasi/EditorialReviewPanel.js`: Checklist 6 poin + persetujuan akhir, catatan revisi, dan riwayat perubahan status.
- `components/publikasi/PublicRelationsPanel.js`: Direktori kontak eksternal (terproteksi RLS/role) serta riwayat komunikasi, surat, dan rilis informasi.
- `components/publikasi/PublicationAnalytics.js`: Metrik aktual dari database (jumlah ide, dalam pengerjaan, revisi, disetujui, diterbitkan, ketepatan deadline, produktivitas per anggota, dan distribusi rubrik).
- `components/publikasi/TeamResponsibilitiesPanel.js`: Pengaturan peran/penugasan anggota divisi secara dinamis.
- `hooks/useAdmin.js` & `app/admin/layout.js`: Penyediaan status keanggotaan/kewenangan Divisi Publikasi dan tautan menu sidebar `/admin/publikasi`.
- `app/globals.css`: Styling konsisten dengan tema UKK RISPI dan tata letak responsif.

## 3. Integrasi Blogger & Keamanan
- **Blogger sebagai CMS terbit:** Naskah diterbitkan melalui Blogger; kolom `blogger_post_url`, `blogger_post_id`, `blogger_publish_status`, dan `published_at` pada `publikasi_items` mencatat metadata hasil publikasi di arsip editorial.
- **Keamanan & RLS:** Memanfaatkan `is_admin()` dan `is_super_admin()` yang sudah ada, menambah `is_publikasi_member()`, `is_publikasi_lead()`, dan `can_access_pr_contacts()`, serta membatasi akses kontak eksternal (`publikasi_pr_contacts`).

## 4. Checklist Pengujian
1. Jalankan `supabase/add_divisi_publikasi_module.sql` di Supabase SQL Editor.
2. Daftarkan anggota pada `publikasi_members` (termasuk minimal satu `head` / `can_approve = true` dan/atau `research_pr` / `can_manage_pr = true`).
3. Uji CRUD ide/naskah di **Editorial Workspace**, penugasan PJ, perubahan status, dan pencatatan URL Blogger.
4. Uji **Kalender Editorial** (ganti bulan, filter PJ & status, pengingat tenggat).
5. Uji **Arsip Naskah & Referensi** (pencarian kata kunci, referensi, dan tautan Blogger).
6. Uji **Editorial Review** (checklist, catatan revisi, persetujuan akhir, dan riwayat status).
7. Uji **Humas & Rilis** (pembatasan akses kontak eksternal untuk non-Humas/non-Lead serta pencatatan komunikasi/rilis).
8. Uji **Analitik Publikasi** dan **Pembagian Peran**, lalu verifikasi tampilan responsif serta `npm run build`.
