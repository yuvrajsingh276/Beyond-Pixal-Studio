import { NextResponse } from "next/server";
import { getYouTubeCookieName, resolveChannelAccess, isValidChannelOwner } from "@/lib/youtubeApi";

export async function POST(req: Request) {
  let requestedOwner: string | undefined;
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > 4 * 1024) {
    return NextResponse.json({ ok: false, error: "Invalid disconnect request." }, { status: 413 });
  }
  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).byteLength > 4 * 1024) {
    return NextResponse.json({ ok: false, error: "Invalid disconnect request." }, { status: 413 });
  }
  if (rawBody.trim()) {
    let body: { owner?: string };
    try {
      body = JSON.parse(rawBody) as { owner?: string };
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid disconnect request." }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        (body.owner !== undefined && (typeof body.owner !== "string" || !isValidChannelOwner(body.owner)))) {
      return NextResponse.json({ ok: false, error: "Invalid YouTube channel owner." }, { status: 400 });
    }
    requestedOwner = body.owner;
  }

  const access = await resolveChannelAccess(requestedOwner);
  if (!access.allowed) {
    return NextResponse.json(
      { ok: false, error: "Forbidden: cannot disconnect another user's channel." },
      { status: 403 }
    );
  }

  const res = NextResponse.json({ ok: true, owner: access.owner });
  res.cookies.set(getYouTubeCookieName(access.owner), "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
