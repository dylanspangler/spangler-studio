import { notFound } from "next/navigation";
import { all,get } from "@/lib/db";
import { projectFiles,milestones } from "@/lib/project-hub";
import { ProjectControls } from "@/components/project-controls";
import { formatMoney } from "@/lib/money";
export const dynamic="force-dynamic";
export const metadata={title:"Your wedding studio",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default async function Project({params}:{params:Promise<{token:string}>}){
 const {token}=await params;
 const deal=await get<{id:string;title:string;preferred_package:string|null;booking_token:string}>("SELECT d.id,d.title,d.booking_token,a.preferred_package FROM project_access a JOIN deals d ON a.deal_id=d.id WHERE a.token=?",[token]);
 if(!deal)notFound();
 const f=await projectFiles(deal.id);
 const packages=f.contracts.some(c=>c.status==="signed")?[]:await all<{id:string;name:string}>("SELECT id,name FROM catalog_items WHERE active=1 AND kind='wedding_package' ORDER BY price_cents");
 const links=[
 ...f.estimates.map(x=>({label:x.title+" · "+x.status,url:"/estimate/"+x.token})),
 ...f.contracts.map(x=>({label:x.title+" · "+x.status,url:"/sign/"+x.token})),
 ...f.invoices.map(x=>({label:x.title+" · "+formatMoney(x.amount_cents)+" · "+x.status,url:"/pay/"+x.token})),
 ...f.forms.map(x=>({label:"Planning questionnaire · "+(x.submitted_at?"submitted":"ready"),url:"/q/"+x.token})),
 ...f.films.map(x=>({label:"Watch your films",url:"/d/"+x.slug}))];
 return <main className="mx-auto max-w-2xl space-y-4 px-5 py-10"><header><p className="brief-brand">DS Wedding Films</p><h1 className="my-2 font-heading text-4xl">{deal.title}</h1></header>
 <section className="studio-panel"><h2>Booking progress</h2>{milestones(f).map(s=><p className="queue-row" key={s.name}>{s.name}<strong>{s.date?s.date.slice(0,10):"Pending"}</strong></p>)}</section>
 <section className="studio-panel"><h2>Your documents and films</h2>{links.length?links.map(x=><a key={x.url} className="block py-2 underline" href={x.url}>{x.label}</a>):<p>Dylan will add your documents here as they’re ready.</p>}</section>
 <ProjectControls preview={process.env.STUDIO_STATIC_PREVIEW === "1"} token={token} calls={f.calls} packages={packages} preferred={deal.preferred_package}/>
 {!f.calls.length && <a className="underline" href={"/book?lead="+deal.booking_token}>Choose a call time</a>}</main>;
}
