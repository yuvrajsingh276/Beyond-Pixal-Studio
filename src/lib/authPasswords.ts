import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const STUDIO_USERS = ["Yuvraj", "Shuvashish", "Advit"] as const;
export type StudioUsername = (typeof STUDIO_USERS)[number];

export function isValidStudioUser(name: string): name is StudioUsername {
  return (STUDIO_USERS as readonly string[]).includes(name);
}

export function getDefaultPassword(username: StudioUsername): string {
  switch (username) {
    case "Yuvraj":
      return process.env.YUVRAJ_PASSWORD || "27/06/1990";
    case "Shuvashish":
      return process.env.SHUVASHISH_PASSWORD || "12345678";
    case "Advit":
      return process.env.ADVIT_PASSWORD || "1234567890";
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

// Fallback in-memory override only used if Supabase is not configured
const memoryOverrides = new Map<StudioUsername, string>();

export async function verifyUserPassword(
  username: StudioUsername,
  password: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseAdminClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("studio_users")
        .select("password_hash")
        .eq("username", username)
        .maybeSingle();

      if (!error && data?.password_hash) {
        return verifyPasswordHash(password, data.password_hash);
      }
    }
  }

  const memHash = memoryOverrides.get(username);
  if (memHash) {
    return verifyPasswordHash(password, memHash);
  }

  const expectedDefault = getDefaultPassword(username);
  const a = Buffer.from(password, "utf8");
  const b = Buffer.from(expectedDefault, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function setUserPassword(
  username: StudioUsername,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const hashed = hashPassword(newPassword);

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseAdminClient();
    if (supabase) {
      const { error } = await supabase
        .from("studio_users")
        .update({ password_hash: hashed })
        .eq("username", username);

      if (error) {
        return { ok: false, error: error.message };
      }
      memoryOverrides.set(username, hashed);
      return { ok: true };
    }
  }

  memoryOverrides.set(username, hashed);
  return { ok: true };
}

export async function resetUserPasswordToDefault(
  username: StudioUsername
): Promise<{ ok: boolean; error?: string }> {
  const defaultPass = getDefaultPassword(username);
  return setUserPassword(username, defaultPass);
}
