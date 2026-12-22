# Smart Story Import

Open **Import Story** next to **New Story**. Select a channel if prompted. Download the blank Markdown, character template or example ZIP from Templates and example files. **Try example** parses the same ZIP without saving anything. The two stylized robot icons and sheet images are placeholders for testing.

## First import

1. Pick a single ZIP, paste the story, or choose Markdown or JSON with its reference files. Android users can pick one ZIP or use **Edit mapping** to add files individually. In a browser, drag files onto the upload area.
2. Review the title, mode, date, character matches, scene lengths and warnings. **Edit all fields** edits the structured JSON. Apply your changes before confirming.
3. Use **Edit mapping** to assign a file to an ID and category. A missing file needs the actual bytes. Pick **Attach file** on the relevant row if two files share a name. Use the same format when replacing a file. External image links are never fetched.
4. Choose **Confirm Import**. A failed upload can be retried. Open **View import report**, then **Open story** or **Production**. Unscheduled stories appear in Production. Set an upload date for Calendar. Generated tasks start pending and default to the release date or the import day.
5. Use **Assets & shots** from Production for versions, image zoom, downloads and shot notes. GLB and GLTF preview requires a WebGL browser and embedded resources. Download external-resource models, Blender, FBX, PDF and other files to open them separately. The importer never runs Blender or executes file scripts.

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
{"assets":[{"path":"Storyboards/SC01_SH01.png","target":"SC01_SH01","category":"Storyboard"}]}
```

Use Characters/ID/character.md, main.png, model_sheet.png, expressions.png or model.blend in that character folder. Other supported folders include Environments/ID, Props/ID, Storyboards, Audio, References and Documents. Use relative paths such as `![sheet](Characters/NIB-7/model_sheet.png)` in Markdown. Keep paths case-consistent. ZIP entries must be stored or deflated, at most 256 entries, 250 assets, 200x compression, 24 MiB per asset and 64 MiB total including package overhead. Keep structured text below 900 KB. Use smaller proxy models for larger assets.

## Versions and progress

A library is scoped to one channel and project. Reuse pins a saved design. Update merges incoming fields into the latest unlocked design and records a revision. New version creates a draft with its own design and inherits unspecified references. Separate creates another ID. Lock a version when approving it. Prior revisions stay available. For OT, use Blender and After Effects, AI story and concept assistance, and licensed or original audio. Enable generative video explicitly in preview if required.

Import the same project_id and story_id to update an episode. Compare changed sections before saving. Keep task IDs stable to preserve completion and avoid re-creating tasks. The reset checkbox replaces editor progress. Revision history stores package snapshots. Exports include the selected imported revision. Subsequent workspace task updates, comments and publishing activity stay in the workspace. JSON and Markdown contain file links. ZIP includes original bytes. Use Chrome for downloads if the Android WebView does not handle blob downloads.

## Cloud rollout

Apply supabase/migrations/202612220001_packages.sql once in a staging Supabase project with the existing Studio stories and story_blueprints schema. Verify the base tables match the editor sync route and review any additional constraints before applying in production. Keep the existing service role key server-side. The signed Studio session controls channel access. The server role writes to RLS-protected tables via the commit_production transaction. The production-files bucket must remain private. Signed read URLs expire after three minutes. Unclaimed upload batches expire during a later upload by that owner after 24 hours. Inspect Storage for orphan objects after an interrupted server process or uncertain database response. Do not delete any path referenced by production_assets.

With cloud configured, refresh Import Story on another signed-in device to load saved revisions. Draft autosave stays on the current browser. If Supabase is absent, local test mode stores revisions in IndexedDB and updates the existing local editor cache. It does not automatically migrate to cloud. Export ZIPs before changing devices or clearing data. Cloud configuration errors do not trigger a local fallback.

Run the Studio validation and Package migration workflows. Before production, exercise signed PUT and download, concurrent updates, failed uploads, and two devices against staging. The SQL fixture uses disposable PostgreSQL with stub Studio and Storage tables. It does not test the hosted Storage API.
