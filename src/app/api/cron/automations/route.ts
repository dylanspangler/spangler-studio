import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { processDueAutomations } from "@/lib/flows";

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const allowed = (secret && header === secret) || (await isAdmin());
  if (!allowed) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  const results = await processDueAutomations();
  return NextResponse.json({ ok: true, ran: results.length, results });
}

export async function GET(request:Request){
 const key=process.env.CRON_SECRET;
 if(!key || request.headers.get("authorization")!=="Bearer "+key)return new Response(null,{status:401});
 const results=await processDueAutomations();
 return NextResponse.json({ok:true,ran:results.length});
}
