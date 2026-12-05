# Integrasi Blogger sebagai CMS berita UKK RISPI

Mode read-only: situs hanya membaca artikel dari Blogger API v3. Tidak ada endpoint tulis.

## File yang dibuat / diubah

Baru: `lib/blogger.js`, `lib/bloggerUtils.js`, `lib/site.js`, `app/berita/blogger.css`,
`app/berita/BeritaListSkeleton.js`, `app/berita/error.js`, `app/berita/not-found.js`,
`app/berita/[slug]/LegacyArticleClient.js`, `app/kategori/[label]/page.js`,
`app/kategori/error.js`, `app/kategori/not-found.js`, `.env.example`.

Diubah: `app/berita/page.js`, `app/berita/BeritaListClient.js`, `app/berita/[slug]/page.js`,
`app/berita/[slug]/ArticleDetailClient.js`, `app/sitemap.js`, `next.config.js`,
`components/Header.js` (1 baris: menu Berita tetap aktif di `/kategori/*`), `package.json`, `package-lock.json`.

Tidak diubah: `app/globals.css`, Supabase, `/login`, `/admin/*`, `app/page.js`.

## 1. Pasang

```bash
npm install            # memasang isomorphic-dompurify@3.19.0 (sudah ada di package.json)
cp .env.example .env.local   # lalu isi nilainya
npm run dev
```

Node yang dibutuhkan: 20.19+, 22.13+, atau 24+ (syarat jsdom).

## 2. Uji lokal

Buka dan periksa:

- `http://localhost:3000/berita` : kartu artikel, navigasi label, pagination (`?page=2`).
- Klik satu kartu : `/berita/judul-123456789...`; cek byline, isi, label.
- `http://localhost:3000/kategori/<slug-label>` : daftar per label.
- `http://localhost:3000/sitemap.xml` : memuat `/berita/...` dan `/kategori/...`.
- Ubah slug di URL (judul salah, ID benar) : harus redirect 308 ke slug kanonik.
- ID yang tidak ada : 404.
- Hapus `BLOGGER_API_KEY` sementara : `/berita` menampilkan pesan "belum dikonfigurasi", sitemap tetap jalan.
- Cek kunci tidak bocor: `curl -s localhost:3000/berita | grep -c "<API_KEY>"` harus 0.
- Uji langsung API: `curl "https://www.googleapis.com/blogger/v3/blogs/$BLOGGER_BLOG_ID/posts?key=$BLOGGER_API_KEY&maxResults=1"`

## 3. Vercel

1. Google Cloud Console: buat API key, batasi ke **Blogger API v3** saja (pembatasan IP/referrer tidak cocok untuk Vercel).
2. Vercel > Project > Settings > Environment Variables (Production dan Preview):
   - `BLOGGER_API_KEY` (tanpa NEXT_PUBLIC_)
   - `BLOGGER_BLOG_ID` = `8515401871695527395`
   - `NEXT_PUBLIC_SITE_URL` = `https://ukkrispi.com` (menentukan canonical, sitemap, Open Graph)
   - Jangan set `BLOGGER_API_BASE` (hanya untuk pengujian dengan server tiruan).
3. Settings > General > Node.js Version: 20.x, 22.x, atau 24.x.
4. `git add . && git commit -m "Integrasi Blogger" && git push`. Uji dulu di Preview Deployment sebelum merge ke production.
5. Search Console: kirim ulang `https://ukkrispi.com/sitemap.xml`.

## Perilaku penting

- Cache: daftar/detail 5 menit, label dan sitemap 15 menit. Artikel baru di Blogger muncul paling lambat sekitar 5 menit.
- Jika Blogger down, halaman detail yang sudah ter-cache tetap tampil. Detail yang belum ter-cache menampilkan halaman 500 bawaan Next (sengaja, agar halaman galat tidak ter-cache).
- Slug lama Supabase tetap bisa dibuka (dan pratinjau draft di `/admin/berita` tetap jalan). Artikel Supabase tidak lagi muncul di daftar `/berita`.
- Pagination memakai pageToken Blogger: hanya Sebelumnya/Berikutnya, batas 25 halaman.
- Isi artikel disanitasi dengan DOMPurify: script, event handler, form, SVG dan iframe selain YouTube/video Blogger dibuang; `style` hanya properti tata letak yang aman.
- `images.remotePatterns` tidak diperlukan karena gambar memakai `<img>` biasa.

## Temuan di luar tugas (tidak diubah)

- `app/layout.js` menetapkan canonical ke beranda untuk semua halaman; halaman `/program/*` mewarisinya. Halaman berita sudah menimpa canonical sendiri.
- `h1.section-title` tidak punya gaya (CSS hanya untuk `h2.section-title`), sehingga judul di `/berita` tampil dengan gaya h1 bawaan.
- Blog Blogger tetap bisa diindeks Google di domain blogspot-nya (duplikat konten). Pertimbangkan mengaktifkan header robots noindex di pengaturan Blogger.
