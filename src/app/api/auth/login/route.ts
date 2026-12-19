import { NextResponse } from "next/server";
import { isValidStudioUser, verifyUserPassword } from "@/lib/authPasswords";
import { createStudioSession } from "@/lib/studioSession";
import { readJsonBody } from "@/lib/requestValidation";

export async function POST(req: Request) {
  try {
    const parsedBody = await readJsonBody<{ username?: string; password?: string }>(req, 4 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ ok: false, error: "Invalid login request." }, { status: parsedBody.status });
    }
    const body = parsedBody.data;
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        typeof body.username !== "string" || typeof body.password !== "string" ||
        body.password.length > 256) {
      return NextResponse.json({ ok: false, error: "Invalid login request." }, { status: 400 });
    }
    const username = body.username.trim();
    const password = body.password;

    if (!isValidStudioUser(username) || !(await verifyUserPassword(username, password))) {
      return NextResponse.json(
        { ok: false, error: "Incorrect password for selected user." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      username,
      role: username === "Yuvraj" ? "Admin" : "Editor",
    }, { headers: { "Cache-Control": "no-store" } });
    res.cookies.set("bps_user", createStudioSession(username), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (error) {
    console.error("Studio login failed:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { ok: false, error: "Unable to process login. Check server session configuration." },
      { status: 500 }
    );
  }
}
