export const owners=["Shuvashish","Advit"];
export const defaultQuota=1000000000;
export function groupDesigns(designs){
  const map=new Map();
  for(const {design,refs,archived} of designs){
    const key=design.character_id;
    if(!map.has(key))map.set(key,[]);
    map.get(key).push({character:design,assets:refs,archived});
  }
  for(const versions of map.values())versions.sort((a,b)=>b.character.version-a.character.version);
  return map;
}
export function resolveDesign(versions,version){
  if(!versions?.length)return null;
  return versions.find(v=>v.character.version===version||v.character.applyAll&&v.character.version>version)||versions[0];
}
export function cover(v){
  return v?.assets.find(a=>a.sha256===v.character.cover)||v?.assets[0];
}
export function usage(blueprints,id){
  return blueprints.filter(b=>b.cast?.some(c=>c.id===id)||b.parts?.some(p=>p.scenes?.some(s=>s.characterIds?.includes(id))));
}
export function asStory(character,assets){
  return {schema_version:"1.0",project_id:"CastLibrary",story_id:character.character_id,title:character.name,characters:[character],assets,scenes:[],duration_seconds:0};
}
export const threshold=pct=>pct>=100?100:pct>=90?90:pct>=80?80:0;
export function stats(channels,quota=defaultQuota){
  const images=[],counts=[];
  for(const {owner,designs,stories,files} of channels){
    const catalog=groupDesigns(designs),active=new Set(),names=new Map();
    for(const [id,versions] of catalog){
      const latest=versions[0];
      for(const v of versions)for(const a of v.assets)names.set(a.sha256,latest.character.name);
      for(const b of usage(stories,id)){
        const v=resolveDesign(versions,b.cast?.find(c=>c.id===id)?.version);
        for(const a of v.assets)active.add(a.sha256);
      }
    }
    const bytes=files.reduce((sum,a)=>sum+a.size,0);
    counts.push({owner,bytes,characters:catalog.size,images:files.length});
    for(const a of files)images.push({...a,owner,name:names.get(a.sha256)||"Other reference",used:active.has(a.sha256)});
  }
  const used=counts.reduce((n,c)=>n+c.bytes,0),pct=100*used/quota;
  return {counts,images:images.sort((a,b)=>b.size-a.size),used,quota,pct,alert:threshold(pct)};
}
