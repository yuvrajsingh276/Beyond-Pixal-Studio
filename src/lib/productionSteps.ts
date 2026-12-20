export interface ProductionStepDef {
  step: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const STORY_PRODUCTION_STEPS: ProductionStepDef[] = [
  {
    step: 1,
    label: "Story Ready",
    shortLabel: "Story",
    description: "Story concept & narration written",
  },
  {
    step: 2,
    label: "Audio Converted",
    shortLabel: "Audio",
    description: "Narration converted to voiceover audio",
  },
  {
    step: 3,
    label: "Blender Visuals",
    shortLabel: "Blender 3D",
    description: "3D scenes & visuals rendered in Blender",
  },
  {
    step: 4,
    label: "Final Video Compiled",
    shortLabel: "Compiled",
    description: "Audio + visuals compiled into final video",
  },
  {
    step: 5,
    label: "Uploaded & SEO",
    shortLabel: "Upload + SEO",
    description: "Uploaded to YouTube & SEO tags/title done",
  },
  {
    step: 6,
    label: "Published",
    shortLabel: "Published",
    description: "Video is live & published on YouTube",
  },
];

export function getProductionPercent(step: number, completed: boolean): number {
  if (completed || step >= 6) return 100;
  if (step <= 0) return 0;
  return Math.round((step / STORY_PRODUCTION_STEPS.length) * 100);
}
