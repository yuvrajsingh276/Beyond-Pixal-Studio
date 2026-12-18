import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      connected: false,
      mode: "local",
      message: "Supabase env vars not set. Using local browser storage.",
    });
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({
      configured: false,
      connected: false,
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
      mode: "local",
      message: error.message,
    });
  }

  return NextResponse.json({
    configured: true,
    connected: true,
    mode: "supabase",
    message: "Supabase connected.",
  });
}
