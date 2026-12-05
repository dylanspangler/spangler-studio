import { all,get,run } from "./db";
import { deliverEmail,publicUrl } from "./mail";
import { projectKey } from "./project-hub";
import { formatWhen } from "./booking";
type Reminder={id:string;object_id:string;deal_id:string;contact_id:string;email:string;kind:string;when_at:string;token:string;title:string};
export async function sendClientReminders(now:Date){
 const rows=await all<Reminder>(`
 SELECT 'call:'||a.id||':'||a.starts_at id,a.id object_id,a.deal_id,a.contact_id,c.email,'call' kind,a.starts_at when_at,'' token,'Your consultation' title
 FROM appointments a JOIN contacts c ON c.id=a.contact_id JOIN workflows w ON w.key='client_call_reminders' AND w.enabled=1
 WHERE a.status='booked' AND a.deal_id IS NOT NULL AND datetime(a.starts_at)>datetime(?) AND datetime(a.starts_at)<=datetime(?,'+24 hours')
 UNION ALL
 SELECT (CASE WHEN datetime(i.due_at)<datetime(?) THEN 'late:' ELSE 'due:' END)||i.id||':'||i.due_at,i.id,i.deal_id,i.contact_id,c.email,
 CASE WHEN datetime(i.due_at)<datetime(?) THEN 'late' ELSE 'due' END,i.due_at,i.token,i.title
 FROM invoices i JOIN contacts c ON c.id=i.contact_id JOIN workflows w ON w.key='client_payment_reminders' AND w.enabled=1
 WHERE i.status IN ('open','sent','overdue') AND datetime(i.due_at) BETWEEN datetime(?,'-7 days') AND datetime(?,'+3 days')
 `,Array(6).fill(now.toISOString()));
 const results=[];
 for(const r of rows){
  if(!r.email)continue;
  const claimed=await all(`INSERT INTO client_reminders(id,state,touched) VALUES (?,'running',?)
    ON CONFLICT(id) DO UPDATE SET state='running',touched=excluded.touched WHERE state='failed' OR (state='running' AND datetime(touched)<datetime(excluded.touched,'-30 minutes')) RETURNING id`,[r.id,now.toISOString()]);
  if(!claimed.length)continue;
  try{
   const subject=r.kind==="call"?"Reminder: your call with Dylan":r.kind==="late"?"Payment reminder: "+r.title+" is past due":"Upcoming payment: "+r.title;
   const link=r.kind==="call"?publicUrl("/project/"+await projectKey(r.deal_id)):publicUrl("/pay/"+r.token);
   const body=r.kind==="call"?"Your call is scheduled for "+formatWhen(r.when_at)+". Manage your appointment here: "+link:r.title+(r.kind==="late"?" was due ":" is due ")+new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",dateStyle:"long"}).format(new Date(r.when_at))+". View and pay your invoice here: "+link+"\n\nIf you've already paid, thank you, and please ignore this note.\n\nDylan";
   const kind=await get<{kind:string}>("SELECT p.kind FROM deals d JOIN pipelines p ON p.id=d.pipeline_id WHERE d.id=?",[r.deal_id]);
   const sent=await deliverEmail(r.email,subject,body,"studio-"+Buffer.from(r.id).toString("base64url"),{wedding:kind?.kind==="wedding"});
   await run("UPDATE client_reminders SET state=?,touched=? WHERE id=?",[sent.status,now.toISOString(),r.id]);
   await run("INSERT INTO email_log(id,contact_id,deal_id,template_key,to_email,subject,body,status,created_at,error,provider_id) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,error=excluded.error,provider_id=excluded.provider_id,created_at=excluded.created_at",["reminder-"+r.id,r.contact_id,r.deal_id,"client_reminder",r.email,subject,body,sent.status,now.toISOString(),sent.error,sent.providerId]);
   results.push({id:r.id,status:sent.status,detail:subject});
  }catch{await run("UPDATE client_reminders SET state='failed' WHERE id=?",[r.id]);}
 }
 return results;
}
