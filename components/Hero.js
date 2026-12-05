"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAdmin } from "../hooks/useAdmin";
import EditableText from "./EditableText";
import CountUpStat from "./CountUpStat";

const DEFAULT_STATS = {
  stat1_value: "50+",
  stat1_label: "Anggota aktif",
  stat2_value: "12",
  stat2_label: "Naskah terpublikasi",
  stat3_value: "4",
  stat3_label: "Divisi riset",
};

export default function Hero() {
  const { isAdmin } = useAdmin();
  const [stats, setStats] = useState(DEFAULT_STATS);
  // Jumlah divisi dihitung langsung dari tabel `bidang`, jadi angkanya
  // otomatis sama dengan jumlah kartu di bagian Struktur.
  const [bidangCount, setBidangCount] = useState(null);

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("hero_stats")
        .select("*")
        .eq("id", 1)
        .maybeSingle();
      if (data) setStats(data);
      const { count } = await supabase
        .from("bidang")
        .select("id", { count: "exact", head: true });
      if (typeof count === "number" && count > 0) setBidangCount(count);
    }
    load();
  }, []);

  async function updateStat(field, value) {
    await supabase.from("hero_stats").update({ [field]: value }).eq("id", 1);
    setStats((prev) => ({ ...prev, [field]: value }));
  }

  const divisiValue = bidangCount !== null ? String(bidangCount) : stats.stat3_value;

  return (
    <section className="hero">
      <div>
        <div className="eyebrow hero-in">
          Unit Kegiatan Khusus &mdash; Riset &amp; Publikasi Ilmiah
        </div>
        <h1 className="headline hero-in hero-in-1">
          Setiap riset bermula dari <em>satu pertanyaan</em> yang berani diajukan.
        </h1>
        <p className="abstract hero-in hero-in-2">
          UKK RISPI menumbuhkan budaya berpikir ilmiah di kalangan mahasiswa UIN
          Ar-Raniry melalui pendampingan riset, penulisan karya ilmiah, dan
          publikasi yang terindeks &mdash; dari gagasan awal hingga naskah yang
          layak terbit.
        </p>
        <div className="hero-ctas hero-in hero-in-2">
          <a href="/#kontak" className="btn-primary">
            Gabung RISPI
          </a>
          <a href="/#kalender" className="btn-outline">
            Lihat Kegiatan
          </a>
          <a href="/berita" className="btn-ghost-link">
            Portal Berita &rarr;
          </a>
        </div>
        <div className="hero-meta hero-in hero-in-3">
          <div>
            {isAdmin ? (
              <EditableText
                as="div"
                className="num"
                value={stats.stat1_value}
                isAdmin={isAdmin}
                onSave={(v) => updateStat("stat1_value", v)}
              />
            ) : (
              <CountUpStat value={stats.stat1_value} />
            )}
            <EditableText
              as="div"
              className="lbl"
              value={stats.stat1_label}
              isAdmin={isAdmin}
              onSave={(v) => updateStat("stat1_label", v)}
            />
          </div>
          <div>
            {isAdmin ? (
              <EditableText
                as="div"
                className="num"
                value={stats.stat2_value}
                isAdmin={isAdmin}
                onSave={(v) => updateStat("stat2_value", v)}
              />
            ) : (
              <CountUpStat value={stats.stat2_value} />
            )}
            <EditableText
              as="div"
              className="lbl"
              value={stats.stat2_label}
              isAdmin={isAdmin}
              onSave={(v) => updateStat("stat2_label", v)}
            />
          </div>
          <div>
            {isAdmin ? (
              <div className="num" title="Dihitung otomatis dari jumlah bidang">
                {divisiValue}
              </div>
            ) : (
              <CountUpStat value={divisiValue} />
            )}
            <EditableText
              as="div"
              className="lbl"
              value={stats.stat3_label}
              isAdmin={isAdmin}
              onSave={(v) => updateStat("stat3_label", v)}
            />
          </div>
        </div>
      </div>
      <div className="hero-visual hero-in hero-in-1">
        <div className="card-stack">
          <div className="stamp-card c1"></div>
          <div className="stamp-card c2"></div>
          <div className="stamp-card c3">
            <div className="stamp-seal">
              <img src="/logo-rispi.png" alt="Logo RISPI"  draggable="false"/>
            </div>
            <div className="stamp-caption">
              UKK &middot; <b>RISPI</b>
              <br />
              Periode 2026/2027
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}