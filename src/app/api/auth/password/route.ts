import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  isValidStudioUser,
  resetUserPasswordToDefault,
  setUserPassword,
  verifyUserPassword,
} from "@/lib/authPasswords";

interface PasswordRequest {
  action?: "change" | "reset";
  targetUser?: string;
  currentPassword?: string;
  newPassword?: string;
}

export async function POST(req: Request) {
  try {
    const store = await cookies();
    const sessionUser = store.get("bps_user")?.value?.trim() ?? "";

    if (!isValidStudioUser(sessionUser)) {
      return NextResponse.json(
        { ok: false, error: "Please sign in first." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as PasswordRequest;
    const action = body.action === "reset" ? "reset" : "change";
    const targetUser = (body.targetUser ?? sessionUser).trim();

    if (!isValidStudioUser(targetUser)) {
      return NextResponse.json(
        { ok: false, error: "Invalid target user." },
        { status: 400 }
      );
    }

    const isAdmin = sessionUser === "Yuvraj";
    if (!isAdmin && targetUser !== sessionUser) {
      return NextResponse.json(
        { ok: false, error: "Forbidden: you can only manage your own password." },
        { status: 403 }
      );
    }

    if (action === "reset") {
      const res = await resetUserPasswordToDefault(targetUser);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error || "Unable to reset password." },
          { status: 500 }
        );
      }
      return NextResponse.json({
        ok: true,
        message: `${targetUser}'s password has been reset to default.`,
      });
    }

    const newPassword = body.newPassword ?? "";
    if (newPassword.length < 6) {
      return NextResponse.json(
        { ok: false, error: "New password must be at least 6 characters." },
        { status: 400 }
      );
    }

    // Non-admin changing their own password must verify current password first
    if (!isAdmin) {
      const currentPassword = body.currentPassword ?? "";
      const validCurrent = await verifyUserPassword(sessionUser, currentPassword);
      if (!validCurrent) {
        return NextResponse.json(
          { ok: false, error: "Current password is incorrect." },
          { status: 401 }
        );
      }
    }

    const updated = await setUserPassword(targetUser, newPassword);
    if (!updated.ok) {
      return NextResponse.json(
        { ok: false, error: updated.error || "Unable to update password." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: `${targetUser}'s password has been updated.`,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to process password request." },
      { status: 400 }
    );
  }
}
