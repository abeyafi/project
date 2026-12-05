import { notFound } from "next/navigation";
import { supabase } from "../../../lib/supabaseClient";
import DivisionProgramsClient from "./DivisionProgramsClient";

export const revalidate = 300;

export async function generateStaticParams() {
  return [];
}

async function getDivisionWithPrograms(slug) {
  const { data: division, error } = await supabase
    .from("bidang")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !division) {
    return { division: null, programs: [], error };
  }

  const { data: programs } = await supabase
    .from("programs")
    .select("*")
    .eq("division_id", division.id)
    .eq("status", "published")
    .order("sort_order");

  return { division, programs: programs || [], error: null };
}

export async function generateMetadata({ params }) {
  const { division } = await getDivisionWithPrograms(params.divisionSlug);
  if (!division) return { title: "Divisi" };
  const description = division.description
    ? String(division.description).slice(0, 160)
    : undefined;
  return {
    title: `Program Kerja ${division.title}`,
    description,
    alternates: { canonical: `/program/${params.divisionSlug}` },
  };
}

export default async function DivisionProgramsPage({ params }) {
  const { division, programs, error } = await getDivisionWithPrograms(params.divisionSlug);
  if (!error && !division) notFound();

  return (
    <DivisionProgramsClient
      params={params}
      initialDivision={division}
      initialPrograms={programs}
    />
  );
}
