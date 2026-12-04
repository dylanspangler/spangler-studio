"use client";

import { useEffect, useState } from "react";

type Thread = {id:string;name:string;added:string;recent:string;wedding:string|null;inbound:string|null;seen:string|null};
const modes=["All","Recent","Unread","Wedding date","ABC"] as const;
type Mode=typeof modes[number];
const seenKey = "studio-thread-seen";

async function threadAction(body: Record<string, unknown>) {
  const response = await fetch("/api/admin/action", {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Could not update conversation status.");
}

export function ThreadList({items,active,opened,preview}:{items:Thread[];active:string;opened:string|null;preview:boolean}){
  const [mode,setMode]=useState<Mode>("All");
  const [seen,setSeen]=useState<Record<string,string>>({});
  const [selecting,setSelecting]=useState(false);
  const [selected,setSelected]=useState<string[]>([]);
  const [pending,setPending]=useState(false);
  const [message,setMessage]=useState("");

  useEffect(()=>{
    const previous=sessionStorage.getItem("studio-thread-mode") as Mode;
    if(modes.includes(previous))setMode(previous);
    if (preview) setSeen(JSON.parse(sessionStorage.getItem(seenKey) || "{}"));
  },[preview]);

  useEffect(()=>{
    if(!active)return;
    if(preview){
      const stored = JSON.parse(sessionStorage.getItem(seenKey) || "{}");
      const updated = {...stored, [active]:opened ?? ""};
      sessionStorage.setItem(seenKey, JSON.stringify(updated));
      setSeen(updated);
    } else {
      let current = true;
      void threadAction({action:"read-thread",id:active,at:opened ?? ""}).then(()=>{
        if (current) setSeen(v=>({...v,[active]:opened ?? ""}));
      }).catch(()=>{});
      return () => { current = false; };
    }
  },[active,opened,preview]);

  async function markUnread() {
    if (!selected.length || pending) return;
    setPending(true);
    setMessage("");
    try {
      if (!preview) await threadAction({action:"mark-threads-unread", ids:selected});
      const flags = Object.fromEntries(selected.map(id => [id,"unread"]));
      if (preview) {
        const persisted = JSON.parse(sessionStorage.getItem(seenKey) || "{}");
        sessionStorage.setItem(seenKey, JSON.stringify({...persisted,...flags}));
      }
      setSeen(current => ({...current,...flags}));
      setMessage(`Marked ${selected.length} ${selected.length===1?"conversation":"conversations"} unread.`);
      setSelecting(false);
      setSelected([]);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setPending(false);
    }
  }

  const unread=(t:Thread)=>{
    const marker = seen[t.id] ?? t.seen ?? "";
    return marker==="unread" || Boolean(t.inbound && t.inbound>marker);
  };
  const shown=items.filter(t=>mode!=="Unread"||unread(t)).sort((a,b)=>{
    if(mode==="Wedding date")return (a.wedding||"9999").localeCompare(b.wedding||"9999") || a.name.localeCompare(b.name);
    if(mode==="ABC")return a.name.localeCompare(b.name);
    return (mode==="All"?b.added.localeCompare(a.added):b.recent.localeCompare(a.recent));
  });

  function toggle(id: string) {
    setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current,id]);
  }

  return <aside className="thread-index">
    <label>Conversations <select value={mode} onChange={e=>{const next=e.target.value as Mode;setMode(next);sessionStorage.setItem("studio-thread-mode",next);}}>{modes.map(m=><option key={m}>{m}</option>)}</select></label>
    <div className="flex flex-wrap gap-1 border-b px-2 py-2 text-xs">
      <button type="button" className="rounded-md border px-2 py-1.5 hover:bg-sky-50" aria-expanded={selecting} disabled={pending} onClick={()=>{
        setSelecting(!selecting);
        setSelected([]);
        setMessage("");
      }}>{selecting?"Cancel":"Select clients"}</button>
      {selecting && <button type="button" className="rounded-md bg-primary px-2 py-1.5 text-primary-foreground disabled:opacity-50" disabled={pending || !selected.length} onClick={()=>void markUnread()}>
        Mark selected unread{selected.length ? ` (${selected.length})` : ""}
      </button>}
    </div>
    {message && <p role="status" className="px-2 py-1.5 text-xs">{message}</p>}
    <ul className="thread-names">{shown.map(t=>{
      const name = <><strong className="min-w-0 truncate">{t.name}</strong>{unread(t) && <span className="thread-unread-dot"><span className="sr-only">Unread</span></span>}</>;
      return <li key={t.id}>{selecting ? (
        <label className="thread-select-row">
          <input type="checkbox" checked={selected.includes(t.id)} disabled={pending} onChange={()=>toggle(t.id)} />
          {name}
        </label>
      ) : <a href={"/admin/conversations?c="+encodeURIComponent(t.id)} aria-current={t.id===active?"page":undefined}>{name}</a>}</li>;
    })}</ul>
    {!shown.length && <p className="p-2 text-sm">{mode==="Unread"?"No unread conversations.":"No conversations."}</p>}
  </aside>;
}
