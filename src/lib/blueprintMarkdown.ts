import { BlueprintStory, StoryPart } from "@/types/blueprint";
import { createEmptyBlueprint, createEmptyPart, createEmptyScene } from "@/data/blueprintSample";

export function exportBlueprintToMarkdown(bp: BlueprintStory): string {
  const lines: string[] = [
    `# ${bp.code} — ${bp.title}`,
    "",
    "## Story Overview",
    `- **Category:** ${bp.category}`,
    `- **Format:** ${bp.format}`,
    `- **Language:** ${bp.language}`,
    `- **Target Duration:** ${bp.targetDuration}`,
    `- **Resolution:** ${bp.resolution}`,
    `- **Frame Rate:** ${bp.frameRate}`,
    `- **Target Audience:** ${bp.targetAudience}`,
    `- **Creative Direction:** ${bp.creativeDirection}`,
    `- **Short Description:** ${bp.shortDescription}`,
    `- **Full Concept:** ${bp.fullConcept}`,
    "",
    "## Complete Story Script",
    `### Hook\n${bp.script.hook}`,
    `### Introduction\n${bp.script.introduction}`,
    `### Main Story\n${bp.script.mainStory}`,
    `### Climax\n${bp.script.climax}`,
    `### Ending\n${bp.script.ending}`,
    `### Full Narration\n${bp.script.fullNarration}`,
    "",
    "## Parts & Scenes",
  ];

  for (const part of bp.parts) {
    lines.push(
      `### Part ${part.partNumber}: ${part.title}`,
      `- **Narrative Purpose:** ${part.narrativePurpose}`,
      `- **Timestamps:** ${part.startTimestamp} - ${part.endTimestamp} (${part.targetDuration})`,
      `- **Visual Summary:** ${part.visualSummary}`,
      `- **Narration:** ${part.narration}`,
      ""
    );
    for (const sc of part.scenes) {
      lines.push(
        `#### Scene ${sc.sceneNumber}: ${sc.title} (${sc.durationSeconds}s) [${sc.productionMethod}]`,
        `- **Narration:** ${sc.exactNarration}`,
        `- **Visual:** ${sc.visualDescription}`,
        `- **Camera:** ${sc.shotType} · ${sc.cameraAngle} · ${sc.cameraMovement}`,
        `- **AI Prompt:** ${sc.aiPlan.imagePrompt || sc.aiPlan.videoPrompt}`,
        `- **Blender:** ${sc.blender.projectFile} (${sc.blender.renderSettings})`,
        `- **Sound Design:** ${sc.soundDesign.backgroundMusic} | ${sc.soundDesign.soundEffects}`,
        ""
      );
    }
  }

  lines.push(
    "## Editing Plan",
    `- **Transitions:** ${bp.editingPlan.transitions}`,
    `- **Motion Graphics:** ${bp.editingPlan.motionGraphics}`,
    `- **Color Grading:** ${bp.editingPlan.colorGrading}`,
    `- **Premiere Pro:** ${bp.editingPlan.premiereProNotes}`,
    `- **After Effects:** ${bp.editingPlan.afterEffectsNotes}`,
    "",
    "## Publishing Details",
    `- **YouTube Title:** ${bp.publishing.videoTitle}`,
    `- **Thumbnail Prompt:** ${bp.publishing.thumbnailPrompt}`,
    `- **Tags:** ${bp.publishing.tags}`,
    `- **Playlist:** ${bp.publishing.playlist}`
  );

  return lines.join("\n");
}

