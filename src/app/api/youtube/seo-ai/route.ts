import { NextResponse } from "next/server";
import { getStudioSessionUser } from "@/lib/studioSession";
import { readJsonBody } from "@/lib/requestValidation";

interface SeoAiRequest {
  title?: string;
  description?: string;
  tags?: string[];
  format?: "Short" | "Long-form";
  topicHint?: string;
}

function cleanString(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function isSeoResult(value: unknown): value is {
  optimizedTitle: string;
  alternativeTitles: string[];
  optimizedDescription: string;
  optimizedTags: string[];
  primaryKeywords: string[];
  improvements: string[];
} {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return (
    typeof result.optimizedTitle === "string" &&
    typeof result.optimizedDescription === "string" &&
    Array.isArray(result.alternativeTitles) &&
    result.alternativeTitles.every((item) => typeof item === "string") &&
    Array.isArray(result.optimizedTags) &&
    result.optimizedTags.every((item) => typeof item === "string") &&
    Array.isArray(result.primaryKeywords) &&
    result.primaryKeywords.every((item) => typeof item === "string") &&
    Array.isArray(result.improvements) &&
    result.improvements.every((item) => typeof item === "string")
  );
}

export async function POST(req: Request) {
  if (!(await getStudioSessionUser())) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const parsedBody = await readJsonBody<SeoAiRequest>(req, 16 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ ok: false, error: "Invalid SEO request." }, { status: parsedBody.status });
    }
    const body = parsedBody.data;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
    }

    const title = cleanString(body.title, 300);
    const description = cleanString(body.description, 5000);
    const topicHint = cleanString(body.topicHint, 1000);
    const tags = Array.isArray(body.tags)
      ? body.tags.slice(0, 30).filter((tag): tag is string => typeof tag === "string").map((tag) => tag.trim().slice(0, 100)).filter(Boolean)
      : [];
    const format = body.format === "Short" ? "Short" : "Long-form";

    if (!title && !description && !topicHint) {
      return NextResponse.json({ ok: false, error: "Provide a video title or topic first." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({ ok: false, error: "Gemini API is not configured on the server." }, { status: 503 });
    }

    const systemInstruction = `You are a senior YouTube SEO Strategist for "Beyond Pixels Studio" (3D cinematic explainer & What-If Hinglish/English channel, audience India ages 16-34).
Analyze the video's current title, description, tags, and format (${format}), and return high-CTR, search-optimized SEO metadata.

Rules:
- Keep optimizedTitle between 42 and 70 characters.
- Put primary keywords naturally in the first 150 characters of optimizedDescription, include a clean summary, CTA, and 3-5 #hashtags (include #Shorts if format is Short).
- Return 14 to 18 tags in optimizedTags, mixing broad + long-tail Hinglish/English search terms, with total tag character count under 470 chars.
- Return ONLY valid JSON matching this shape:
{
  "optimizedTitle": "Best SEO + High-CTR title",
  "alternativeTitles": ["Option 1", "Option 2", "Option 3"],
  "optimizedDescription": "Complete SEO description with hook, context, CTA and #hashtags",
  "optimizedTags": ["tag 1", "tag 2"],
  "primaryKeywords": ["keyword 1", "keyword 2", "keyword 3"],
  "improvements": ["Actionable tip 1", "Actionable tip 2", "Actionable tip 3"]
}`;

    const prompt = `Optimize SEO for this ${format} YouTube video:
Title: ${title}
Topic/Notes: ${topicHint}
Current Description:
${description}
Current Tags: ${tags.join(", ")}\n`;

    const models = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.5-flash"];
    let rawText = "";

    for (const model of models) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.65, responseMimeType: "application/json" },
            }),
            signal: AbortSignal.timeout(30000),
            cache: "no-store",
          }
        );
        if (!response.ok) continue;
        const data = await response.json();
        rawText = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
        if (rawText) break;
      } catch {
        // Try the next configured model; never return provider internals to the browser.
      }
    }

    if (!rawText) {
      return NextResponse.json({ ok: false, error: "Gemini SEO generation failed. Check the server API key, model access, and quota." }, { status: 502 });
    }

    const cleaned = rawText.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json({ ok: false, error: "Gemini returned an invalid SEO response. Please try again." }, { status: 502 });
    }
    if (!isSeoResult(parsed)) {
      return NextResponse.json({ ok: false, error: "Gemini returned an incomplete SEO response. Please try again." }, { status: 502 });
    }

    return NextResponse.json({ ok: true, source: "gemini", seo: parsed });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to process the SEO request." }, { status: 400 });
  }
}
