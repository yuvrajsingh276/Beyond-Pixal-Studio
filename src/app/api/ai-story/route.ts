import { NextResponse } from "next/server";
import { getStudioSessionUser } from "@/lib/studioSession";
import { readJsonBody } from "@/lib/requestValidation";

interface AIStoryRequest {
  prompt: string;
  format?: "Short" | "Long-form";
}

function buildLocalStructuredStory(prompt: string, format: "Short" | "Long-form") {
  const cleanTopic = prompt.trim().replace(/[.?!]+$/, "");
  const isShort = format === "Short";

  const title = cleanTopic.length > 60 ? `${cleanTopic.slice(0, 57)}...` : cleanTopic;
  const concept = `${cleanTopic} — ek cinematic 3D physics aur visual breakdown Hinglish mein, jismein step-by-step Blender simulations aur dramatic sound design ke saath poora concept samjhaya gaya hai.`;

  const hook = `Socho… agar ${cleanTopic} sach mein ho jaye, toh pehle 10 seconds mein kya badlega? Aaj 3D simulation mein dekhte hain!`;

  const scenes = isShort
    ? [
        {
          title: "3D Hook Reveal",
          durationSeconds: 15,
          narration: hook,
          visualDescription: `Extreme wide cinematic 3D shot introducing ${cleanTopic} with glowing HUD telemetry and dramatic rim light.`,
          cameraMovement: "Fast orbital push-in",
          productionMethod: "Blender 3D",
          aiPrompt: `Cinematic 3D render of ${cleanTopic}, dark space background #080B18, volumetric lighting, 9:16 vertical`,
        },
        {
          title: "Core Turning Point",
          durationSeconds: 25,
          narration: `Jaise hi yeh process shuru hoga, physics ke saare rules test honge — aur impact seedha scale par dikhega.`,
          visualDescription: `Dynamic 3D simulation showing the peak reaction of ${cleanTopic} with particle debris and shockwave.`,
          cameraMovement: "Low-angle tracking shot",
          productionMethod: "Blender 3D",
          aiPrompt: `Dramatic 3D simulation shockwave of ${cleanTopic}, AgX filmic color, ultra detailed`,
        },
        {
          title: "Climax & Takeaway",
          durationSeconds: 15,
          narration: `Yeh sirf ek thought experiment nahi, balki universe ka ek hidden rule hai. Aise hi 3D videos ke liye subscribe karo Beyond Pixels Studio!`,
          visualDescription: `Slow pull-back into starfield with crisp 3D end-card and studio logo.`,
          cameraMovement: "Smooth pull-back",
          productionMethod: "Motion graphics",
          aiPrompt: `Minimalist futuristic 3D end screen in deep navy and cobalt blue`,
        },
      ]
    : [
        {
          title: "The Hook & Reality Check",
          durationSeconds: 45,
          narration: hook,
          visualDescription: `Cinematic 3D establishing shot of ${cleanTopic} with glowing data overlays and deep space atmosphere.`,
          cameraMovement: "Slow orbital push-in, 35mm",
          productionMethod: "Blender 3D",
          aiPrompt: `Ultra-detailed 3D cinematic render of ${cleanTopic}, dark navy void #080B18, electric blue rim light, 16:9`,
        },
        {
          title: "First 60 Seconds — Chain Reaction",
          durationSeconds: 75,
          narration: `Pehle minute mein hi ${cleanTopic} ka sabse bada asar dikhne lagega. Har second ke saath environment aur physics shift hone lagenge.`,
          visualDescription: `Cutaway 3D simulation showing internal mechanics, scale comparison, and real-time shockwave particles.`,
          cameraMovement: "Sweeping helicopter arc",
          productionMethod: "Blender 3D",
          aiPrompt: `3D physics simulation cutaway of ${cleanTopic}, volumetric dust and light rays`,
        },
        {
          title: "Peak Climax & Long-Term Impact",
          durationSeconds: 90,
          narration: `Agar yeh lambe samay tak chalta raha, toh poora system ek naye equilibrium mein chala jayega jo humne kabhi imagine nahi kiya tha.`,
          visualDescription: `Time-lapse 3D transformation morphing across the entire environment with dramatic contrast.`,
          cameraMovement: "Locked wide shot with subtle tilt",
          productionMethod: "Blender 3D",
          aiPrompt: `Time-lapse 3D planetary transformation for ${cleanTopic}, high contrast cinematic`,
        },
        {
          title: "Conclusion & Studio Outro",
          durationSeconds: 40,
          narration: `Isse humein samajh aata hai ki har chhoti cheez ek invisible balance par tiki hai. Think Beyond. See in 3D — Subscribe karo Beyond Pixels Studio!`,
          visualDescription: `Calm orbital pull-back transitioning to Beyond Pixels Studio 3D outro card.`,
          cameraMovement: "Smooth dolly out",
          productionMethod: "Motion graphics",
          aiPrompt: `Sleek dark 3D outro card with cobalt blue glow`,
        },
      ];

  const fullNarration = scenes
    .map((sc, idx) => `[SCENE ${idx + 1} - ${sc.title.toUpperCase()}]\n${sc.narration}`)
    .join("\n\n");

  return {
    title,
    format,
    category: "What If?",
    concept,
    hook,
    fullNarration,
    scenes,
    youtubeTitle: `${title} (3D Simulation) | Hinglish`,
    alternativeTitles: `${title} — Explained in 3D | Beyond Pixels Studio`,
    youtubeDescription: `${cleanTopic} — kya hoga agar aisa sach mein ho jaye?\n\nIs video mein humne Blender 3D simulation ke saath poora scientific aur visual breakdown kiya hai.\n\nThink Beyond. See in 3D.`,
    tags: `${title.toLowerCase()}, hinglish science, 3d animation, blender simulation, beyond pixels studio`,
    hashtags: "#beyondpixels #3danimation #hinglish #whatif",
    thumbnailPrompt: `Split high-contrast 3D cinematic thumbnail of ${cleanTopic}, dramatic volumetric lighting, deep space #080B18 and electric blue #2769E8 glow, ultra sharp`,
  };
}

