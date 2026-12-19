import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getYouTubeCookieName,
  getYouTubeRedirectUri,
  isYouTubeOAuthConfigured,
  resolveChannelAccess,
  YouTubeTokenCookie,
} from "@/lib/youtubeApi";

const STATE_COOKIE = "bps_yt_oauth_state";

function redirectWithError(origin: string, error: string) {
  const response = NextResponse.redirect(
    `${origin}/youtube-analysis?yt_error=${encodeURIComponent(error)}`
  );
  response.cookies.set(STATE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/youtube/callback",
    maxAge: 0,
  });
  return response;
}

function stateMatches(expected: string, received: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const providerError = url.searchParams.get("error");
  const receivedState = url.searchParams.get("state") ?? "";
  const cookieStore = await cookies();
  const expectedState = cookieStore.get(STATE_COOKIE)?.value ?? "";

  // OAuth state is single-use, browser-bound and expires after ten minutes.
  if (!expectedState || !receivedState || !stateMatches(expectedState, receivedState)) {
    return redirectWithError(url.origin, "invalid_oauth_state");
  }

  const [stateOwner, nonce] = receivedState.split(":");
  if (!nonce || !/^[a-f0-9]{64}$/.test(nonce)) {
    return redirectWithError(url.origin, "invalid_oauth_state");
  }

  if (providerError) return redirectWithError(url.origin, providerError);
  if (!code || !isYouTubeOAuthConfigured()) {
    return redirectWithError(url.origin, "auth_failed");
  }

  const access = await resolveChannelAccess(stateOwner);
  if (!access.allowed) return redirectWithError(url.origin, "forbidden");

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.YOUTUBE_CLIENT_ID!.trim(),
        client_secret: process.env.YOUTUBE_CLIENT_SECRET!.trim(),
        redirect_uri: getYouTubeRedirectUri(req.url),
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });

    if (!tokenRes.ok) return redirectWithError(url.origin, "token_exchange_failed");

    const data = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!data.access_token) return redirectWithError(url.origin, "token_exchange_failed");

    const previousRaw = cookieStore.get(getYouTubeCookieName(access.owner))?.value;
    let previousRefreshToken: string | undefined;
    if (previousRaw) {
      try {
        previousRefreshToken = (JSON.parse(previousRaw) as YouTubeTokenCookie).refresh_token;
      } catch {
        previousRefreshToken = undefined;
      }
    }
    const cookieVal: YouTubeTokenCookie = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || previousRefreshToken,
      expires_at: Date.now() + (data.expires_in ?? 3600) * 1000,
    };

    const res = NextResponse.redirect(
      `${url.origin}/youtube-analysis?yt_connected=1&owner=${encodeURIComponent(access.owner)}`
    );
    res.cookies.set(getYouTubeCookieName(access.owner), JSON.stringify(cookieVal), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    res.cookies.set(STATE_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/youtube/callback",
      maxAge: 0,
    });
    return res;
  } catch {
    return redirectWithError(url.origin, "callback_error");
  }
}
