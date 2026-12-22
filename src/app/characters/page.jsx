"use client";
import {CastProvider,LibraryGrid} from "@/components/cast/Gallery";
import {PageHeader} from "@/components/ui/StudioUI";
import {useStudio} from "@/context/StudioContext";
import {owners} from "@/lib/packages/gallery.mjs";
export default function Page(){
  const {isAdmin,currentUser,adminViewFilter,hydrated}=useStudio();
  const owner=isAdmin?adminViewFilter:currentUser;
  if(!hydrated)return <p>Loading…</p>;
  return <div className="space-y-4"><PageHeader title="Character Library" subtitle={owners.includes(owner)?owner+" · Tap an image to zoom or a name to manage references.":"Choose one channel in the workspace menu."}/>
    {owners.includes(owner)&&<CastProvider key={owner} owner={owner}><LibraryGrid/></CastProvider>}
  </div>;
}
