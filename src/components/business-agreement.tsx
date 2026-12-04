import type { ReactNode } from "react";

// A short agreement for business clients. It reuses the studio's own wedding agreement clauses with the
// wedding wording removed. DRAFT: Dylan reviews it before real clients sign.
export type BusinessAgreementValues = {
  enteredOn?: string;
  eventDate?: string;
  venue?: string;
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  company?: string;
  total?: string;
  deposit?: string;
  finalPayment?: string;
  packageName?: string;
  packageDetails?: string;
  clientSignature?: string | null;
  signatureSlot?: ReactNode;
};

function Value({ children }: { children?: string }) {
  return <span className="font-semibold">{children || "—"}</span>;
}

function Clause({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="text-base font-bold text-[#0c5270]">{title}</h2>
      <div className="mt-1.5 space-y-2">{children}</div>
    </section>
  );
}

export function BusinessAgreement(props: BusinessAgreementValues) {
  return (
    <article className="agreement mx-auto max-w-[760px] bg-white px-6 py-10 text-[15px] leading-7 text-neutral-950 shadow-sm print:shadow-none sm:px-12" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <p className="text-sm font-semibold tracking-wide text-[#0c5270]">SPANGLER MEDIA</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">Production Services Agreement</h1>
      <p className="mt-2 text-sm text-neutral-600">Entered into on <Value>{props.enteredOn}</Value>.</p>

      <section className="mt-6 rounded-xl border-2 border-[#0c5270] p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#0c5270]">Client</p>
            <p className="font-bold">{props.clientName || "—"}</p>
            {props.company ? <p>{props.company}</p> : null}
            <p className="text-sm">{props.clientEmail}</p>
            <p className="text-sm">{props.clientPhone}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#0c5270]">Studio</p>
            <p className="font-bold">Dylan Spangler, Spangler Media</p>
            <p className="text-sm">dylan@spanglermediaco.com</p>
            <p className="text-sm">(908) 335-5900</p>
          </div>
        </div>
        <div className="mt-5 border-t pt-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#0c5270]">Project</p>
          <p className="font-bold">{props.packageName || "—"}</p>
          {props.packageDetails ? <p className="text-sm">{props.packageDetails}</p> : null}
          <p className="mt-1 text-sm">Shoot date: <Value>{props.eventDate}</Value>{props.venue ? <> · Location: <Value>{props.venue}</Value></> : null}</p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 border-t pt-4 text-center">
          <div><p className="text-[11px] uppercase tracking-[0.14em] text-[#0c5270]">Total</p><p className="text-xl font-bold">{props.total || "—"}</p></div>
          <div><p className="text-[11px] uppercase tracking-[0.14em] text-[#0c5270]">Deposit</p><p className="text-xl font-bold">{props.deposit || "—"}</p></div>
          <div><p className="text-[11px] uppercase tracking-[0.14em] text-[#0c5270]">Balance</p><p className="text-xl font-bold">{props.finalPayment || "—"}</p></div>
        </div>
      </section>

      <Clause title="1. Services">
        <p>Spangler Media will provide the production services described in the Project section above. Changes to the scope are agreed in writing, by email, and may change the price.</p>
      </Clause>
      <Clause title="2. Payment">
        <p>The deposit is due when this agreement is signed and reserves the shoot date. It is a non-refundable retainer that compensates the studio for holding the date and turning down other work. The balance is due before the final files are delivered.</p>
        <p>Card payments through Stripe include a 2.99% card fee. Zelle and Apple Pay are also accepted.</p>
      </Clause>
      <Clause title="3. Travel">
        <p>When travel exceeds 1 hour or 50 miles, Spangler Media may charge a travel fee, agreed before the shoot.</p>
      </Clause>
      <Clause title="4. Drone and music">
        <p>Drone work depends on weather and airspace rules. When flying is unsafe or not allowed, the drone portion is rescheduled. Music is chosen from licensed tracks; requested songs are used only when a license is available.</p>
      </Clause>
      <Clause title="5. Creative direction">
        <p>The client has reviewed Spangler Media&apos;s work and expects a similar style. The studio will use reasonable efforts to include the client&apos;s suggestions, and has final say on editing and artistic judgment. Dissatisfaction with style alone is not a reason to end this agreement or request a refund.</p>
      </Clause>
      <Clause title="6. Use of the work">
        <p>Spangler Media owns the copyright in the work it creates. Once paid in full, the client may use the delivered work to promote the client&apos;s business, including its website, social media and advertising. Spangler Media may show the work in its portfolio.</p>
      </Clause>
      <Clause title="7. Limit of liability">
        <p>If footage is lost or damaged beyond repair through technical failure or events outside the studio&apos;s control, Spangler Media will refund a pro-rated portion of the total based on the services not provided. No further liability applies.</p>
      </Clause>
      <Clause title="8. Cancellation and events outside anyone's control">
        <p>Either party may be excused from this agreement in the event of a natural disaster, emergency declaration or similar event outside its control. If Spangler Media cannot perform, it will notify the client by email, refund or credit a fair share for services not provided, and release the client from further payments.</p>
      </Clause>
      <Clause title="9. Notice and changes">
        <p>Notices are sent by email to the addresses above. This is the complete agreement between the parties and can be changed only in writing agreed by both.</p>
      </Clause>

      <div className="mt-10 grid gap-10 sm:grid-cols-2 print:grid-cols-2">
        <div>
          <p className="font-bold">Client</p>
          <div className="mt-2 flex min-h-28 items-end border border-neutral-300 bg-[#f4f8fb] px-3 py-3">
            {props.clientSignature ? <p className="script text-4xl leading-none text-neutral-900">{props.clientSignature}</p> : props.signatureSlot ?? <p className="text-sm text-neutral-500">Signature</p>}
          </div>
        </div>
        <div>
          <p className="font-bold">Dylan Spangler, Spangler Media</p>
          <div className="mt-2 flex min-h-28 items-end border border-neutral-300 bg-[#d7f4f6] px-3 py-3">
            <p className="script text-4xl leading-none text-[#0c5270]">Dylan Spangler</p>
          </div>
        </div>
      </div>
    </article>
  );
}
