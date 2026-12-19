-- ARCHIVED LEGACY SCHEMA — DO NOT APPLY.
--
-- This draft creates a second, incompatible public.stories definition
-- (UUID id/workspace_id/video_format) that conflicts with the active studio
-- schema in supabase/migrations/20261218163403_initial_schema.sql
-- (text id/created_by/format). It is retained for historical reference only.
--
-- The active application currently uses stories and story_blueprints with
-- JSONB payloads; this legacy 13-table design is not wired to the application.
--
-- Beyond Pixels Studio — Story Production Blueprint Migration (Phase 6 Ready)
-- 13 Relational Tables with Foreign Keys, Indexes, Timestamps & RLS Policies

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. stories
CREATE TABLE IF NOT EXISTS stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  alternative_titles TEXT DEFAULT '',
  cover_image_url TEXT DEFAULT '',
  short_description TEXT DEFAULT '',
  full_concept TEXT DEFAULT '',
  category TEXT DEFAULT 'What If?',
  video_format TEXT NOT NULL CHECK (video_format IN ('Long-form', 'Short')),
  target_audience TEXT DEFAULT '',
  language TEXT DEFAULT 'Hinglish',
  target_duration TEXT DEFAULT '6-7 minutes',
  resolution TEXT DEFAULT '1920x1080',
  frame_rate TEXT DEFAULT '30 FPS',
  creative_direction TEXT DEFAULT '',
  overall_status TEXT DEFAULT 'Idea',
  priority TEXT DEFAULT 'Medium',
  assigned_members TEXT[] DEFAULT '{}',
  publishing_date DATE,
  youtube_url TEXT DEFAULT '',
  publishing_status TEXT DEFAULT 'Draft',
  thumbnail_prompt TEXT DEFAULT '',
  thumbnail_url TEXT DEFAULT '',
  seo_tags TEXT DEFAULT '',
  seo_hashtags TEXT DEFAULT '',
  playlist TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. story_versions
CREATE TABLE IF NOT EXISTS story_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  hook TEXT DEFAULT '',
  introduction TEXT DEFAULT '',
  main_story TEXT DEFAULT '',
  climax TEXT DEFAULT '',
  ending TEXT DEFAULT '',
  full_narration TEXT DEFAULT '',
  approval_status TEXT DEFAULT 'Draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. story_parts
CREATE TABLE IF NOT EXISTS story_parts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  part_number INT NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  narrative_purpose TEXT DEFAULT '',
  start_timestamp TEXT DEFAULT '00:00',
  end_timestamp TEXT DEFAULT '01:00',
  target_duration TEXT DEFAULT '60s',
  narration TEXT DEFAULT '',
  visual_summary TEXT DEFAULT '',
  status TEXT DEFAULT 'Not Started',
  assigned_person TEXT DEFAULT '',
  production_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. story_scenes
CREATE TABLE IF NOT EXISTS story_scenes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  part_id UUID NOT NULL REFERENCES story_parts(id) ON DELETE CASCADE,
  scene_number INT NOT NULL,
  title TEXT NOT NULL,
  start_timestamp TEXT DEFAULT '00:00',
  end_timestamp TEXT DEFAULT '00:30',
  duration_seconds INT DEFAULT 30,
  exact_narration TEXT DEFAULT '',
  visual_description TEXT DEFAULT '',
  shot_type TEXT DEFAULT '',
  camera_angle TEXT DEFAULT '',
  camera_movement TEXT DEFAULT '',
  environment TEXT DEFAULT '',
  objects_3d TEXT DEFAULT '',
  animation_description TEXT DEFAULT '',
  lighting_direction TEXT DEFAULT '',
  text_graphics_on_screen TEXT DEFAULT '',
  transition TEXT DEFAULT '',
  production_method TEXT DEFAULT 'Blender 3D',
  production_status TEXT DEFAULT 'Not Started',
  assigned_member TEXT DEFAULT '',
  due_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. narration_segments
CREATE TABLE IF NOT EXISTS narration_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scene_id UUID NOT NULL REFERENCES story_scenes(id) ON DELETE CASCADE,
  narration_text TEXT DEFAULT '',
  voice_identity TEXT DEFAULT 'Indian Male AI',
  language TEXT DEFAULT 'Hinglish',
  emotion TEXT DEFAULT 'Cinematic',
  speaking_speed TEXT DEFAULT '1.0x',
  pause_instructions TEXT DEFAULT '',
  pronunciation_notes TEXT DEFAULT '',
  ai_voice_tool TEXT DEFAULT '',
  audio_duration TEXT DEFAULT '',
  retake_status TEXT DEFAULT 'None',
  final_approval TEXT DEFAULT 'Draft',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. ai_generation_jobs
