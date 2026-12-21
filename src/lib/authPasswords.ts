import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const STUDIO_USERS = ["Yuvraj", "Shuvashish", "Advit"] as const;
export type StudioUsername = (typeof STUDIO_USERS)[number];

export function isValidStudioUser(name: string): name is StudioUsername {
  return (STUDIO_USERS as readonly string[]).includes(name);
}

function getConfiguredDefaultPassword(username: StudioUsername): string | null {
  const key = {
    Yuvraj: "YUVRAJ_PASSWORD",
    Shuvashish: "SHUVASHISH_PASSWORD",
    Advit: "ADVIT_PASSWORD",
  }[username];
  const password = process.env[key] || "";
  return password.length >= 10 && password.length <= 256 ? password : null;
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
  if (!salt || !expectedHex || !/^[a-f0-9]{128}$/i.test(expectedHex)) return false;
  try {
    const derived = scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// Local-only overrides are never used when Supabase is configured.
const memoryOverrides = new Map<StudioUsername, string>();

export async function verifyUserPassword(username: StudioUsername, password: string): Promise<boolean> {
  // Isolated temporary QA branch only. Hash is not a production credential.
  const previewHash = process.env.BPS_PREVIEW_PASSWORD_HASH;
  if (previewHash) return !isSupabaseConfigured() && verifyPasswordHash(password, previewHash);
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseAdminClient();
    if (!supabase) return false;
    const { data, error } = await supabase
      .from("studio_users")
      .select("password_hash")
      .eq("username", username)
      .maybeSingle();
    if (error) return false;
    if (data?.password_hash) return verifyPasswordHash(password, data.password_hash);
    const bootstrapPassword = getConfiguredDefaultPassword(username);
    if (!bootstrapPassword) return false;
    const supplied = Buffer.from(password, "utf8");
    const expected = Buffer.from(bootstrapPassword, "utf8");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return false;
    const { data: updated, error: updateError } = await supabase
      .from("studio_users")
      .update({ password_hash: hashPassword(bootstrapPassword) })
      .eq("username", username)
      .is("password_hash", null)
      .select("username")
      .maybeSingle();
    return !updateError && Boolean(updated);
  }

  const override = memoryOverrides.get(username);
  if (override) return verifyPasswordHash(password, override);
  const configuredPassword = getConfiguredDefaultPassword(username);
  if (!configuredPassword) return false;
  const a = Buffer.from(password, "utf8");
  const b = Buffer.from(configuredPassword, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function setUserPassword(username: StudioUsername, newPassword: string): Promise<{ ok: boolean; error?: string }> {
  if (process.env.BPS_PREVIEW_PASSWORD_HASH) return { ok: false, error: "Password changes are disabled in the temporary QA preview." };
  if (newPassword.length < 10 || newPassword.length > 256) {
    return { ok: false, error: "Password must be between 10 and 256 characters." };
  }
  const hashed = hashPassword(newPassword);
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseAdminClient();
    if (!supabase) return { ok: false, error: "Supabase service role is not configured." };
    const { data, error } = await supabase
      .from("studio_users")
      .update({ password_hash: hashed })
      .eq("username", username)
      .select("username")
      .maybeSingle();
    if (error) {
      console.error("Studio password update failed:", error.message);
      return { ok: false, error: "Supabase could not update the password." };
    }
    if (!data) return { ok: false, error: "Studio user was not found; password was not changed." };
    return { ok: true };
  }
  memoryOverrides.set(username, hashed);
  return { ok: true };
}

export async function resetUserPasswordToDefault(username: StudioUsername): Promise<{ ok: boolean; error?: string }> {
  const defaultPass = getConfiguredDefaultPassword(username);
  if (!defaultPass) return { ok: false, error: `Set the ${username.toUpperCase()}_PASSWORD environment variable before resetting this password.` };
  return setUserPassword(username, defaultPass);
}
