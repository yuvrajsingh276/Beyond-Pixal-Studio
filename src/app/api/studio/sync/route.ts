import { mergeFeedback } from "@/lib/draftSync";
import { NextResponse } from "next/server";
import { getStudioSessionUser, isStudioUsername } from "@/lib/studioSession";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { readJsonBody } from "@/lib/requestValidation";
import { isVideoReview, isWorkflowTask, MAX_STORY_TASKS, resolveAdminReview, resolveMemberReview } from "@/lib/productionWorkflow";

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
    const parsedBody = await readJsonBody<{
      stories?: Array<{ id: string; code: string; title: string; format: string; uploadDate?: string; createdBy?: string; completed?: boolean; isCompleted?: boolean; videoReview?: unknown; workflowTasks?: unknown }>;
      blueprints?: Array<{ comments?: unknown; id: string; code: string; title: string; format: string; createdBy?: string }>;
    }>(req, 2 * 1024 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ ok: false, error: parsedBody.status === 413 ? "Sync payload is too large." : "Invalid sync request." }, { status: parsedBody.status });
    }
    const body = parsedBody.data;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: "Invalid sync payload." }, { status: 400 });
    }
    const isAdmin = user === "Yuvraj";
    if (body.stories !== undefined && !Array.isArray(body.stories)) {
      return NextResponse.json({ ok: false, error: "Invalid stories payload." }, { status: 400 });
    }
    if (body.blueprints !== undefined && !Array.isArray(body.blueprints)) {
      return NextResponse.json({ ok: false, error: "Invalid blueprints payload." }, { status: 400 });
    }
    if ((body.stories?.length ?? 0) > 250 || (body.blueprints?.length ?? 0) > 250) {
      return NextResponse.json({ ok: false, error: "A sync request can contain at most 250 records per collection." }, { status: 400 });
    }
    const validRecord = (item: unknown): item is { id: string; code?: string; title?: string; format?: string; createdBy?: string } => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return false;
      const record = item as Record<string, unknown>;
      return typeof record.id === "string" && record.id.length > 0 && record.id.length <= 128 &&
        (record.code === undefined || (typeof record.code === "string" && record.code.length <= 100)) &&
        (record.title === undefined || (typeof record.title === "string" && record.title.length <= 500)) &&
        (record.format === undefined || record.format === "Short" || record.format === "Long-form") &&
        (record.createdBy === undefined || (typeof record.createdBy === "string" && isStudioUsername(record.createdBy)));
    };
    if (body.stories?.some((item) => !validRecord(item)) || body.blueprints?.some((item) => !validRecord(item))) {
      return NextResponse.json({ ok: false, error: "Sync records contain invalid fields." }, { status: 400 });
    }

    if (body.stories?.some((story) =>
      (story.videoReview !== undefined && !isVideoReview(story.videoReview)) ||
      (story.workflowTasks !== undefined && (!Array.isArray(story.workflowTasks) ||
        story.workflowTasks.length > MAX_STORY_TASKS || !story.workflowTasks.every(isWorkflowTask) ||
        story.workflowTasks.some((task) => task.assignee !== "Yuvraj" && task.assignee !== (story.createdBy || user))))
    )) {
      return NextResponse.json({ ok: false, error: "Invalid story workflow fields." }, { status: 400 });
    }
    const storedReviews = new Map<string, unknown>();
    const storedTasks = new Map<string, unknown>();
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
        const { data, error } = await supabase.from("stories").select("id, created_by, payload").in("id", storyIds);
        if (error) {
          console.error("Story ownership check failed:", error);
          return NextResponse.json({ ok: false, error: "Unable to verify story ownership." }, { status: 500 });
        }
        if (data?.some((row) => row.created_by !== user)) {
          return NextResponse.json({ ok: false, error: "Cannot overwrite a story owned by another user." }, { status: 403 });
        }
        for (const row of data ?? []) {
          storedReviews.set(row.id, row.payload?.videoReview);
          storedTasks.set(row.id, row.payload?.workflowTasks);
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

    if (isAdmin && body.stories?.length) {
      const ids = body.stories.map((story) => story.id);
      const { data, error } = await supabase.from("stories").select("id, payload").in("id", ids);
      if (error) return NextResponse.json({ ok: false, error: "Unable to load existing reviews." }, { status: 500 });
      for (const row of data ?? []) {
          storedReviews.set(row.id, row.payload?.videoReview);
          storedTasks.set(row.id, row.payload?.workflowTasks);
        }
    }
    if (body.stories?.length) {
      const rows = body.stories.filter((s) => isAdmin || !s.createdBy || s.createdBy === user).map((s) => ({
        id: s.id, code: s.code || "BP-001", title: s.title || "Untitled",
        format: s.format === "Short" ? "Short" : "Long-form",
        upload_date: s.uploadDate ?? null,
        created_by: isAdmin && s.createdBy ? s.createdBy : user,
        completed: Boolean(s.isCompleted ?? s.completed), payload: { ...s, workflowTasks: s.workflowTasks ?? storedTasks.get(s.id), createdBy: isAdmin && s.createdBy ? s.createdBy : user, videoReview: isAdmin ? resolveAdminReview(storedReviews.get(s.id), s.videoReview) : resolveMemberReview(storedReviews.get(s.id), s.videoReview, user) },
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
      const {data:prior,error:readError} = await supabase.from("story_blueprints")
        .select("id,created_by,payload").in("id",body.blueprints.map(b=>b.id));
      if(readError) return NextResponse.json({ok:false,error:"Unable to load team feedback."},{status:500});
      const existing = new Map((prior ?? []).map(row=>[row.id,row] as const));
      const rows = body.blueprints.filter((b) => isAdmin || !b.createdBy || b.createdBy === user).map((b) => ({
        id: b.id, code: b.code || "BP-001", title: b.title || "Untitled",
        format: b.format === "Short" ? "Short" : "Long-form",
        created_by: isAdmin && b.createdBy ? b.createdBy : user,
        payload: { ...b, comments:mergeFeedback(
          existing.get(b.id)?.created_by === (isAdmin && b.createdBy ? b.createdBy : user)
            ? existing.get(b.id)?.payload?.comments : [], b.comments, user, new Date().toISOString()),
          createdBy: isAdmin && b.createdBy ? b.createdBy : user },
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
    const parsedBody = await readJsonBody<{ storyId?: string; blueprintId?: string }>(req, 4 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ ok: false, error: "Invalid delete request." }, { status: parsedBody.status });
    }
    const body = parsedBody.data;
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        (body.storyId !== undefined && typeof body.storyId !== "string") ||
        (body.blueprintId !== undefined && typeof body.blueprintId !== "string") ||
        (!body.storyId && !body.blueprintId) ||
        (body.storyId && body.storyId.length > 128) ||
        (body.blueprintId && body.blueprintId.length > 128)) {
      return NextResponse.json({ ok: false, error: "Invalid delete request." }, { status: 400 });
    }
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