CREATE TABLE IF NOT EXISTS ai_generation_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scene_id UUID NOT NULL REFERENCES story_scenes(id) ON DELETE CASCADE,
  ai_tool TEXT DEFAULT '',
  purpose TEXT DEFAULT '',
  input_reference TEXT DEFAULT '',
  image_prompt TEXT DEFAULT '',
  image_negative_prompt TEXT DEFAULT '',
  video_prompt TEXT DEFAULT '',
  video_negative_prompt TEXT DEFAULT '',
  aspect_ratio TEXT DEFAULT '16:9',
  duration TEXT DEFAULT '5s',
  resolution TEXT DEFAULT '1920x1080',
  style TEXT DEFAULT '',
  consistency_instructions TEXT DEFAULT '',
  generation_status TEXT DEFAULT 'Not Started',
  output_file TEXT DEFAULT '',
  approval_status TEXT DEFAULT 'Draft',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. blender_tasks
CREATE TABLE IF NOT EXISTS blender_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scene_id UUID NOT NULL REFERENCES story_scenes(id) ON DELETE CASCADE,
  project_file TEXT DEFAULT '',
  blender_version TEXT DEFAULT '4.2 LTS',
  scene_collection TEXT DEFAULT '',
  objects_3d TEXT DEFAULT '',
  materials TEXT DEFAULT '',
  textures TEXT DEFAULT '',
  environment TEXT DEFAULT '',
  camera_setup TEXT DEFAULT '',
  lighting_setup TEXT DEFAULT '',
  animation_instructions TEXT DEFAULT '',
  simulation_requirements TEXT DEFAULT '',
  render_settings TEXT DEFAULT '',
  render_output TEXT DEFAULT '',
  technical_notes TEXT DEFAULT '',
  modeling_status TEXT DEFAULT 'Not Started',
  materials_status TEXT DEFAULT 'Not Started',
  animation_status TEXT DEFAULT 'Not Started',
  lighting_status TEXT DEFAULT 'Not Started',
  rendering_status TEXT DEFAULT 'Not Started',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. voiceover_assets
CREATE TABLE IF NOT EXISTS voiceover_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scene_id UUID NOT NULL REFERENCES story_scenes(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  version TEXT DEFAULT 'v1',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. sound_design_assets
CREATE TABLE IF NOT EXISTS sound_design_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scene_id UUID NOT NULL REFERENCES story_scenes(id) ON DELETE CASCADE,
  background_music TEXT DEFAULT '',
  sound_effects TEXT DEFAULT '',
  ambient_audio TEXT DEFAULT '',
  impact_sounds TEXT DEFAULT '',
  transition_sounds TEXT DEFAULT '',
  audio_mixing_notes TEXT DEFAULT '',
  reference_files TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. editing_notes
CREATE TABLE IF NOT EXISTS editing_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  scene_order_notes TEXT DEFAULT '',
  transitions TEXT DEFAULT '',
  motion_graphics TEXT DEFAULT '',
  text_overlays TEXT DEFAULT '',
  color_grading TEXT DEFAULT '',
  sound_mixing TEXT DEFAULT '',
  premiere_pro_notes TEXT DEFAULT '',
  after_effects_notes TEXT DEFAULT '',
  final_export_settings TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. story_references
CREATE TABLE IF NOT EXISTS story_references (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  scene_id UUID REFERENCES story_scenes(id) ON DELETE SET NULL,
  label TEXT NOT NULL,
  url_or_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. story_comments
CREATE TABLE IF NOT EXISTS story_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  author_id UUID,
  author_name TEXT NOT NULL,
  target TEXT DEFAULT 'Story',
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. production_assignments
CREATE TABLE IF NOT EXISTS production_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  target TEXT NOT NULL,
  assignee_name TEXT NOT NULL,
  due_date DATE,
  status TEXT DEFAULT 'Not Started',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_story_parts_story ON story_parts(story_id);
CREATE INDEX IF NOT EXISTS idx_story_scenes_part ON story_scenes(part_id);
CREATE INDEX IF NOT EXISTS idx_story_scenes_story ON story_scenes(story_id);
CREATE INDEX IF NOT EXISTS idx_story_comments_story ON story_comments(story_id);
CREATE INDEX IF NOT EXISTS idx_prod_assign_story ON production_assignments(story_id);

-- Row Level Security (enable on all tables)
ALTER TABLE stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE story_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE story_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE story_scenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE narration_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_generation_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE blender_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE voiceover_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE sound_design_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE editing_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE story_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE story_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE production_assignments ENABLE ROW LEVEL SECURITY;
