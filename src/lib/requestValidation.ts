export type JsonBodyResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 413 };

export async function readJsonBody<T>(
  request: Request,
  maxBytes = 64 * 1024
): Promise<JsonBodyResult<T>> {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > maxBytes) return { ok: false, status: 413 };

  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > maxBytes) {
      return { ok: false, status: 413 };
    }
    return { ok: true, data: JSON.parse(raw) as T };
  } catch {
    return { ok: false, status: 400 };
  }
}
