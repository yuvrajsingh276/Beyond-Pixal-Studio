import { NextResponse } from "next/server";

const USER_PASSWORDS = (): Record<string, string> => ({
  Yuvraj: process.env.YUVRAJ_PASSWORD || "yuvraj123",
  Shuvashish: process.env.SHUVASHISH_PASSWORD || "shuvashish123",
  Advit: process.env.ADVIT_PASSWORD || "advit123",
});

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { username?: string; password?: string };
    const username = (body.username ?? "").trim();
    const password = body.password ?? "";

    const map = USER_PASSWORDS();
    const expectedPass = map[username];

    if (expectedPass && password === expectedPass) {
      const role = username === "Yuvraj" ? "Admin" : "Editor";
      return NextResponse.json({ ok: true, username, role });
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
