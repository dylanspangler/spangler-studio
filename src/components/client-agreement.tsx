import type { ReactNode } from "react";

export type AgreementValues = {
  mode: "template" | "document";
  termsVersion?: number;
  enteredOn?: string;
  eventDate?: string;
  venue?: string;
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  total?: string;
  deposit?: string;
  finalPayment?: string;
  packageName?: string;
  packageDetails?: string;
  clientSignature?: string | null;
  signatureSlot?: ReactNode;
};

function token(mode: AgreementValues["mode"], field: string, value?: string) {
  if (mode === "template") {
    return <span className="mx-0.5 inline-block rounded bg-[#d7f4f6] px-1.5 py-0.5 align-baseline">{field}</span>;
  }
  return <span className="font-semibold">{value || "—"}</span>;
}

function Run({ children }: { children: ReactNode }) {
  return <strong className="font-bold">{children}</strong>;
}

export function ClientAgreement(props: AgreementValues) {
  const { mode } = props;
  return (
    <article className="agreement mx-auto max-w-[760px] bg-white px-6 py-10 text-[15px] leading-7 text-neutral-950 shadow-sm print:shadow-none print:[print-color-adjust:exact] sm:px-12" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <h1 className="text-center text-3xl font-bold tracking-tight">Client Service Agreement</h1>

      <p className="mt-8 text-center">
        Entered into on {token(mode, "{{today}}", props.enteredOn)}.
      </p>
      <p className="mt-4 text-center text-base">
        Event is on {token(mode, "{{wedding_date}}", props.eventDate)}, Located at {token(mode, "{{venue}}", props.venue)}.
      </p>

      <section className="mx-auto mt-6 max-w-md rounded-xl border-2 border-[#0c5270] px-4 py-4 text-center">
        <p className="text-lg font-bold">{token(mode, "{{contact.name}}", props.clientName)}</p>
        <p className="mt-1 text-sm">{token(mode, "{{package_name}}", props.packageName)}</p>
        <p className="mt-1 text-sm leading-5">{token(mode, "{{package_details}}", props.packageDetails)}</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <p className="text-[11px] tracking-[0.14em] uppercase text-[#0c5270]">Total cost</p>
            <p className="text-2xl font-bold">{token(mode, "{{total}}", props.total)}</p>
          </div>
          <div>
            <p className="text-[11px] tracking-[0.14em] uppercase text-[#0c5270]">Deposit owed</p>
            <p className="text-2xl font-bold">{token(mode, "{{deposit}}", props.deposit)}</p>
          </div>
        </div>
      </section>

      <p className="mt-8 text-center font-bold">Parties:</p>
      <p className="mt-4 text-center">Known as &quot;Vendor&quot;</p>
      <div className="mx-auto mt-3 w-fit text-left leading-6">
        <p>Dylan Spangler</p>
        <p>dylan@spanglermediaco.com</p>
        <p>(908) 335-5900</p>
      </div>
      <p className="mt-6 text-center">and</p>
      <p className="mt-6 text-center">Known as &quot;Client or Contact&quot;</p>
      <div className="mx-auto mt-3 w-fit text-left leading-6">
        <p>{token(mode, "{{contact.name}}", props.clientName)}</p>
        <p>{token(mode, "{{contact.email}}", props.clientEmail)}</p>
        <p>{token(mode, "{{contact.phone}}", props.clientPhone)}</p>
      </div>

      <p className="mx-auto mt-10 max-w-xl text-center text-sm leading-6">
        Collectively, all of the above people or businesses entering this Agreement will be referred to as the &quot;Parties.&quot;
      </p>
      <h2 className="mt-8 text-center text-xl font-bold">Purpose of the Agreement</h2>
      <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-6">
        Client wishes to hire Vendor to provide services relating to Client&apos;s Wedding as detailed in this Agreement. Vendor has agreed to provide such services according to the terms of this Agreement.
      </p>
      <hr className="mx-auto mt-8 max-w-xl border-neutral-800" />

      <h2 className="mt-8 text-center text-2xl font-bold underline underline-offset-4">Terms</h2>
      <h3 className="mt-1 text-center text-lg font-bold">Services</h3>

      <p className="mt-6">
        The Vendor and the Client agree that the videographer services provided on the specified dates and locations will consist of the following:
      </p>
      <p className="mt-4">The Vendor agrees to services identified within this Agreement.</p>
      <p className="mt-4">The Client agrees to provide Payment.</p>
      <p className="mt-4">
        - The Vendor generally finishes the projects within 8 weeks following either the wedding date, or the date the payment is received, whichever is later. However, the Vendor also reserves the right to adjust the completion date based on influx and order needs. Therefore, the Client agrees up to a 6 month waiting period until the entire project is finished and able to be delivered. No refund will be given based on time required for the project to be finished, or for artistic preferences. Vendor has <Run>never</Run> had to enforce this part of the agreement, due to always being completed with the wedding film within 6 weeks.
      </p>
      <p className="mt-4">
        - <span className="text-lg font-bold">Drone.</span> Coverage is included for free, due to the possibility that coverage may not be available depending on the weather. If weather conditions are unfit for Drone Flying, Vendor is not responsible to provide coverage.
      </p>
      <p className="mt-4">
        - <span className="text-lg font-bold">Music.</span> Chosen to appear in the wedding film will be chosen by Vendor due to Licensing and Copyright restrictions. If special songs are wanted by client, please inform Vendor. Vendor will inquire with the Producers of Client&apos;s desired songs in hopes of receiving a quote to a Wedding Film License for said songs. If no license is available, Vendor <Run>cannot</Run> use the songs.
      </p>
      <p className="mt-4">
        - <span className="text-lg font-bold">Video Resolution:</span> Vendor will film the entire wedding on multiple UHD cameras, and video will be delivered in the highest possible UHD quality, along with a lower <Run>mobile</Run> quality for personal use.
      </p>

      <h2 className="mt-10 text-center text-xl font-bold">Cost, Fees and Payment</h2>
      <p className="mt-4">
        Payment Schedule and Method – For your convenience, payments can be made online via Stripe using a valid credit card. This Method includes a 2.99% credit card fee. Otherwise, other forms of payment accepted are: Zelle, Apple Pay.
      </p>
      <p className="mt-4">
        <Run>Cost.</Run> The total cost (&quot;Total Cost&quot;) for all Services is the total shown above, due in full one week prior to your wedding day. Client shall pay the Total Cost to Vendor as follows:
      </p>
      <p className="mt-6 font-bold tracking-wide">PAYMENT INFORMATION:</p>
      <p className="mt-3">
        <Run>First Deposit:</Run> The first payment is a non-refundable retainer. {props.termsVersion === 1 ? "The first deposit is half of the total cost, and that amount is the deposit shown above." : "The first deposit is the amount shown above."}
      </p>
      <p className="mt-3">
        The final payment is due 2 weeks prior to your wedding day and is the remainder of the total after that deposit.
      </p>
      <p className="mt-3">
        At a minimum, Client agrees that the retainer fee fairly compensates Vendor for committing to provide the Services and turning down other potential projects/clients.
      </p>

      <p className="mt-4">
        <Run>Travel Fees (if applicable):</Run> Travel fees are not refundable. Travel fees aren&apos;t due until 6 months before project date. Airfare and hotel fees aren&apos;t always subject to a refund - and Vendor is not required to refund the Client if the Airfare and Hotel fees cannot be refunded in full. If Travel exceeds 1 hour or 50 miles. Vendor may charge an additional travel fee to cover their and their second shooter&apos;s travel expenses. &quot;If there is one&quot;.
      </p>
      <p className="mt-4">
        <Run>Remaining Balance:</Run> Remaining balance is due between 1 week to a month before the wedding day. Vendor agrees to refund the remaining balance if Vendor cancels due to conditions out of his control (See &quot;Impossibility&quot; section below). Vendor agrees to refund Client of the remaining balance if Client cancels the project before 7 days of the Event Date.
      </p>

      <h2 className="mt-10 text-center text-xl font-bold">Destination</h2>
      <p className="mt-4">
        For all weddings deemed as destination (travel of 3 hours or more), additional fees are applicable, such as round trip airfare, hotel stay for 2-3 days &amp; 1-2 nights pending complexity, and car rentals from airport and back during the stay. All travel can be arranged by clients per specifications of Vendor or arranged by Vendor with agreement of payment invoiced. If wedding film is within State, travel fees don&apos;t apply.
      </p>

      <h2 className="mt-10 text-center text-xl font-bold">Exclusivity</h2>
      <p className="mt-4">
        <Run>Exclusivity.</Run> Client understands and agrees that he or she has hired Vendor exclusive of any other service provider. In order to provide a high level of satisfaction and quality of service, no other service providers, other than any assistant or third party that Vendor hires to complete the Services outlined in this Agreement, are permitted to provide the same or similar services or products, paid or unpaid, at the locations and dates specified in this Agreement. <span className="underline">In summary, DSWeddings and team is to be the only videographer at your wedding day.</span>
      </p>
      <p className="mt-4">
        All shots desired should be given to Vendor in the questionnaire. Vendor is not responsible for missing scenes due to the absence of persons who should be included in such shots or due to the failure of identifying such persons.
      </p>
      <p className="mt-4">
        If Vendor is at the event longer than 4 hours and food is served to the guests during the event, Client will make food available to the Vendor.
      </p>

      <h2 className="mt-10 text-center text-xl font-bold">Intellectual Property</h2>
      <p className="mt-4">
        <Run>Copyright Ownership.</Run> In the event that any copyrighted work(s) are created as a result of the Services provided by Vendor in accordance with this Agreement, Vendor owns all copyrights in any and all work(s) it creates or produces pursuant to federal copyright law (Title 17, Chapter 2, Section 201-02 of the United States Code), whether registered or unregistered. Any and all products, whether tangible or intangible, produced or created in connection with, or in the process of fulfilling this Agreement, are expressly and solely owned by Vendor and may be used in the reasonable course of Vendor&apos;s business.
      </p>
      <p className="mt-4">
        <Run>Permitted Uses of Product(s).</Run> Vendor grants to Client a non-exclusive license of product(s) produced with and for Client for personal websites, and for dispersal to family and friends. Client agrees that for any form of reproduction or public dispersal, Vendor will be acknowledged. Additional rights may be granted by agreement between the two parties at that time, however they must be written and signed by both parties to be valid
      </p>
      <p className="mt-4">
        Client allows the Vendor and his/her assigns to legally exhibit the wedding images in portfolios, websites, commercials and competitions, as long as the Client is presented in a positive light.
      </p>

      <h2 className="mt-10 text-center text-xl font-bold">Artistic Release</h2>
      <p className="mt-4">
        <Run>Style.</Run> Client has spent a satisfactory amount of time reviewing Vendor&apos;s work and has a reasonable expectation that Vendor will perform the Services in a similar manner and style unless otherwise specified in this Agreement.
      </p>
      <p className="mt-4">
        <Run>Consistency.</Run> Vendor will use reasonable efforts to ensure Client&apos;s desired Services are produced in a style and manner consistent with Vendor&apos;s current portfolio and Vendor will try to incorporate any reasonable suggestion made by Client. However, Client understands and agrees that:
      </p>
      <ol className="mt-3 list-decimal space-y-2 pl-8">
        <li>Every client and wedding is different, with different tastes, budgets, and needs;</li>
        <li>Videography services are often a subjective art and Vendor has a unique vision, with an ever-evolving style and technique;</li>
        <li>Vendor will use its artistic judgment when providing Services for Client, which may not include strict adherence to Client&apos;s suggestions;</li>
        <li>Although Vendor will use reasonable efforts to incorporate Client&apos;s suggestions and desires when providing Client with the Services, Vendor shall have final say regarding the aesthetic judgment and artistic quality of the Services;</li>
        <li>Dissatisfaction with Vendor&apos;s aesthetic judgment or artistic ability are not valid reasons for termination of this Agreement or request of any monies returned.</li>
      </ol>

      <h2 className="mt-10 text-center text-xl font-bold">Limit of Liability</h2>
      <p className="mt-4">
        <Run>Maximum Damages/ Loss of Product.</Run> In the unlikely event that, by way of technical failure or an act of God, the footage is lost or tarnished beyond repair, Vendor shall refund Client a pro-rated portion of the Total Cost based on the amount of Services that were completed/provided against the amount of Services that were agreed to be completed/provided. No further liability will be held by the Vendor. Should any of these events occur, Client agrees to full confidentiality, and agrees to not tarnish the reputation of the Vendor by way of any negative communication, public or private.
      </p>

      <h2 className="mt-10 text-center text-xl font-bold">Responsibility</h2>
      <p className="mt-4">
        <Run>Failure to Perform Services.</Run> Vendor is not responsible for Acts Of God, Natural Disasters, an Act Of Government such as A Declaration of National or Local Emergency, or Other Incidents Not within the control of the consultant, i.e. accident, death in the family, illness, pregnancy, or sudden tragic circumstance. In such a situation, Vendor will obtain, upon approval of the client, a qualified professional replacement to fulfill Vendor&apos;s obligations under the contract, at no additional charge to the client. In the event Vendor cannot or will not perform its obligations in any or all parts of this Agreement, it (or a responsible party) will:
      </p>
      <ol className="mt-3 list-decimal space-y-2 pl-8">
        <li>Immediately give Notice to Client via the Notice provisions detailed in this Agreement; and</li>
        <li>Issue a refund or credit based on a reasonably accurate percentage of Services rendered; and</li>
        <li>Excuse Client of any further performance and/or payment obligations in this Agreement.</li>
      </ol>

      <h2 className="mt-10 text-center text-xl font-bold">Impossibility</h2>
      <p className="mt-4">
        <Run>Force Majeure.</Run> Notwithstanding the above, either party may choose to be excused of any further performance obligations in the event of a disastrous occurrence outside the control of either party, such as, but not limited to:
      </p>
      <ol className="mt-3 list-decimal space-y-2 pl-8">
        <li>A natural disaster (fires, explosions, earthquakes, hurricane, flooding, storms or infestation); or</li>
        <li>War, Invasion, Act of Foreign Enemies, Embargo, or other Hostility (whether declared or not); or</li>
        <li>Any hazardous situation created outside the control of either party such as a riot, disorder, nuclear leak or explosion, or act or threat of terrorism.</li>
      </ol>
      <p className="mt-4">
        <Run>Failure to Perform Services.</Run> In the event Vendor cannot or will not perform its obligations in any or all parts of this Agreement, it (or a responsible party) will:
      </p>
      <ol className="mt-3 list-decimal space-y-2 pl-8">
        <li>Immediately give Notice to Client via the Notice provisions detailed in this Agreement; and</li>
        <li>Issue a refund or credit based on a reasonably accurate percentage of Services rendered; and</li>
        <li>Excuse Client of any further performance and/or payment obligations in this Agreement.</li>
      </ol>
      <p className="mt-4 font-bold">
        Vendor can also provide a videographer team to film the event, and then Vendor will edit the final project.
      </p>

      <h2 className="mt-10 text-center text-xl font-bold">General Provisions</h2>
      <p className="mt-4">
        The undersigned have read this contract, understand its terms, and agree to be bound thereby. Any additions, deletions, or revisions must be made in writing and approved by all responsible parties. The parties agree that this contract is the complete and exclusive statement of the mutual understanding of the parties.
      </p>
      <p className="mt-4">
        <Run>Notice.</Run> Parties shall provide effective notice (&quot;Notice&quot;) to each other via either of the following methods of delivery at the date and time which the Notice is sent:
      </p>
      <ol className="mt-3 list-decimal space-y-2 pl-8">
        <li>
          Email
          <ol className="mt-2 list-decimal space-y-1 pl-6">
            <li>Vendor&apos;s Email: dylan@spanglermediaco.com</li>
            <li>Client Email: {token(mode, "{{contact.email}}", props.clientEmail)}</li>
          </ol>
        </li>
      </ol>
      <p className="mt-4">
        <Run>Merger.</Run> This Agreement constitutes the final, exclusive agreement between the parties relating to the Wedding and Services contained in this Agreement. All earlier and contemporaneous negotiations and agreements between the parties on the matters contained in this Agreement are expressly merged into and superseded by this Agreement.
      </p>
      <p className="mt-4">
        <Run>Amendment.</Run> The parties may amend this Agreement only by the parties&apos; written consent via proper Notice.
      </p>

      <h2 className="mt-10 text-center text-xl font-bold">Services</h2>
      <p className="mt-4 text-center">
        <Run>-Package.</Run> The service that will be completed and delivered to the client is the following:
      </p>
      <div className="mx-auto mt-4 max-w-md bg-[#d7f4f6] px-4 py-8 text-center">
        <p className="text-lg font-semibold">{token(mode, "{{package_name}}", props.packageName)}</p>
        <p className="mt-2 text-sm">{token(mode, "{{package_details}}", props.packageDetails)}</p>
      </div>
      <p className="mt-6 text-center font-bold">Client has reviewed &amp; approves package:</p>
      <p className="mt-2 text-center font-bold">Dylan Spangler has reviewed &amp; approves package</p>

      <div className="mt-12 grid gap-10 sm:grid-cols-2 print:grid-cols-2">
        <div>
          <p className="font-bold">Contact</p>
          <div className="mt-2 flex min-h-28 items-end border border-neutral-300 bg-[#f8e6ea] px-3 py-3">
            {props.clientSignature ? (
              <p className="script text-4xl leading-none text-neutral-900">{props.clientSignature}</p>
            ) : (
              props.signatureSlot ?? <p className="text-sm text-neutral-500">Signature</p>
            )}
          </div>
          <p className="mt-1 text-xs text-neutral-600">* Signature required</p>
        </div>
        <div>
          <p className="font-bold">Dylan Spangler</p>
          <div className="mt-2 flex min-h-28 items-end border border-neutral-300 bg-[#d7f4f6] px-3 py-3">
            <p className="script text-4xl leading-none text-[#0c5270]">Dylan Spangler</p>
          </div>
          <p className="mt-1 text-xs text-neutral-600">* Signature required</p>
        </div>
      </div>
    </article>
  );
}
