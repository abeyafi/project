"use client";

import { useEffect, useState } from "react";

const SECTIONS = [
  { id: "visimisi", label: "Visi Misi" },
  { id: "tentang", label: "Tentang" },
  { id: "divisi", label: "Divisi" },
  { id: "kalender", label: "Kalender" },
  { id: "bso", label: "Seulawah" },
  { id: "prestasi", label: "Prestasi" },
  { id: "galeri", label: "Galeri" },
  { id: "publikasi", label: "Publikasi" },
  { id: "kontak", label: "Kontak" },
];

export default function QuickSectionNav() {
  const [activeId, setActiveId] = useState("visimisi");

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean);
    if (!els.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((en) => en.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-22% 0px -60% 0px", threshold: 0.05 }
    );

    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="quick-jump-wrap" aria-label="Pintasan bagian halaman">
      <div className="quick-jump-inner">
        <span className="quick-jump-tag">Bagian</span>
        <div className="quick-jump-track">
          {SECTIONS.map((sec) => (
            <a
              key={sec.id}
              href={`/#${sec.id}`}
              className={`quick-jump-pill${activeId === sec.id ? " is-active" : ""}`}
            >
              {sec.label}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
