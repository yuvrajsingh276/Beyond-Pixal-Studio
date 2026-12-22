import { getStudioSessionUser, isStudioUsername } from "@/lib/studioSession";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const bucket = "studio-media";
const limit = 3 * 1024 * 1024;
const types = ["image/jpeg","image/png","image/webp","audio/mpeg","audio/wav","audio/x-wav","audio/mp4","audio/ogg"];
const fail = (error: string, status: number) => Response.json({error}, {status});
function allowed(user: string, owner: string) {
  return isStudioUsername(owner) && (user === "Yuvraj" || user === owner);
}

export async function POST(request: Request) {
  const user = await getStudioSessionUser();
  if (!user) return fail("Sign in first.",401);
  const owner = new URL(request.url).searchParams.get("owner") || "";
  if (!allowed(user,owner)) return fail("Channel unavailable.",403);
  const type = request.headers.get("content-type") || "";
  if (!types.includes(type)) return fail("Unsupported media format.",415);
  if (Number(request.headers.get("content-length")) > limit) return fail("Choose a file under 3 MB.",413);
  const db = createSupabaseAdminClient();
  if (!db) return fail("Storage unavailable.",503);
  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > limit) return fail("Choose a non-empty file up to 3 MB.",413);
  const storage = db.storage;
  let info = await storage.getBucket(bucket);
  if (!info.data) {
    await storage.createBucket(bucket,{public:false,fileSizeLimit:limit,allowedMimeTypes:types});
    info = await storage.getBucket(bucket);
  }
  if (!info.data || info.data.public) return fail("Private studio storage is unavailable.",503);
  const path = owner + "/" + crypto.randomUUID();
  const {error} = await storage.from(bucket).upload(path,bytes,{contentType:type,upsert:false});
  if (error) return fail("Upload failed. Retry or check storage settings.",502);
  return Response.json({url:"/api/media?path=" + encodeURIComponent(path)});
}

export async function GET(request: Request) {
  const user = await getStudioSessionUser();
  if (!user) return fail("Sign in first.",401);
  const path = new URL(request.url).searchParams.get("path") || "";
  const [owner,id,extra] = path.split("/");
  if (!allowed(user,owner) || extra !== undefined || !/^[a-f0-9-]{36}$/.test(id || "")) return fail("Media unavailable.",403);
  const db = createSupabaseAdminClient();
  if (!db) return fail("Storage unavailable.",503);
  const {data,error} = await db.storage.from(bucket).download(path);
  if (error || !data || !types.includes(data.type)) return fail("Media unavailable.",404);
  return new Response(data,{headers:{"Content-Type":data.type,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
