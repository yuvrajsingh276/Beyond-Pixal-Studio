import { NextResponse } from "next/server";
import { getStudioSessionUser } from "@/lib/studioSession";

export async function GET() {
  const username = await getStudioSessionUser();
  if (!username) {
    return NextResponse.json({ ok: false, authenticated: false }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({
    ok: true,
    authenticated: true,
    username,
    role: username === "Yuvraj" ? "Admin" : "Editor",
  }, { headers: { "Cache-Control": "no-store" } });
}
