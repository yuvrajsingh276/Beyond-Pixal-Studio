import { NextResponse } from "next/server";
import { getStudioSessionUser } from "@/lib/studioSession";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export async function GET() {
  if (!(await getStudioSessionUser())) return NextResponse.json({ configured: false, connected: false, error: "Unauthorized" }, { status: 401 });
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      connected: false,
      geminiConfigured,
      mode: "local",
      message: "Supabase env vars not set. Using local browser storage.",
    });
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({
      configured: false,
      connected: false,
      geminiConfigured,
      mode: "local",
      message: "Supabase client unavailable.",
    });
  }

  const { error } = await supabase
    .from("studio_users")
    .select("username")
    .limit(1);

  if (error) {
    return NextResponse.json({
      configured: true,
      connected: false,
      geminiConfigured,
      mode: "local",
      message: "Supabase health check failed. Verify server credentials and database access.",
    });
  }

  return NextResponse.json({
    configured: true,
    connected: true,
    geminiConfigured,
    mode: "supabase",
    message: "Supabase connected.",
  });
}
