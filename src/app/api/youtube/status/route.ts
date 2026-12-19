import { NextResponse } from "next/server";
import {
  ChannelOwner,
  getValidYouTubeAccessToken,
  getYouTubeCookieName,
  isYouTubeOAuthConfigured,
  resolveChannelAccess,
  isValidChannelOwner,
} from "@/lib/youtubeApi";

async function fetchChannelInfo(owner: ChannelOwner) {
  const { accessToken, refreshedCookie } = await getValidYouTubeAccessToken(owner);
  if (!accessToken) {
    return { owner, connected: false, channel: null, refreshedCookie: undefined };
  }

  try {
    const chRes = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      }
    );
    if (!chRes.ok) {
      return { owner, connected: false, channel: null, refreshedCookie: undefined };
    }
    const data = (await chRes.json()) as {
      items?: Array<{
        id: string;
        snippet?: {
          title?: string;
          customUrl?: string;
          thumbnails?: { default?: { url?: string } };
        };
        statistics?: {
          subscriberCount?: string;
          viewCount?: string;
          videoCount?: string;
        };
      }>;
    };
    const ch = data.items?.[0];
    return {
      owner,
      connected: Boolean(ch),
      channel: ch
        ? {
            id: ch.id,
            title: ch.snippet?.title || `${owner} Channel`,
            handle: ch.snippet?.customUrl || "",
            avatar: ch.snippet?.thumbnails?.default?.url || "",
            subscribers: ch.statistics?.subscriberCount || "0",
            views: ch.statistics?.viewCount || "0",
            videos: ch.statistics?.videoCount || "0",
          }
        : null,
      refreshedCookie,
    };
  } catch {
    return { owner, connected: false, channel: null, refreshedCookie: undefined };
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const requested = url.searchParams.get("owner");
  const configured = isYouTubeOAuthConfigured();
  if (requested !== null && requested !== "ALL" && !isValidChannelOwner(requested)) {
    return NextResponse.json({ ok: false, error: "Invalid YouTube channel owner." }, { status: 400 });
  }
  const access = await resolveChannelAccess(requested);

  if (!access.sessionUser) {
    return NextResponse.json({
      configured,
      connected: false,
      channel: null,
      channels: {},
    });
  }

  if (!access.allowed) {
    return NextResponse.json(
      { ok: false, error: "Forbidden: you can only access your own YouTube channel." },
      { status: 403 }
    );
  }

  if (access.isAdmin && (!requested || requested === "ALL")) {
    const [shuv, adv] = await Promise.all([
      fetchChannelInfo("Shuvashish"),
      fetchChannelInfo("Advit"),
    ]);
    const res = NextResponse.json({
      configured,
      isAdmin: true,
      connected: shuv.connected || adv.connected,
      channel: shuv.channel ?? adv.channel,
      channels: {
        Shuvashish: { connected: shuv.connected, channel: shuv.channel },
        Advit: { connected: adv.connected, channel: adv.channel },
      },
    });
    if (shuv.refreshedCookie) {
      res.cookies.set(getYouTubeCookieName("Shuvashish"), JSON.stringify(shuv.refreshedCookie), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    if (adv.refreshedCookie) {
      res.cookies.set(getYouTubeCookieName("Advit"), JSON.stringify(adv.refreshedCookie), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  }

  const single = await fetchChannelInfo(access.owner);
  const res = NextResponse.json({
    configured,
    isAdmin: access.isAdmin,
    owner: access.owner,
    connected: single.connected,
    channel: single.channel,
    channels: {
      [access.owner]: { connected: single.connected, channel: single.channel },
    },
  });
  if (single.refreshedCookie) {
    res.cookies.set(getYouTubeCookieName(access.owner), JSON.stringify(single.refreshedCookie), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return res;
}
