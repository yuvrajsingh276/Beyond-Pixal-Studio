import { StudioState } from "@/types/studio";

export const INITIAL_STUDIO_STATE: StudioState = {
  strategy: {
    channelName: "Beyond Pixels Studio",
    tagline: "Think Beyond. See in 3D.",
    targetAudience: "India, ages 16–34 (curious tech, science, and cinematic 3D storytelling viewers)",
    language: "Hinglish (Natural Hindi conversational flow + English scientific & technical terms)",
    voiceStyle: "Professional Indian male AI voice — calm, cinematic, authoritative, well-paced",
    visualIdentity:
      "Cinematic dark space/studio palette (#080B18, #10172A, #3924A5, #2769E8), volumetric lighting, physically accurate Blender 3D simulations, clean HUD overlays in After Effects.",
    productionTools: "Blender (3D/CGI) + After Effects (Compositing & HUD) + Premiere Pro (Edit & Sound)",
    monthlyLongFormTarget: 2,
    monthlyShortsTarget: 8,
    pillars: [
      {
        name: "What If?",
        targetShare: 40,
        description: "High-concept planetary, physics, and cosmic hypotheticals visualized in 3D.",
        color: "#2769E8",
      },
      {
        name: "Science & Psychology",
        targetShare: 30,
        description: "Deep dives into human perception, physics, and mind-bending scientific realities.",
        color: "#3924A5",
      },
      {
        name: "Mysteries & Future",
        targetShare: 20,
        description: "Unexplained cosmic anomalies, future tech, and speculative timelines.",
        color: "#0EA5E9",
      },
      {
        name: "Fictional 3D Stories",
        targetShare: 10,
        description: "Original short cinematic sci-fi narratives built from scratch in Blender.",
        color: "#8B5CF6",
      },
    ],
    productionGuidelines: [
      "Always hook within the first 12 seconds with a visceral 3D visual + central question.",
      "Keep Hinglish natural — avoid overly formal Hindi or pure academic English.",
      "Render long-form at 1920×1080 @ 30 FPS (or 60 FPS for fast camera flythroughs).",
      "Verify every scientific number with at least 1 credible source in Research Library before voiceover.",
    ],
    contentRules: [
      "No clickbait claims without scientific or logical backing in the script.",
      "Every scene must have explicit camera movement and sound design notes before animation.",
      "Maintain consistent audio loudness (-14 LUFS for YouTube).",
    ],
  },

  stories: [
    {
      id: "story-bp-001",
      code: "BP-001",
      title: "What If Earth Stopped Rotating?",
      pillar: "What If?",
      format: "Long-form",
      logline:
        "Agar achanak hamari Earth apni axis par ghoomna band kar de, toh pehle 60 seconds se lekar agle 6 months tak kya hoga — 3D physics simulation ke saath.",
      centralQuestion:
        "Earth ke 1,670 km/h ke equatorial spin ko ek pal mein rok diya jaye, toh momentum, oceans, atmosphere aur human survival par kya asar padega?",
      targetAudience: "India, ages 16–34, curious about space, physics & cinematic 3D explainers",
      intendedTakeaway:
        "Earth ka rotation sirf din-raat nahi banata — woh hamare oceans, magnetic shield aur atmosphere ko balance mein rakhta hai.",
      makeByDate: "2026-12-25",
      uploadDate: "2026-12-30",
      shortsPlanned: 4,
      isCompleted: false,
      researchSourceIds: ["res-001", "res-002"],
      fullScript: `[SCENE 1 - HOOK]
Socho… abhi is waqt, jab aap yeh video dekh rahe ho, aap ek giant cosmic merry-go-round par baithe ho jo 1,670 kilometers per hour ki speed se ghoom raha hai. Lekin agar… kisi unknown force ne achanak Earth ka rotation ZERO kar diya… toh kya hoga?

[SCENE 2 - MOMENTUM SHOCKWAVE]
Pehle second mein hi, Earth ki zameen toh ruk jayegi… par uspe rakhi har cheez — oceans, hawa, buildings, aur hum — apni 1,670 km/h ki speed se east ki taraf udd jayenge. Equator par supersonic winds chalengi jo har shehar ko mitti mein mila dengi.

[SCENE 3 - MEGA TSUNAMIS]
Samundar ka paani apna inertia nahi chhodega. Miles-high mega tsunamis continents ke upar se guzrengi, aur kuch hi ghanton mein Earth ka map hamesha ke liye badal jayega.

[SCENE 4 - OCEANS MIGRATE TO POLES]
Jab Earth ghoomti hai, centrifugal force paani ko equator par kheench kar rakhti hai. Rotation rukte hi, gravity jeet jayegi — aur saara paani North aur South poles ki taraf shift ho jayega, beech mein ek giant super-continent chhod kar.

[SCENE 5 - 6 MONTH DAY, 6 MONTH NIGHT]
Ab ek din 24 ghante ka nahi, balki poore ek saal ka hoga. 6 mahine lagatar jalati hui dhoop, aur agle 6 mahine jamane wali raat.

[SCENE 6 - MAGNETIC FIELD COLLAPSE]
Earth ke andar ka liquid iron core bhi slow hone lagega. Hamara protective magnetic shield kamzor padega, aur solar radiation seedha atmosphere ko hit karega.

[SCENE 7 - SURVIVAL ZONES]
Kya insaan bach payenge? Shayad sirf twilight zone mein — jahan na poori dhoop ho, na poora andhera. Underground cities aur nuclear-powered shelters hi aakhri sahara honge.

[SCENE 8 - OUTRO]
Earth ka yeh silent spin hi woh invisible engine hai jo life ko possible banata hai. Agli baar jab aap sunset dekho, toh yaad rakhna — yeh sirf ek shaam nahi, ek cosmic miracle hai. Subscribe karo Beyond Pixels Studio ko, kyunki hum sirf sochte nahi… 3D mein dekhte hain.`,
      scenes: [
        {
          id: "sc-001",
          sceneNumber: 1,
          durationSeconds: 45,
          narration:
            "Socho… abhi is waqt, jab aap yeh video dekh rahe ho, aap ek giant cosmic merry-go-round par baithe ho jo 1,670 km/h ki speed se ghoom raha hai. Lekin agar Earth achanak ruk jaye toh kya hoga?",
          visualDirection:
            "Slow orbital reveal of sunlit Earth in deep space with glowing rotational speed HUD overlay (1,670 km/h), then sudden freeze-frame glitch.",
          camera: "Wide orbital push-in, 35mm lens, subtle handheld micro-shake on freeze.",
          audio: "Deep sub-bass drone + subtle ticking clock + sharp power-down synth hit.",
          status: "Approved",
        },
        {
          id: "sc-002",
          sceneNumber: 2,
          durationSeconds: 55,
          narration:
            "Pehle second mein zameen ruk jayegi, par hawa, buildings aur hum 1,670 km/h ki speed se east ki taraf udd jayenge. Supersonic winds sab kuch mitti mein mila dengi.",
          visualDirection:
            "3D city skyline simulation: dust shockwave ripping across skyscrapers, volumetric debris particles flying eastward.",
          camera: "Low-angle street tracking shot pulling back rapidly into aerial view.",
          audio: "Supersonic wind roar + glass shatter + low cinematic brass swell.",
          status: "Approved",
        },
        {
          id: "sc-003",
          sceneNumber: 3,
          durationSeconds: 50,
          narration:
            "Samundar ka paani apna inertia nahi chhodega. Miles-high mega tsunamis continents ke upar se guzrengi.",
          visualDirection:
            "Blender Flip/Ocean simulation of towering 2km wall of water crashing over coastline.",
          camera: "Helicopter-style sweeping arc above the wave crest.",
          audio: "Massive water rumble + deep cavernous sub-impact.",
          status: "In Production",
        },
        {
          id: "sc-004",
          sceneNumber: 4,
          durationSeconds: 60,
          narration:
            "Centrifugal force khatam hote hi saara paani North aur South poles ki taraf shift ho jayega, aur equator par ek giant super-continent ban jayega.",
          visualDirection:
            "Time-lapse globe shader morphing: equatorial bulge flattening, oceans receding toward poles leaving dry seabed trenches.",
          camera: "Static locked globe shot with slow 15-degree tilt.",
          audio: "Eerie ambient pad + shifting tectonic rumble.",
          status: "In Production",
        },
        {
          id: "sc-005",
          sceneNumber: 5,
          durationSeconds: 50,
          narration:
            "Ab ek din 24 ghante ka nahi, poore ek saal ka hoga. 6 mahine lagatar jalati dhoop, aur 6 mahine jamane wali raat.",
          visualDirection:
            "Split-screen 3D terminator line moving slowly across a scorched desert on one side and frozen tundra on the other.",
          camera: "Top-down orbital pan along the twilight terminator.",
          audio: "Crackling heat ambience transitioning to icy wind chimes.",
          status: "Scripting",
        },
        {
          id: "sc-006",
          sceneNumber: 6,
          durationSeconds: 45,
          narration:
            "Liquid iron core slow hone se Earth ka magnetic shield kamzor padega, aur solar radiation seedha atmosphere ko hit karega.",
          visualDirection:
            "Cutaway 3D Earth showing glowing outer core dimming, magnetic field lines flickering and stripping away under solar wind particles.",
          camera: "Macro zoom into Earth core then pull out to magnetosphere.",
          audio: "Electrical hum fading out + high-frequency solar static.",
          status: "Planned",
        },
        {
          id: "sc-007",
          sceneNumber: 7,
          durationSeconds: 50,
          narration:
            "Insaan sirf twilight zone mein bach payenge — underground cities aur nuclear shelters hi aakhri sahara honge.",
          visualDirection:
            "Futuristic subterranean biodome city lit by warm artificial lights along the misty twilight ridge.",
          camera: "Slow dolly-in through mist toward glowing dome entrance.",
          audio: "Hopeful minimal piano + soft underground ventilation hum.",
          status: "Planned",
        },
        {
          id: "sc-008",
          sceneNumber: 8,
          durationSeconds: 35,
          narration:
            "Earth ka yeh silent spin hi life ko possible banata hai. Subscribe karo Beyond Pixels Studio ko — Think Beyond. See in 3D.",
          visualDirection:
            "Earth resumes smooth rotation in golden-blue rim light, transitioning to Beyond Pixels Studio 3D end-card.",
          camera: "Smooth pull-back into starfield.",
          audio: "Uplifting cinematic string resolution + studio sonic logo.",
          status: "Planned",
        },
      ],
      visualDirectionNotes:
        "Use high-contrast rim lighting on Earth curvature. Keep HUD typography crisp in Inter Mono with #2769E8 highlights.",
      blenderCgiRequirements:
        "Earth 16K displacement + cloud volumetric layer, ocean wave sim for Scene 3, cutaway core shader for Scene 6, twilight dome kitbash for Scene 7.",
      soundMusicDirection:
        "Hans Zimmer-inspired deep sub-bass pulse in Act 1, tense percussive risers in Act 2, atmospheric minimal piano in Act 3.",
      aiVoiceInstructions:
        "Indian Male AI Voice (Deep Studio). Pace: 0.95x during dramatic pauses, clear Hindi-English transitions without robotic clipping.",
      productionNotes: "Target runtime 6–7 minutes (390 seconds total across 8 scenes). 1920×1080 @ 30 FPS.",
      approvalStatus: "In Review",
      versions: [
        {
          id: "ver-001",
          timestamp: "2026-12-10T14:20:00Z",
          label: "v1.0 — Initial 8-Scene Outline",
          fullScript: "Initial outline for What If Earth Stopped Rotating?",
          sceneCount: 8,
        },
        {
          id: "ver-002",
          timestamp: "2026-12-15T18:45:00Z",
          label: "v1.2 — Hinglish Narration Polish",
          fullScript: "Polished Hinglish script with 1,670 km/h hook and twilight zone ending.",
          sceneCount: 8,
        },
      ],
      createdAt: "2026-12-08T10:00:00Z",
      updatedAt: "2026-12-15T18:45:00Z",
      isSample: true,
    },
  ],

  research: [
    {
      id: "res-001",
      title: "What Would Happen If the Earth Stopped Spinning?",
      url: "https://science.nasa.gov/earth/",
      publisher: "NASA / Esri Geodesy Reference",
      notes: "Equatorial rotational velocity is ~1,670 km/h (465 m/s). Atmosphere and oceans would retain momentum momentarily.",
      importantFacts: [
        "Equatorial speed: ~1,670 km/h (1,037 mph)",
        "Centrifugal bulge causes ~21 km difference between equatorial and polar radius",
        "Without rotation, oceans would migrate toward the poles forming two polar oceans and one equatorial supercontinent",
      ],
      verificationStatus: "Verified",
      relatedStoryId: "story-bp-001",
      referenceDate: "2026-12-09",
      approvalStatus: "Approved",
      credibilityNotes: "Primary astrophysics & geodesy calculation.",
      isSample: true,
    },
    {
      id: "res-002",
      title: "Geodynamo and Planetary Rotation Effects on Magnetosphere",
      url: "https://www.esa.int/Science_Exploration/",
      publisher: "European Space Agency (ESA)",
      notes: "Core convection and Coriolis forces drive the geodynamo; stopping rotation alters magnetic field geometry over time.",
      importantFacts: [
        "Earth's magnetic field shields atmosphere from solar wind stripping",
        "6-month day / 6-month night cycle occurs if Earth becomes tidally locked or stops spinning relative to stars",
      ],
      verificationStatus: "Verified",
      relatedStoryId: "story-bp-001",
      referenceDate: "2026-12-11",
      approvalStatus: "Approved",
      credibilityNotes: "Peer-reviewed planetary science summary.",
      isSample: true,
    },
  ],

  projects: [
    {
      id: "proj-bp-001",
      episodeId: "BP-001",
      title: "Episode 01 — What If Earth Stopped Rotating?",
      storyId: "story-bp-001",
      format: "Long-form",
      pillar: "What If?",
      stage: "Animation",
      dueDate: "2026-12-28",
      tasks: [
        { id: "t-1", title: "Finalize Hinglish voiceover pacing", assignee: "Yuvraj", dueDate: "2026-12-19", completed: true },
        { id: "t-2", title: "Build 16K Earth & Atmosphere shader in Blender", assignee: "Yuvraj", dueDate: "2026-12-21", completed: true },
        { id: "t-3", title: "Simulate Scene 3 mega-tsunami wave mesh", assignee: "Yuvraj", dueDate: "2026-12-23", completed: false },
        { id: "t-4", title: "Composite HUD overlays in After Effects", assignee: "Yuvraj", dueDate: "2026-12-25", completed: false },
        { id: "t-5", title: "Final sound mix & Premiere export (1080p30)", assignee: "Yuvraj", dueDate: "2026-12-27", completed: false },
      ],
      notes: "Prioritize Scene 1–3 renders first so editing can begin in Premiere Pro while Scene 6–8 render overnight.",
      linkedAssetIds: ["asset-001", "asset-002"],
      approvalHistory: [
        {
          id: "app-1",
          stage: "Pre-production",
          reviewer: "Yuvraj (OWNER)",
          status: "Approved",
          note: "8-scene breakdown & research verified.",
          date: "2026-12-12",
        },
        {
          id: "app-2",
          stage: "Asset creation",
          reviewer: "Yuvraj (OWNER)",
          status: "Approved",
          note: "Earth 16K globe rig and city kitbash ready.",
          date: "2026-12-16",
        },
      ],
      updatedAt: "2026-12-18T10:00:00Z",
      isSample: true,
    },
  ],

  blenderProjects: [
    {
      id: "bl-001",
      projectName: "BP-001 Earth Stop Rotation Master",
      episodeId: "BP-001",
      storyId: "story-bp-001",
      blenderVersion: "Blender 4.2 LTS",
      sceneList: [
        "01_Orbital_Earth_Freeze.blend",
        "02_City_Shockwave_Debris.blend",
        "03_Mega_Tsunami_Sim.blend",
        "04_Polar_Ocean_Migration.blend",
        "06_Core_Magnetosphere_Cutaway.blend",
        "07_Twilight_Biodome_City.blend",
      ],
      renderEngine: "Cycles",
      samples: 128,
      resolution: "1920 × 1080",
      frameRate: 30,
      fileLocation: "D:/Studio/BP-001_Earth_Stop/Blender/",
      uploadedFileName: "01_Orbital_Earth_Freeze.blend (metadata)",
      renderVersions: [
        {
          id: "rv-1",
          version: "v01_lookdev",
          date: "2026-12-14",
          notes: "Volumetric atmosphere scattering test at 64 samples.",
        },
        {
          id: "rv-2",
          version: "v02_lighting_pass",
          date: "2026-12-17",
          notes: "Approved rim light + city night lights mask.",
        },
      ],
      productionNotes: "Use OpenImageDenoise + AgX color management. Export EXR multichannel for After Effects.",
      updatedAt: "2026-12-17T16:30:00Z",
      isSample: true,
    },
  ],

  voiceovers: [
    {
      id: "vo-001",
      storyId: "story-bp-001",
      sceneNumber: 1,
      voiceProfile: "Indian Male AI — Deep Cinematic",
      narrationText:
        "Socho… abhi is waqt, jab aap yeh video dekh rahe ho, aap ek giant cosmic merry-go-round par baithe ho jo 1,670 kilometers per hour ki speed se ghoom raha hai.",
      audioFileName: "BP001_Scene01_v2.wav (placeholder)",
      version: "v2",
      languageNotes: "Pronounce 'cosmic merry-go-round' smoothly; pause 0.8s after 'Socho...'",
      durationSeconds: 45,
      approvalStatus: "Approved",
      updatedAt: "2026-12-16T11:00:00Z",
      isSample: true,
    },
    {
      id: "vo-002",
      storyId: "story-bp-001",
      sceneNumber: 2,
      voiceProfile: "Indian Male AI — Deep Cinematic",
      narrationText:
        "Pehle second mein hi, Earth ki zameen toh ruk jayegi… par uspe rakhi har cheez apni 1,670 km/h ki speed se east ki taraf udd jayegi.",
      audioFileName: "BP001_Scene02_v1.wav (placeholder)",
      version: "v1",
      languageNotes: "Emphasize 'ZERO' and 'supersonic winds' with dramatic weight.",
      durationSeconds: 55,
      approvalStatus: "In Review",
      updatedAt: "2026-12-17T09:15:00Z",
      isSample: true,
    },
  ],

  assets: [
    {
      id: "asset-001",
      name: "01_Orbital_Earth_Freeze.blend",
      category: "Blender File",
      version: "v2.1",
      projectId: "proj-bp-001",
      tags: ["earth", "orbital", "scene-1"],
      fileSize: "412 MB",
      uploadDate: "2026-12-16",
      notes: "Master Earth globe rig with 16K cloud + night-light maps.",
      isSample: true,
    },
    {
      id: "asset-002",
      name: "BP001_Thumb_Concept_A.png",
      category: "Thumbnail",
      version: "v1.0",
      projectId: "proj-bp-001",
      tags: ["thumbnail", "what-if", "earth"],
      fileSize: "3.4 MB",
      uploadDate: "2026-12-17",
      notes: "High-contrast split Earth shockwave thumbnail concept.",
      isSample: true,
    },
    {
      id: "asset-003",
      name: "Deep_Space_Sub_Pulse.wav",
      category: "Sound Effect",
      version: "v1.0",
      projectId: "proj-bp-001",
      tags: ["sfx", "bass", "intro"],
      fileSize: "24 MB",
      uploadDate: "2026-12-15",
      notes: "Sub-bass riser for Scene 1 freeze-frame.",
      isSample: true,
    },
  ],

  publishing: [
    {
      id: "pub-bp-001",
      projectId: "proj-bp-001",
      storyId: "story-bp-001",
      youtubeTitle: "What If Earth Suddenly Stopped Rotating? (3D Physics Simulation) | Hinglish",
      description:
        "Kya hoga agar hamari Earth achanak ghoomna band kar de? 1,670 km/h ki speed se chalne wali hawaon se lekar mega-tsunamis aur 6 mahine ke din-raat tak — dekhiye poora 3D breakdown Beyond Pixels Studio par.\n\nThink Beyond. See in 3D.",
      tags: ["what if", "earth stopped rotating", "hinglish science", "3d animation", "blender", "beyond pixels studio"],
      thumbnailName: "BP001_Thumb_Concept_A.png",
      playlist: "What If? — 3D Simulations",
      visibility: "Scheduled",
      scheduledDate: "2026-12-30",
      checklist: [
        { id: "chk-1", label: "Final 1080p30 master exported & QC checked", done: false },
        { id: "chk-2", label: "Audio loudness verified (-14 LUFS)", done: false },
        { id: "chk-3", label: "High-CTR Thumbnail uploaded & tested on mobile", done: true },
        { id: "chk-4", label: "Hinglish title, description & chapters added", done: true },
        { id: "chk-5", label: "End screen & pinned comment prepared", done: false },
      ],
      finalVideoLink: "",
      publishedStatus: "Draft",
      updatedAt: "2026-12-18T09:00:00Z",
      isSample: true,
    },
  ],

  // Intentionally empty by default: no fabricated performance statistics
  analytics: [],

  calendar: [
    {
      id: "cal-001",
      title: "BP-001 Script & Scene Lock",
      date: "2026-12-20",
      type: "Story Deadline",
      format: "Long-form",
      pillar: "What If?",
      status: "In Progress",
      relatedId: "story-bp-001",
      isSample: true,
    },
    {
      id: "cal-002",
      title: "BP-001 Blender Renders Complete",
      date: "2026-12-25",
      type: "Production Milestone",
      format: "Long-form",
      pillar: "What If?",
      status: "Planned",
      relatedId: "proj-bp-001",
      isSample: true,
    },
    {
      id: "cal-003",
      title: "Publish BP-001: What If Earth Stopped Rotating?",
      date: "2026-12-30",
      type: "Publishing Date",
      format: "Long-form",
      pillar: "What If?",
      status: "Planned",
      relatedId: "pub-bp-001",
      isSample: true,
    },
  ],

  team: [
    {
      id: "tm-001",
      name: "Yuvraj Singh",
      email: "owner@beyondpixels.studio",
      role: "OWNER",
      specialty: "Creative Director, Blender 3D & Storytelling",
      joinedAt: "2026-12-01",
    },
  ],

  settings: {
    workspaceName: "Beyond Pixels Studio",
    ownerName: "Yuvraj",
    autosaveSeconds: 5,
    defaultFormat: "Long-form",
    compactMode: false,
    deadlineAlerts: true,
    reviewAlerts: true,
    activeRole: "OWNER",
  },

  activity: [
    {
      id: "act-1",
      action: "Loaded sample project BP-001 (8 scenes, Hinglish)",
      module: "Story Library",
      target: "BP-001 · What If Earth Stopped Rotating?",
      timestamp: "2026-12-18T10:00:00Z",
    },
    {
      id: "act-2",
      action: "Moved project to Animation stage",
      module: "Production Studio",
      target: "Episode 01 — What If Earth Stopped Rotating?",
      timestamp: "2026-12-18T10:05:00Z",
    },
  ],
};
