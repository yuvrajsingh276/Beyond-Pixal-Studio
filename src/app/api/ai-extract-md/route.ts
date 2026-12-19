import { NextResponse } from "next/server";
import { getStudioSessionUser } from "@/lib/studioSession";
import { readJsonBody } from "@/lib/requestValidation";

interface ExtractRequest {
  markdown?: string;
}

function isExtractedStory(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const story = value as Record<string, unknown>;
  const requiredStrings = ["title", "category", "concept", "hook", "fullNarration", "youtubeTitle", "alternativeTitles", "youtubeDescription", "tags", "hashtags", "thumbnailPrompt"];
  if (!requiredStrings.every((key) => typeof story[key] === "string")) return false;
  if (story.format !== "Short" && story.format !== "Long-form") return false;
  if (!Array.isArray(story.scenes) || story.scenes.length === 0 || story.scenes.length > 40) return false;
  return story.scenes.every((scene) => {
    if (!scene || typeof scene !== "object" || Array.isArray(scene)) return false;
    const item = scene as Record<string, unknown>;
    return ["title", "narration", "visualDescription", "cameraMovement", "productionMethod", "aiPrompt"].every((key) => typeof item[key] === "string") &&
      typeof item.durationSeconds === "number" && Number.isFinite(item.durationSeconds);
  });
}

export async function POST(req: Request) {
  if (!(await getStudioSessionUser())) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    const parsedBody = await readJsonBody<ExtractRequest>(req, 40 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ ok: false, source: "gemini", story: null, error: parsedBody.status === 413 ? "Markdown is too large (maximum 40 KB)." : "Invalid JSON request." }, { status: parsedBody.status });
    }
    const body = parsedBody.data;
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.markdown !== "string") {
      return NextResponse.json({ ok: false, error: "Markdown content is required." }, { status: 400 });
    }
    const markdown = body.markdown.trim();

    if (!markdown) {
      return NextResponse.json(
        { ok: false, error: "Markdown content is empty." },
        { status: 400 }
      );
    }

    if (markdown.length > 30000) {
      return NextResponse.json({ ok: false, error: "Markdown must be 30,000 characters or fewer." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        ok: false,
        source: "gemini",
        error: "Gemini is not configured. Add GEMINI_API_KEY to the server environment.",
      }, { status: 503 });
    }

    const systemInstruction = `You are a strict Markdown-to-JSON extractor for "Beyond Pixels Studio" (YouTube 3D creative operations workspace).
Read the user's Markdown story document (which may come from ChatGPT, Notion, or freeform notes) and extract ALL details into structured JSON WITHOUT discarding important narration, scene direction, or YouTube metadata.

Rules:
- Detect whether "format" is "Short" (under ~60-90s, YouTube Shorts, 9:16, or explicitly marked Short) or "Long-form" (default for longer videos).
- Preserve the original Hinglish/English wording for narration and title.
- If YouTube Title, Description, Tags, Hashtags, or Thumbnail Prompt are missing in the Markdown, infer clean studio-ready defaults from the story content.
- Return ONLY valid JSON matching this exact shape:
{
  "title": "Story title",
  "format": "Short" | "Long-form",
  "category": "What If? | Science & Psychology | Mysteries & Future | Fictional 3D Stories",
  "concept": "Core story concept / summary",
  "hook": "Opening hook line",
  "fullNarration": "Complete narration script preserving scene markers",
  "scenes": [
    {
      "title": "Scene title",
      "durationSeconds": 20,
      "narration": "Exact narration for this scene",
      "visualDescription": "Visuals, 3D environment, lighting",
      "cameraMovement": "Camera angle and movement",
      "productionMethod": "Blender 3D",
      "aiPrompt": "Image/video reference prompt for this scene"
    }
  ],
  "youtubeTitle": "YouTube title",
  "alternativeTitles": "Alternative title(s)",
  "youtubeDescription": "YouTube description",
  "tags": "comma, separated, tags",
  "hashtags": "#hashtags",
  "thumbnailPrompt": "Thumbnail AI prompt"
}`;

    const models = [
      "gemini-3.8-flash",
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash",
    ];

    let res: Response | null = null;
    let lastErr = "";

    for (const model of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;
      const attempt = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Extract all story, scene, narration, visual, and YouTube details from this Markdown:\n\n${markdown.slice(
                    0,
                    30000
                  )}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            maxOutputTokens: 8192,
          },
        }),
        signal: AbortSignal.timeout(45000),
        cache: "no-store",
      });

      if (attempt.ok) {
        res = attempt;
        break;
      }
      lastErr = `(${attempt.status} ${model})`;
    }

    if (!res) {
      return NextResponse.json({
        ok: false,
        source: "gemini",
        error: `Gemini extraction failed ${lastErr}`,
        story: null,
      }, { status: 502 });
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") ?? "";
    if (!rawText.trim()) throw new Error("Gemini returned an empty extraction response.");
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsed: unknown = JSON.parse(cleaned);
    if (!isExtractedStory(parsed)) {
      return NextResponse.json({ ok: false, source: "gemini", error: "Gemini returned an incomplete story structure. Please try again.", story: null }, { status: 502 });
    }
    return NextResponse.json({
      ok: true,
      source: "gemini",
      story: parsed,
    });
  } catch (err) {
    return NextResponse.json({
      ok: false,
      source: "gemini",
      error: "Gemini extraction failed. Check API access, model availability, and quota.",
      story: null,
    }, { status: 502 });
  }
}
