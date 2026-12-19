import { NextResponse } from "next/server";
import { getStudioSessionUser } from "@/lib/studioSession";
import {
  isValidStudioUser,
  resetUserPasswordToDefault,
  setUserPassword,
  verifyUserPassword,
} from "@/lib/authPasswords";
import { readJsonBody } from "@/lib/requestValidation";

interface PasswordRequest {
  action?: "change" | "reset";
  targetUser?: string;
  currentPassword?: string;
  newPassword?: string;
}

export async function POST(req: Request) {
  const sessionUser = await getStudioSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ ok: false, error: "Please sign in first." }, { status: 401 });
  }
  try {
    const parsedBody = await readJsonBody<PasswordRequest>(req, 4 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ ok: false, error: "Invalid password request." }, { status: parsedBody.status });
    }
    const body = parsedBody.data;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: "Invalid password request." }, { status: 400 });
    }
    if (body.action !== undefined && body.action !== "change" && body.action !== "reset") {
      return NextResponse.json({ ok: false, error: "Invalid password action." }, { status: 400 });
    }
    const action = body.action ?? "change";
    if (body.targetUser !== undefined && typeof body.targetUser !== "string") {
      return NextResponse.json({ ok: false, error: "Invalid target user." }, { status: 400 });
    }
    const targetUser = (body.targetUser ?? sessionUser).trim();
    if (!isValidStudioUser(targetUser)) {
      return NextResponse.json({ ok: false, error: "Invalid target user." }, { status: 400 });
    }
    const isAdmin = sessionUser === "Yuvraj";
    if (!isAdmin && targetUser !== sessionUser) {
      return NextResponse.json({ ok: false, error: "Forbidden: you can only manage your own password." }, { status: 403 });
    }
    if (action === "reset") {
      if (!isAdmin) {
        return NextResponse.json({ ok: false, error: "Only the administrator can reset passwords." }, { status: 403 });
      }
      const result = await resetUserPasswordToDefault(targetUser);
      if (!result.ok) return NextResponse.json({ ok: false, error: result.error || "Unable to reset password." }, { status: 500 });
      return NextResponse.json({ ok: true, message: `${targetUser}'s password has been reset to default.` });
    }
    if (typeof body.newPassword !== "string" ||
        (body.currentPassword !== undefined && typeof body.currentPassword !== "string")) {
      return NextResponse.json({ ok: false, error: "Invalid password fields." }, { status: 400 });
    }
    const newPassword = body.newPassword;
    if (newPassword.length < 10 || newPassword.length > 256) {
      return NextResponse.json({ ok: false, error: "New password must be between 10 and 256 characters." }, { status: 400 });
    }
    if (!isAdmin || targetUser === sessionUser) {
      const validCurrent = await verifyUserPassword(sessionUser, body.currentPassword ?? "");
      if (!validCurrent) return NextResponse.json({ ok: false, error: "Current password is incorrect." }, { status: 401 });
    }
    const updated = await setUserPassword(targetUser, newPassword);
    if (!updated.ok) return NextResponse.json({ ok: false, error: updated.error || "Unable to update password." }, { status: 500 });
    return NextResponse.json({ ok: true, message: `${targetUser}'s password has been updated.` });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to process password request." }, { status: 400 });
  }
}
