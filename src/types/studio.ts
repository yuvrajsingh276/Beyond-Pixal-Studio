export type ContentPillar =
  | "What If?"
  | "Science & Psychology"
  | "Mysteries & Future"
  | "Fictional 3D Stories";

export type VideoFormat = "Long-form" | "Short";

export type ApprovalStatus = "Draft" | "In Review" | "Approved" | "Needs Revision";

export type SceneProductionStatus =
  | "Planned"
  | "Scripting"
  | "In Production"
  | "Review"
  | "Approved";

export type ProductionStage =
  | "Pre-production"
  | "Asset creation"
  | "Animation"
  | "Rendering"
  | "Editing"
  | "Sound design"
  | "Final review"
  | "Complete";

export type UserRole = "OWNER" | "ADMIN" | "EDITOR" | "VIEWER";

export type AssetCategory =
  | "Blender File"
  | "Render Output"
  | "Texture & Model"
  | "Reference Image"
  | "Voiceover"
  | "Sound Effect"
  | "Music"
  | "Thumbnail"
  | "Final Video";

export interface StoryScene {
  id: string;
  sceneNumber: number;
  durationSeconds: number;
  narration: string;
  visualDirection: string;
  camera: string;
  audio: string;
  status: SceneProductionStatus;
}

export interface StoryVersion {
  id: string;
  timestamp: string;
  label: string;
  fullScript: string;
  sceneCount: number;
}

export interface StoryWorkflowTask {
  id: string;
  title: string;
  assignee: string;
  dueDate: string;
  completed: boolean;
}

export interface VideoReview {
  status: "In Review" | "Approved" | "Needs Revision";
  revision: number;
  by: string;
  note: string;
  updatedAt: string;
}

export interface Story {
  id: string;
  youtubeCheck?: { id:string; title:string; privacyStatus:string; checkedAt:string };
  blueprintId?: string;
  code: string; // e.g. BP-001
  title: string;
  pillar: ContentPillar;
  format: VideoFormat;
  logline: string;
  centralQuestion: string;
  targetAudience: string;
  intendedTakeaway: string;
  makeByDate?: string;
  uploadDate?: string;
  shortsPlanned?: number;
  isCompleted?: boolean;
  productionStep?: number;
  workflowTasks?: StoryWorkflowTask[];
  videoReview?: VideoReview;
  createdBy?: string;
  researchSourceIds: string[];
  fullScript: string;
  scenes: StoryScene[];
  visualDirectionNotes: string;
  blenderCgiRequirements: string;
  soundMusicDirection: string;
  aiVoiceInstructions: string;
  productionNotes: string;
  approvalStatus: ApprovalStatus;
  versions: StoryVersion[];
  updatedAt: string;
  createdAt: string;
  isSample?: boolean;
}

export interface ResearchSource {
  id: string;
  title: string;
  url: string;
  publisher: string;
  notes: string;
  importantFacts: string[];
  verificationStatus: "Unverified" | "Verified" | "Disputed";
  relatedStoryId: string;
  referenceDate: string;
  approvalStatus: ApprovalStatus;
  credibilityNotes: string;
  isSample?: boolean;
}

export interface ProjectTask {
  id: string;
  title: string;
  assignee: string;
  dueDate: string;
  completed: boolean;
}

export interface ApprovalEntry {
  id: string;
  stage: ProductionStage;
  reviewer: string;
  status: "Approved" | "Changes Requested" | "Submitted";
  note: string;
  date: string;
}

export interface ProductionProject {
  id: string;
  episodeId: string;
  title: string;
  storyId: string;
  format: VideoFormat;
  pillar: ContentPillar;
  stage: ProductionStage;
  dueDate: string;
  tasks: ProjectTask[];
  notes: string;
  linkedAssetIds: string[];
  approvalHistory: ApprovalEntry[];
  updatedAt: string;
  isSample?: boolean;
}

