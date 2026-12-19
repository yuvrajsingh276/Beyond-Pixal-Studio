import { cookies } from "next/headers";
import { getStudioSessionUser } from "@/lib/studioSession";

export type ChannelOwner = "Shuvashish" | "Advit";

export interface YouTubeTokenCookie {
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
}

export function isValidChannelOwner(val: string | null | undefined): val is ChannelOwner {
  return val === "Shuvashish" || val === "Advit";
}

export function getYouTubeCookieName(owner: ChannelOwner): string {
  return owner === "Advit" ? "bps_yt_tokens_advit" : "bps_yt_tokens_shuvashish";
}

export async function getSessionStudioUser(): Promise<string | null> {
  // YouTube routes must use the same signed, expiring session as the rest of the studio.
  return getStudioSessionUser();
}

export async function resolveChannelAccess(
  requestedOwner?: string | null
): Promise<{
  allowed: boolean;
  sessionUser: string | null;
  isAdmin: boolean;
  owner: ChannelOwner;
}> {
  const sessionUser = await getSessionStudioUser();
  const isAdmin = sessionUser === "Yuvraj";

  if (!sessionUser) {
    return {
      allowed: false,
      sessionUser: null,
      isAdmin: false,
      owner: "Shuvashish",
    };
  }

  if (isAdmin) {
    const owner: ChannelOwner = isValidChannelOwner(requestedOwner)
      ? requestedOwner
      : "Shuvashish";
    return { allowed: true, sessionUser, isAdmin: true, owner };
  }

  // Non-admin (Shuvashish or Advit) can ONLY access their own YouTube channel
  const ownChannel = sessionUser as ChannelOwner;
  if (requestedOwner && requestedOwner !== ownChannel) {
    return { allowed: false, sessionUser, isAdmin: false, owner: ownChannel };
  }

  return { allowed: true, sessionUser, isAdmin: false, owner: ownChannel };
}

export function areYouTubeClientCredentialsConfigured(): boolean {
  return Boolean(
    process.env.YOUTUBE_CLIENT_ID?.trim() &&
      process.env.YOUTUBE_CLIENT_SECRET?.trim()
  );
}

export function isYouTubeOAuthConfigured(): boolean {
  const hasProductionRedirect = process.env.NODE_ENV !== "production" ||
    Boolean(process.env.YOUTUBE_REDIRECT_URI?.trim());
  return areYouTubeClientCredentialsConfigured() && hasProductionRedirect;
}

export function getYouTubeRedirectUri(reqUrl?: string): string {
  if (process.env.YOUTUBE_REDIRECT_URI?.trim()) {
    return process.env.YOUTUBE_REDIRECT_URI.trim();
  }
  if (process.env.NODE_ENV === "production") {
    // Never derive the production OAuth callback from an untrusted request Host header.
    return "";
  }
  if (reqUrl) {
    try {
      const u = new URL(reqUrl);
      return `${u.origin}/api/youtube/callback`;
    } catch {
      // ignore
    }
  }
  return "http://localhost:3000/api/youtube/callback";
}

export async function getValidYouTubeAccessToken(owner: ChannelOwner): Promise<{
  accessToken: string | null;
  refreshedCookie?: YouTubeTokenCookie;
}> {
  const store = await cookies();
  const raw = store.get(getYouTubeCookieName(owner))?.value;
  if (!raw) return { accessToken: null };

  try {
    const parsed = JSON.parse(raw) as YouTubeTokenCookie;
    const now = Date.now();
    if (
      parsed.access_token &&
      (!parsed.expires_at || parsed.expires_at > now + 60_000)
    ) {
      return { accessToken: parsed.access_token };
    }

    // Never send an expired bearer token back to the YouTube API.
    if (!parsed.refresh_token || !areYouTubeClientCredentialsConfigured()) {
      return { accessToken: null };
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.YOUTUBE_CLIENT_ID!.trim(),
        client_secret: process.env.YOUTUBE_CLIENT_SECRET!.trim(),
        refresh_token: parsed.refresh_token,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });

    if (!tokenRes.ok) {
      return { accessToken: null };
    }

    const refreshed = (await tokenRes.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!refreshed.access_token) return { accessToken: null };

    const nextCookie: YouTubeTokenCookie = {
      access_token: refreshed.access_token,
      refresh_token: parsed.refresh_token,
      expires_at: Date.now() + (refreshed.expires_in ?? 3600) * 1000,
    };

    return { accessToken: refreshed.access_token, refreshedCookie: nextCookie };
  } catch {
    return { accessToken: null };
  }
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes("youtu.be")) {
      const seg = u.pathname.split("/").filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    const v = u.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const parts = u.pathname.split("/").filter(Boolean);
    const idx = parts.findIndex((p) => p === "shorts" || p === "embed" || p === "live");
    if (idx !== -1 && parts[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[idx + 1])) {
      return parts[idx + 1];
    }
  } catch {
    // not a URL
  }
  return null;
}
