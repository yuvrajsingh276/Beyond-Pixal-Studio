import { VideoFormat } from "@/types/studio";

export interface SeoCheckItem {
  id: string;
  label: string;
  points: number;
  maxPoints: number;
  passed: boolean;
  tip: string;
}

export interface SeoScoreResult {
  totalScore: number;
  grade: "A+" | "A" | "B" | "C" | "D";
  tagCharsUsed: number;
  checks: SeoCheckItem[];
}

export function calculateTagCharacters(tags: string[]): number {
  return tags
    .map((t) => t.trim())
    .filter(Boolean)
    .reduce((acc, t) => acc + t.length + (t.includes(" ") ? 2 : 0) + 1, 0);
}

export function scoreYouTubeSeo(input: {
  title: string;
  description: string;
  tags: string[];
  format: VideoFormat;
}): SeoScoreResult {
  const title = input.title.trim();
  const desc = input.description.trim();
  const tags = input.tags.map((t) => t.trim()).filter(Boolean);
  const tagCharsUsed = calculateTagCharacters(tags);

  const checks: SeoCheckItem[] = [];

  // 1. Title length (15 pts)
  const titleLenOk = title.length >= 35 && title.length <= 75;
  checks.push({
    id: "title-len",
    label: "Title Length (35–75 chars)",
    points: titleLenOk ? 15 : title.length >= 15 ? 8 : 0,
    maxPoints: 15,
    passed: titleLenOk,
    tip: titleLenOk
      ? `Great length (${title.length} chars) — fits desktop & mobile without truncation.`
      : `Currently ${title.length} chars. Aim for 35–75 characters for higher CTR.`,
  });

  // 2. Title Hook / Curiosity (10 pts)
  const hasHook = /[?!|:\d]|what if|how|why|kya|kaise|3d|explained/i.test(title);
  checks.push({
    id: "title-hook",
    label: "Title Hook & Power Words",
    points: hasHook ? 10 : 3,
    maxPoints: 10,
    passed: hasHook,
    tip: hasHook
      ? "Contains curiosity, numbers, or format signal."
      : "Add a strong curiosity hook (e.g. 'What If', '3D', number, or '?').",
  });

  // 3. Description depth (10 pts)
  const descDepthOk = desc.length >= 220;
  checks.push({
    id: "desc-depth",
    label: "Description Depth (220+ chars)",
    points: descDepthOk ? 10 : desc.length >= 80 ? 5 : 0,
    maxPoints: 10,
    passed: descDepthOk,
    tip: descDepthOk
      ? `Strong description (${desc.length} chars) gives YouTube search rich context.`
      : `Add more context (${desc.length}/220 chars minimum recommended).`,
  });

  // 4. Keyword overlap in first 150 chars of description (15 pts)
  const titleWords = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3);
  const first150 = desc.slice(0, 160).toLowerCase();
  const matchedKeywords = titleWords.filter((w) => first150.includes(w));
  const kwOverlapOk = matchedKeywords.length >= Math.min(2, titleWords.length);
  checks.push({
    id: "kw-intro",
    label: "Main Keywords in First 2 Lines",
    points: kwOverlapOk ? 15 : matchedKeywords.length >= 1 ? 8 : 0,
    maxPoints: 15,
    passed: kwOverlapOk,
    tip: kwOverlapOk
      ? "Primary title keywords appear early in the description."
      : "Repeat 2+ main keywords from your title in the first 150 characters.",
  });

  // 5. Tag count (15 pts)
  const tagCountOk = tags.length >= 8 && tags.length <= 30;
  checks.push({
    id: "tag-count",
    label: "Tag Volume (8–30 tags)",
    points: tagCountOk ? 15 : tags.length >= 4 ? 8 : 0,
    maxPoints: 15,
    passed: tagCountOk,
    tip: tagCountOk
      ? `${tags.length} tags added.`
      : `You have ${tags.length} tag(s). Add 8–20 focused tags.`,
  });

  // 6. Long-tail & Tag Character Budget (15 pts)
  const longTailCount = tags.filter((t) => t.includes(" ")).length;
  const tagBudgetOk = tagCharsUsed >= 180 && tagCharsUsed <= 500 && longTailCount >= 4;
  checks.push({
    id: "tag-budget",
    label: "Long-Tail Mix & 500-Char Budget",
    points: tagBudgetOk ? 15 : tagCharsUsed >= 90 ? 8 : 0,
    maxPoints: 15,
    passed: tagBudgetOk,
    tip:
      tagCharsUsed > 500
        ? `Over YouTube's 500-char tag limit (${tagCharsUsed}/500). Trim a few tags.`
        : `${tagCharsUsed}/500 chars used, ${longTailCount} multi-word search phrases.`,
  });

  // 7. Hashtags & Format Signal (20 pts)
  const hashtagMatches = desc.match(/#[a-zA-Z0-9_]+/g) ?? [];
  const hasShortsTag =
    input.format !== "Short" ||
    /#shorts/i.test(desc) ||
    /#shorts/i.test(title) ||
    tags.some((t) => t.toLowerCase() === "shorts");
  const hashtagsOk = hashtagMatches.length >= 3 && hasShortsTag;
  checks.push({
    id: "hashtags",
    label: "Hashtags & Format Signal",
    points: hashtagsOk ? 20 : hashtagMatches.length >= 1 ? 10 : 0,
    maxPoints: 20,
    passed: hashtagsOk,
    tip: hashtagsOk
      ? `${hashtagMatches.length} hashtags present and aligned with ${input.format}.`
      : input.format === "Short"
      ? "Include at least 3 hashtags including #Shorts in the description."
      : "Include 3–5 relevant #hashtags at the end of your description.",
  });

  const totalScore = Math.min(
    100,
    checks.reduce((acc, c) => acc + c.points, 0)
  );
  const grade: SeoScoreResult["grade"] =
    totalScore >= 90
      ? "A+"
      : totalScore >= 78
      ? "A"
      : totalScore >= 62
      ? "B"
      : totalScore >= 45
      ? "C"
      : "D";

  return { totalScore, grade, tagCharsUsed, checks };
}
