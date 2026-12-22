import {parseDocument,stringify} from "yaml";

export const modes=["Full Blender 3D Animation","AI-Assisted Production","Generative AI Video","Hybrid Production","Motion Graphics"];
export const categories=["Main character reference","Character model sheet","Front view","Side view","Back view","Top view","Expression sheet","Turnaround sheet","Material reference","Rigging reference","Costume and accessories","3D model","Additional references","Storyboard","Environment","Prop","Audio","Document","Thumbnail"];
export const stages=["Modeling","Texturing","Rigging","Layout","Animation","Lighting","Rendering","Compositing","Sound Design","Editing","Quality Check","Publishing"];
export const idPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export function check(condition,message){if(!condition) throw Error(message)}
export function stable(value){
  if(Array.isArray(value))return "["+value.map(stable).join(",")+"]";
  if(value && typeof value==="object")return "{"+Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>JSON.stringify(k)+":"+stable(value[k])).join(",")+"}";
  return JSON.stringify(value);
}
export function text(v){return typeof v==="string"?v:v==null?"":JSON.stringify(v)}
export function safe(value,depth=0){
  check(depth<32,"Nesting exceeds 32 levels");
  if(value && typeof value==="object") for(const [key,v] of Object.entries(value)){
    check(!["__proto__","prototype","constructor"].includes(key),"Unsupported key "+key);
    safe(v,depth+1);
  }
  if(typeof value==="number")check(Number.isFinite(value),"Invalid number");
  return value;
}
export function yaml(source){
  const doc=parseDocument(source,{schema:"core",uniqueKeys:true});
  check(!doc.errors.length&&!doc.warnings.length,doc.errors[0]?.message||doc.warnings[0]?.message);
  return safe(doc.toJS({maxAliasCount:0}));
}
const names={story_overview:"overview",scene_breakdown:"scenes",shot_list:"shots",production_tasks:"tasks",youtube_metadata:"youtube",reference_assets:"assets"};
const sections=["overview","synopsis","creative_direction","characters","environments","props","scenes","shots","camera_direction","animation_direction","lighting","materials","sound_design","music","editing","tasks","youtube","assets","notes","script"];
export function parseStory(source){
  check(typeof source==="string"&&source.length<900000,"Story must be under 900 KB");
  source=source.replace(/^\uFEFF/,"").trim().replace(/\r\n?/g,"\n");
  if(source.startsWith("{"))return safe(JSON.parse(source));
  const front=source.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  check(front,"Add YAML frontmatter between --- lines, or use the legacy Markdown importer.");
  const doc=yaml(front[1]);
  check(doc&&typeof doc==="object"&&!Array.isArray(doc),"Expected metadata fields");
  let heading="Additional Notes", lines=[],block=null;
  function add(value){
    const label=heading.toLowerCase().trim().replace(/[^a-z0-9]+/g,"_");
    const key=names[label]||label;
    const extra=v=>{(doc.additional_notes??=[]).push({heading,value:v})};
    if(!sections.includes(key)){extra(value);return}
    if(value && typeof value==="object" && !Array.isArray(value) && (key in value||label in value)){
      const obj={...value};const field=key in obj?key:label;
      value=obj[field];delete obj[field];if(Object.keys(obj).length)extra(obj);
    }
    if(["characters","scenes","shots","tasks","assets","environments","props"].includes(key)){
      if(typeof value==="string" && key!=="tasks"){extra(value);return}
      doc[key]=[...(doc[key]||[]),...[value].flat()];
    }else if(key==="youtube"&&typeof value==="string")extra(value);
    else if(doc[key]===undefined)doc[key]=value;
    else if(typeof value==="string"&&typeof doc[key]==="string")doc[key]+="\n"+value;
    else extra(value);
  }
  function flush(){const body=lines.join("\n").trim();lines=[];if(body)add(block?yaml(body):body)}
  for(const line of source.slice(front[0].length).split("\n")){
    if(block){if(line.trim()==="\x60\x60\x60"){flush();block=null}else lines.push(line);continue}
    if(/^\x60{3}(yaml|yml|json)\s*$/i.test(line.trim())){flush();block=true;continue}
    const match=line.match(/^#{1,6}\s+(.+)$/);
    if(match){flush();heading=match[1]}else lines.push(line);
  }
  check(!block,"Unclosed YAML fence in "+heading);flush();
  return safe(doc);
}
export function markdown(doc){
  const meta={...doc};let body="";
  for(const key of sections){
    if(meta[key]===undefined)continue;
    const label=Object.keys(names).find(k=>names[k]===key)||key;
    body+="\n# "+label.split("_").map(w=>w[0].toUpperCase()+w.slice(1)).join(" ")+"\n\x60\x60\x60yaml\n"+stringify({[key]:meta[key]},{lineWidth:0})+"\x60\x60\x60\n";delete meta[key];
  }
  return "---\n"+stringify(meta,{lineWidth:0})+"---\n"+body;
}
function seconds(t){
  if(typeof t==="string"&&t.includes(":"))return t.split(":").reduce((a,b)=>a*60+Number(b),0);
  return Number(t);
}
function id(row,kind){
  const v=row[kind+"_id"]??row.id;
  check(typeof v==="string"&&idPattern.test(v),"Invalid or missing "+kind+" ID");
  row[kind+"_id"]=v;return v;
}
function timing(row,start,fps,key){
  const a=seconds(row.start_seconds??row.start_time??row.start??start);
  const duration=row.duration_seconds??row.duration;
  const b=seconds(row.end_seconds??row.end_time??row.end??(a+seconds(duration)));
  const first=Math.round(a*fps),last=Math.round(b*fps);
  check(Number.isFinite(a+b)&&a>=0&&last>first&&first===Math.round(start*fps),key+" has a gap, overlap or invalid timing");
  check(duration==null||Math.round((a+seconds(duration))*fps)===last,key+" duration does not match its end");
  check((row.start_frame==null||row.start_frame===first+1)&&(row.end_frame==null||row.end_frame===last),key+" frame range does not match timing");
  Object.assign(row,{start_seconds:a,end_seconds:b,duration_seconds:+(b-a).toFixed(6),start_frame:first+1,end_frame:last});
  return b;
}
export const isOT=d=>d.project_id==="OT"||/^oops tomorrow!?$/i.test(d.series||"");
export function normalize(input){
  const doc=safe(structuredClone(input)), warnings=[];
  check(String(doc.schema_version)==="1.0"||doc.schema_version===1,"Expected schema_version 1.0");
  doc.schema_version="1.0";
  for(const k of ["project_id","story_id"])check(typeof doc[k]==="string"&&idPattern.test(doc[k]),"Invalid "+k);
  check(typeof doc.title==="string"&&doc.title.trim()&&doc.title.length<=500,"Add a title (1–500 characters)");
  for(const k of ["characters","scenes","shots","tasks","assets","environments","props"]){
    doc[k]??=[];check(Array.isArray(doc[k]),"Expected a list for "+k);
  }
  const fps=doc.fps=Number(doc.fps??24);
  check(fps>0&&fps<=240,"FPS must be between 0 and 240");
  const characters=new Set(), scenes=new Map(), shots=new Set();
  for(const c of doc.characters){
    const k=id(c,"character");check(!characters.has(k),"Duplicate character "+k);characters.add(k);
    c.name??=k;
    if(c.version!=null)check(Number.isSafeInteger(c.version)&&c.version>0,"Invalid character version");
  }
  for(const s of doc.scenes){
    const k=id(s,"scene");check(!scenes.has(k),"Duplicate scene "+k);scenes.set(k,s);s.shots??=[];
    check(Array.isArray(s.shots),"Expected shots list for "+k);
  }
  for(const shot of doc.shots){check(scenes.has(shot.scene_id),"Unknown scene "+shot.scene_id);scenes.get(shot.scene_id).shots.push(shot)}
  delete doc.shots;
  let cursor=0;
  function links(row){
    const refs=row.character_ids??row.characters??[];
    for(const r of [refs].flat())check(characters.has(typeof r==="string"?r:r.character_id),"Unknown character "+text(r));
    for(const [key,list,field] of [["environment_id",doc.environments,"environment_id"],["prop_ids",doc.props,"prop_id"]]){
      for(const v of [row[key]??[]].flat())check(list.some(x=>(x[field]??x.id)===v),"Unknown "+field+" "+v);
    }
  }
  for(const [k,s] of scenes){
    links(s);
    let shotCursor=seconds(s.start_seconds??s.start_time??s.start??cursor);
    for(const q of s.shots){
      const key=id(q,"shot");check(!shots.has(key),"Duplicate shot "+key);shots.add(key);
      check(!q.scene_id||q.scene_id===k,"Wrong parent for "+key);q.scene_id=k;links(q);
      shotCursor=timing(q,shotCursor,fps,key);
    }
    if(s.shots.length&&s.duration_seconds==null&&s.duration==null&&s.end_seconds==null&&s.end_time==null&&s.end==null)s.end_seconds=shotCursor;
    cursor=timing(s,cursor,fps,k);
    check(!s.shots.length||Math.round(shotCursor*fps)===s.end_frame,"Shot durations do not fill "+k);
  }
  doc.duration_seconds=Number(doc.duration_seconds??cursor);
  check(Number.isFinite(doc.duration_seconds)&&doc.duration_seconds>=0&&doc.duration_seconds<=86400,"Invalid duration");
  if(scenes.size)check(Math.round(doc.duration_seconds*fps)===Math.round(cursor*fps),"Scene durations total "+cursor+"s. Correct duration_seconds or the timeline.");
  else warnings.push("No scenes supplied. You can add them in the editor.");
  doc.mode??=modes.includes(doc.production_type)?doc.production_type:doc.production_type==="3D Animation"||isOT(doc)?modes[0]:doc.production_type==="AI Video"?modes[2]:modes[3];
  check(modes.includes(doc.mode),"Select a production mode");
  if(isOT(doc)){
    doc.software??=["Blender","After Effects"];
    doc.workflow??={modeling:"Blender",animation:"Blender",compositing:"After Effects",editing:"After Effects",ai:["Story development","Concept references"],audio:"Original or licensed"};
    if(doc.enable_video_ai!==true)check(doc.mode!==modes[2],"Explicitly enable generative video first");
  }
  if(doc.upload_date)check(/^\d{4}-\d\d-\d\d$/.test(doc.upload_date)&&new Date(doc.upload_date).toISOString().startsWith(doc.upload_date),"Invalid upload date");
  if(!doc.upload_date)warnings.push("No release scheduled. Set an upload date to add this episode to Calendar.");
  return {doc,warnings,shots:shots.size,frames:Math.round(doc.duration_seconds*fps)};
}
export function tasksFor(d,owner,prior=[]){
  const automatic=d.mode===modes[2]?["Layout","AI video generation","Editing","Sound Design","Quality Check","Publishing"]:d.mode===modes[4]?stages.slice(3).filter(t=>t!=="Lighting"):d.mode===modes[1]?["AI concept references",...stages]:stages;
  const list=(d.tasks.length?d.tasks:automatic).map(task=>["episode",task]);
  for(const scene of d.scenes)for(const row of [scene,...scene.shots])for(const task of row.tasks||row.production_tasks||[])list.push([row.shot_id||scene.scene_id,task]);
  const seen=new Set(), tasks=[];
  for(const [scope,t] of list){
    const name=typeof t==="string"?t:t.title||t.name||t.category;
    check(typeof name==="string"&&name.trim(),"Task title is missing");
    if(isOT(d)&&d.enable_video_ai!==true&&/(ai.*video|video.*ai|generative video|text.to.video|image.to.video)/i.test(name+" "+text(t.category)))continue;
    const title=(scope==="episode"?"":scope+" · ")+name;
    const key=scope+":"+(t.task_id||t.id||name);
    check(!seen.has(key)&&key.length<=128&&title.length<=120,"Duplicate or oversized task "+title);seen.add(key);
    const dueDate=t.due_date||d.upload_date||new Date().toISOString().slice(0,10);
    check(/^\d{4}-\d\d-\d\d$/.test(dueDate)&&new Date(dueDate).toISOString().startsWith(dueDate),"Invalid task date");
    const previous=prior.find(p=>p.id===key);
    tasks.push(previous?{...previous,title}:{id:key,title,assignee:t.assignee==="Yuvraj"?"Yuvraj":owner,dueDate,completed:false});
  }
  tasks.push(...prior.filter(t=>!seen.has(t.id)));
  check(tasks.length<=50,"Workspace supports 50 tasks per story. Group smaller tasks before import.");
  return tasks;
}
