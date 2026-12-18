import { NextResponse } from "next/server";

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

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as AIStoryRequest;
    const prompt = (body.prompt || "").trim();
    const format: "Short" | "Long-form" =
      body.format === "Short" || prompt.toLowerCase().includes("short")
        ? "Short"
        : "Long-form";

    if (!prompt) {
      return NextResponse.json({ error: "Please enter a story prompt." }, { status: 400 });
    }

    const generated = buildLocalStructuredStory(prompt, format);
    return NextResponse.json({ ok: true, story: generated });
  } catch {
    return NextResponse.json({ error: "Failed to generate story." }, { status: 500 });
  }
}