interface GeneratedScene {
  title: string;
  durationSeconds: number;
  narration: string;
  visualDescription: string;
  cameraMovement: string;
  productionMethod: "Blender 3D" | "AI image generation" | "AI video generation" | "Stock footage" | "Motion graphics" | "Manual compositing";
  aiPrompt: string;
}

interface GeneratedStory {
  title: string;
  format: "Short" | "Long-form";
  category: string;
  concept: string;
  hook: string;
  fullNarration: string;
  scenes: GeneratedScene[];
  youtubeTitle: string;
  alternativeTitles: string;
  youtubeDescription: string;
  tags: string;
  hashtags: string;
  thumbnailPrompt: string;
}

async function generateWithGemini(
  apiKey: string,
  prompt: string,
  format: "Short" | "Long-form"
): Promise<GeneratedStory> {
  const isShort = format === "Short";
  const systemInstruction = `You are the lead creative writer and 3D director for "Beyond Pixels Studio" (tagline: "Think Beyond. See in 3D.").
Audience: India, ages 16-34.
Language: Natural conversational Hinglish (Hindi written in clean Roman script mixed with crisp English scientific/3D terms).
Production stack: Blender 3D, After Effects, Premiere Pro, Indian male AI voiceover.
Format requested: ${isShort ? "YouTube Short (3 to 4 punchy scenes, total ~45-55 seconds, 9:16 vertical)" : "Long-form YouTube Video (6 to 8 detailed scenes, total ~6-7 minutes, 16:9 widescreen)"}.

Return ONLY valid JSON matching this exact shape:
{
  "title": "Short punchy story title",
  "format": "${format}",
  "category": "What If? | Science & Psychology | Mysteries & Future | Fictional 3D Stories",
  "concept": "2-3 sentence summary of what the video is about and why viewers will watch till the end",
  "hook": "Strong opening 1-2 line Hinglish hook for the first 5 seconds",
  "scenes": [
    {
      "title": "Scene title",
      "durationSeconds": ${isShort ? 15 : 55},
      "narration": "Exact spoken Hinglish lines for this scene",
      "visualDescription": "What the viewer sees on screen (3D models, environment, lighting, VFX)",
      "cameraMovement": "Specific camera shot and movement (e.g. Low-angle orbital push-in, 35mm)",
      "productionMethod": "Blender 3D",
      "aiPrompt": "Detailed visual/reference prompt for this scene"
    }
  ],
  "youtubeTitle": "High-CTR YouTube title (max 70 chars)",
  "alternativeTitles": "2 alternative YouTube titles separated by |",
  "youtubeDescription": "Engaging YouTube description in Hinglish/English with CTA",
  "tags": "comma, separated, youtube, seo, tags",
  "hashtags": "#beyondpixels #3danimation #hinglish #whatif",
  "thumbnailPrompt": "High-contrast 3D cinematic YouTube thumbnail prompt"
}`;

  const models = [
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
  ];

  let res: Response | null = null;
  let lastErrorText = "";

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const attempt = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{
            role: "user",
            parts: [{ text: `Create a complete ${isShort ? "Short Video" : "Long Video"} production story for this idea:\n${prompt}` }],
          }],
          generationConfig: {
            temperature: 0.75,
            responseMimeType: "application/json",
            maxOutputTokens: 4096,
          },
        }),
        signal: AbortSignal.timeout(45000),
        cache: "no-store",
      });

      if (attempt.ok) {
        res = attempt;
        break;
      }
      lastErrorText = `(${attempt.status} ${model})`;
    } catch {
      lastErrorText = `(${model} unavailable or timed out)`;
    }
  }

  if (!res) {
    throw new Error(`Gemini API error ${lastErrorText}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned) as Partial<GeneratedStory>;
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
    throw new Error("Gemini returned an incomplete story response.");
  }
  const scenes: GeneratedScene[] = parsed.scenes.slice(0, 12).map((sc, idx) => ({
        title: sc.title || `Scene ${idx + 1}`,
        durationSeconds: Number(sc.durationSeconds) || (isShort ? 15 : 50),
        narration: sc.narration || "",
        visualDescription: sc.visualDescription || "",
        cameraMovement: sc.cameraMovement || "Smooth orbital push-in",
        productionMethod: sc.productionMethod || "Blender 3D",
        aiPrompt: sc.aiPrompt || "",
      }));

  const fullNarration =
    parsed.fullNarration?.trim() ||
    scenes
      .map((sc, idx) => `[SCENE ${idx + 1} - ${sc.title.toUpperCase()}]\n${sc.narration}`)
      .join("\n\n");

  return {
    title: parsed.title || prompt.slice(0, 60),
    format,
    category: parsed.category || "What If?",
    concept: parsed.concept || "",
    hook: parsed.hook || scenes[0]?.narration || "",
    fullNarration,
    scenes,
    youtubeTitle: parsed.youtubeTitle || `${parsed.title || prompt} | Hinglish 3D`,
    alternativeTitles: parsed.alternativeTitles || "",
    youtubeDescription: parsed.youtubeDescription || "",
    tags: parsed.tags || "beyond pixels studio, 3d animation, hinglish",
    hashtags: parsed.hashtags || "#beyondpixels #3danimation #hinglish",
    thumbnailPrompt: parsed.thumbnailPrompt || "",
  };
}

export async function POST(req: Request) {
  if (!(await getStudioSessionUser())) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  try {
    const parsedBody = await readJsonBody<AIStoryRequest>(req, 16 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ ok: false, error: parsedBody.status === 413 ? "Prompt is too large." : "Invalid JSON request." }, { status: parsedBody.status });
    }
    const body = parsedBody.data;
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.prompt !== "string") {
      return NextResponse.json({ ok: false, error: "A valid story prompt is required." }, { status: 400 });
    }
    const prompt = body.prompt.trim();
    if (body.format !== undefined && body.format !== "Short" && body.format !== "Long-form") {
      return NextResponse.json({ ok: false, error: "Invalid video format." }, { status: 400 });
    }
    const format: "Short" | "Long-form" =
      body.format ?? (prompt.toLowerCase().includes("short") ? "Short" : "Long-form");

    if (!prompt) {
      return NextResponse.json({ ok: false, error: "Please enter a story prompt." }, { status: 400 });
    }

    if (prompt.length > 8000) {
      return NextResponse.json({ ok: false, error: "Prompt must be 8,000 characters or fewer." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { ok: false, source: "none", error: "Gemini is not configured. Add GEMINI_API_KEY to the server environment." },
        { status: 503 }
      );
    }

    const generated = await generateWithGemini(apiKey, prompt, format);
    return NextResponse.json({ ok: true, source: "gemini", story: generated });
  } catch (error) {
    console.error("Gemini story generation failed:", error);
    return NextResponse.json(
      {
        ok: false,
        source: "gemini",
        error: "Gemini story generation failed. Check API access, model availability, and quota."
      },
      { status: 502 }
    );
  }
}
