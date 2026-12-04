import { randomBytes } from "node:crypto";
import { all,get,run } from "./db";
export async function projectKey(dealId:string) {
  await run("INSERT OR IGNORE INTO project_access(deal_id,token) VALUES (?,?)",[dealId,randomBytes(32).toString("hex")]);
  return (await get<{token:string}>("SELECT token FROM project_access WHERE deal_id=?",[dealId]))!.token;
}
export async function projectFiles(deal:string) {
  const [estimates,contracts,invoices,forms,films,calls] = await Promise.all([
    all<{title:string;status:string;token:string;accepted_at:string|null}>("SELECT title,status,token,accepted_at FROM estimates WHERE deal_id=? AND status IN ('accepted','sent','viewed') ORDER BY created_at DESC",[deal]),
    all<{title:string;status:string;token:string;signed_at:string|null}>("SELECT title,status,token,signed_at FROM contracts WHERE deal_id=? AND status IN ('sent','viewed','signed') ORDER BY created_at DESC",[deal]),
    all<{title:string;kind:string;status:string;token:string;amount_cents:number;paid_at:string|null}>("SELECT title,kind,status,token,amount_cents,paid_at FROM invoices WHERE deal_id=? AND status IN ('open','sent','overdue','paid') ORDER BY created_at DESC",[deal]),
    all<{token:string;submitted_at:string|null}>("SELECT token,submitted_at FROM questionnaires WHERE deal_id=? AND (sent_at IS NOT NULL OR submitted_at IS NOT NULL)",[deal]),
    all<{slug:string}>("SELECT slug FROM deliveries WHERE deal_id=? AND published=1",[deal]),
    all<{id:string;starts_at:string;ends_at:string}>("SELECT id,starts_at,ends_at FROM appointments WHERE deal_id=? AND status='booked' AND starts_at>? ORDER BY starts_at",[deal,new Date().toISOString()])
  ]);
  return {estimates,contracts,invoices,forms,films,calls};
}
export function milestones(files:Awaited<ReturnType<typeof projectFiles>>) {
  return [
    {name:"Estimate accepted",date:files.estimates.find(x=>x.accepted_at)?.accepted_at},
    {name:"Contract signed",date:files.contracts.find(x=>x.signed_at)?.signed_at},
    {name:"Deposit paid",date:files.invoices.find(x=>x.kind==="deposit" && x.status==="paid")?.paid_at}
  ];
}
