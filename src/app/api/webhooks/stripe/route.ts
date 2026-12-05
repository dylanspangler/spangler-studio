import { createHmac,timingSafeEqual } from "node:crypto";
import { confirmStripeSession } from "@/lib/flows";
import { connectionValue } from "@/lib/connections";
export async function POST(request:Request) {
  const key=await connectionValue("STRIPE_WEBHOOK_SECRET");
  if(!key)return new Response("Webhook not configured",{status:503});
  const parts=(request.headers.get("stripe-signature")||"").split(",");
  const ts=parts.find(x=>x.startsWith("t="))?.slice(2);
  if(!ts || !/^\d+$/.test(ts) || Math.abs(Date.now()/1000-Number(ts))>300)return new Response(null,{status:400});
  const raw=await request.text();
  const mac=createHmac("sha256",key).update(ts+"."+raw).digest();
  if(!parts.some(p=>/^v1=[a-f0-9]{64}$/.test(p) && timingSafeEqual(mac,Buffer.from(p.slice(3),"hex"))))return new Response(null,{status:400});
  const event=JSON.parse(raw);
  if(["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type)){
    const session=event.data?.object;
    if(session?.metadata?.invoiceToken && session.payment_status==="paid"){
      try{await confirmStripeSession(session.metadata.invoiceToken,session.id);}
      catch{return new Response("Payment verification incomplete",{status:503});}
    }
  }
  return Response.json({received:true});
}
