import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const secret = (process.env.REVALIDATE_SECRET || "").trim();
    if (secret) {
      const authHeader = request.headers.get("authorization") || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (token !== secret) {
        return NextResponse.json(
          { revalidated: false, message: "Tidak diizinkan merevalidasi." },
          { status: 401 }
        );
      }
    }

    const body = await request.json().catch(() => ({}));
    const paths = Array.isArray(body.paths) ? body.paths : [];

    revalidatePath("/");
    revalidatePath("/berita");
    revalidatePath("/program/[divisionSlug]", "page");
    revalidatePath("/program/[divisionSlug]/[programSlug]", "page");

    for (const p of paths) {
      if (typeof p === "string" && p.startsWith("/")) {
        revalidatePath(p);
      }
    }

    return NextResponse.json({ revalidated: true, now: Date.now() });
  } catch (err) {
    return NextResponse.json(
      { revalidated: false, message: "Gagal merevalidasi halaman." },
      { status: 500 }
    );
  }
}
