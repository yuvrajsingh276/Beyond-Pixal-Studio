"use client";
import {useEffect,useRef,useState} from "react";
import {Modal,secondaryBtnClass as btn} from "@/components/ui/StudioUI";
import {ext} from "@/lib/packages/archive.mjs";
export function download(name,data,type="application/octet-stream"){
  const url=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement("a");a.href=url;a.download=name.split("/").pop();a.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function Model({bytes}){
  const root=useRef(null),[error,setError]=useState("");
  useEffect(()=>{
    let stopped=false,dispose;
    async function render(){
      const [T,{GLTFLoader},{OrbitControls}]=await Promise.all([import("three"),import("three/examples/jsm/loaders/GLTFLoader.js"),import("three/examples/jsm/controls/OrbitControls.js")]);
      if(stopped)return;
      const manager=new T.LoadingManager();
      manager.setURLModifier(url=>{if(!/^data:(image\/(png|jpeg|webp)|application\/(octet-stream|gltf-buffer));base64,|^blob:/.test(url))throw Error("Embedded files only");return url});
      const {scene:model}=await new GLTFLoader(manager).parseAsync(bytes.slice().buffer,"");
      if(stopped)return;
      const el=root.current,renderer=new T.WebGLRenderer({antialias:true,alpha:true});
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,0.01,100);
      const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()).length()||1;
      const group=new T.Group();group.add(model);group.scale.setScalar(2/size);group.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-2/size);
      const light=new T.DirectionalLight(0xffffff,3);light.position.set(4,6,3);
      scene.add(group,new T.HemisphereLight(0xffffff,0x99aacc,2),light);camera.position.set(0,0.4,3.4);
      const controls=new OrbitControls(camera,renderer.domElement);
      el.appendChild(renderer.domElement);
      const draw=()=>renderer.render(scene,camera);
      controls.addEventListener("change",draw);
      const resize=new ResizeObserver(()=>{const w=el.clientWidth,h=el.clientHeight||1;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();draw()});
      resize.observe(el);
      dispose=()=>{resize.disconnect();controls.dispose();model.traverse(v=>{v.geometry?.dispose();for(const m of [v.material||[]].flat()){for(const t of Object.values(m))if(t?.isTexture)t.dispose();m.dispose()}});renderer.dispose();renderer.domElement.remove()};
    }
    render().catch(()=>{if(!stopped)setError("Preview needs WebGL and a self-contained GLB or GLTF. Download to open externally.")});
    return ()=>{stopped=true;dispose?.()};
  },[bytes]);
  return error?<p>{error}</p>:<div className="h-[48vh] overflow-hidden" ref={root}/>;
}
export function Thumb({asset,get,show}){
  const [url,setUrl]=useState("");
  useEffect(()=>{
    let src,dead=false;
    if(asset?.type?.startsWith("image/"))get(asset).then(b=>{if(!dead&&b){src=URL.createObjectURL(new Blob([b],{type:asset.type}));setUrl(src)}}).catch(()=>{});
    return ()=>{dead=true;if(src)URL.revokeObjectURL(src)};
  },[asset,get]);
  if(!asset)return null;
  return <button type="button" onClick={()=>show(asset)} aria-label={"Preview "+asset.path} className="block w-full rounded-xl bg-slate-500/10 bg-contain bg-center bg-no-repeat aspect-video" style={{backgroundImage:url?"url("+url+")":undefined}}>{!url&&ext(asset.path).toUpperCase()}</button>;
}
export function Viewer({file,onClose}){
  const [zoom,setZoom]=useState(1),root=useRef(null);
  const {a,b,url}=file;
  return <Modal open title={a.path.split("/").pop()} onClose={onClose} maxWidth="max-w-4xl">
    <div className="space-y-3" ref={root}>
      {url?<div className="max-h-[58vh] overflow-auto"><div role="img" aria-label={a.path} style={{width:100*zoom+"%",height:48*zoom+"vh",background:"center / contain no-repeat url("+url+")"}}/></div>:["glb","gltf"].includes(ext(a.path))?<Model bytes={b}/>:<p>Open the downloaded file in its native application.</p>}
      <p>{a.category} · {ext(a.path).toUpperCase()} · {Math.ceil(a.size/1024)} KB</p>
      <div className="flex flex-wrap gap-2">{url&&<input aria-label="Zoom" type="range" min="1" max="5" step=".25" value={zoom} onChange={e=>setZoom(+e.target.value)}/>}
        <button className={btn} onClick={()=>root.current.requestFullscreen?.().catch(()=>{})}>Fullscreen</button>
        <button className={btn} onClick={()=>download(a.path,b,a.type)}>Download</button>
        <button className={btn} onClick={onClose}>Close</button>
      </div>
    </div>
  </Modal>;
}
