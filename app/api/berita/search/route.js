import { NextResponse } from "next/server";
import { searchPosts } from "../../../../lib/blogger";
import { publicErrorMessage } from "../../../../lib/bloggerUtils";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();

  if (!q) {
    return NextResponse.json({ posts: [] });
  }

  try {
    const posts = await searchPosts(q, { maxResults: 18 });
    return NextResponse.json({ posts });
  } catch (err) {
    return NextResponse.json(
      { posts: [], error: publicErrorMessage(err?.code) },
      { status: 500 }
    );
  }
}
