import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

const ALLOWED_USERS = new Set(["Yuvraj", "Shuvashish", "Advit"]);

async function getSessionUser(): Promise<string | null> {
  const store = await cookies();
  const user = store.get("bps_user")?.value ?? null;
  return user && ALLOWED_USERS.has(user) ? user : null;
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, configured: false, stories: null, blueprints: null });
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ ok: true, configured: false, stories: null, blueprints: null });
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
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        error: storiesRes.error?.message || bpRes.error?.message,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    configured: true,
    stories: (storiesRes.data ?? []).map((r) => r.payload),
    blueprints: (bpRes.data ?? []).map((r) => r.payload),
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, configured: false });
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ ok: true, configured: false });
  }

  const body = (await req.json()) as {
    stories?: Array<{
      id: string;
      code: string;
      title: string;
      format: string;
      uploadDate?: string;
      createdBy?: string;
      completed?: boolean;
    }>;
    blueprints?: Array<{
      id: string;
      code: string;
      title: string;
      format: string;
      createdBy?: string;
    }>;
  };

  const isAdmin = user === "Yuvraj";

  if (Array.isArray(body.stories) && body.stories.length > 0) {
    const allowedStories = body.stories.filter(
      (s) => isAdmin || !s.createdBy || s.createdBy === user
    );
    if (allowedStories.length > 0) {
      const rows = allowedStories.map((s) => ({
        id: s.id,
        code: s.code || "BP-001",
        title: s.title || "Untitled",
        format: s.format === "Short" ? "Short" : "Long-form",
        upload_date: s.uploadDate ?? null,
        created_by: s.createdBy && ALLOWED_USERS.has(s.createdBy) ? s.createdBy : user,
        completed: Boolean(s.completed),
        payload: s,
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase
        .from("stories")
        .upsert(rows, { onConflict: "id" });
      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }
    }
  }

  if (Array.isArray(body.blueprints) && body.blueprints.length > 0) {
    const allowedBps = body.blueprints.filter(
      (b) => isAdmin || !b.createdBy || b.createdBy === user
    );
    if (allowedBps.length > 0) {
      const rows = allowedBps.map((b) => ({
        id: b.id,
        code: b.code || "BP-001",
        title: b.title || "Untitled",
        format: b.format === "Short" ? "Short" : "Long-form",
        created_by: b.createdBy && ALLOWED_USERS.has(b.createdBy) ? b.createdBy : user,
        payload: b,
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase
        .from("story_blueprints")
        .upsert(rows, { onConflict: "id" });
      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ ok: true, configured: true });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, configured: false });
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({ ok: true, configured: false });
  }

  const body = (await req.json()) as {
    storyId?: string;
    blueprintId?: string;
  };
  const isAdmin = user === "Yuvraj";

  if (body.storyId) {
    let query = supabase.from("stories").delete().eq("id", body.storyId);
    if (!isAdmin) {
      query = query.eq("created_by", user);
    }
    const { error } = await query;
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
  }

  if (body.blueprintId) {
    let query = supabase
      .from("story_blueprints")
      .delete()
      .eq("id", body.blueprintId);
    if (!isAdmin) {
      query = query.eq("created_by", user);
    }
    const { error } = await query;
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true, configured: true });
}
