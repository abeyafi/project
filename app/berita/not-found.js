import Header from "../../components/Header";
import Footer from "../../components/Footer";
import "./blogger.css";

export default function BeritaNotFound() {
  return (
    <>
      <Header />
      <section className="berita-page">
        <div className="berita-page-inner">
          <span className="section-eyebrow on-paper">Berita</span>
          <div className="berita-state">
            <div className="berita-state-title">Halaman tidak ditemukan</div>
            <p>Berita atau kategori yang kamu cari tidak ada, sudah dipindahkan, atau belum dipublikasikan.</p>
            <div className="berita-state-actions">
              <a href="/berita" className="berita-btn">
                Lihat semua berita
              </a>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
