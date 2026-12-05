"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import Header from "../../../components/Header";
import Footer from "../../../components/Footer";
import ScrollReveal from "../../../components/ScrollReveal";
import { formatDateID } from "../../../lib/bloggerUtils";

export default function DivisionProgramsClient({
  params,
  initialDivision,
  initialPrograms = [],
  children,
}) {
  const { divisionSlug } = params;
  const [division, setDivision] = useState(initialDivision ?? undefined);
  const [programs, setPrograms] = useState(initialPrograms);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data: div } = await supabase
        .from("bidang")
        .select("*")
        .eq("slug", divisionSlug)
        .maybeSingle();
      if (!active) return;
      setDivision(div || null);
      if (div) {
        const { data: progs } = await supabase
          .from("programs")
          .select("*")
          .eq("division_id", div.id)
          .eq("status", "published")
          .order("sort_order");
        if (!active) return;
        setPrograms(progs || []);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [divisionSlug]);

  return (
    <>
      <ScrollReveal />
      <Header />
      <section className="berita-page">
        <div className="berita-page-inner">
          {division === undefined && <p className="admin-empty-note">Memuat...</p>}
          {division === null && (
            <p className="admin-empty-note">Divisi tidak ditemukan.</p>
          )}
          {division && (
            <>
              <span className="section-eyebrow on-paper">Program Kerja</span>
              <h1 className="section-title on-paper reveal">{division.title}</h1>
              <p className="section-sub on-paper" style={{ marginTop: 10, maxWidth: 560 }}>
                {division.description}
              </p>

              {programs.length === 0 ? (
                <div className="program-empty-state reveal">
                  <span>&mdash;</span>
                  <div>
                    <b>Belum ada program kerja</b>
                    <p>Program kerja divisi ini belum dipublikasikan.</p>
                  </div>
                </div>
              ) : (
                <div className="berita-grid reveal">
                  {programs.map((p) => (
                    <a
                      className="berita-card"
                      href={`/program/${divisionSlug}/${p.slug}`}
                      key={p.id}
                    >
                      <div className="berita-card-thumb">
                        {p.image_url && (
                          <img src={p.image_url} alt={p.title} draggable="false" />
                        )}
                      </div>
                      <div className="berita-card-body">
                        <span className="berita-card-category">
                          {p.person_in_charge || division.title}
                        </span>
                        <div className="berita-card-title">{p.title}</div>
                        <p className="berita-card-excerpt">{p.description}</p>
                        {p.start_date && (
                          <time className="berita-card-date" dateTime={p.start_date}>
                            {formatDateID(p.start_date)}
                          </time>
                        )}
                      </div>
                    </a>
                  ))}
                </div>
              )}
              {children}
            </>
          )}
        </div>
      </section>
      <Footer />
    </>
  );
}
