import { CheckCircle2, CircleDashed, AlertTriangle, Lock } from "lucide-react";
import { appUrl } from "@/lib/auth";
import { googleCalendarAuthorized } from "@/lib/calendar";
import { gmailConfigured } from "@/lib/mailbox";
import { connectionState, connectionValue, type ConnectionName, type ConnectionState } from "@/lib/connections";

export const dynamic = "force-dynamic";

const card = "flex flex-col gap-4 rounded-[18px] border bg-card p-5";
const input = "h-10 rounded-md border px-2 font-mono text-sm";
const button = "h-10 w-fit rounded-md bg-primary px-4 text-sm text-primary-foreground";

function Status({ on, warn, children }: { on: boolean; warn?: boolean; children: React.ReactNode }) {
  const Icon = on ? CheckCircle2 : warn ? AlertTriangle : CircleDashed;
  const tone = on ? "bg-[#dcfce7] text-[#166534]" : warn ? "bg-[#fef3c7] text-[#92400e]" : "bg-muted text-muted-foreground";
  return <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}><Icon size={14} aria-hidden />{children}</span>;
}

function stateText(state: ConnectionState) {
  if (state.source === "environment") return `Set in Cloudflare (${state.hint}). Change it there.`;
  if (state.source === "saved") return `Saved and encrypted (${state.hint}).`;
  if (state.source === "unreadable") return "A saved key can't be read anymore (the SESSION_SECRET in Cloudflare changed). Paste it again.";
  return "Not set yet.";
}

function KeyField({ name, label, state, placeholder, help }: { name: ConnectionName; label: string; state: ConnectionState; placeholder: string; help?: React.ReactNode }) {
  const locked = state.source === "environment";
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1 text-sm font-medium">{label}
        <input name={name} type="password" autoComplete="off" spellCheck={false} disabled={locked} placeholder={locked ? "Set in Cloudflare" : state.source === "saved" ? "Leave blank to keep the saved key" : placeholder} className={input} />
      </label>
      <p className="text-xs text-muted-foreground">{stateText(state)} {help}</p>
      {state.source === "saved" ? <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" name={`${name}__remove`} className="size-3.5" />Remove this key</label> : null}
    </div>
  );
}

