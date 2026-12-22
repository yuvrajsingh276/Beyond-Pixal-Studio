import {createEmptyBlueprint,createEmptyScene} from "@/data/blueprintSample";
import {tasksFor,text,modes,check} from "./core.mjs";
function fields(row,...keys){return keys.map(k=>text(row[k])).filter(Boolean).join(" · ")}
export function project(doc,owner,previous,blueprint,reset=false){
  const old=reset?null:previous,existing=reset?null:blueprint;
  const now=new Date().toISOString(),short=/short/i.test(doc.platform)||doc.aspect_ratio==="9:16";
  const format=short?"Short":"Long-form",code=previous?.code||doc.story_id;
  const fresh=createEmptyBlueprint(code,format,owner);
  const id=previous?.id||"story-"+fresh.id;
  const bp={...fresh,...existing,id:blueprint?.id||fresh.id,storyId:id,format,code,createdBy:owner,title:doc.title,updatedAt:now.slice(0,10)};
  const date=doc.saveAsDraft?undefined:doc.upload_date||old?.uploadDate;
  bp.cast=doc.characters.map(c=>({id:c.character_id,version:c.version}));
  bp.category=text(doc.genre);bp.shortDescription=text(doc.synopsis||doc.overview);
  bp.fullConcept=[text(doc.overview),text(doc.synopsis)].filter(Boolean).join("\n\n")||bp.fullConcept;
  bp.targetDuration=doc.duration_seconds+"s";bp.frameRate=doc.fps+" FPS";
  bp.resolution=text(doc.resolution)||bp.resolution;bp.language=text(doc.language)||bp.language;
  bp.creativeDirection=text(doc.creative_direction)||bp.creativeDirection;
  bp.productionType=["3D Animation","Hybrid","AI Video","Hybrid","Motion Graphics"][modes.indexOf(doc.mode)];
  const part=existing?.parts?.[0]||fresh.parts[0];
  const scenes=doc.scenes.map((s,i)=>{
    const get=(...keys)=>fields(s,...keys)||s.shots.map(q=>fields(q,...keys)).filter(Boolean).join("\n");
    const empty=createEmptyScene(part.id,i+1,s.scene_id);
    const prior=existing?.parts.flatMap(p=>p.scenes).find(v=>v.id===s.scene_id);
    const sc={...empty,...prior,partId:part.id,sceneNumber:i+1,title:text(s.title)||s.scene_id,durationSeconds:s.duration_seconds,startTimestamp:s.start_seconds+"s",endTimestamp:s.end_seconds+"s"};
    const ids=[s,...s.shots].flatMap(q=>[q.character_ids??q.characters??[]].flat().map(c=>typeof c==="string"?c:c.character_id));
    sc.characterIds=[...new Set(ids.length?ids:(prior?.characterIds||[]).filter(id=>bp.cast.some(c=>c.id===id)))];
    sc.visualDescription=get("description","story_description","character_actions","composition")||sc.visualDescription;
    sc.exactNarration=get("narration","dialogue")||sc.exactNarration;
    sc.cameraAngle=get("camera_angle","camera","lens","lens_focal_length")||sc.cameraAngle;
    sc.cameraMovement=get("camera_movement")||sc.cameraMovement;
    sc.environment=get("environment_id","environment")||sc.environment;sc.objects3D=get("prop_ids","props")||sc.objects3D;
    sc.animationDescription=get("animation","animation_instructions","character_actions","character_emotions");
    sc.lightingDirection=get("lighting","lighting_setup")||text(doc.lighting);
    sc.transition=get("transition");sc.editingSceneNotes=get("after_effects_notes","compositing");
    sc.productionMethod=bp.productionType==="Motion Graphics"?"Motion graphics":bp.productionType==="AI Video"?"AI video generation":"Blender 3D";
    sc.blender={...sc.blender,technicalNotes:get("blender_notes","blender"),cameraSetup:sc.cameraAngle,lightingSetup:sc.lightingDirection,materials:text(s.materials||doc.materials),renderSettings:bp.resolution+" · "+bp.frameRate};
    sc.soundDesign={...sc.soundDesign,backgroundMusic:get("background_music","music")||text(doc.music),soundEffects:get("sound_effects","sound")||text(doc.sound_design)};
    sc.voiceover={...sc.voiceover,narrationText:sc.exactNarration,emotion:get("character_emotions","emotion"),language:bp.language};
    sc.referenceFiles=doc.assets.filter(a=>a.target===s.scene_id||s.shots.some(q=>q.shot_id===a.target)).map(a=>a.path).join("\n");
    return sc;
  });
  if(scenes.length){
    const retained=part.scenes.filter(oldScene=>!scenes.some(scene=>scene.id===oldScene.id));
    bp.parts=[{...part,title:text(doc.series)||doc.title,scenes:existing?[...scenes,...retained]:scenes},...(existing?.parts.slice(1)||[])];
  }
  bp.script={...bp.script,fullNarration:text(doc.script)||scenes.map(s=>s.exactNarration).filter(Boolean).join("\n")||bp.script.fullNarration};
  const yt=doc.youtube||{};
  bp.publishing={...bp.publishing,videoTitle:text(yt.title||yt.video_title)||bp.publishing.videoTitle||doc.title,publishingDate:date||""};
  for(const k of ["description","tags","hashtags","playlist"])if(yt[k]!=null)bp.publishing[k]=Array.isArray(yt[k])?yt[k].join(k==="tags"?", ":" "):text(yt[k]);
  bp.editingPlan={...bp.editingPlan,afterEffectsNotes:text(doc.editing),finalExportSettings:bp.resolution+" · "+bp.frameRate};
  const story={pillar:"Fictional 3D Stories",centralQuestion:"",targetAudience:bp.targetAudience,intendedTakeaway:"",researchSourceIds:[],aiVoiceInstructions:"",approvalStatus:"Draft",versions:[],createdAt:now,isCompleted:false,productionStep:1,...old,
    id,packageProject:doc.project_id,blueprintId:bp.id,code,title:doc.title,format,logline:bp.shortDescription,uploadDate:date,makeByDate:old?.makeByDate||date,
    fullScript:bp.script.fullNarration,visualDirectionNotes:bp.creativeDirection,blenderCgiRequirements:text(doc.materials),soundMusicDirection:text(doc.sound_design),productionNotes:text(doc.notes),updatedAt:now,createdBy:owner,
    workflowTasks:tasksFor(doc,owner,old?.workflowTasks),scenes:scenes.map(s=>({id:s.id,sceneNumber:s.sceneNumber,durationSeconds:s.durationSeconds,narration:s.exactNarration,visualDirection:s.visualDescription,camera:s.cameraAngle,audio:s.soundDesign.soundEffects,status:old?.scenes?.find(v=>v.id===s.id)?.status||"Planned"}))};
  check(new TextEncoder().encode(JSON.stringify([bp,story])).length<1850000,"Story exceeds the editor sync limit");
  return {story,bp};
}
