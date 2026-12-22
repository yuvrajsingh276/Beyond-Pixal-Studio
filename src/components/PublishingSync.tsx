"use client";

import { useState } from "react";
import { useStudio } from "@/context/StudioContext";
import { applyStoryProgress } from "@/lib/storyProgress";
import type { Story } from "@/types/studio";
import { inputClass, secondaryBtnClass } from "@/components/ui/StudioUI";

function videoId(value:string) {
  const valid = /^[\w-]{11}$/;
  if(valid.test(value)) return value;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^(www|m|music)\./,"");
    const parts = url.pathname.split("/");
    const id = host==="youtu.be" ? parts[1] : host!=="youtube.com" ? "" :
      parts[1]==="watch" ? url.searchParams.get("v") : ["shorts","embed","live"].includes(parts[1]) ? parts[2] : "";
    return id && valid.test(id) ? id : "";
  } catch { return ""; }
}

export function PublishingSync({story,link,completed}:{story:Story;link?:string;completed:boolean}) {
  const {updateState,isAdmin,currentUser} = useStudio();
  const [value,setValue] = useState(story.youtubeCheck?.id || link || "");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const owner = story.createdBy;
  if((owner!=="Advit" && owner!=="Shuvashish") || (!isAdmin && owner!==currentUser)) return null;
  async function check() {
    const id = videoId(value.trim());
    if(!id) { setError("Enter a valid YouTube link or video ID."); return; }
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/youtube/videos?owner="+owner+"&video="+id,{cache:"no-store"});
      const data = await res.json();
      if(!res.ok || !data.ok) throw new Error(data.error || "Could not check this channel.");
      const video = data.videos?.[0];
      if(data.owner!==owner || video?.channelOwner!==owner || video?.id!==id ||
        !["public","private","unlisted"].includes(video.privacyStatus)) throw new Error("No matching video on this channel.");
      const now = new Date().toISOString();
      const result = {id,title:String(video.title),privacyStatus:String(video.privacyStatus),checkedAt:now};
      const publish = !completed && result.privacyStatus==="public" &&
        confirm("“"+result.title+"” is public on "+owner+". Mark this story published in Studio?");
      updateState(prev=>{
        if(!prev.stories.some(s=>s.id===story.id && s.createdBy===owner)) return prev;
        const next = publish ? applyStoryProgress(prev,story.id,6,isAdmin,currentUser,now) : prev;
        return {...next,stories:next.stories.map(s=>s.id===story.id?{...s,youtubeCheck:result}:s)};
      },{module:"Story Pipeline",action:publish?"Confirmed public YouTube video":"Checked YouTube visibility",target:story.id});
    } catch(err) { setError(err instanceof Error?err.message:"Unable to check YouTube."); }
    finally { setBusy(false); }
  }
  const last = story.youtubeCheck;
  return <section className="my-4 space-y-2 rounded-2xl border border-current/15 p-4 text-sm">
    <h3 className="font-semibold">YouTube publishing sync · {owner}</h3>
    <p>Check visibility and save the link in Studio. Only public videos can be confirmed here. YouTube stays unchanged.</p>
    <input aria-label="Video link to check" className={inputClass} value={value} disabled={busy} onChange={e=>{setValue(e.target.value);setError("");}} placeholder="YouTube URL or video ID"/>
    <button className={secondaryBtnClass} onClick={check} disabled={busy}>{busy?"Checking…":"Check YouTube status"}</button>
    {error && <p role="alert">{error}</p>}
    {last && <p role="status" className="break-words">Last check · <a className="underline" href={"https://youtu.be/"+last.id}>{last.title}</a> · {last.privacyStatus} · {new Date(last.checkedAt).toLocaleString()}
      {completed && last.privacyStatus!=="public" && " · Studio is marked published. Review visibility."}</p>}
  </section>;
}
