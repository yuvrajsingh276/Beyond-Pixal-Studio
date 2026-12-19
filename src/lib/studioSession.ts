import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const STUDIO_USERS = ["Yuvraj", "Shuvashish", "Advit"] as const;
export type StudioUsername = (typeof STUDIO_USERS)[number];

export function isStudioUsername(value: string): value is StudioUsername {
  return (STUDIO_USERS as readonly string[]).includes(value);
}

function sessionSecret(): string {
  const secret = process.env.BPS_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  return Buffer.byteLength(secret, "utf8") >= 32 ? secret : "";
}

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function createStudioSession(username: StudioUsername): string {
  const secret = sessionSecret();
  if (!secret) throw new Error("Set BPS_SESSION_SECRET in the server environment.");
  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
  const payload = `${username}.${expiresAt}`;
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyStudioSession(token: string | undefined | null): StudioUsername | null {
  if (!token) return null;
  const secret = sessionSecret();
  if (!secret) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [username, expiryText, signature] = parts;
  if (!isStudioUsername(username)) return null;
  const expiry = Number(expiryText);
  if (!Number.isSafeInteger(expiry) || expiry <= Math.floor(Date.now() / 1000)) return null;
  const payload = `${username}.${expiryText}`;
  const expected = Buffer.from(sign(payload, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return username;
}

export async function getStudioSessionUser(): Promise<StudioUsername | null> {
  const store = await cookies();
  return verifyStudioSession(store.get("bps_user")?.value);
}
