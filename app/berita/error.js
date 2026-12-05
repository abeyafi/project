"use client";

import { useEffect } from "react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import "./blogger.css";

// Error boundary untuk /berita dan /berita/[slug]. Dipicu saat Blogger API
// gagal diakses atau env var belum diset. Karena ini error boundary, halaman
// yang sudah ter-cache sebelumnya tetap dilayani selama revalidasi gagal.
export default function BeritaError({ error, reset }) {
  useEffect(() => {
    console.error("[berita]", error?.digest || error?.message);
  }, [error]);

  return (
    <>
      <Header />
      <section className="berita-page">
        <div className="berita-page-inner">
          <span className="section-eyebrow on-paper">Berita</span>
          <div className="berita-state berita-state-error" role="alert">
            <div className="berita-state-title">Berita belum dapat dimuat</div>
            <p>Terjadi gangguan saat mengambil artikel. Silakan coba lagi dalam beberapa saat.</p>
            <div className="berita-state-actions">
              <button type="button" className="berita-btn" onClick={() => reset()}>
                Coba lagi
              </button>
              <a href="/berita" className="berita-page-link">
                Ke daftar berita
              </a>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
