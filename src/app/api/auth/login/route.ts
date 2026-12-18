import { NextResponse } from "next/server";
import { isValidStudioUser, verifyUserPassword } from "@/lib/authPasswords";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { username?: string; password?: string };
    const username = (body.username ?? "").trim();
    const password = body.password ?? "";

    if (isValidStudioUser(username) && (await verifyUserPassword(username, password))) {
      const role = username === "Yuvraj" ? "Admin" : "Editor";
      const res = NextResponse.json({ ok: true, username, role });
      res.cookies.set("bps_user", username, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
      return res;
    }

    return NextResponse.json(
      { ok: false, error: "Incorrect password for selected user." },
      { status: 401 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to process login." },
      { status: 400 }
    );
  }
}
