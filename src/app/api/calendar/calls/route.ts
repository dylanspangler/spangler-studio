import { timingSafeEqual } from "node:crypto";
import { all } from "@/lib/db";
import { callCalendar } from "@/lib/ical";
export const dynamic="force-dynamic";
export async function GET(request: Request) {
  const secret=process.env.CALL_CALENDAR_FEED_KEY;
  const supplied=new URL(request.url).searchParams.get("key") || "";
  if(!secret || secret.length<32 || Buffer.byteLength(secret)!==Buffer.byteLength(supplied) || !timingSafeEqual(Buffer.from(secret),Buffer.from(supplied))) return new Response(null,{status:404});
  const calls=await all<{id:string;start:string;end:string;title:string}>(`SELECT a.id,a.starts_at AS start,a.ends_at AS end,'Consultation · ' || c.first_name || ' ' || c.last_name AS title FROM appointments a JOIN contacts c ON c.id=a.contact_id WHERE a.status='booked' ORDER BY a.starts_at`);
  return new Response(callCalendar(calls),{headers:{"Content-Type":"text/calendar; charset=utf-8","Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
}
