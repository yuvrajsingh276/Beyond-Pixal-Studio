import { NextResponse } from "next/server";
import { getStudioSessionUser } from "@/lib/studioSession";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export async function GET() {
  const user = await getStudioSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, configured: false, stories: null, blueprints: null });
  }
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, configured: false, error: "Supabase server client unavailable." }, { status: 503 });
  }

  const isAdmin = user === "Yuvraj";
  let storiesQuery = supabase.from("stories").select("payload");
  let bpQuery = supabase.from("story_blueprints").select("payload");
  if (!isAdmin) {
    storiesQuery = storiesQuery.eq("created_by", user);
    bpQuery = bpQuery.eq("created_by", user);
  }
  const [storiesRes, bpRes] = await Promise.all([storiesQuery, bpQuery]);
  if (storiesRes.error || bpRes.error) {
    console.error("Studio sync read failed:", storiesRes.error || bpRes.error);
    return NextResponse.json({ ok: false, configured: true, error: "Unable to load studio data." }, { status: 500 });
  }
  return NextResponse.json({
    ok: true,
    configured: true,
    stories: (storiesRes.data ?? []).map((row) => row.payload),
    blueprints: (bpRes.data ?? []).map((row) => row.payload),
  });
}

export async function POST(req: Request) {
  const user = await getStudioSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!isSupabaseConfigured()) return NextResponse.json({ ok: true, configured: false });
  const supabase = createSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ ok: false, configured: false, error: "Supabase server client unavailable." }, { status: 503 });

  try {
    const body = (await req.json()) as {
      stories?: Array<{ id: string; code: string; title: string; format: string; uploadDate?: string; createdBy?: string; completed?: boolean }>;
      blueprints?: Array<{ id: string; code: string; title: string; format: string; createdBy?: string }>;
    };
    const isAdmin = user === "Yuvraj";
    if (body.stories !== undefined && !Array.isArray(body.stories)) {
      return NextResponse.json({ ok: false, error: "Invalid stories payload." }, { status: 400 });
    }
    if (body.blueprints !== undefined && !Array.isArray(body.blueprints)) {
      return NextResponse.json({ ok: false, error: "Invalid blueprints payload." }, { status: 400 });
    }

    // Prevent an upsert from taking ownership of another user's existing row.
    if (!isAdmin) {
      if (body.stories?.some((story) => story.createdBy && story.createdBy !== user)) {
        return NextResponse.json({ ok: false, error: "Cannot write stories owned by another user." }, { status: 403 });
      }
      if (body.blueprints?.some((blueprint) => blueprint.createdBy && blueprint.createdBy !== user)) {
        return NextResponse.json({ ok: false, error: "Cannot write blueprints owned by another user." }, { status: 403 });
      }

      const storyIds = (body.stories ?? []).map((story) => story.id).filter(Boolean);
      if (storyIds.length) {
        const { data, error } = await supabase.from("stories").select("id, created_by").in("id", storyIds);
        if (error) {
          console.error("Story ownership check failed:", error);
          return NextResponse.json({ ok: false, error: "Unable to verify story ownership." }, { status: 500 });
        }
        if (data?.some((row) => row.created_by !== user)) {
          return NextResponse.json({ ok: false, error: "Cannot overwrite a story owned by another user." }, { status: 403 });
        }
      }

      const blueprintIds = (body.blueprints ?? []).map((blueprint) => blueprint.id).filter(Boolean);
      if (blueprintIds.length) {
        const { data, error } = await supabase.from("story_blueprints").select("id, created_by").in("id", blueprintIds);
        if (error) {
          console.error("Blueprint ownership check failed:", error);
          return NextResponse.json({ ok: false, error: "Unable to verify blueprint ownership." }, { status: 500 });
        }
        if (data?.some((row) => row.created_by !== user)) {
          return NextResponse.json({ ok: false, error: "Cannot overwrite a blueprint owned by another user." }, { status: 403 });
        }
      }
    }

    if (body.stories?.length) {
      const rows = body.stories.filter((s) => isAdmin || !s.createdBy || s.createdBy === user).map((s) => ({
        id: s.id, code: s.code || "BP-001", title: s.title || "Untitled",
        format: s.format === "Short" ? "Short" : "Long-form",
        upload_date: s.uploadDate ?? null,
        created_by: isAdmin && s.createdBy ? s.createdBy : user,
        completed: Boolean(s.completed), payload: { ...s, createdBy: isAdmin && s.createdBy ? s.createdBy : user },
        updated_at: new Date().toISOString(),
      }));
      if (rows.length) {
        const { error } = await supabase.from("stories").upsert(rows, { onConflict: "id" });
        if (error) {
          console.error("Story sync write failed:", error);
          return NextResponse.json({ ok: false, error: "Unable to save stories." }, { status: 500 });
        }
      }
    }

    if (body.blueprints?.length) {
      const rows = body.blueprints.filter((b) => isAdmin || !b.createdBy || b.createdBy === user).map((b) => ({
        id: b.id, code: b.code || "BP-001", title: b.title || "Untitled",
        format: b.format === "Short" ? "Short" : "Long-form",
        created_by: isAdmin && b.createdBy ? b.createdBy : user,
        payload: { ...b, createdBy: isAdmin && b.createdBy ? b.createdBy : user },
        updated_at: new Date().toISOString(),
      }));
      if (rows.length) {
        const { error } = await supabase.from("story_blueprints").upsert(rows, { onConflict: "id" });
        if (error) {
          console.error("Blueprint sync write failed:", error);
          return NextResponse.json({ ok: false, error: "Unable to save blueprints." }, { status: 500 });
        }
      }
    }
    return NextResponse.json({ ok: true, configured: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid sync request." }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const user = await getStudioSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!isSupabaseConfigured()) return NextResponse.json({ ok: true, configured: false });
  const supabase = createSupabaseAdminClient();
  if (!supabase) return NextResponse.json({ ok: false, configured: false, error: "Supabase server client unavailable." }, { status: 503 });

  try {
    const body = (await req.json()) as { storyId?: string; blueprintId?: string };
    const isAdmin = user === "Yuvraj";
    if (body.storyId) {
      let query = supabase.from("stories").delete().eq("id", body.storyId);
      if (!isAdmin) query = query.eq("created_by", user);
      const { error } = await query;
      if (error) return NextResponse.json({ ok: false, error: "Unable to delete story." }, { status: 500 });
    }
    if (body.blueprintId) {
      let query = supabase.from("story_blueprints").delete().eq("id", body.blueprintId);
      if (!isAdmin) query = query.eq("created_by", user);
      const { error } = await query;
      if (error) return NextResponse.json({ ok: false, error: "Unable to delete blueprint." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, configured: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid delete request." }, { status: 400 });
  }
}