export default async function ConnectionsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const query = await searchParams;
  const [stripe, webhook, live, resend, from, weddingFrom] = await Promise.all([
    connectionState("STRIPE_SECRET_KEY"),
    connectionState("STRIPE_WEBHOOK_SECRET"),
    connectionState("STRIPE_ALLOW_LIVE", true),
    connectionState("RESEND_API_KEY"),
    connectionState("EMAIL_FROM", true),
    connectionState("EMAIL_FROM_WEDDING", true),
  ]);
  const stripeOn = stripe.source === "environment" || stripe.source === "saved";
  const stripeLiveKey = (await connectionValue("STRIPE_SECRET_KEY")).includes("_live_");
  const liveOn = live.hint === "1";
  const emailOn = resend.source === "environment" || resend.source === "saved";
  const calendarOn = googleCalendarAuthorized();
  const driveOn = Boolean(process.env.GOOGLE_DRIVE_ACCESS_TOKEN || process.env.GOOGLE_DRIVE_API_KEY);
  const gmailOn = gmailConfigured();
  const databaseOn = Boolean(process.env.DATABASE_URL?.startsWith("libsql://"));
  const signInOn = Boolean(process.env.SESSION_SECRET && process.env.ADMIN_PASSWORD);
  const webhookUrl = `${appUrl()}/api/webhooks/stripe`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div>
        <h1 className="font-heading text-3xl font-bold tracking-tight">Connections</h1>
        <p className="mt-1 text-sm text-muted-foreground">The outside services the studio uses. Keys you paste here are encrypted before they are saved, and only the last four characters are ever shown again.</p>
      </div>
      {query.ok ? <p role="status" className="rounded-md border border-[#166534]/30 bg-[#dcfce7] px-3 py-2 text-sm text-[#166534]">{query.ok}</p> : null}
      {query.error ? <p role="alert" className="rounded-md border border-destructive px-3 py-2 text-sm text-destructive">{query.error}</p> : null}

      <form id="stripe" className={card} action={async (formData) => {
        "use server";
        const { redirect } = await import("next/navigation");
        const { isAdmin } = await import("@/lib/auth");
        if (!(await isAdmin())) redirect("/admin/login");
        const { saveConnectionValue, checkStripeKey, connectionValue } = await import("@/lib/connections");
        const text = (name: string) => String(formData.get(name) ?? "").trim();
        let message = "Stripe settings saved.";
        try {
          if (formData.get("STRIPE_SECRET_KEY__remove") === "on") await saveConnectionValue("STRIPE_SECRET_KEY", "");
          else if (text("STRIPE_SECRET_KEY")) {
            const check = await checkStripeKey(text("STRIPE_SECRET_KEY"));
            if (!check.ok) throw new Error(check.message);
            await saveConnectionValue("STRIPE_SECRET_KEY", text("STRIPE_SECRET_KEY"));
            message = check.message;
          }
          if (formData.get("STRIPE_WEBHOOK_SECRET__remove") === "on") await saveConnectionValue("STRIPE_WEBHOOK_SECRET", "");
          else if (text("STRIPE_WEBHOOK_SECRET")) {
            if (!/^whsec_[A-Za-z0-9+/=_]+$/.test(text("STRIPE_WEBHOOK_SECRET"))) throw new Error("A Stripe signing secret starts with whsec_.");
            await saveConnectionValue("STRIPE_WEBHOOK_SECRET", text("STRIPE_WEBHOOK_SECRET"));
          }
          if (!process.env.STRIPE_ALLOW_LIVE) {
            const wantLive = formData.get("allowLive") === "on";
            if (wantLive && formData.get("confirmLive") !== "on" && (await connectionValue("STRIPE_ALLOW_LIVE")) !== "1") throw new Error("Tick the confirmation to turn on real charges.");
            await saveConnectionValue("STRIPE_ALLOW_LIVE", wantLive ? "1" : "");
          }
        } catch (error) {
          redirect(`/admin/connections?error=${encodeURIComponent(error instanceof Error ? error.message : "Could not save.")}#stripe`);
        }
        redirect(`/admin/connections?ok=${encodeURIComponent(message)}#stripe`);
      }}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><h2 className="text-[15px] font-semibold">Stripe · card payments</h2><p className="text-sm text-muted-foreground">Deposits and invoices are paid through Stripe Checkout.</p></div>
          <Status on={stripeOn && (liveOn || !stripeLiveKey)} warn={stripeOn && stripeLiveKey && !liveOn}>{!stripeOn ? "Not connected" : !stripeLiveKey ? "Connected · test key" : liveOn ? "Connected · taking real payments" : "Live key blocked until real charges are on"}</Status>
        </div>
        <KeyField name="STRIPE_SECRET_KEY" label="Secret key" state={stripe} placeholder="sk_test_… or sk_live_…" help={<>In Stripe: Developers → API keys.</>} />
        <KeyField name="STRIPE_WEBHOOK_SECRET" label="Webhook signing secret" state={webhook} placeholder="whsec_…" help={<>In Stripe: Developers → Webhooks → Add endpoint <code className="break-all rounded bg-muted px-1">{webhookUrl}</code> with the events <code>checkout.session.completed</code> and <code>checkout.session.async_payment_succeeded</code>, then copy its signing secret.</>} />
        {process.env.STRIPE_ALLOW_LIVE ? <p className="text-xs text-muted-foreground">Real charges are controlled in Cloudflare settings.</p> : (
          <fieldset className="flex flex-col gap-2 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">Real charges</legend>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="allowLive" defaultChecked={liveOn} className="size-4" />Allow a live key to charge real cards</label>
            {!liveOn ? <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" name="confirmLive" className="size-3.5" />I&apos;ve tested a full payment with a test key and I&apos;m ready to take real money.</label> : null}
            <p className="text-xs text-muted-foreground">While this is off, a live key is refused, so nobody can be charged by accident.</p>
          </fieldset>
        )}
        <button className={button}>Save Stripe</button>
      </form>

      <form id="email" className={card} action={async (formData) => {
        "use server";
        const { redirect } = await import("next/navigation");
        const { isAdmin } = await import("@/lib/auth");
        if (!(await isAdmin())) redirect("/admin/login");
        const { saveConnectionValue, checkResendKey, connectionValue } = await import("@/lib/connections");
        const text = (name: string) => String(formData.get(name) ?? "").trim();
        let message = "Email settings saved.";
        try {
          const senderPattern = /^[^<>@]*<[^<>@\s]+@[^<>@\s]+\.[a-z]{2,}>$|^[^<>@\s]+@[^<>@\s]+\.[a-z]{2,}$/i;
          for (const name of ["EMAIL_FROM", "EMAIL_FROM_WEDDING"] as const) {
            if (process.env[name]) continue;
            const sender = text(name);
            if (sender && !senderPattern.test(sender)) throw new Error("Write the sender like: Dylan Spangler <dylan@yourdomain.com>");
            await saveConnectionValue(name, sender);
          }
          if (formData.get("RESEND_API_KEY__remove") === "on") await saveConnectionValue("RESEND_API_KEY", "");
          else if (text("RESEND_API_KEY")) {
            const check = await checkResendKey(text("RESEND_API_KEY"), await connectionValue("EMAIL_FROM"));
            if (!check.ok && !/isn't added|is "/.test(check.message)) throw new Error(check.message);
            await saveConnectionValue("RESEND_API_KEY", text("RESEND_API_KEY"));
            message = check.ok ? check.message : `Key saved. ${check.message}`;
          }
        } catch (error) {
          redirect(`/admin/connections?error=${encodeURIComponent(error instanceof Error ? error.message : "Could not save.")}#email`);
        }
        redirect(`/admin/connections?ok=${encodeURIComponent(message)}#email`);
      }}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><h2 className="text-[15px] font-semibold">Email · Resend</h2><p className="text-sm text-muted-foreground">Sends agreements, invoices, reminders and delivery emails. Until a key is saved, emails are only logged, not sent.</p></div>
          <Status on={emailOn && Boolean(from.hint)} warn={emailOn && !from.hint}>{emailOn ? (from.hint ? "Connected" : "Needs a sender") : "Not connected"}</Status>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium">Send emails from
          <input name="EMAIL_FROM" defaultValue={from.source === "saved" ? from.hint : ""} disabled={from.source === "environment"} placeholder="Dylan Spangler <dylan@spanglermediaco.com>" className="h-10 rounded-md border px-2 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">Send wedding emails from <span className="font-normal text-muted-foreground">(optional)</span>
          <input name="EMAIL_FROM_WEDDING" defaultValue={weddingFrom.source === "saved" ? weddingFrom.hint : ""} disabled={weddingFrom.source === "environment"} placeholder="DS Wedding Films <weddings@spanglermediaco.com>" className="h-10 rounded-md border px-2 text-sm" />
        </label>
        <p className="-mt-2 text-xs text-muted-foreground">Couples get emails from this address; real estate and business clients get the one above. Leave it blank to send everything from the main address. Replies to an alias like weddings@ still land in your main inbox.</p>
        <p className="text-xs text-muted-foreground">{from.source === "environment" ? `Set in Cloudflare: ${from.hint}` : "Client replies go to this address."} Resend only sends from a domain you&apos;ve verified there (Resend → Domains → add your domain, then add the DNS records it lists in Google Workspace&apos;s domain settings).</p>
        <KeyField name="RESEND_API_KEY" label="Resend API key" state={resend} placeholder="re_…" help={<>In Resend: API Keys → Create. Saving checks the key and whether your domain is verified.</>} />
        <button className={button}>Save email</button>
      </form>

      <section className={card} aria-labelledby="google-title">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><h2 id="google-title" className="text-[15px] font-semibold">Google Workspace</h2><p className="text-sm text-muted-foreground">Calendar (open dates, call bookings), Drive (finding delivered films) and Gmail (client threads on each contact).</p></div>
          <Status on={calendarOn && driveOn && gmailOn} warn={calendarOn || driveOn || gmailOn}>{calendarOn && driveOn && gmailOn ? "Connected" : calendarOn || driveOn || gmailOn ? "Partly connected" : "Not connected"}</Status>
        </div>
        <ul className="grid gap-2 text-sm sm:grid-cols-3">
          <li className="flex flex-col gap-1 rounded-lg border p-3">Calendar<Status on={calendarOn}>{calendarOn ? "On" : "Off"}</Status></li>
          <li className="flex flex-col gap-1 rounded-lg border p-3">Drive<Status on={driveOn}>{driveOn ? "On" : "Off"}</Status></li>
          <li className="flex flex-col gap-1 rounded-lg border p-3">Gmail<Status on={gmailOn}>{gmailOn ? "On" : "Off"}</Status></li>
        </ul>
        <p className="text-xs text-muted-foreground">A one-click &quot;Connect with Google&quot; button comes next. It needs a small Google Cloud project on your Workspace account first.</p>
      </section>

      <section className={card} aria-labelledby="vercel-title">
        <div className="flex items-start gap-3">
          <Lock size={18} aria-hidden className="mt-0.5 text-muted-foreground" />
          <div><h2 id="vercel-title" className="text-[15px] font-semibold">Kept in Cloudflare settings only</h2><p className="text-sm text-muted-foreground">These unlock everything else, so they can&apos;t be changed from inside the studio. If they could, a broken database would lock you out of the page that fixes it.</p></div>
        </div>
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          <li className="flex flex-col gap-1 rounded-lg border p-3">Database (Turso)<Status on={databaseOn} warn={!databaseOn}>{databaseOn ? "Connected" : "Using a local file"}</Status></li>
          <li className="flex flex-col gap-1 rounded-lg border p-3">Sign-in secret and password<Status on={signInOn} warn={!signInOn}>{signInOn ? "Set" : "Missing"}</Status></li>
        </ul>
      </section>
    </div>
  );
}
