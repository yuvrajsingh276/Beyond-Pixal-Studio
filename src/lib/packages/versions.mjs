import {groupDesigns} from "./gallery.mjs";
import {check,idPattern,normalize,stable,tasksFor} from "./core.mjs";
import {clean,types,ext,maxTotal,maxFile,assign} from "./archive.mjs";

export function library(rows,project){
  const catalog=new Map();
  for(const {doc} of rows.filter(r=>r.doc.project_id===project).sort((a,b)=>b.revision-a.revision)){
    for(const character of doc.characters){
      const key=character.character_id;
      const versions=catalog.get(key)||[];
      if(!versions.some(v=>v.character.version===character.version))versions.push({character,assets:doc.assets.filter(a=>a.target===key)});
      catalog.set(key,versions.sort((a,b)=>b.character.version-a.character.version));
    }
  }
  return catalog;
}
export function rename(doc,from,to){
  check(idPattern.test(to)&&!doc.characters.some(c=>c.character_id===to),"Choose a unique new character ID");
  const walk=v=>{
    if(!v||typeof v!=="object")return;
    for(const [k,val] of Object.entries(v)){
      if(val===from&&["character_id","target","character","id"].includes(k))v[k]=to;
      else if(Array.isArray(val)&&["characters","character_ids"].includes(k))v[k]=val.map(c=>c===from?to:c);
      else walk(val);
    }
  };
  walk(doc);
}
export function prepare(input,rows,choices={},available=[],owner="Advit",designs=null,standalone=false){
  const result=normalize(input),{doc,warnings}=result;
  const scoped=rows.filter(r=>r.doc.project_id===doc.project_id).sort((a,b)=>b.revision-a.revision);
  const prior=!standalone&&scoped.find(r=>r.doc.story_id===doc.story_id);
  const catalog=designs?groupDesigns(designs):library(scoped,doc.project_id);
  const issues=[],matches=[],duplicates=[],missing=[];
  const hashes=new Set(scoped.flatMap(r=>r.doc.assets.map(a=>a.sha256)));
  for(const v of designs||[])for(const a of v.refs)hashes.add(a.sha256);
  doc.assets=assign(doc);
  if(standalone)check(doc.characters.length===1&&doc.story_id===doc.characters[0].character_id&&doc.assets.every(a=>a.target===doc.story_id),"Select one character");
  for(const a of doc.assets)check(Object.hasOwn(types,ext(a.path)),"Only JPG, PNG and WebP references are supported");

  for(const c of doc.characters){
    const k=c.character_id,v=catalog.get(k),choice=Object.hasOwn(choices,k)?choices[k]:{};
    check(typeof c.name==="string"&&c.name.trim()&&c.name.length<=120,"Enter a character name (up to 120 characters)");
    c.name=c.name.trim();
    if(v?.[0].archived)issues.push("Restore "+c.name+" in Character Library first.");
    if(v){
      const pinned=v.find(x=>x.character.version===(choice.version||c.version))||v[0];
      matches.push({id:k,versions:v.map(x=>x.character),selected:pinned.character.version});
      if(choice.action==="separate"){
        check(!catalog.has(choice.id),"ID already in use");rename(doc,k,choice.id||"");c.version=1;
      }else if(choice.action==="update"||choice.action==="version"){
        check(choice.action!=="update"||!(v[0].character.locked||v[0].character.approved||v[0].character.production_status==="Approved"),"Design locked. Create a new version for "+k);
        const base=choice.action==="update"?v[0]:pinned;
        const incoming=doc.assets.filter(a=>a.target===k);
        if(!standalone)for(const a of base.assets)if(!incoming.some(b=>b.path===a.path))doc.assets.push(a);
        if(choice.action==="update")Object.assign(c,{...base.character,...c});
        c.version=v[0].character.version+1;
        c.applyAll=choice.action==="update";
        c.locked=!!choice.lock;c.approved=!!choice.lock;
        c.production_status=c.locked?"Approved":"Draft";
      }else{
        if(!choice.action&&c.version&&!v.some(x=>x.character.version===c.version))issues.push("Select a valid version for "+k);
        const changed=Object.keys(c).some(key=>stable(c[key])!==stable(pinned.character[key]))||
          doc.assets.some(a=>a.target===k&&!pinned.assets.some(b=>b.path===a.path&&b.sha256===a.sha256&&a.category===b.category));
        if(changed&&!choice.action)issues.push("Choose how to handle changed character "+k);
        if(changed)warnings.push(k+" will use the saved design. Choose New version to keep incoming changes.");
        const paths=new Set(doc.assets.filter(a=>a.target===k).map(a=>a.path));
        doc.assets=doc.assets.flatMap(a=>a.target!==k?[a]:pinned.assets.filter(b=>b.path===a.path))
          .concat(pinned.assets.filter(a=>!paths.has(a.path)));
        doc.characters[doc.characters.indexOf(c)]=pinned.character;
      }
    }else {c.version=1;delete c.applyAll}
    if(choice.lock&&(!v||choice.action==="separate")){c.locked=true;c.approved=true;c.production_status="Approved"}
  }
  const seen=new Set(),paths=new Set();
  const ids=new Set(doc.characters.map(c=>c.character_id));
  let bytes=0;
  for(const a of doc.assets){
    clean(a.path);const type=types[ext(a.path)];
    check(typeof type==="string"&&!["story.md","story.json","manifest.json"].includes(a.path.toLowerCase()),"Unsupported or reserved asset "+a.path);
    check(!paths.has(a.path.toLowerCase()),"Resolve duplicate path "+a.path);paths.add(a.path.toLowerCase());
    if((!a.target||!ids.has(a.target))&&a.sha256)issues.push("Choose a character for "+a.path);
    if(!a.sha256||(!hashes.has(a.sha256)&&!available.includes(a.sha256)))missing.push(a.path);
    else{
      check(/^[0-9a-f]{64}$/.test(a.sha256)&&Number.isInteger(a.size)&&a.size>0&&a.size<=maxFile,"Invalid asset metadata");
      a.type=type;bytes+=a.size;
      if(hashes.has(a.sha256)||seen.has(a.sha256))duplicates.push(a.path);
      seen.add(a.sha256);
    }
  }
  check(standalone||bytes<=maxTotal&&doc.assets.length<=250,"Asset budget exceeded");
  if(doc.deferReferences===true&&missing.length){
    doc.pending_references=doc.assets.filter(a=>missing.includes(a.path)).map(a=>({path:a.path,target:a.target}));
    doc.assets=doc.assets.filter(a=>!missing.includes(a.path));
    warnings.push("Add later: "+missing.join(", "));
  }
  if(!missing.length&&doc.pending_references)delete doc.pending_references;
  const tasks=tasksFor(doc,owner);
  check(new TextEncoder().encode(JSON.stringify(doc)).length<900000,"Structured story exceeds 900 KB");
  const differences=prior?[...new Set([...Object.keys(prior.doc),...Object.keys(doc)])].filter(k=>stable(prior.doc[k])!==stable(doc[k])):[];
  if(prior&&!differences.length)issues.push("This revision has already been imported.");
  if(missing.length&&doc.deferReferences!==true)issues.push("Attach missing files before saving.");
  return {...result,doc,prior,revision:standalone?(catalog.get(doc.story_id)?.[0]?.character.version||0)+1:(scoped[0]?.revision||0)+1,differences,issues,missing,matches,duplicates,tasks};
}