export interface BlenderRenderVersion {
  id: string;
  version: string;
  date: string;
  notes: string;
  previewDataUrl?: string;
}

export interface BlenderProject {
  id: string;
  projectName: string;
  episodeId: string;
  storyId: string;
  blenderVersion: string;
  sceneList: string[];
  renderEngine: "Cycles" | "EEVEE" | "Workbench";
  samples: number;
  resolution: string;
  frameRate: number;
  fileLocation: string;
  uploadedFileName?: string;
  renderVersions: BlenderRenderVersion[];
  productionNotes: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface VoiceoverRecord {
  id: string;
  storyId: string;
  sceneNumber: number;
  voiceProfile: string;
  narrationText: string;
  audioFileName?: string;
  audioDataUrl?: string;
  version: string;
  languageNotes: string;
  durationSeconds: number;
  approvalStatus: ApprovalStatus;
  updatedAt: string;
  isSample?: boolean;
}

export interface StudioAsset {
  id: string;
  name: string;
  category: AssetCategory;
  version: string;
  projectId: string;
  tags: string[];
  fileSize: string;
  mimeType?: string;
  previewUrl?: string;
  uploadDate: string;
  notes: string;
  isSample?: boolean;
}

export interface PublishingChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface PublishingRecord {
  id: string;
  projectId: string;
  storyId: string;
  youtubeTitle: string;
  description: string;
  tags: string[];
  thumbnailName?: string;
  thumbnailDataUrl?: string;
  playlist: string;
  visibility: "Private" | "Unlisted" | "Public" | "Scheduled";
  scheduledDate: string;
  checklist: PublishingChecklistItem[];
  finalVideoLink: string;
  publishedStatus: "Draft" | "Ready" | "Scheduled" | "Published";
  updatedAt: string;
  isSample?: boolean;
}

export interface AnalyticsRecord {
  id: string;
  publishingId: string;
  videoTitle: string;
  format: VideoFormat;
  publishMonth: string; // YYYY-MM
  views: number;
  impressions: number;
  ctrPercent: number;
  avgViewDurationSec: number;
  watchTimeHours: number;
  subscribersGained: number;
  notes: string;
  recordedAt: string;
  isSample?: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  type: "Story Deadline" | "Production Milestone" | "Publishing Date";
  format: VideoFormat;
  pillar: ContentPillar;
  status: "Planned" | "In Progress" | "Done";
  relatedId?: string;
  createdBy?: string;
  isSample?: boolean;
}

export interface PillarConfig {
  name: ContentPillar;
  targetShare: number;
  description: string;
  color: string;
}

export interface ChannelStrategy {
  channelName: string;
  tagline: string;
  targetAudience: string;
  language: string;
  voiceStyle: string;
  visualIdentity: string;
  productionTools: string;
  monthlyLongFormTarget: number;
  monthlyShortsTarget: number;
  pillars: PillarConfig[];
  productionGuidelines: string[];
  contentRules: string[];
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  specialty: string;
  joinedAt: string;
}

export interface WorkspaceSettings {
  workspaceName: string;
  ownerName: string;
  autosaveSeconds: number;
  defaultFormat: VideoFormat;
  compactMode: boolean;
  deadlineAlerts: boolean;
  reviewAlerts: boolean;
  activeRole: UserRole;
}

export interface ActivityLog {
  id: string;
  actor?: string;
  action: string;
  module: string;
  target: string;
  timestamp: string;
}

export interface StudioState {
  strategy: ChannelStrategy;
  stories: Story[];
  research: ResearchSource[];
  projects: ProductionProject[];
  blenderProjects: BlenderProject[];
  voiceovers: VoiceoverRecord[];
  assets: StudioAsset[];
  publishing: PublishingRecord[];
  analytics: AnalyticsRecord[];
  calendar: CalendarEvent[];
  team: TeamMember[];
  settings: WorkspaceSettings;
  activity: ActivityLog[];
}
