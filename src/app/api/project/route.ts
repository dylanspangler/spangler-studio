import { all,get } from "@/lib/db";
import { syncCallCalendarSafely } from "@/lib/call-calendar-sync";
import { openSlots } from "@/lib/calendar";
import { bufferedCallBounds, buildSlots } from "@/lib/booking";
export async function POST(req:Request){
  const b=await req.json().catch(()=>null);
  if(!b || typeof b.token!=="string")return Response.json({error:"Invalid project link."},{status:404});
  const access=await get<{deal_id:string}>("SELECT deal_id FROM project_access WHERE token=?",[b.token]);
  if(!access)return Response.json({error:"Invalid project link."},{status:404});
  if(b.action==="package"){
    const item=await get<{id:string}>("SELECT id FROM catalog_items WHERE active=1 AND kind='wedding_package' AND id=?",[String(b.item)]);
    if(!item)return Response.json({error:"Package unavailable."},{status:400});
    const changed=await all("UPDATE project_access SET preferred_package=? WHERE deal_id=? AND NOT EXISTS(SELECT 1 FROM contracts WHERE deal_id=? AND status='signed') RETURNING deal_id",[item.id,access.deal_id,access.deal_id]);
    return Response.json(changed.length?{ok:true}:{error:"Your agreement has already been signed."},{status:changed.length?200:409});
  }
  const appt=await get<{starts_at:string;ends_at:string}>("SELECT starts_at,ends_at FROM appointments WHERE id=? AND deal_id=? AND status='booked' AND starts_at>?",[String(b.id),access.deal_id,new Date().toISOString()]);
  if(!appt || appt.starts_at!==b.original)return Response.json({error:"This appointment has changed. Refresh the page."},{status:409});
  if(b.action==="times"){
    try{
      const {rules,taken,busy}=await openSlots(new Date(), b.id);
      return Response.json({slots:buildSlots(new Date(),taken,{...rules,slotMinutes:(Date.parse(appt.ends_at)-Date.parse(appt.starts_at))/60000},busy)});
    }catch{return Response.json({error:"Availability could not be checked."},{status:503});}
  }
  let changed;
  if(b.action==="cancel"){
    changed=await all("UPDATE appointments SET status='cancelled',calendar_revision=calendar_revision+1 WHERE id=? AND deal_id=? AND status='booked' AND starts_at=? RETURNING id",[b.id,access.deal_id,appt.starts_at]);
  }else if(b.action==="move"){
    try{
      const {rules,taken,busy}=await openSlots(new Date(), b.id);
      const duration=(Date.parse(appt.ends_at)-Date.parse(appt.starts_at))/60000;
      const valid=buildSlots(new Date(),taken,{...rules,slotMinutes:duration},busy).some(x=>x.start===b.start);
      if(!valid)return Response.json({error:"That time is unavailable. Choose another."},{status:409});
      const end=new Date(Date.parse(b.start)+duration*60000).toISOString();
      const {before, after} = bufferedCallBounds(new Date(b.start), new Date(end));
      changed=await all(`UPDATE appointments SET starts_at=?,ends_at=?,calendar_revision=calendar_revision+1 WHERE id=? AND deal_id=? AND status='booked' AND starts_at=? AND NOT EXISTS(SELECT 1 FROM appointments WHERE status='booked' AND starts_at<? AND ends_at>? AND id!=?) RETURNING id`,[b.start,end,b.id,access.deal_id,appt.starts_at,after,before,b.id]);
    }catch{return Response.json({error:"Availability could not be checked."},{status:503});}
  }else return Response.json({error:"Unknown action."},{status:400});
  if (changed.length) await syncCallCalendarSafely(b.id);
  return Response.json(changed.length?{ok:true}:{error:"This slot just changed. Refresh and retry."},{status:changed.length?200:409});
}
