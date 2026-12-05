// URL dasar situs. Sama dengan pola yang dipakai app/layout.js,
// app/sitemap.js, dan app/robots.js. Set NEXT_PUBLIC_SITE_URL di Vercel
// ke https://ukkrispi.com supaya kanonik, sitemap, dan Open Graph benar.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://ukk-rispi.vercel.app"
).replace(/\/+$/, "");
