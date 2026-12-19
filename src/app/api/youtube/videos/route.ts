import { NextResponse } from "next/server";
import {
  extractYouTubeVideoId,
  getValidYouTubeAccessToken,
  resolveChannelAccess,
} from "@/lib/youtubeApi";

export interface YouTubeVideoItem {
  id: string;
  channelOwner: "Shuvashish" | "Advit";
  title: string;
  description: string;
  tags: string[];
  thumbnail: string;
  publishedAt: string;
  categoryId: string;
  privacyStatus: "public" | "unlisted" | "private";
  views: number;
  likes: number;
  comments: number;
  duration: string;
}

function mapVideoItem(
  v: {
    id: string;
    snippet?: {
      title?: string;
      description?: string;
      tags?: string[];
      publishedAt?: string;
      categoryId?: string;
      thumbnails?: {
        high?: { url?: string };
        medium?: { url?: string };
        default?: { url?: string };
      };
    };
    statistics?: {
      viewCount?: string;
      likeCount?: string;
      commentCount?: string;
    };
    contentDetails?: { duration?: string };
    status?: { privacyStatus?: "public" | "unlisted" | "private" };
  },
  owner: "Shuvashish" | "Advit"
): YouTubeVideoItem {
  return {
    id: v.id,
    channelOwner: owner,
    title: v.snippet?.title || "Untitled Video",
    description: v.snippet?.description || "",
    tags: v.snippet?.tags ?? [],
    thumbnail:
      v.snippet?.thumbnails?.high?.url ||
      v.snippet?.thumbnails?.medium?.url ||
      v.snippet?.thumbnails?.default?.url ||
      "",
    publishedAt: v.snippet?.publishedAt || "",
    categoryId: v.snippet?.categoryId || "27",
    privacyStatus: v.status?.privacyStatus || "private",
    views: Number(v.statistics?.viewCount || 0),
    likes: Number(v.statistics?.likeCount || 0),
    comments: Number(v.statistics?.commentCount || 0),
    duration: v.contentDetails?.duration || "",
  };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const access = await resolveChannelAccess(url.searchParams.get("owner"));
  if (!access.allowed) {
    return NextResponse.json(
      { ok: false, error: "Forbidden: you can only view your own YouTube channel." },
      { status: 403 }
    );
  }

  const { accessToken } = await getValidYouTubeAccessToken(access.owner);
  if (!accessToken) {
    return NextResponse.json(
      { ok: false, error: `${access.owner}'s YouTube channel is not connected.` },
      { status: 401 }
    );
  }

  const rawQuery = url.searchParams.get("video") || "";
  const specificId = extractYouTubeVideoId(rawQuery);

  try {
    let ids: string[] = [];

    if (specificId) {
      ids = [specificId];
    } else {
      const chRes = await fetch(
        "https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true",
        { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
      );
      if (!chRes.ok) {
        return NextResponse.json(
          { ok: false, error: "Failed to fetch channel uploads." },
          { status: 500 }
        );
      }
      const chData = (await chRes.json()) as {
        items?: Array<{
          contentDetails?: { relatedPlaylists?: { uploads?: string } };
        }>;
      };
      const uploadsId =
        chData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
      if (!uploadsId) {
        return NextResponse.json({ ok: true, owner: access.owner, videos: [] });
      }

      const plRes = await fetch(
        `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=25&playlistId=${encodeURIComponent(
          uploadsId
        )}`,
        { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
      );
      if (!plRes.ok) {
        return NextResponse.json(
          { ok: false, error: "Failed to load uploaded videos." },
          { status: 500 }
        );
      }
      const plData = (await plRes.json()) as {
        items?: Array<{ contentDetails?: { videoId?: string } }>;
      };
      ids = (plData.items ?? [])
        .map((it) => it.contentDetails?.videoId)
        .filter((x): x is string => Boolean(x));
    }

    if (ids.length === 0) {
      return NextResponse.json({ ok: true, owner: access.owner, videos: [] });
    }

    const vRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails,status&id=${encodeURIComponent(
        ids.join(",")
      )}`,
      { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
    );

    if (!vRes.ok) {
      return NextResponse.json(
        { ok: false, error: "Failed to load YouTube video details." },
        { status: 500 }
      );
    }

    const vData = (await vRes.json()) as {
      items?: Parameters<typeof mapVideoItem>[0][];
    };
    return NextResponse.json({
      ok: true,
      owner: access.owner,
      videos: (vData.items ?? []).map((v) => mapVideoItem(v, access.owner)),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Network error loading YouTube videos." },
      { status: 500 }
    );
  }
}
