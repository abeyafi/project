"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const MAIN_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/#visimisi", label: "Visi Misi" },
  { href: "/#tentang", label: "Tentang" },
  { href: "/#divisi", label: "Divisi" },
  { href: "/#kalender", label: "Kalender" },
  { href: "/#kontak", label: "Kontak" },
];

const MORE_LINKS = [
  { href: "/#bso", label: "BSO" },
  { href: "/#galeri", label: "Galeri" },
  { href: "/#prestasi", label: "Prestasi" },
  { href: "/#publikasi", label: "Publikasi" },
  { href: "/berita", label: "Berita" },
];

const DESKTOP_BREAKPOINT = 880;

export default function Header() {
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const pathname = usePathname();
  const moreRef = useRef(null);

  const closeMenu = () => setOpen(false);

  function isActive(href) {
    if (href === "/") return pathname === "/";
    if (href.startsWith("/berita"))
      return pathname?.startsWith("/berita") || pathname?.startsWith("/kategori");
    return false;
  }

  useEffect(() => {
    const mql = window.matchMedia(`(min-width: ${DESKTOP_BREAKPOINT + 1}px)`);
    function handleChange(e) {
      if (e.matches) {
        setOpen(false);
        setMoreOpen(false);
      }
    }
    mql.addEventListener("change", handleChange);
    if (mql.matches) setOpen(false);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  // Lock body scroll & support Escape key when mobile drawer is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const moreActive = MORE_LINKS.some((l) => isActive(l.href));

  return (
    <>
    <header className={`masthead${open ? " menu-open" : ""}`}>
      <div className="masthead-rule"></div>
      <div className="nav-inner">
        <a href="/" className="brand" aria-label="Beranda UKK RISPI">
          <div className="brand-logos">
            <div className="uin-mark">
              <img src="/logo-uin.png" alt="Logo UIN Ar-Raniry" draggable="false" />
            </div>
            <div className="brand-divider"></div>
          </div>
          <div className="brand-mark">
            <img src="/logo-rispi.png" alt="Logo RISPI" draggable="false" />
          </div>
          <div>
            <div className="brand-text">UKK RISPI</div>
            <div className="brand-sub">UIN Ar-Raniry</div>
          </div>
        </a>

        <nav className="links">
          {MAIN_LINKS.map((link) => (
            <a key={link.label} href={link.href} className={isActive(link.href) ? "active" : ""}>
              {link.label}
            </a>
          ))}

          <div className="nav-dropdown" ref={moreRef}>
            <button
              type="button"
              className={`nav-dropdown-trigger${moreActive ? " active" : ""}`}
              aria-expanded={moreOpen}
              aria-haspopup="true"
              onClick={() => setMoreOpen((v) => !v)}
            >
              Lainnya
              <span className={`nav-dropdown-caret${moreOpen ? " is-open" : ""}`}>&#9662;</span>
            </button>
            <div className={`nav-dropdown-menu${moreOpen ? " is-open" : ""}`}>
              {MORE_LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className={isActive(link.href) ? "active" : ""}
                  onClick={() => setMoreOpen(false)}
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        </nav>

        <div className="nav-right">
          <button
            className={`burger${open ? " is-open" : ""}`}
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>
      </div>

      <div className={`mobile-panel${open ? " is-open" : ""}`}>
        <div className="mobile-panel-inner">
          {MAIN_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className={isActive(link.href) ? "active" : ""}
              onClick={closeMenu}
            >
              {link.label}
            </a>
          ))}
          <div className="mobile-panel-divider">Lainnya</div>
          {MORE_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className={isActive(link.href) ? "active" : ""}
              onClick={closeMenu}
            >
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </header>
    {open && (
      <div
        className="mobile-backdrop"
        aria-hidden="true"
        onClick={closeMenu}
      />
    )}
    </>
  );
}