export function parseBlueprintMarkdown(rawMd: string, code = "BP-NEW"): BlueprintStory {
  const bp = createEmptyBlueprint(code, "Long-form");
  const lines = rawMd.split(/\r?\n/);

  let currentSection = "";
  let currentPart: StoryPart | null = null;
  const parsedParts: StoryPart[] = [];
  const unmapped: string[] = [];

  const extractField = (line: string, key: string) => {
    const regex = new RegExp(`^-\\s*\\*\\*${key}:\\*\\*\\s*(.*)$`, "i");
    const m = line.match(regex);
    return m ? m[1].trim() : null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith("# ") && !line.startsWith("## ")) {
      const heading = line.replace(/^#\s+/, "").trim();
      const dashSplit = heading.split("—");
      if (dashSplit.length > 1) {
        bp.title = dashSplit.slice(1).join("—").trim();
      } else {
        bp.title = heading;
      }
      continue;
    }

    if (line.startsWith("## ")) {
      currentSection = line.replace(/^##\s+/, "").toLowerCase();
      continue;
    }

    if (line.startsWith("### Part")) {
      const titleMatch = line.replace(/^###\s+Part\s*\d*[:\-—]?\s*/i, "").trim();
      currentPart = createEmptyPart(parsedParts.length + 1, titleMatch || `Part ${parsedParts.length + 1}`);
      currentPart.scenes = [];
      parsedParts.push(currentPart);
      continue;
    }

    if (line.startsWith("#### Scene") && currentPart) {
      const scTitle = line.replace(/^####\s+Scene\s*\d*[:\-—]?\s*/i, "").trim();
      const sc = createEmptyScene(currentPart.id, currentPart.scenes.length + 1);
      sc.title = scTitle || `Scene ${sc.sceneNumber}`;
      currentPart.scenes.push(sc);
      continue;
    }

    // Overview fields
    if (currentSection.includes("overview")) {
      const cat = extractField(line, "Category");
      const fmt = extractField(line, "Format");
      const lang = extractField(line, "Language");
      const dur = extractField(line, "Target Duration");
      const desc = extractField(line, "Short Description");
      const concept = extractField(line, "Full Concept");
      if (cat) bp.category = cat;
      else if (fmt) bp.format = fmt.toLowerCase().includes("short") ? "Short" : "Long-form";
      else if (lang) bp.language = lang;
      else if (dur) bp.targetDuration = dur;
      else if (desc) bp.shortDescription = desc;
      else if (concept) bp.fullConcept = concept;
      else unmapped.push(rawLine);
      continue;
    }

    // Scene fields inside current Part
    if (currentPart && currentPart.scenes.length > 0) {
      const activeScene = currentPart.scenes[currentPart.scenes.length - 1];
      const nar = extractField(line, "Narration");
      const vis = extractField(line, "Visual");
      const cam = extractField(line, "Camera");
      const ai = extractField(line, "AI Prompt");
      const bl = extractField(line, "Blender");
      const snd = extractField(line, "Sound Design");
      if (nar) {
        activeScene.exactNarration = nar;
        activeScene.voiceover.narrationText = nar;
      } else if (vis) activeScene.visualDescription = vis;
      else if (cam) activeScene.cameraMovement = cam;
      else if (ai) activeScene.aiPlan.imagePrompt = ai;
      else if (bl) activeScene.blender.projectFile = bl;
      else if (snd) activeScene.soundDesign.backgroundMusic = snd;
      else unmapped.push(rawLine);
      continue;
    }

    // Publishing fields
    if (currentSection.includes("publishing")) {
      const yt = extractField(line, "YouTube Title");
      const tp = extractField(line, "Thumbnail Prompt");
      const tg = extractField(line, "Tags");
      if (yt) bp.publishing.videoTitle = yt;
      else if (tp) bp.publishing.thumbnailPrompt = tp;
      else if (tg) bp.publishing.tags = tg;
      else unmapped.push(rawLine);
      continue;
    }

    unmapped.push(rawLine);
  }

  if (parsedParts.length > 0) {
    for (const p of parsedParts) {
      if (p.scenes.length === 0) p.scenes.push(createEmptyScene(p.id, 1));
    }
    bp.parts = parsedParts;
  }

  // Never silently discard content: preserve full raw markdown & unmapped lines
  bp.script.fullNarration = rawMd;
  bp.unmappedImportNotes = unmapped.join("\n");
  return bp;
}
