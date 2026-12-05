import Header from "../../components/Header";
import Footer from "../../components/Footer";
import "./blogger.css";

// Skeleton daftar berita, dipakai sebagai fallback <Suspense> di /berita
// dan /kategori/[label]. Sengaja BUKAN file loading.js: loading.js membuat
// Next mengirim respons sebelum notFound()/redirect() sempat dievaluasi,
// sehingga status 404/308 berubah menjadi 200.
export default function BeritaListSkeleton() {
  return (
    <>
      <Header />
      <section className="berita-page" aria-busy="true" aria-label="Memuat berita">
        <div className="berita-page-inner">
          <span className="section-eyebrow on-paper">Berita</span>
          <div className="berita-sk berita-sk-heading" />
          <div className="berita-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div className="berita-card" key={i}>
                <div className="berita-card-thumb">
                  <div className="berita-sk" style={{ width: "100%", height: "100%" }} />
                </div>
                <div className="berita-card-body">
                  <div className="berita-sk berita-sk-line is-short" />
                  <div className="berita-sk berita-sk-line is-title" />
                  <div className="berita-sk berita-sk-line" />
                  <div className="berita-sk berita-sk-line is-short" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
