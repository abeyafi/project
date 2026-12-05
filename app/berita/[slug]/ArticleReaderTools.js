"use client";

import { useEffect, useState } from "react";

export function ReadingProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    function handleScroll() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) {
        setProgress(0);
        return;
      }
      const pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
      setProgress(pct);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="reading-progress-track" aria-hidden="true">
      <div className="reading-progress-bar" style={{ width: `${progress}%` }} />
    </div>
  );
}

export function ReaderFontToggle() {
  const [large, setLarge] = useState(false);

  useEffect(() => {
    const el = document.querySelector(".berita-detail-content");
    if (!el) return;
    if (large) {
      el.classList.add("is-large-text");
    } else {
      el.classList.remove("is-large-text");
    }
  }, [large]);

  return (
    <button
      type="button"
      className={`article-font-btn${large ? " is-active" : ""}`}
      aria-pressed={large}
      onClick={() => setLarge((v) => !v)}
    >
      {large ? "Teks: Besar (A+)" : "Perbesar Teks (A+)"}
    </button>
  );
}

export function ArticleShareBar({ title, url }) {
  const [copied, setCopied] = useState(false);

  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(`${title} — UKK RISPI UIN Ar-Raniry`);
  const waHref = `https://wa.me/?text=${encodedText}%20${encodedUrl}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      /* fallback */
    }
  }

  return (
    <div className="article-share-bar">
      <span className="article-share-label">Bagikan:</span>
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className="article-share-btn"
      >
        WhatsApp
      </a>
      <a
        href={xHref}
        target="_blank"
        rel="noopener noreferrer"
        className="article-share-btn"
      >
        X / Twitter
      </a>
      <button type="button" className="article-share-btn" onClick={copyLink}>
        {copied ? "Tautan Tersalin ✓" : "Salin Tautan"}
      </button>
      <ReaderFontToggle />
    </div>
  );
}
