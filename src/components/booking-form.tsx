"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarCheck, Clock3 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { buildSlots, validCallPhone, BOOKING_TZ, type Slot } from "@/lib/booking";
import { callCalendar } from "@/lib/ical";
import { AnimatedCheck } from "./success-moment";

type Availability = {days:Record<string,Slot[]>;timezone:string;minutes:number;notice:string};
type Confirmation = {appointmentId:string;start:string;end:string};
function sampleAvailability(): Availability {
  const days: Record<string,Slot[]> = {};
  const booked = JSON.parse(sessionStorage.getItem("studio-call-times") || "[]") as string[];
  for(const slot of buildSlots(new Date(),booked)) {
    const key=new Intl.DateTimeFormat("en-CA",{timeZone:BOOKING_TZ,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(slot.start));
    (days[key] ||= []).push(slot);
  }
  return {days,timezone:BOOKING_TZ,minutes:30,notice:"Demo availability · 30-minute calls · Eastern time. Bookings stay in this tab."};
}

export function BookingForm({ preview }: { preview: boolean }) {
  const lead=useSearchParams().get("lead") || "";
  const [contact, setContact] = useState({fullName:"",email:"",phone:""});
  const [step, setStep] = useState<"details"|"time">("details");
  const [schedule,setSchedule]=useState<Availability|null>(null);
  const [day,setDay]=useState("");
  const [start,setStart]=useState("");
  const [error,setError]=useState("");
  const [done,setDone]=useState<Confirmation|null>(null);
  const [pending,setPending]=useState(false);
  const [zone,setZone]=useState("");
  const load=useCallback(async()=>{
    let data:Availability;
    if(preview) data=sampleAvailability();
    else {
      const response=await fetch("/api/availability",{cache:"no-store"});
      if(!response.ok) throw Error("Availability could not be checked. Please retry.");
      data=await response.json();
    }
    setSchedule(data);
    setDay(Object.keys(data.days)[0] || "");
    setStart("");
    setZone(data.timezone);
  },[preview]);
  useEffect(()=>{if(step==="time") load().catch(e=>setError(e.message));},[load,step]);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(pending || !start || !schedule)return;
    setPending(true);setError("");
    try {
      if(preview){
        const times:string[]=JSON.parse(sessionStorage.getItem("studio-call-times") || "[]");
        if(times.includes(start))throw Error("That time is taken. Pick another.");
        sessionStorage.setItem("studio-call-times",JSON.stringify([...times,start]));
        setDone({appointmentId:crypto.randomUUID(),start,end:new Date(Date.parse(start)+schedule.minutes*60000).toISOString()});
      }else{
        const r=await fetch("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...contact,lead,start})});
        const data=await r.json();
        if(!r.ok){await load();throw Error(data.error || "Please select another time.");}
        setDone(data);
      }
    }catch(e){setError(e instanceof Error?e.message:"Booking failed. Please retry.");}
    finally{setPending(false);}
  }
  const keys=Object.keys(schedule?.days || {});
  function format(iso:string,full=false){
    return new Intl.DateTimeFormat("en-US",{timeZone:zone||BOOKING_TZ,...(full?{weekday:"long",month:"long",day:"numeric"} as const:{}),hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(new Date(iso));
  }
  if(done){
    const ics=callCalendar([{id:done.appointmentId,start:done.start,end:done.end,title:"Consultation with Dylan · Spangler Studio"}]);
    const firstName = contact.fullName.trim().split(/\s+/)[0];
    return <section className="brief-form !gap-5 text-center" role="status">
      <AnimatedCheck />
      <div className="success-rise" style={{animationDelay:"0.55s"}}>
        <h2 className="!text-3xl">{preview ? "Your sample call is booked!" : firstName ? `Thanks, ${firstName}! Your call is booked.` : "Thanks! Your call is booked."}</h2>
        <p className="mt-2 text-sm text-slate-700">{preview ? "Your booking was submitted in this preview." : "Your booking was submitted. I’m looking forward to hearing more about your plans. — Dylan"}</p>
      </div>
      <p className="success-rise mx-auto flex items-center gap-2 rounded-xl bg-sky-50 px-4 py-3 font-medium text-[#17384a]" style={{animationDelay:"0.7s"}}><CalendarCheck size={20} aria-hidden /> {format(done.start,true)} · {schedule?.minutes} minutes</p>
      <p className="success-rise text-sm text-slate-700" style={{animationDelay:"0.8s"}}>{"Dylan will call you at " + contact.phone + "."}</p>
      <a className="success-rise mx-auto w-fit rounded-xl bg-[#164565] px-4 py-3 text-sm font-semibold text-white hover:bg-[#205b80]" download="studio-consultation.ics" href={"data:text/calendar;charset=utf-8,"+encodeURIComponent(ics)}>Add to my calendar</a>
    </section>;
  }

  if (step === "details") return (
    <form className="brief-form consultation-form" onSubmit={event => {
      event.preventDefault();
      if (!validCallPhone(contact.phone.trim())) {
        setError("Enter a phone number where Dylan can reach you.");
        return;
      }
      setError("");
      setStep("time");
    }}>
      <p className="text-sm font-medium text-[#165776]">Step 1 of 2</p>
      <h2>Your contact information</h2>
      <fieldset className="contact-details">
        <legend className="sr-only">Contact details</legend>
        <label>Full name *<input required maxLength={120} autoComplete="name" value={contact.fullName} onChange={event => setContact({...contact,fullName:event.target.value})}/></label>
        <label>Email address (optional)<input type="email" maxLength={254} autoComplete="email" value={contact.email} onChange={event => setContact({...contact,email:event.target.value})}/></label>
        <label>Phone number *<input required type="tel" maxLength={50} autoComplete="tel" value={contact.phone} onChange={event => setContact({...contact,phone:event.target.value})}/></label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="confirm-call">See available times</button>
    </form>
  );

  return <form className="brief-form consultation-form" onSubmit={submit}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm font-medium text-[#165776]">Step 2 of 2</p>
      <button type="button" className="!my-0 !w-auto !border-0 !bg-transparent !p-1 !text-[#165776] underline" onClick={()=>setStep("details")}>Edit contact information</button>
    </div>
    <h2>Select a day and time</h2>
    <p className="flex items-center gap-2 text-sm"><Clock3 size={16} aria-hidden /> {schedule?.notice || (error?"Availability is temporarily unavailable.":"Checking availability…")}</p>
    {keys.length>0 && <><label>Call date ({schedule?.timezone}):<input type="date" required value={day} min={keys[0]} max={keys[keys.length-1]} onChange={e=>{setDay(e.target.value);setStart("");}}/></label>
    <p className="time-label">Available times:</p>
    <div role="group" aria-label="Available times" className="grid grid-cols-2 gap-2">{(schedule?.days[day]||[]).map(slot=><button key={slot.start} type="button" aria-pressed={start===slot.start} style={{background:start===slot.start?"#194655":"#edf3f5",color:start===slot.start?"white":"#183949"}} onClick={()=>setStart(slot.start)}>{format(slot.start)}</button>)}</div>
    {!schedule?.days[day]?.length && <p>No openings on this day. <button type="button" onClick={()=>setDay(keys.find(k=>k>day)||keys[0])}>Show next available day</button></p>}
    </>}
    {schedule && !keys.length && <p>No open times in this booking window.</p>}
    {start && <p aria-live="polite">{format(start,true)}</p>}
    {error && <p role="alert">{error} <button type="button" onClick={()=>{setError("");load().catch(e=>setError(e.message));}}>Reload availability</button></p>}
    <button type="submit" disabled={pending||!start} className="confirm-call">{pending?"Booking…":"Confirm call"}</button>
  </form>;
}
