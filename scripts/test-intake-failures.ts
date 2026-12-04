import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";

async function main() {
  const dir = await mkdtemp(join(tmpdir(), "studio-qa-"));
  process.env.DATABASE_URL = "file:" + join(dir, "test.db");
  process.env.VERCEL = "1";
  process.env.RESEND_API_KEY = "test-only";
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("offline"); };
  try {
    const { POST } = await import("../src/app/api/inquiries/route");
    const { all, get, run } = await import("../src/lib/db");
    const { processDueAutomations, sendContract } = await import("../src/lib/flows");
    const { followUps } = await import("../src/lib/follow-up-queue");
    async function submit(kind: string, date: string) {
      return POST(new Request("http://localhost/api/inquiries", {method: "POST",
        body: JSON.stringify({kind, fullName: "QA Sample", email: kind+"@example.test",
          phone: "2025550110", venue: "Test Studio", shootDate: date})}));
    }
    assert.equal((await all("SELECT id FROM contacts")).length,0);
    assert.ok((await all("SELECT key FROM email_templates")).length>0);
    assert.equal((await submit("business", "12/31/2027")).status,400);
    await run("UPDATE stages SET position=-1 WHERE kind='lost'");
    const response = await submit("wedding","2030-01-02");
    assert.equal(response.status,200);
    const { dealId, contactId } = await response.json();
    assert.equal((await submit("wedding","2030-01-02")).status,200);
    assert.equal((await all("SELECT id FROM deals WHERE contact_id=?", [contactId])).length,1);
    assert.equal((await get<{status:string}>("SELECT status FROM email_log WHERE contact_id=?", [contactId]))?.status,"failed");
    await run("UPDATE automation_jobs SET run_at='2000-01-01' WHERE deal_id=? AND step='1'",[dealId]);
    await processDueAutomations();
    assert.equal((await get<{status:string}>("SELECT status FROM automation_jobs WHERE deal_id=? AND step='1'",[dealId]))?.status,"failed");
    await run("UPDATE automation_jobs SET run_at='2000-01-01' WHERE deal_id=? AND step='cold'",[dealId]);
    await processDueAutomations();
    assert.equal((await get<{name:string}>("SELECT s.name FROM deals d JOIN stages s ON s.id=d.stage_id WHERE d.id=?", [dealId]))?.name,"New Inquiry");
    const anotherWedding = await (await submit("wedding","2031-01-02")).json();
    assert.equal(anotherWedding.contactId, contactId);
    assert.notEqual(anotherWedding.dealId, dealId);
    assert.equal((await (await submit("wedding","2030-01-02")).json()).dealId, dealId);
    assert.equal((await get<{event_date:string}>("SELECT event_date FROM deals WHERE id=?", [dealId]))?.event_date,"2030-01-02");
    const { mergedEmailTemplates, getDeal } = await import("../src/lib/flows");
    await run("UPDATE email_templates SET subject='QA {{wedding_date}}', body='{{venue}} {{phone}}' WHERE key='contract_ready'");
    const projectTemplates = await mergedEmailTemplates(contactId, await getDeal(anotherWedding.dealId) ?? null);
    assert.ok(projectTemplates.some(row => row.subject === "QA January 2, 2031" && row.body === "Test Studio 2025550110"));
    const {sendReply} = await import("../src/lib/mailbox");
    assert.equal((await sendReply(contactId,"QA failed reply","QA body",anotherWedding.dealId)).status,"failed");
    assert.equal((await get<{deal_id:string}>("SELECT deal_id FROM email_log WHERE subject='QA failed reply'"))?.deal_id,anotherWedding.dealId);
    await assert.rejects(sendReply(contactId,"QA invalid","QA body","missing-project"));
    const listing = await (await submit("realestate","2030-01-02")).json();
    await assert.rejects(sendContract(listing.dealId,{totalCents:30000}), /booking invoice/);
    const { sendRealtorInvoice } = await import("../src/lib/flows");
    assert.ok((await sendRealtorInvoice(listing.dealId,{totalCents:30000,packageName:"Listing photos",packageDetails:""})).invoiceToken);
    for (const [id,when] of [["qa-old","2026-01-01"],["qa-new","2026-01-02"]]) {
      await run("INSERT INTO estimates(id,contact_id,deal_id,token,title,status,created_at) VALUES(?,?,?,?,?,'sent',?)", [id,contactId,dealId,randomUUID(),id,when]);
    }
    const queue=await followUps();
    assert.ok(queue.some(x=>x.id==="estimate-qa-new"));
    assert.ok(!queue.some(x=>x.id==="estimate-qa-old"));
    const { createLead, sendEstimate, acceptEstimate, signContract } = await import("../src/lib/flows");
    const wedding = await createLead({kind: "wedding", fullName: "Jamie Sample", email: "jamie@example.test",
      phone: "2025550119", venue: "Maple House", eventDate: "2030-08-17", silent: true});
    await run("UPDATE catalog_items SET price_cents=480001 WHERE id='pkg_signature'");
    const estimate = await sendEstimate({dealId:wedding.dealId,catalogIds:["pkg_signature"]});
    await run("UPDATE deals SET value_cents=900000,package_name='Wrong package' WHERE id=?", [wedding.dealId]);
    await run("UPDATE deals SET event_date='2031-11-19',venue='Changed venue' WHERE id=?", [wedding.dealId]);
    await run("UPDATE contacts SET first_name='Changed' WHERE id=?", [wedding.contactId]);
    const acceptance = await Promise.all([acceptEstimate(estimate.token),acceptEstimate(estimate.token)]);
    const contractToken = acceptance[0].contractToken!;
    assert.ok(contractToken);
    assert.equal(acceptance[1].contractToken,contractToken);
    const agreement=await get<{snapshot_json:string}>("SELECT snapshot_json FROM contracts WHERE token=?", [contractToken]);
    const snapshot=JSON.parse(agreement!.snapshot_json);
    assert.equal(snapshot.clientName,"Jamie Sample");
    assert.equal(snapshot.total,480001);
    assert.equal(snapshot.deposit,240001);
    assert.equal(snapshot.total-snapshot.deposit,240000);
    assert.equal(snapshot.packageName,"Signature");
    assert.equal(snapshot.venue,"Maple House");
    assert.equal(snapshot.eventDate,"2030-08-17");
    assert.equal(snapshot.clientEmail,"jamie@example.test");
    const sign = await signContract(contractToken,"Jamie Sample","127.0.0.1");
    assert.equal((await signContract(contractToken,"Jamie Sample","127.0.0.1")).invoiceToken,sign.invoiceToken);
    assert.equal((await get<{amount_cents:number}>("SELECT amount_cents FROM invoices WHERE token=?", [sign.invoiceToken]))?.amount_cents,240001);
    await assert.rejects(
      sendEstimate({dealId: anotherWedding.dealId, catalogIds: ["pkg_signature"], depositCents: 480002}),
      /no more than the estimate total/,
    );
    const custom = await sendEstimate({dealId: anotherWedding.dealId, catalogIds: ["pkg_signature"], depositCents: 100000});
    const customAcceptance = await acceptEstimate(custom.token);
    const customAgreement = await get<{snapshot_json:string}>("SELECT snapshot_json FROM contracts WHERE token=?", [customAcceptance.contractToken]);
    const customSnapshot = JSON.parse(customAgreement!.snapshot_json);
    assert.equal(customSnapshot.eventDate,"2031-01-02");
    assert.equal(customSnapshot.deposit,100000);
    assert.equal(customSnapshot.total-customSnapshot.deposit,380001);
    const customSign = await signContract(customAcceptance.contractToken!,"QA Sample","127.0.0.1");
    assert.equal((await get<{amount_cents:number}>("SELECT amount_cents FROM invoices WHERE token=?", [customSign.invoiceToken]))?.amount_cents,100000);
    const {markInvoicePaid, templateVars, getContact} = await import("../src/lib/flows");
    const missing = await createLead({kind:"business", fullName:"QA No Venue", email:"no-venue@example.test", phone:"2025550100", silent:true});
    const blank = await templateVars((await getContact(missing.contactId))!, (await getDeal(missing.dealId))!);
    assert.equal(blank.venue,"");
    assert.equal(blank.wedding_date,"");
    await assert.rejects(sendContract(missing.dealId, {totalCents:100000,depositCents:100001}));
    await Promise.all([markInvoicePaid(customSign.invoiceToken!,"QA simulation"),markInvoicePaid(customSign.invoiceToken!,"QA simulation")]);
    assert.equal((await all("SELECT id FROM activities WHERE type='payment' AND deal_id=?", [anotherWedding.dealId])).length,1);
    assert.equal((await get<{status:string}>("SELECT status FROM invoices WHERE token=?", [customSign.invoiceToken]))?.status,"paid");
    const {projectFiles, milestones} = await import("../src/lib/project-hub");
    for (const [slug, project, published] of [["qa-view",anotherWedding.dealId,1],["qa-draft",anotherWedding.dealId,0],["qa-other",dealId,1]] as const) {
      await run("INSERT INTO deliveries(id,contact_id,deal_id,slug,couple_names,created_at,published) VALUES(?,?,?,?,?,?,?)",[slug,contactId,project,slug,"QA Couple",new Date().toISOString(),published]);
    }
    const portal = await projectFiles(anotherWedding.dealId);
    assert.deepEqual(portal.films.map(film=>film.slug),["qa-view"]);
    assert.ok(milestones(portal).every(step=>step.date));
    assert.equal((await projectFiles(dealId)).invoices.length,0);
    console.log("Passed selected-project template, missing venue/date, simulated failed email, over-total contract deposit and duplicate payment notification tests.");
    console.log("Passed estimate acceptance after deal edits, wedding autofill, odd-cent deposit and signature retry.");
    console.log("Passed inquiry validation, offline mail, duplicate inquiry, failed automation, lost-stage protection, listing contract and estimate queue checks.");
  } finally {
    globalThis.fetch=originalFetch;
    await rm(dir,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
