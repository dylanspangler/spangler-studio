"use client";
import { useState, type FormEvent } from "react";
import { intake, type Service } from "@/lib/intake";
import { AnimatedCheck } from "./success-moment";
import { BookedDate, DateStatusLine, useDateCheck } from "./wedding/date-check";

export function LeadBrief({service, preview}: {service: Service; preview: boolean}) {
  const [lead,setLead]=useState("");
  const page = intake[service];
  const [status, setStatus] = useState<"ready"|"sending"|"done">("ready");
  const [error, setError] = useState("");
  const { dateCheck, setDateCheck, checkDate, booked: dateBooked } = useDateCheck();
  const booked = service === "wedding" && dateBooked;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setStatus("sending");
    setError("");
    try {
      const response = await fetch("/api/inquiries", {method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({...form,kind:page.kind,howFound:service+" landing page"})});
      const result = await response.json();
      if (result.booked) { setDateCheck({ date: String(form.weddingDate), status: "booked", referrals: result.referrals }); setStatus("ready"); return; }
      if (!response.ok) throw Error(result.error || "Please try again.");
      setLead(result.bookingToken || "");
      setStatus("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your inquiry could not be saved. Please retry.");
      setStatus("ready");
    }
  }
  return <main className="brief"><div className="brief-intro"><div className="brief-brand">{page.brand}</div>
    <h1>{page.title}</h1><p>{page.description}</p></div>
    {status==="done" ? <section className="brief-form text-center" role="status"><AnimatedCheck size={72} /><h2 className="success-rise" style={{animationDelay:"0.5s"}}>Inquiry received</h2><p className="success-rise" style={{animationDelay:"0.6s"}}>{preview ? "Demo inquiry saved for this browser session. See the follow-up queue on the dashboard." : "Thanks for sharing the details. Dylan has your project brief."}</p>{service==="wedding" && <a className="underline" href={lead?"/book?lead="+encodeURIComponent(lead):"/book"}>Pick a consultation time</a>}{preview && <a className="underline" href="/admin/#follow-ups">Open dashboard queue</a>}</section> :
    <form className="brief-form" onSubmit={submit}><h2>Project details</h2>
      <label>Your name<input required name="fullName" autoComplete="name" minLength={2}/></label>
      <label>Email<input required name="email" type="email" autoComplete="email"/></label>
      <label>Phone<input required name="phone" type="tel" autoComplete="tel" minLength={7}/></label>
      {service==="commercial" && <label>Company<input name="company" autoComplete="organization"/></label>}
      <label>{page.date}<input required={service==="wedding"} name={service==="wedding"?"weddingDate":"shootDate"} type="date" aria-describedby={service==="wedding"?"date-status":undefined} onChange={service==="wedding"?event=>checkDate(event.target.value):undefined}/>{service==="wedding" && <DateStatusLine check={dateCheck} />}</label>
      {booked && dateCheck && <BookedDate check={dateCheck} />}
      <label>{page.location}<input required name="venue"/></label>
      <label>{page.detail}<textarea name="details" rows={3}/></label>
      <button disabled={status==="sending"||booked}>{status==="sending"?"Sending…":booked?"That date is booked":page.button}</button>
      {error && <p role="alert">{error}</p>}
    </form>}</main>;
}
