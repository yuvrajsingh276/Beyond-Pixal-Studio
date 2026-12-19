import { NextResponse } from "next/server";
import {
  getValidYouTubeAccessToken,
  resolveChannelAccess,
  isValidChannelOwner,
} from "@/lib/youtubeApi";
import { readJsonBody } from "@/lib/requestValidation";

interface UpdateVideoPayload {
  owner?: string;
  videoId: string;
  title: string;
  description: string;
  tags: string[];
  privacyStatus?: "public" | "unlisted" | "private";
  categoryId?: string;
}

export async function POST(req: Request) {
  try {
    const parsedBody = await readJsonBody<UpdateVideoPayload>(req, 16 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ ok: false, error: "Invalid video update request." }, { status: parsedBody.status });
    }
    const body = parsedBody.data;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
    }
    if (body.owner !== undefined && (typeof body.owner !== "string" || !isValidChannelOwner(body.owner))) {
      return NextResponse.json({ ok: false, error: "Invalid YouTube channel owner." }, { status: 400 });
    }
    const access = await resolveChannelAccess(body.owner);
    if (!access.allowed) {
      return NextResponse.json(
        { ok: false, error: "Forbidden: you can only update your own YouTube channel." },
        { status: 403 }
      );
    }

    const { accessToken } = await getValidYouTubeAccessToken(access.owner);
    if (!accessToken) {
      return NextResponse.json(
        { ok: false, error: `Connect ${access.owner}'s YouTube channel first to save changes live.` },
        { status: 401 }
      );
    }

    const videoId = typeof body.videoId === "string" ? body.videoId.trim() : "";
    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return NextResponse.json(
        { ok: false, error: "Missing YouTube video ID." },
        { status: 400 }
      );
    }

    const channelRes = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=id&mine=true",
      { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
    );
    if (!channelRes.ok) {
      return NextResponse.json({ ok: false, error: "Could not verify the connected YouTube channel." }, { status: 502 });
    }
    const channelData = (await channelRes.json()) as { items?: Array<{ id?: string }> };
    const connectedChannelId = channelData.items?.[0]?.id;
    if (!connectedChannelId) {
      return NextResponse.json({ ok: false, error: "No YouTube channel is available for this connection." }, { status: 404 });
    }

    const getRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id=${encodeURIComponent(
        videoId
      )}`,
      { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
    );

    if (!getRes.ok) {
      return NextResponse.json(
        { ok: false, error: "Could not read existing YouTube video metadata." },
        { status: 500 }
      );
    }

    const existing = (await getRes.json()) as {
      items?: Array<{
        snippet?: Record<string, unknown> & { channelId?: string };
        status?: { privacyStatus?: string };
      }>;
    };

    const current = existing.items?.[0];
    if (!current || current.snippet?.channelId !== connectedChannelId) {
      return NextResponse.json(
        { ok: false, error: `Video not found on ${access.owner}'s YouTube channel.` },
        { status: 404 }
      );
    }

    if (typeof body.title !== "string" || !body.title.trim()) {
      return NextResponse.json({ ok: false, error: "Video title is required." }, { status: 400 });
    }
    if (typeof body.description !== "string" || !Array.isArray(body.tags) ||
        !body.tags.every((tag) => typeof tag === "string")) {
      return NextResponse.json({ ok: false, error: "Invalid video metadata." }, { status: 400 });
    }
    if (body.privacyStatus !== undefined &&
        !["public", "unlisted", "private"].includes(body.privacyStatus)) {
      return NextResponse.json({ ok: false, error: "Invalid privacy setting." }, { status: 400 });
    }
    const tags = body.tags.map((tag) => tag.trim()).filter(Boolean).slice(0, 35);
    if (tags.join(",").length > 500) {
      return NextResponse.json({ ok: false, error: "YouTube tags must total 500 characters or fewer." }, { status: 400 });
    }
    const categoryId = typeof body.categoryId === "string" && /^\d{1,3}$/.test(body.categoryId)
      ? body.categoryId
      : (current.snippet?.categoryId as string) || "27";

    const updatedSnippet = {
      ...current.snippet,
      title: body.title.trim().slice(0, 100),
      description: body.description.slice(0, 5000),
      tags,
      categoryId,
    };

    const updatedStatus = {
      privacyStatus: body.privacyStatus || current.status?.privacyStatus || "private",
    };

    const putRes = await fetch(
      "https://www.googleapis.com/youtube/v3/videos?part=snippet,status",
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: videoId,
          snippet: updatedSnippet,
          status: updatedStatus,
        }),
      }
    );

    if (!putRes.ok) {
      return NextResponse.json(
        { ok: false, error: "YouTube rejected the video update. Check channel permissions and metadata." },
        { status: putRes.status >= 400 && putRes.status < 500 ? putRes.status : 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: `Updated directly on ${access.owner}'s YouTube channel!`,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to update YouTube video." },
      { status: 500 }
    );
  }
}
