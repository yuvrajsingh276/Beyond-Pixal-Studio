import { NextResponse } from "next/server";
import { getStudioSessionUser } from "@/lib/studioSession";

interface SeoAiRequest {
  title?: string;
  description?: string;
  tags?: string[];
  format?: "Short" | "Long-form";
  topicHint?: string;
}

export async function POST(req: Request) {
  if (!(await getStudioSessionUser())) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    const body = (await req.json()) as SeoAiRequest;
    const title = (body.title || "").trim();
    const description = (body.description || "").trim();
    const tags = Array.isArray(body.tags) ? body.tags : [];
    const format = body.format === "Short" ? "Short" : "Long-form";
    const topicHint = (body.topicHint || "").trim();

    if (!title && !description && !topicHint) {
      return NextResponse.json(
        { ok: false, error: "Provide a video title or topic first." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { ok: false, error: "GEMINI_API_KEY is not configured in .env.local." },
        { status: 503 }
      );
    }

    const systemInstruction = `You are a senior YouTube SEO Strategist for "Beyond Pixels Studio" (3D cinematic explainer & What-If Hinglish/English channel, audience India ages 16-34).
Analyze the video's current title, description, tags, and format (${format}), and return high-CTR, search-optimized SEO metadata.

Rules:
- Keep optimizedTitle between 42 and 70 characters, punchy and curiosity-driven.
- Put primary keywords naturally in the first 150 characters of optimizedDescription, include a clean summary, CTA, and 3-5 #hashtags (include #Shorts if format is Short).
- Return 14 to 18 tags in optimizedTags mixing broad + long-tail Hinglish/English search terms, keeping total tag character count under 470 chars.
- Return ONLY valid JSON matching this exact shape:
{
  "optimizedTitle": "Best SEO + High-CTR title",
  "alternativeTitles": ["Option 1", "Option 2", "Option 3"],
  "optimizedDescription": "Complete SEO description with hook, context, CTA and #hashtags",
  "optimizedTags": ["tag 1", "tag 2", "..."],
  "primaryKeywords": ["keyword 1", "keyword 2", "keyword 3"],
  "improvements": ["Actionable tip 1", "Actionable tip 2", "Actionable tip 3"]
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
                  text: `Optimize SEO for this ${format} YouTube video:\nTitle: ${title}\nTopic/Notes: ${topicHint}\nCurrent Description:\n${description.slice(
                    0,
                    2000
                  )}\nCurrent Tags: ${tags.join(", ")}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.65,
            responseMimeType: "application/json",
          },
        }),
      });

      if (attempt.ok) {
        res = attempt;
        break;
      }
      lastErr = `(${attempt.status} ${model})`;
    }

    if (!res) {
      return NextResponse.json(
        { ok: false, error: `Gemini SEO request failed ${lastErr}` },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned);
    return NextResponse.json({
      ok: true,
      source: "gemini",
      seo: parsed,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to run Gemini SEO optimizer.",
      },
      { status: 500 }
    );
  }
}
