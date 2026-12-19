import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import {
  getYouTubeRedirectUri,
  isYouTubeOAuthConfigured,
  resolveChannelAccess,
  isValidChannelOwner,
} from "@/lib/youtubeApi";

export async function GET(req: Request) {
  const u = new URL(req.url);
  if (!isYouTubeOAuthConfigured()) {
    return NextResponse.redirect(
      `${u.origin}/youtube-analysis?yt_error=not_configured`
    );
  }

  const requestedOwner = u.searchParams.get("owner");
  if (requestedOwner !== null && !isValidChannelOwner(requestedOwner)) {
    return NextResponse.redirect(`${u.origin}/youtube-analysis?yt_error=invalid_owner`);
  }
  const access = await resolveChannelAccess(requestedOwner);
  if (!access.allowed) {
    return NextResponse.redirect(
      `${u.origin}/youtube-analysis?yt_error=forbidden`
    );
  }

  const clientId = process.env.YOUTUBE_CLIENT_ID!.trim();
  const redirectUri = getYouTubeRedirectUri(req.url);

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set(
    "scope",
    "https://www.googleapis.com/auth/youtube.force-ssl"
  );
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  const state = `${access.owner}:${randomBytes(32).toString("hex")}`;
  authUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authUrl.toString());
  response.cookies.set("bps_yt_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/youtube/callback",
    maxAge: 10 * 60,
  });
  return response;
}
