import { notFound } from "next/navigation";
import { supabase } from "../../../../lib/supabaseClient";
import Header from "../../../../components/Header";
import Footer from "../../../../components/Footer";
import ScrollReveal from "../../../../components/ScrollReveal";
import { formatDateID } from "../../../../lib/bloggerUtils";

export const revalidate = 300;

export async function generateStaticParams() {
  return [];
}

async function getProgramDetail(divisionSlug, programSlug) {
  const { data: division, error: divErr } = await supabase
    .from("bidang")
    .select("*")
    .eq("slug", divisionSlug)
    .maybeSingle();

  if (divErr || !division) {
    return { division: null, program: null, error: divErr };
  }

  const { data: program, error: progErr } = await supabase
    .from("programs")
    .select("*")
    .eq("division_id", division.id)
    .eq("slug", programSlug)
    .eq("status", "published")
    .maybeSingle();

  return { division, program: program || null, error: progErr };
}

export async function generateMetadata({ params }) {
  const { division, program } = await getProgramDetail(params.divisionSlug, params.programSlug);
  if (!division || !program) return { title: "Program Kerja" };

  const description = program.description
    ? String(program.description).slice(0, 160)
    : `Program kerja ${program.title} oleh ${division.title} UKK RISPI.`;

  return {
    title: `${program.title} — ${division.title}`,
    description,
    alternates: { canonical: `/program/${params.divisionSlug}/${params.programSlug}` },
    openGraph: {
      title: program.title,
      description,
      images: program.image_url ? [{ url: program.image_url }] : undefined,
    },
  };
}

export default async function ProgramDetailPage({ params }) {
  const { division, program, error } = await getProgramDetail(
    params.divisionSlug,
    params.programSlug
  );

  if (!error && (!division || !program)) notFound();

  const dateRange =
    program?.start_date || program?.end_date
      ? [
          program.start_date ? formatDateID(program.start_date) : null,
          program.end_date ? formatDateID(program.end_date) : null,
        ]
          .filter(Boolean)
          .join(" — ")
      : null;

  return (
    <>
      <ScrollReveal />
      <Header />
      <section className="berita-detail">
        <div className="berita-detail-inner">
          <a href={`/program/${params.divisionSlug}`} className="berita-back">
            &larr; Kembali ke {division?.title || "Divisi"}
          </a>

          <span className="section-eyebrow on-paper" style={{ marginTop: 14 }}>
            Program Kerja &middot; {division?.title}
          </span>
          <h1 className="section-title on-paper reveal berita-detail-title">
            {program?.title}
          </h1>

          {(program?.person_in_charge || dateRange) && (
            <div className="berita-byline">
              {program.person_in_charge && (
                <span className="berita-byline-author">PJ: {program.person_in_charge}</span>
              )}
              {dateRange && <span>Jadwal: {dateRange}</span>}
            </div>
          )}

          {program?.image_url && (
            <div className="berita-detail-thumb reveal">
              <img src={program.image_url} alt={program.title} draggable="false" />
            </div>
          )}

          <div className="program-detail-meta-card reveal">
            {program?.description && (
              <div>
                <div className="k-label">Deskripsi Program</div>
                <p style={{ whiteSpace: "pre-line" }}>{program.description}</p>
              </div>
            )}

            {program?.objective && (
              <div>
                <div className="k-label">Tujuan &amp; Sasaran</div>
                <p style={{ whiteSpace: "pre-line" }}>{program.objective}</p>
              </div>
            )}

            {!program?.description && !program?.objective && (
              <p className="admin-empty-note">Rincian program kerja belum ditambahkan.</p>
            )}
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
