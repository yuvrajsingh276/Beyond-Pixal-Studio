import { ApprovalStatus, VideoFormat } from "./studio";

export type ProductionMethod =
  | "Blender 3D"
  | "AI image generation"
  | "AI video generation"
  | "Stock footage"
  | "Motion graphics"
  | "Manual compositing";

export type TaskStatus = "Not Started" | "In Progress" | "Review" | "Approved";

export type BlueprintPriority = "Low" | "Medium" | "High" | "Urgent";

export interface AIGenerationPlan {
  aiTool: string;
  purpose: string;
  inputReference: string;
  imagePrompt: string;
  imageNegativePrompt: string;
  videoPrompt: string;
  videoNegativePrompt: string;
  aspectRatio: string;
  duration: string;
  resolution: string;
  style: string;
  consistencyInstructions: string;
  generationStatus: TaskStatus;
  outputFile: string;
  approvalStatus: ApprovalStatus;
}

export interface BlenderProduction {
  projectFile: string;
  blenderVersion: string;
  sceneCollection: string;
  objects3D: string;
  materials: string;
  textures: string;
  environment: string;
  cameraSetup: string;
  lightingSetup: string;
  animationInstructions: string;
  simulationRequirements: string;
  renderSettings: string;
  renderOutput: string;
  technicalNotes: string;
  modelingStatus: TaskStatus;
  materialsStatus: TaskStatus;
  animationStatus: TaskStatus;
  lightingStatus: TaskStatus;
  renderingStatus: TaskStatus;
}

export interface NarrationSegment {
  narrationText: string;
  voiceIdentity: string;
  language: string;
  emotion: string;
  speakingSpeed: string;
  pauseInstructions: string;
  pronunciationNotes: string;
  aiVoiceTool: string;
  audioFileName: string;
  audioDataUrl?: string;
  audioDuration: string;
  retakeStatus: "None" | "Retake Needed" | "Retake Done";
  finalApproval: ApprovalStatus;
}

export interface SoundDesignPlan {
  backgroundMusic: string;
  soundEffects: string;
  ambientAudio: string;
  impactSounds: string;
  transitionSounds: string;
  audioMixingNotes: string;
  referenceFiles: string;
}

export interface BlueprintScene {
  characterIds?: string[];
  id: string;
  sceneNumber: number;
  title: string;
  partId: string;
  startTimestamp: string;
  endTimestamp: string;
  durationSeconds: number;
  exactNarration: string;
  visualDescription: string;
  shotType: string;
  cameraAngle: string;
  cameraMovement: string;
  environment: string;
  objects3D: string;
  animationDescription: string;
  lightingDirection: string;
  textGraphicsOnScreen: string;
  transition: string;
  productionMethod: ProductionMethod;
  productionStatus: TaskStatus;
  assignedMember: string;
  dueDate: string;
  referenceFiles: string;
  editingSceneNotes: string;
  aiPlan: AIGenerationPlan;
  blender: BlenderProduction;
  voiceover: NarrationSegment;
  soundDesign: SoundDesignPlan;
}

export interface StoryPart {
  id: string;
  partNumber: number;
  title: string;
  description: string;
  narrativePurpose: string;
  startTimestamp: string;
  endTimestamp: string;
  targetDuration: string;
  narration: string;
  visualSummary: string;
  status: TaskStatus;
  assignedPerson: string;
  productionNotes: string;
  scenes: BlueprintScene[];
}

export interface StructuredScript {
  fullNarration: string;
  introduction: string;
  hook: string;
  mainStory: string;
  climax: string;
  ending: string;
  timestamps: string;
  sceneReferences: string;
  approvalStatus: ApprovalStatus;
}

export interface BlueprintVersion {
  id: string;
  label: string;
  timestamp: string;
  scriptSnapshot: StructuredScript;
}

export interface EditingPlan {
  sceneOrderNotes: string;
  transitions: string;
  motionGraphics: string;
  textOverlays: string;
  colorGrading: string;
  soundMixing: string;
  premiereProNotes: string;
  afterEffectsNotes: string;
  finalExportSettings: string;
}

export interface PublishingBlueprint {
  thumbnailName: string;
  thumbnailDataUrl?: string;
  thumbnailPrompt: string;
  videoTitle: string;
  alternativeTitles: string;
  description: string;
  tags: string;
  hashtags: string;
  playlist: string;
  publishingDate: string;
  youtubeUrl: string;
  publishingStatus: "Draft" | "Ready" | "Scheduled" | "Published";
}

export interface StoryComment {
  id: string;
  author: string;
  target: string;
  text: string;
  createdAt: string;
}

export interface ProductionAssignment {
  id: string;
  target: string;
  assignee: string;
  dueDate: string;
  status: TaskStatus;
}

export interface BlueprintStory {
  cast?: Array<{id:string;version:number}>;
  initialPublishingDefaults?: { hashtags: string; playlist: string };
  productionType?: "AI Video" | "3D Animation" | "Motion Graphics" | "Hybrid";
  id: string;
  storyId?: string;
  code: string;
  createdBy?: string;
  title: string;
  alternativeTitles: string;
  coverImageUrl?: string;
  shortDescription: string;
  fullConcept: string;
  category: string;
  format: VideoFormat;
  targetAudience: string;
  language: string;
  targetDuration: string;
  resolution: string;
  frameRate: string;
  creativeDirection: string;
  overallStatus: "Idea" | "Scripting" | "In Production" | "Review" | "Ready" | "Completed";
  priority: BlueprintPriority;
  createdAt: string;
  updatedAt: string;
  assignedMembers: string[];
  script: StructuredScript;
  versions: BlueprintVersion[];
  parts: StoryPart[];
  editingPlan: EditingPlan;
  publishing: PublishingBlueprint;
  comments: StoryComment[];
  assignments: ProductionAssignment[];
  changeLog: string[];
  unmappedImportNotes?: string;
}
