import { NextResponse } from "next/server";
import { isValidStudioUser, verifyUserPassword } from "@/lib/authPasswords";
import { createStudioSession } from "@/lib/studioSession";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { username?: string; password?: string };
    const username = (body.username ?? "").trim();
    const password = body.password ?? "";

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
    });
    res.cookies.set("bps_user", createStudioSession(username), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (error) {
    console.error("Studio login failed:", error);
    return NextResponse.json(
      { ok: false, error: "Unable to process login. Check server session configuration." },
      { status: 500 }
    );
  }
}
