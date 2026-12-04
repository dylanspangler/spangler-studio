import { NextResponse } from "next/server";
import { atomic, get, run } from "@/lib/db";
import {
  addNote,
  applyStageRule,
  createDelivery,
  sendRealtorInvoice,
  createInvoice,
  forceNextFollowUp,
  moveDeal,
  processDueAutomations,
  sendContract,
  sendEstimate,
  setWorkflowEnabled,
  updateContactRecord,
  updateDealValue,
} from "@/lib/flows";
import { newId } from "@/lib/mail";
import { sendReply } from "@/lib/mailbox";
import { matchDriveFilms } from "@/lib/drive";
import { parseBudget } from "@/lib/money";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== "string") {
    return NextResponse.json({ error: "Missing action." }, { status: 400 });
  }
  try {
    switch (body.action) {
      case "read-thread": {
        if(typeof body.id!=="string" || typeof body.at!=="string") return NextResponse.json({error:"Invalid thread."},{status:400});
        await run(`INSERT INTO settings(key,value) SELECT 'thread-seen:'||id,
            COALESCE((SELECT MAX(created_at) FROM email_log WHERE contact_id=contacts.id AND direction='inbound' AND created_at<=?), '')
          FROM contacts WHERE id=?
          ON CONFLICT(key) DO UPDATE SET value=CASE WHEN settings.value='unread' THEN excluded.value ELSE MAX(settings.value,excluded.value) END`,[body.at,body.id]);
        return NextResponse.json({ok:true});
      }
      case "mark-threads-unread": {
        if (!Array.isArray(body.ids) || !body.ids.length ||
            body.ids.some(id => typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(id))) {
          return NextResponse.json({error:"Select conversations to mark unread."},{status:400});
        }
        const ids = [...new Set<string>(body.ids)];
        if (ids.length > 1000) return NextResponse.json({error:"Select up to 1,000 conversations at a time."},{status:400});
        await atomic(ids.map(id => ({
          sql: `INSERT INTO settings(key,value) SELECT 'thread-seen:'||id,'unread' FROM contacts WHERE id=?
            ON CONFLICT(key) DO UPDATE SET value='unread'`,
          args:[id],
        })));
        return NextResponse.json({ok:true});
      }
      case "finish-followup": {
        if (typeof body.id !== "string" || !/^(lead|estimate|invoice|contract|questionnaire)-[a-zA-Z0-9_-]{1,100}$/.test(body.id)) {
          return NextResponse.json({error:"Invalid reminder."}, {status:400});
        }
        await run("INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)", ["followup-done:"+body.id, new Date().toISOString()]);
        return NextResponse.json({ok:true});
      }
      case "move-deal": {
        await moveDeal(String(body.dealId), String(body.stageId));
        return NextResponse.json({ ok: true });
      }
      case "note": {
        await addNote(String(body.contactId), String(body.body ?? ""));
        return NextResponse.json({ ok: true });
      }
      case "update-contact": {
        const tags = Array.isArray(body.tags) ? body.tags.map(String) : String(body.tags ?? "").split(",").map((tag) => tag.trim()).filter(Boolean);
        const fields = (body.fields && typeof body.fields === "object" ? body.fields : {}) as Record<string, string>;
        await updateContactRecord({
          id: String(body.id),
          firstName: String(body.firstName ?? ""),
          lastName: String(body.lastName ?? ""),
          email: String(body.email ?? ""),
          phone: String(body.phone ?? ""),
          company: String(body.company ?? ""),
          tags,
          fields,
        });
        return NextResponse.json({ ok: true });
      }
      case "update-deal": {
        const parsed = parseBudget(String(body.value ?? ""));
        const cents = parsed.cents || Math.round(Number(body.valueCents ?? 0));
        await updateDealValue(String(body.dealId), cents, String(body.packageName ?? parsed.packageName ?? ""));
        return NextResponse.json({ ok: true });
      }
      case "follow-up": {
        const detail = await forceNextFollowUp(String(body.dealId));
        return NextResponse.json({ ok: true, ...detail });
      }
      case "run-automations": {
        const results = await processDueAutomations();
        return NextResponse.json({ ok: true, ran: results.length, results });
      }
      case "send-contract": {
        const result = await sendContract(String(body.dealId));
        return NextResponse.json({ ok: true, ...result });
      }
      case "send-contract-priced": {
        const dollars = (value: unknown) => {
          const amount = String(value ?? "").trim();
          if (!/^\$?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amount)) throw new Error("Enter a dollar amount with up to two decimal places.");
          return Math.round(Number(amount.replace(/[$,]/g, "")) * 100);
        };
        const result = await sendContract(String(body.dealId), {
          totalCents: dollars(body.total),
          packageName: String(body.packageName ?? ""),
          packageDetails: String(body.packageDetails ?? ""),
          depositCents: dollars(body.deposit),
        });
        return NextResponse.json({ ok: true, ...result });
      }
      case "send-realtor-invoice": {
        const amount = String(body.total ?? "").trim();
        if (!/^\$?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amount)) throw new Error("Enter a dollar amount with up to two decimal places.");
        const result = await sendRealtorInvoice(String(body.dealId), {
          totalCents: Math.round(Number(amount.replace(/[$,]/g, "")) * 100),
          packageName: String(body.packageName ?? ""),
          packageDetails: String(body.packageDetails ?? ""),
        });
        return NextResponse.json({ ok: true, ...result });
      }
      case "save-template": {
        await run("UPDATE email_templates SET name = COALESCE(?, name), subject = ?, body = ? WHERE key = ?", [
          body.name === undefined ? null : String(body.name).trim() || "Untitled template",
          String(body.subject ?? ""),
          String(body.body ?? ""),
          String(body.key ?? ""),
        ]);
        return NextResponse.json({ ok: true });
      }
      case "save-agreement": {
        await run("UPDATE contract_templates SET body = ? WHERE key = 'wedding'", [String(body.body ?? "")]);
        return NextResponse.json({ ok: true });
      }
      case "toggle-workflow": {
        await setWorkflowEnabled(String(body.key), Boolean(body.enabled));
        return NextResponse.json({ ok: true });
      }
      case "send-reply": {
        const result = await sendReply(String(body.contactId), String(body.subject ?? ""), String(body.body ?? ""), body.dealId ? String(body.dealId) : null);
        return NextResponse.json({ ok: result.status !== "failed", ...result }, {status: result.status === "failed" ? 502 : 200});
      }
      case "create-invoice": {
        const result = await createInvoice({
          contactId: String(body.contactId),
          dealId: body.dealId ? String(body.dealId) : undefined,
          kind: body.kind === "balance" || body.kind === "custom" ? body.kind : "deposit",
          amountCents: Number(body.amountCents ?? 0),
          dueAt: body.dueAt ? String(body.dueAt) : undefined,
        });
        return NextResponse.json({ ok: true, ...result });
      }
      case "save-availability": {
        const minNoticeHours = Number(body.minNoticeHours ?? 24);
        const horizonDays = Number(body.horizonDays ?? 21);
        const dayStart = String(body.dayStart ?? "09:00");
        const dayEnd = String(body.dayEnd ?? "20:00");
        const weekdays = Array.isArray(body.weekdays) ? body.weekdays.map(String) : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
        if (!Number.isInteger(minNoticeHours) || minNoticeHours < 24 || minNoticeHours > 720 ||
            !Number.isInteger(horizonDays) || horizonDays * 24 <= minNoticeHours || horizonDays > 90 ||
            !time.test(dayStart) || !time.test(dayEnd) || dayStart >= dayEnd ||
            !weekdays.length || weekdays.some(day => !["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].includes(day))) {
          return NextResponse.json({ error: "Choose valid days and hours, and a booking window longer than the notice period." }, { status: 400 });
        }
        await run("INSERT INTO settings (key, value) VALUES ('availability', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [
          JSON.stringify({
            timezone: "America/New_York",
            slotMinutes: 30,
            minNoticeHours, horizonDays, dayStart, dayEnd, weekdays,
          }),
        ]);
        return NextResponse.json({ ok: true });
      }
      case "create-template": {
        const key = `custom_${newId().replace(/-/g, "").slice(0, 12)}`;
        const category = body.category === "estimate" ? "estimate" : "email";
        const content = String(body.body ?? "").trim();
        if (!content) return NextResponse.json({ error: "Enter a template body." }, { status: 400 });
        await run(
          "INSERT INTO email_templates (key, name, subject, body, category) VALUES (?, ?, ?, ?, ?)",
          [key, String(body.name ?? "").trim() || "Untitled template", String(body.subject ?? "").trim(), content, category],
        );
        return NextResponse.json({ ok: true, key });
      }
      case "duplicate-template": {
        const source = await get<{ name: string; subject: string; body: string; category: string }>(
          "SELECT name, subject, body, category FROM email_templates WHERE key = ?",
          [String(body.key ?? "")],
        );
        if (!source) return NextResponse.json({ error: "Template not found." }, { status: 404 });
        const key = `${String(body.key).slice(0, 24)}_copy_${Date.now().toString(36)}`;
        await run(
          "INSERT INTO email_templates (key, name, subject, body, category) VALUES (?, ?, ?, ?, ?)",
          [key, `${source.name} copy`, source.subject, source.body, source.category || "email"],
        );
        return NextResponse.json({ ok: true, key });
      }
      case "save-catalog": {
        await run("UPDATE catalog_items SET name = ?, price_cents = ?, details = ?, active = ? WHERE id = ?", [
          String(body.name ?? ""),
          Math.round(Number(body.priceCents ?? 0)),
          String(body.details ?? ""),
          body.active === false ? 0 : 1,
          String(body.id ?? ""),
        ]);
        return NextResponse.json({ ok: true });
      }
      case "create-estimate": {
        const ids = Array.isArray(body.catalogIds) ? body.catalogIds.map(String) : [];
        const result = await sendEstimate({ dealId: String(body.dealId), catalogIds: ids, notes: String(body.notes ?? ""), depositCents: body.depositCents === undefined ? undefined : typeof body.depositCents === "number" ? body.depositCents : NaN });
        return NextResponse.json({ ok: true, ...result });
      }
      case "toggle-stage-rule": {
        await run("UPDATE stage_rules SET enabled = ? WHERE key = ?", [body.enabled ? 1 : 0, String(body.key ?? "")]);
        return NextResponse.json({ ok: true });
      }
      case "save-questionnaire-settings": {
        await run(
          "INSERT INTO settings (key, value) VALUES ('questionnaire_lead_days', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
          [String(Number(body.leadDays ?? 30) || 30)],
        );
        await run(
          "INSERT INTO settings (key, value) VALUES ('questionnaire_reminder_days', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
          [String(Number(body.reminderDays ?? 7) || 7)],
        );
        if (Array.isArray(body.fields)) {
          await run(
            "INSERT INTO settings (key, value) VALUES ('questionnaire_fields', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            [JSON.stringify(body.fields)],
          );
        }
        return NextResponse.json({ ok: true });
      }
      case "mark-lost": {
        const moved = await applyStageRule("lost_lost", String(body.dealId), "Marked lost.");
        if (!moved) return NextResponse.json({ error: "The Lost rule is off, or the deal is already in that stage." }, { status: 400 });
        return NextResponse.json({ ok: true });
      }
      case "match-drive": {
        const matched = await matchDriveFilms(String(body.folder ?? ""));
        return NextResponse.json({ ok: true, ...matched });
      }
      case "create-delivery": {
        const slug = await createDelivery({
          contactId: String(body.contactId),
          dealId: body.dealId ? String(body.dealId) : undefined,
          coupleNames: String(body.coupleNames ?? ""),
          weddingDate: String(body.weddingDate ?? ""),
          venue: String(body.venue ?? ""),
          slug: String(body.slug ?? ""),
          highlight1080: String(body.highlight1080 ?? ""),
          highlight4k: String(body.highlight4k ?? ""),
          ceremony: String(body.ceremony ?? ""),
          reception: String(body.reception ?? ""),
          driveFolder: String(body.driveFolder ?? ""),
          markDelivered: Boolean(body.markDelivered),
          kind: body.kind === "realestate" || body.kind === "business" ? body.kind : "wedding",
          links: Array.isArray(body.links) ? body.links.slice(0, 10).map((link: { key?: unknown; url?: unknown }) => ({ key: String(link?.key ?? ""), url: String(link?.url ?? "").slice(0, 2000) })) : [],
        });
        return NextResponse.json({ ok: true, slug });
      }
      default:
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save that.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function GET() {
  const count = await get<{ c: number }>("SELECT COUNT(*) AS c FROM email_log");
  return NextResponse.json({ emails: Number(count?.c ?? 0) });
}
