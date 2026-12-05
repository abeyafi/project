import { notFound } from "next/navigation";
import { supabase } from "../../../lib/supabaseClient";
import DivisionProgramsClient from "./DivisionProgramsClient";
import DivisionNews from "./DivisionNews";

// ISR: halaman divisi di-cache 5 menit. Tanpa generateStaticParams, route
// dinamis di Next 14 tidak ikut ISR.
export const revalidate = 300;

export async function generateStaticParams() {
  return [];
}

async function getDivision(slug) {
  const { data, error } = await supabase
    .from("bidang")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  return { division: data || null, error };
}

export async function generateMetadata({ params }) {
  const { division } = await getDivision(params.divisionSlug);
  if (!division) return { title: "Divisi" };
  const description = division.description
    ? String(division.description).slice(0, 160)
    : undefined;
  return {
    title: `Program Kerja ${division.title}`,
    description,
    // Layout root menetapkan canonical ke beranda, jadi harus ditimpa di sini.
    alternates: { canonical: `/program/${params.divisionSlug}` },
  };
}

export default async function DivisionProgramsPage({ params }) {
  const { division, error } = await getDivision(params.divisionSlug);
  // 404 sungguhan hanya bila query sukses dan divisinya memang tidak ada.
  // Kalau Supabase sedang error, serahkan ke komponen klien (ia mencoba lagi).
  if (!error && !division) notFound();

  return (
    <DivisionProgramsClient params={params} initialDivision={division}>
      {division ? <DivisionNews division={division} /> : null}
    </DivisionProgramsClient>
  );
}