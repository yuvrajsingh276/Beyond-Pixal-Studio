"use client";
import {useState} from "react";
import {useRouter,usePathname} from "next/navigation";
import Link from "next/link";
import {Plus,FileText,FileArchive,PenLine} from "lucide-react";
import {Modal,primaryBtnClass,secondaryBtnClass} from "@/components/ui/StudioUI";
export function NewStory({manual,closeMenu,className=primaryBtnClass}:{manual?:()=>void;closeMenu?:()=>void;className?:string}){
  const router=useRouter(),path=usePathname();
  const [open,setOpen]=useState(false);
  const close=()=>{setOpen(false);closeMenu?.()};
  return <>
    <button type="button" className={className} onClick={()=>setOpen(true)}><Plus size={17}/>New Story</button>
    <Modal title="New Story" open={open} onClose={close}>
      <div className="grid gap-3">
        <button type="button" className={primaryBtnClass} onClick={()=>{close();if(manual)manual();else if(path==="/stories")window.dispatchEvent(new Event("studio-create-story"));else router.push("/stories?create=1")}}><PenLine size={18}/>Create manually</button>
        <Link className={secondaryBtnClass} onClick={close} href="/import-story?format=md"><FileText size={18}/>Import Markdown</Link>
        <Link className={secondaryBtnClass} onClick={close} href="/import-story?format=zip"><FileArchive size={18}/>Import ZIP</Link>
      </div>
    </Modal>
  </>;
}
