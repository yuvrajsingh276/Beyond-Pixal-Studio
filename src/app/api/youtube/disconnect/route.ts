import { NextResponse } from "next/server";
import { getYouTubeCookieName, resolveChannelAccess } from "@/lib/youtubeApi";

export async function POST(req: Request) {
  let requestedOwner: string | undefined;
  try {
    const body = (await req.json()) as { owner?: string };
    requestedOwner = body?.owner;
  } catch {
    // optional body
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
