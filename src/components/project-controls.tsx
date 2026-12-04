"use client";
import { useState,useEffect } from "react";
import {buildSlots} from "@/lib/booking";
import { useRouter } from "next/navigation";
type Call={id:string;starts_at:string;ends_at:string};
export function ProjectControls({token,calls,packages,preferred,preview}:{preview:boolean;token:string;calls:Call[];packages:{id:string;name:string}[];preferred:string|null}){
 const router=useRouter();
 const [displayCalls,setDisplayCalls]=useState(calls);
 const demoKey="project-demo:"+token;
 useEffect(()=>{
  if(preview){const state=JSON.parse(sessionStorage.getItem(demoKey)||"null");if(state){setDisplayCalls(state.calls);setItem(state.item||"");return;}}
  setDisplayCalls(calls);setItem(preferred||"");
 },[calls,demoKey,preview,preferred]);
 const [message,setMessage]=useState("");const [edit,setEdit]=useState("");const [slots,setSlots]=useState<{start:string;label:string}[]>([]);
 const [choice,setChoice]=useState("");const [item,setItem]=useState(preferred||"");const [busy,setBusy]=useState(false);
 async function save(data: Record<string,string>){
  setBusy(true);setMessage("");
  try{
   if(preview){
    let next=displayCalls;
    if(data.action==="cancel")next=displayCalls.filter(c=>c.id!==data.id);
    if(data.action==="move")next=displayCalls.map(c=>c.id!==data.id?c:{...c,starts_at:data.start,ends_at:new Date(Date.parse(data.start)+Date.parse(c.ends_at)-Date.parse(c.starts_at)).toISOString()});
    sessionStorage.setItem(demoKey,JSON.stringify({calls:next,item}));
    setDisplayCalls(next);setMessage("Saved in this preview tab.");setEdit("");return;
   }
   const r=await fetch("/api/project",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,...data})});const json=await r.json();if(!r.ok)throw Error(json.error || "Could not save.");setMessage("Saved.");setEdit("");router.refresh();}
  catch(e){setMessage(e instanceof Error?e.message:"Please retry.");}finally{setBusy(false);}
 }
 async function times(call:Call){
  setEdit(call.id);setSlots([]);setChoice("");setMessage("");
  try{
   if(preview){setSlots(buildSlots(new Date(),[],{slotMinutes:(Date.parse(call.ends_at)-Date.parse(call.starts_at))/60000}, displayCalls.filter(c=>c.id!==call.id).map(c=>({start:c.starts_at,end:c.ends_at}))));return;}
   const r=await fetch("/api/project",{method:"POST",body:JSON.stringify({action:"times",token,id:call.id,original:call.starts_at})});
   if(!r.ok)throw Error();setSlots((await r.json()).slots);
  }
  catch{setMessage("Availability is temporarily unavailable.");}
 }
 return <><section className="studio-panel"><h2>Consultation</h2>{displayCalls.length===0 && <p>No upcoming call.</p>}{displayCalls.map(c=><div className="my-3 space-y-2" key={c.id}><strong>{new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",dateStyle:"full",timeStyle:"short"}).format(new Date(c.starts_at))} Eastern</strong>
 <div className="flex flex-wrap gap-4"><button className="underline" onClick={()=>times(c)}>Reschedule</button><button className="underline" onClick={()=>setEdit("cancel-"+c.id)}>Cancel call</button></div>
 {edit==="cancel-"+c.id && <div>Release this time? <button disabled={busy} className="underline" onClick={()=>save({action:"cancel",id:c.id,original:c.starts_at})}>Yes, cancel call</button> · <button onClick={()=>setEdit("")}>Keep call</button></div>}
 {edit===c.id && <div><select aria-label="New time" value={choice} onChange={e=>setChoice(e.target.value)}><option value="">Choose another time</option>{slots.map(s=><option key={s.start} value={s.start}>{s.label} Eastern</option>)}</select> <button disabled={!choice||busy} className="underline" onClick={()=>save({action:"move",id:c.id,original:c.starts_at,start:choice})}>Confirm change</button></div>}</div>)}</section>
 {packages.length>0 && <section className="studio-panel"><h2>Package preference</h2><p className="studio-hint">Choose the package you want Dylan to quote.</p><select aria-label="Preferred package" value={item} onChange={e=>setItem(e.target.value)}><option value="">Choose a package</option>{packages.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select> <button disabled={busy||!item} className="underline" onClick={()=>save({action:"package",item})}>Save preference</button></section>}
 {message && <p role="status">{message}</p>}</>;
}
