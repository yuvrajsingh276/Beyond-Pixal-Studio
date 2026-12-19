import { NextResponse } from "next/server";
import {
  getYouTubeCookieName,
  getYouTubeRedirectUri,
  isYouTubeOAuthConfigured,
  resolveChannelAccess,
  YouTubeTokenCookie,
} from "@/lib/youtubeApi";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const err = url.searchParams.get("error");
  const stateOwner = url.searchParams.get("state");

  if (err || !code || !isYouTubeOAuthConfigured()) {
    return NextResponse.redirect(
      `${url.origin}/youtube-analysis?yt_error=${encodeURIComponent(
        err || "auth_failed"
      )}`
    );
  }

  const access = await resolveChannelAccess(stateOwner);
  if (!access.allowed) {
    return NextResponse.redirect(
      `${url.origin}/youtube-analysis?yt_error=forbidden`
    );
  }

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
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(
        `${url.origin}/youtube-analysis?yt_error=token_exchange_failed`
      );
    }

    const data = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    const cookieVal: YouTubeTokenCookie = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + (data.expires_in ?? 3600) * 1000,
    };

    const res = NextResponse.redirect(
      `${url.origin}/youtube-analysis?yt_connected=1&owner=${encodeURIComponent(access.owner)}`
    );
    res.cookies.set(getYouTubeCookieName(access.owner), JSON.stringify(cookieVal), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch {
    return NextResponse.redirect(
      `${url.origin}/youtube-analysis?yt_error=callback_error`
    );
  }
}
