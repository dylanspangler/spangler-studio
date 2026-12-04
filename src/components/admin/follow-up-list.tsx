"use client";
import { useEffect, useState } from "react";
import type { FollowUp } from "@/lib/follow-up-queue";
export function FollowUpList({rows,now,preview}: {rows: FollowUp[]; now: string; preview: boolean}) {
  const [done,setDone] = useState<string[]>([]);
  const [busy,setBusy] = useState<string[]>([]);
  const [error,setError] = useState("");
  const [expanded,setExpanded] = useState(false);
  const [samples,setSamples] = useState<FollowUp[]>([]);
  useEffect(()=>{
    if (!preview) return;
    setDone(JSON.parse(sessionStorage.getItem("studio-completed") || "[]"));
    setSamples(JSON.parse(sessionStorage.getItem("studio-samples") || "[]"));
  },[preview]);
  const remaining = [...samples,...rows].sort((a,b)=>a.due.localeCompare(b.due)).filter(r=>!done.includes(r.id));
  async function complete(id: string) {
    setBusy(v=>[...v,id]); setError("");
    try {
      const res=await fetch("/api/admin/action",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"finish-followup",id})});
      if(!res.ok) throw Error("Could not complete this reminder. Try again.");
      setDone(v=>[...v,id]);
    } catch (err) {setError(err instanceof Error?err.message:"Try again.");}
    finally {setBusy(v=>v.filter(x=>x!==id));}
  }
  return <section id="follow-ups" className="studio-panel"><h2>Follow-up queue</h2><p className="studio-hint">Open client follow-ups, earliest due first.</p>
    {!remaining.length && <p className="py-3 text-sm">You’re caught up.</p>}
    {(expanded?remaining:remaining.slice(0,4)).map(row=>{
      const date=new Date(row.due.replace(" ","T")+"Z");
      const late=date.getTime()<Date.parse(now);
      return <div className="queue-row" key={row.id}><div><small className={late?"late":"scheduled"}>{late?"Past due":"Scheduled"} · {date.toLocaleDateString("en-US",{timeZone:"America/New_York",month:"short",day:"numeric"})}</small>
        <a href={row.path}>{row.action}</a><span>{row.title}</span></div><button disabled={busy.includes(row.id)} onClick={()=>complete(row.id)} aria-label={"Mark done: "+row.action+" for "+row.title}>Done</button></div>;
    })}
    {remaining.length>4 && <button className="underline" onClick={()=>setExpanded(!expanded)}>{expanded?"Show fewer":"Show all ("+remaining.length+")"}</button>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
