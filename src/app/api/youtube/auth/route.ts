import { NextResponse } from "next/server";
import {
  getYouTubeRedirectUri,
  isYouTubeOAuthConfigured,
  resolveChannelAccess,
} from "@/lib/youtubeApi";

export async function GET(req: Request) {
  const u = new URL(req.url);
  if (!isYouTubeOAuthConfigured()) {
    return NextResponse.redirect(
      `${u.origin}/youtube-analysis?yt_error=not_configured`
    );
  }

  const access = await resolveChannelAccess(u.searchParams.get("owner"));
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
  authUrl.searchParams.set("state", access.owner);

  return NextResponse.redirect(authUrl.toString());
}
