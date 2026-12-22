# Smart Story Import

Open **New Story** and choose **Create manually**, **Import Markdown** or **Import ZIP**. Select a channel if prompted. Download the blank Markdown, character template or example ZIP from Templates and example files. **Try example** parses the same ZIP without saving anything. The two stylized robot icons and sheet images are placeholders for testing.

## First import

1. Pick a single ZIP, paste the story, or choose Markdown or JSON with its reference files. Android users can pick one ZIP or use **Edit mapping** to add files individually. In a browser, drag files onto the upload area.
2. Review the title, mode, date, character matches, scene lengths and warnings. **Edit all fields** edits the structured JSON. Apply your changes before confirming.
3. Use **Edit mapping** to assign a file to a character. No category is required. Choose **Add later** for missing references. Pick **Attach file** on the relevant row if two files share a name. External image links are never fetched.
4. Choose **Confirm Import**. A failed upload can be retried. Open **View import report**, then **Open story** or **Production**. Unscheduled stories appear in Production. Set an upload date for Calendar. Generated tasks start pending and default to the release date or the import day.
5. Use **Assets & shots** from Production for versions, image zoom, downloads and shot notes.

## Character Library

Use the channel selector first. **Character Library** contains all projects in this channel. Add a name with or without images. Tap an image to enlarge or download it. Tap the name to choose a cover, edit references and open linked stories. When updating choose new selections only or apply to all linked stories. Locked designs keep previous references. Editors manage their own channel. Only admins can archive, restore or permanently delete an unused character.

Under Story Title, choose **Select characters**. Search and select multiple thumbnails. Use the same control inside a scene to select a subset. Adding someone to a scene includes them in the story. Removing them from the story clears only its own scene links. Deleting a story keeps the library and stored images.

## Storage

Use JPG, PNG and WebP reference images. Images are converted in the browser to WebP below 1,000,000 bytes, with at most 3072 pixels on the longest side. Small compatible WebP images can be reused unchanged. Keep originals outside Studio. Identical stored bytes are reused within the same channel. Audio, PDF, Blender files and other attachments are excluded.

The admin **Storage** page tracks both channels, largest files and references unused by the current cast. It counts unique saved files by channel including previous versions. The configurable Studio budget BPS_REFERENCE_QUOTA_BYTES defaults to 1,000,000,000 bytes. It is independent of usage in other buckets. Alerts appear at 80%, 90% and 100%. New uploads that exceed the budget stop. Existing images are kept.
## Format 1.0

The canonical JSON shape is in [story.schema.json](story.schema.json). Markdown starts with YAML frontmatter between two lines of three hyphens. Use quoted schema_version, project_id, story_id and title. IDs use ASCII letters, digits, underscores and hyphens, start with a letter or digit and have at most 64 characters. Keep identifiers unique across entities. Shot IDs must be unique across scenes.

````markdown
---
schema_version: "1.0"
project_id: OT
story_id: OT-EP-001
title: The Broken Coffee Machine
series: OOPS TOMORROW!
episode: 1
fps: 24
duration_seconds: 5
resolution: 1080x1920
aspect_ratio: "9:16"
production_type: 3D Animation
---
# Story Overview
A mechanic tries to make coffee.

# Characters
```yaml
characters:
  - character_id: NIB-7
    name: Nib
    palette: ["#165DFF"]
    model_sheet: Characters/NIB-7/model_sheet.png
```

# Scene Breakdown
```yaml
scenes:
  - scene_id: SC01
    shots:
      - shot_id: SC01_SH01
        duration_seconds: 5
        character_ids: [NIB-7]
        camera_angle: Wide
        animation: Reach for the cup
```
````

Other headings include Synopsis, Creative Direction, Environments, Props, Shot List, Camera Direction, Animation Direction, Lighting, Materials, Sound Design, Music, Editing, Production Tasks, YouTube Metadata, Reference Assets, Script and Notes. Use a YAML list for structured sections and a map for YouTube Metadata. Unknown headings go into additional_notes. Extra properties survive on the original object. Provide nested shots or a top-level shots list with scene_id. Durations are in seconds. Absolute times start at zero. Frame numbers start at one and include both endpoints. All ranges must agree at the project FPS. Use environment_id and prop_ids to refer to declared environments and props. Include tasks on the episode, scene or shot. Each task can be a title or a mapping with task_id, title, due_date and assignee. The workspace allows 50 tasks including retained work.

Place story.md or story.json at the ZIP root or in one enclosing folder. Optional manifest.json can declare an assets array with path, target and category. Example entry

```json
{"assets":[{"path":"Characters/NIB-7/main.png","target":"NIB-7"}]}
```

Use Characters/ID/character.md, main.png, model_sheet.png, or expressions.png in that character folder. Use relative paths such as `![sheet](Characters/NIB-7/model_sheet.png)` in Markdown. Keep paths case-consistent. ZIP entries must be stored or deflated, at most 256 entries, 250 assets, 200x compression, 24 MiB per asset and 64 MiB total including package overhead. Keep structured text below 900 KB.

## Versions and progress

A library is scoped to one channel. Reuse pins a saved design. Update merges incoming fields into the latest unlocked design and records a revision. New version creates a draft with its own design and inherits unspecified references. Separate creates another ID. Lock a version when approving it. Prior revisions stay available. For OT, use Blender and After Effects, AI story and concept assistance, and licensed or original audio. Enable generative video explicitly in preview if required.

Import the same project_id and story_id to update an episode. Compare changed sections before saving. Keep task IDs stable to preserve completion and avoid re-creating tasks. The reset checkbox replaces editor progress. Revision history stores package snapshots. Exports include the selected imported revision. Subsequent workspace task updates, comments and publishing activity stay in the workspace. JSON and Markdown contain file links. ZIP includes the saved WebP references. Use Chrome for downloads if the Android WebView does not handle blob downloads.

## Cloud rollout

Apply supabase/migrations/202612220001_packages.sql once in a staging Supabase project with the existing Studio stories and story_blueprints schema. Verify the base tables match the editor sync route and review any additional constraints before applying in production. Keep the existing service role key server-side. The signed Studio session controls channel access. The server role writes to RLS-protected tables via the commit_production transaction. The production-files bucket must remain private. Signed read URLs expire after three minutes. Unclaimed upload batches expire during a later upload by that owner after 24 hours. Inspect Storage for orphan objects after an interrupted server process or uncertain database response. Do not delete any path referenced by production_assets.

With cloud configured, refresh Import Story on another signed-in device to load saved revisions. Draft autosave stays on the current browser. If Supabase is absent, local test mode stores revisions in IndexedDB and updates the existing local editor cache. It does not automatically migrate to cloud. Export ZIPs before changing devices or clearing data. Cloud configuration errors do not trigger a local fallback.

Run Studio validation, Package migration and Package storage integration. The last job uses a disposable Supabase stack with Studio fixtures. Before production, exercise signed PUT and download, concurrent updates, failed uploads, and two devices against staging. The SQL fixture uses disposable PostgreSQL with stub Studio and Storage tables. It does not test the hosted Storage API.
