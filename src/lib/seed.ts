import { defaultAgreement } from "./content";
import { rawRun } from "./db";
import { mergeTemplate } from "./mail";
import { formatMoney } from "./money";

const now = () => new Date().toISOString();

async function insert(sql: string, args: (string | number | null)[]) {
  await rawRun(sql, args);
}

export async function seedStudio(includeSamples: boolean) {
  const pipelines = [
    ["pipe_wedding", "Wedding Projects", "wedding", 0],
    ["pipe_business", "Business Projects", "business", 1],
    ["pipe_realestate", "Real Estate Projects", "realestate", 2],
  ] as const;
  for (const [id, name, kind, position] of pipelines) {
    await insert(
      "INSERT INTO pipelines (id, name, kind, position) VALUES (?, ?, ?, ?)",
      [id, name, kind, position],
    );
  }

  const weddingStages = [
    "New Inquiry",
    "Nurturing",
    "Appointment Booked",
    "Consultation Complete",
    "Contract Sent",
    "Contract Signed",
    "Delivered",
    "Cold / Lost",
  ];
  const businessStages = [
    "New Inquiry",
    "Qualified",
    "Proposal Sent",
    "Contract Sent",
    "Booked",
    "In Production",
    "Delivered",
    "Lost",
  ];
  const realEstateStages = [
    "New Inquiry",
    "Quote Sent",
    "Booked",
    "Shot",
    "Editing",
    "Delivered",
    "Paid",
    "Lost",
  ];

  async function stages(pipelineId: string, names: string[]) {
    const ids: Record<string, string> = {};
    for (let i = 0; i < names.length; i++) {
      const id = `${pipelineId}_${i}`;
      const kind = names[i] === "Cold / Lost" || names[i] === "Lost" ? "lost" : names[i] === "Delivered" || names[i] === "Paid" ? "won" : "open";
      await insert(
        "INSERT INTO stages (id, pipeline_id, name, position, kind) VALUES (?, ?, ?, ?, ?)",
        [id, pipelineId, names[i], i, kind],
      );
      ids[names[i]] = id;
    }
    return ids;
  }

  const wedding = await stages("pipe_wedding", weddingStages);
  const business = await stages("pipe_business", businessStages);
  const realestate = await stages("pipe_realestate", realEstateStages);

  if (includeSamples) await seedSampleProjects(wedding, business, realestate);
  const templates: [string, string, string, string][] = [
    [
      "inquiry_received",
      "Inquiry received",
      "I got your wedding inquiry",
      `Hi {{first_name}},

Thank you for writing. I read every inquiry myself.

You mentioned {{wedding_date}} at {{venue}}. If you want to talk through the film, grab a 30-minute consultation here:
{{booking_url}}

Dylan Spangler
DS Wedding Films
Clinton, NJ`,
    ],
    [
      "inquiry_followup_1",
      "Follow-up 1",
      "Still thinking about your wedding film?",
      `Hi {{first_name}},

I still have your note about {{wedding_date}} at {{venue}}. I would love to film it.

Packages start at $2,650, and we can shape one around the day you actually want. A 30-minute call is the easiest next step:
{{booking_url}}

Dylan`,
    ],
    [
      "inquiry_followup_2",
      "Follow-up 2",
      "A time to talk through {{wedding_date}}",
      `Hi {{first_name}},

Checking in once more about the wedding at {{venue}}. If the date is still yours, I can hold a conversation this week:
{{booking_url}}

If the timing is off, just reply and I will close the loop.

Dylan`,
    ],
    [
      "inquiry_followup_3",
      "Follow-up 3",
      "Should I release {{wedding_date}}?",
      `Hi {{first_name}},

This is my last note about {{wedding_date}}. If I don't hear back, I will mark the inquiry cold and free the date on my calendar.

The consultation link is still here if you want it:
{{booking_url}}

Dylan Spangler
DS Wedding Films`,
    ],
    [
      "booking_confirmation",
      "Consultation booked",
      "You're booked with DS Wedding Films",
      `Hi {{first_name}},

You're confirmed for {{appointment_time}}.

It's a 30-minute call about the wedding at {{venue}}. I'll ask what the day needs to feel like, then point you at a package. Reply to this email if you need a different time.

Dylan`,
    ],
    [
      "post_consult",
      "Post-consult follow-up",
      "After our consultation",
      `Hi {{first_name}},

Good to talk. When you know which package fits — Basic, Classic, Signature, or Legacy — reply and I will send the agreement. The 50% deposit is what reserves {{wedding_date}}.

Dylan Spangler
DS Wedding Films`,
    ],
    [
      "contract_ready",
      "Contract ready",
      "Your wedding agreement is ready to sign",
      `Hi {{first_name}},

The agreement for {{couple_names}} is ready:
{{contract_url}}

It covers the {{package_name}} package, the 50% deposit of {{deposit}}, and the delivery window. Read it, then sign with your name on that page.

Dylan`,
    ],
    [
      "contract_signed",
      "Contract signed",
      "You're reserved — the deposit invoice is inside",
      `Hi {{first_name}},

The agreement is signed. {{wedding_date}} is reserved once the 50% deposit of {{deposit}} is paid:
{{invoice_url}}

When you have a quiet minute, the wedding day questionnaire helps me plan the day:
{{questionnaire_url}}

Dylan Spangler
DS Wedding Films`,
    ],
  ];
  for (const [key, name, subject, body] of templates) {
    await insert(
      "INSERT INTO email_templates (key, name, subject, body) VALUES (?, ?, ?, ?)",
      [key, name, subject, body],
    );
  }
  await insert(
    "INSERT INTO contract_templates (key, name, body) VALUES ('wedding', 'Wedding Client Agreement', ?)",
    [defaultAgreement],
  );
}

async function seedSampleProjects(wedding: Record<string,string>, business: Record<string,string>, realestate: Record<string,string>) {
  const created = now();
  async function contact(input: {
    id: string;
    first: string;
    last: string;
    email: string;
    phone: string;
    company?: string;
    source: string;
    tags: string[];
    fields: Record<string, string>;
  }) {
    await insert(
      `INSERT INTO contacts (id, first_name, last_name, email, phone, company, source, tags, custom_fields, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.id,
        input.first,
        input.last,
        input.email,
        input.phone,
        input.company ?? "",
        input.source,
        JSON.stringify(input.tags),
        JSON.stringify(input.fields),
        created,
        created,
      ],
    );
  }

  async function deal(input: {
    id: string;
    contactId: string;
    pipelineId: string;
    stageId: string;
    title: string;
    cents: number;
    packageName?: string;
    date?: string;
    venue?: string;
    token: string;
    stopped?: number;
  }) {
    await insert(
      `INSERT INTO deals (id, contact_id, pipeline_id, stage_id, title, value_cents, package_name, event_date, venue, booking_token, nurture_stopped, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.id,
        input.contactId,
        input.pipelineId,
        input.stageId,
        input.title,
        input.cents,
        input.packageName ?? "",
        input.date ?? "",
        input.venue ?? "",
        input.token,
        input.stopped ?? 0,
        created,
        created,
      ],
    );
  }

  await contact({
    id: "c_elena",
    first: "Elena",
    last: "Vasquez",
    email: "elena.vasquez@example.com",
    phone: "(555) 014-2201",
    source: "demo",
    tags: ["wedding", "inquiry", "appointment-booked"],
    fields: { partner: "Marcus Hale", how_found: "Instagram", budget: "Signature, about $4,350" },
  });
  await contact({
    id: "c_priya",
    first: "Priya",
    last: "Shah",
    email: "priya.shah@example.com",
    phone: "(555) 014-2202",
    source: "demo",
    tags: ["wedding", "inquiry"],
    fields: { how_found: "Google", budget: "Classic" },
  });
  await contact({
    id: "c_sasha",
    first: "Sasha",
    last: "Kim",
    email: "sasha.kim@example.com",
    phone: "(555) 014-2203",
    source: "demo",
    tags: ["wedding", "inquiry"],
    fields: { how_found: "The Knot or WeddingWire", budget: "$3,600" },
  });
  await contact({
    id: "c_hannah",
    first: "Hannah",
    last: "Cole",
    email: "hannah.cole@example.com",
    phone: "(555) 014-2204",
    source: "demo",
    tags: ["wedding", "inquiry"],
    fields: { partner: "Jonah Reed", how_found: "Vendor referral", budget: "Legacy" },
  });
  await contact({
    id: "c_amelia",
    first: "Amelia",
    last: "Frost",
    email: "amelia.frost@example.com",
    phone: "(555) 014-2205",
    source: "demo",
    tags: ["wedding", "inquiry", "cold"],
    fields: { how_found: "Friend or family", budget: "Basic" },
  });
  await contact({
    id: "c_nora",
    first: "Nora",
    last: "Patel",
    email: "nora.patel@example.com",
    phone: "(555) 014-2206",
    source: "demo",
    tags: ["wedding", "client", "deposit-paid"],
    fields: { partner: "Luis Ortega", how_found: "Instagram", budget: "Signature" },
  });
  await contact({
    id: "c_north",
    first: "Jordan",
    last: "Ellis",
    email: "jordan.ellis@example.com",
    phone: "(555) 014-3301",
    company: "Northbridge Architects",
    source: "demo",
    tags: ["business"],
    fields: { services: "Brand film and drone", details: "A two-minute piece for a new studio opening in Morristown." },
  });
  await contact({
    id: "c_maple",
    first: "Casey",
    last: "Nguyen",
    email: "casey.nguyen@example.com",
    phone: "(555) 014-4401",
    company: "Nguyen Group Realty",
    source: "demo",
    tags: ["real-estate"],
    fields: { listing_size: "2000 – 3500 sqft", services: "Photography, Drone tour, Floor plans", address: "18 Maple Lane, Clinton, NJ" },
  });

  const inDays = (days: number) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().slice(0, 10);
  };

  await deal({
    id: "d_elena",
    contactId: "c_elena",
    pipelineId: "pipe_wedding",
    stageId: wedding["Appointment Booked"],
    title: "Elena Vasquez & Marcus Hale",
    cents: 435_000,
    packageName: "Signature",
    date: inDays(140),
    venue: "The Ryland Inn, Whitehouse Station, NJ",
    token: "book_elena",
    stopped: 1,
  });
  await deal({
    id: "d_priya",
    contactId: "c_priya",
    pipelineId: "pipe_wedding",
    stageId: wedding["New Inquiry"],
    title: "Priya Shah wedding",
    cents: 360_000,
    packageName: "Classic",
    date: inDays(200),
    venue: "Art Factory, Paterson, NJ",
    token: "book_priya",
  });
  await deal({
    id: "d_sasha",
    contactId: "c_sasha",
    pipelineId: "pipe_wedding",
    stageId: wedding["Nurturing"],
    title: "Sasha Kim & Drew Alvarez",
    cents: 360_000,
    packageName: "Classic",
    date: inDays(180),
    venue: "Perona Farms, Andover, NJ",
    token: "book_sasha",
  });
  await deal({
    id: "d_hannah",
    contactId: "c_hannah",
    pipelineId: "pipe_wedding",
    stageId: wedding["Contract Signed"],
    title: "Hannah Cole & Jonah Reed",
    cents: 515_000,
    packageName: "Legacy",
    date: inDays(90),
    venue: "The Ashford Estate, Allentown, NJ",
    token: "book_hannah",
    stopped: 1,
  });
  await deal({
    id: "d_amelia",
    contactId: "c_amelia",
    pipelineId: "pipe_wedding",
    stageId: wedding["Cold / Lost"],
    title: "Amelia Frost wedding",
    cents: 265_000,
    packageName: "Basic",
    date: inDays(60),
    venue: "Crossed Keys Estate, Andover, NJ",
    token: "book_amelia",
    stopped: 1,
  });
  await deal({
    id: "d_nora",
    contactId: "c_nora",
    pipelineId: "pipe_wedding",
    stageId: wedding["Delivered"],
    title: "Nora Patel & Luis Ortega",
    cents: 435_000,
    packageName: "Signature",
    date: inDays(-40),
    venue: "Pleasantdale Chateau, West Orange, NJ",
    token: "book_nora",
    stopped: 1,
  });
  await deal({
    id: "d_north",
    contactId: "c_north",
    pipelineId: "pipe_business",
    stageId: business["Proposal Sent"],
    title: "Northbridge Architects brand film",
    cents: 280_000,
    venue: "Morristown, NJ",
    token: "book_north",
  });
  await contact({
    id: "c_oak",
    first: "Riley",
    last: "Brooks",
    email: "riley.brooks@example.com",
    phone: "(555) 014-4502",
    company: "Brooks & Hale Realty",
    source: "demo",
    tags: ["real-estate"],
    fields: { services: "Listing photos, drone tour and video" },
  });
  await deal({
    id: "d_oak",
    contactId: "c_oak",
    pipelineId: "pipe_realestate",
    stageId: realestate["Delivered"],
    title: "7 Oak Ridge Court, Chester",
    cents: 65_000,
    venue: "7 Oak Ridge Court, Chester, NJ",
    date: inDays(-6),
    token: "book_oak",
  });
  await deal({
    id: "d_maple",
    contactId: "c_maple",
    pipelineId: "pipe_realestate",
    stageId: realestate["Quote Sent"],
    title: "18 Maple Lane, Clinton",
    cents: 90_000,
    venue: "18 Maple Lane, Clinton, NJ",
    date: inDays(12),
    token: "book_maple",
  });

  const appointmentStart = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  appointmentStart.setUTCMinutes(0, 0, 0);
  const appointmentEnd = new Date(appointmentStart.getTime() + 30 * 60 * 1000);
  await insert(
    `INSERT INTO appointments (id, contact_id, deal_id, starts_at, ends_at, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'booked', ?)`,
    ["appt_elena", "c_elena", "d_elena", appointmentStart.toISOString(), appointmentEnd.toISOString(), created],
  );
  await insert(
    `INSERT INTO automation_jobs (id, workflow, step, deal_id, contact_id, run_at, status, detail, created_at)
     VALUES (?, 'post_consult', '1', 'd_elena', 'c_elena', ?, 'pending', '', ?)`,
    ["job_elena_post", new Date(appointmentEnd.getTime() + 2 * 60 * 60 * 1000).toISOString(), created],
  );

  const day = 24 * 60 * 60 * 1000;
  const jobs: [string, string, string, string][] = [
    ["job_priya_1", "1", "d_priya", "c_priya"],
    ["job_priya_2", "2", "d_priya", "c_priya"],
    ["job_priya_3", "3", "d_priya", "c_priya"],
    ["job_priya_cold", "cold", "d_priya", "c_priya"],
  ];
  const delays = [1, 3, 7, 8];
  for (let i = 0; i < jobs.length; i++) {
    const [id, step, dealId, contactId] = jobs[i];
    await insert(
      `INSERT INTO automation_jobs (id, workflow, step, deal_id, contact_id, run_at, status, detail, created_at)
       VALUES (?, 'inquiry_nurture', ?, ?, ?, ?, 'pending', '', ?)`,
      [id, step, dealId, contactId, new Date(Date.now() + delays[i] * day).toISOString(), created],
    );
  }
  await insert(
    `INSERT INTO automation_jobs (id, workflow, step, deal_id, contact_id, run_at, status, detail, created_at)
     VALUES ('job_sasha_1', 'inquiry_nurture', '1', 'd_sasha', 'c_sasha', ?, 'pending', '', ?)`,
    [new Date(Date.now() - 60 * 60 * 1000).toISOString(), created],
  );

  for (const [contactId, dealId, token] of [
    ["c_elena", "d_elena", "q_elena"],
    ["c_priya", "d_priya", "q_priya"],
    ["c_sasha", "d_sasha", "q_sasha"],
    ["c_hannah", "d_hannah", "q_hannah"],
    ["c_amelia", "d_amelia", "q_amelia"],
    ["c_nora", "d_nora", "q_nora"],
  ] as const) {
    await insert(
      `INSERT INTO questionnaires (id, contact_id, deal_id, token, answers, submitted_at, created_at)
       VALUES (?, ?, ?, ?, '{}', NULL, ?)`,
      [`qs_${contactId}`, contactId, dealId, token, created],
    );
  }
  await rawRun(
    `UPDATE questionnaires SET answers = ?, submitted_at = ? WHERE token = 'q_nora'`,
    [
      JSON.stringify({
        partner_1: "Nora Patel",
        partner_2: "Luis Ortega",
        ceremony_time: "4:30 pm",
        ceremony_venue: "Pleasantdale Chateau, West Orange, NJ",
        reception_venue: "Pleasantdale Chateau, West Orange, NJ",
        reception_time: "6:00 pm",
        first_look: "Yes, in the garden at 2:15 pm",
        must_capture: "Nora's grandmother walking her partway down the aisle",
        day_of_phone: "(555) 014-2206",
      }),
      created,
    ],
  );

  const hannahBody = mergeTemplate(defaultAgreement, {
    legal_name: "Spangler Media LLC",
    couple_names: "Hannah Cole & Jonah Reed",
    wedding_date: inDays(90),
    venue: "The Ashford Estate, Allentown, NJ",
    package_name: "Legacy",
    package_details: "Two videographers, 10 hours of coverage, documentary film, 7–9 minute highlight film, social media teaser, aerial drone footage where the venue allows",
    total: formatMoney(515_000),
    deposit: formatMoney(257_500),
  });
  await insert(
    `INSERT INTO contracts (id, contact_id, deal_id, title, body, status, token, signer_name, signed_at, signer_ip, created_at)
     VALUES ('ct_hannah', 'c_hannah', 'd_hannah', 'Wedding Client Agreement', ?, 'sent', 'sign_hannah', NULL, NULL, NULL, ?)`,
    [hannahBody, created],
  );
  await insert(
    `INSERT INTO contracts (id, contact_id, deal_id, title, body, status, token, signer_name, signed_at, signer_ip, created_at)
     VALUES ('ct_nora', 'c_nora', 'd_nora', 'Wedding Client Agreement', ?, 'signed', 'sign_nora', 'Nora Patel', ?, '203.0.113.10', ?)`,
    ["Signed demo agreement for Nora Patel & Luis Ortega.", created, created],
  );
  await insert(
    `INSERT INTO invoices (id, contact_id, deal_id, contract_id, title, amount_cents, status, token, paid_at, created_at)
     VALUES ('inv_nora', 'c_nora', 'd_nora', 'ct_nora', '50% deposit — Nora Patel & Luis Ortega', 217500, 'paid', 'pay_nora', ?, ?)`,
    [created, created],
  );
  await insert(
    `INSERT INTO deliveries (id, contact_id, deal_id, slug, couple_names, wedding_date, venue, highlight_1080, highlight_4k, ceremony, reception, published, created_at)
     VALUES ('del_nora', 'c_nora', 'd_nora', 'nora-and-luis', 'Nora & Luis', ?, 'Pleasantdale Chateau', ?, ?, ?, ?, 1, ?)`,
    [
      inDays(-40),
      "https://drive.google.com/file/d/demo-highlight-1080/view",
      "https://drive.google.com/file/d/demo-highlight-4k/view",
      "https://drive.google.com/file/d/demo-ceremony/view",
      "https://drive.google.com/file/d/demo-reception/view",
      created,
    ],
  );

  // Preview only: example review links and one piece of booking feedback.
  if (process.env.STUDIO_STATIC_PREVIEW === "1") await insert("INSERT INTO settings (key, value) VALUES ('review_links', ?)", [JSON.stringify({ wedding: "https://example.com/ds-wedding-films-review", media: "https://example.com/spangler-media-review" })]);
  await insert(
    `INSERT INTO client_feedback (id, invoice_id, contact_id, deal_id, rating, comment, created_at, updated_at)
     VALUES ('fb_nora', 'inv_nora', 'c_nora', 'd_nora', 'good', '', ?, ?)`,
    [created, created],
  );

  // Realtor booking invoice waiting on the terms checkbox.
  await insert(
    `INSERT INTO invoices (id, contact_id, deal_id, title, amount_cents, status, token, due_at, kind, sent_at, created_at, ack_required)
     VALUES ('inv_maple', 'c_maple', 'd_maple', 'Listing package — 18 Maple Lane, Clinton, NJ', 90000, 'sent', 'pay_maple', ?, 'deposit', ?, ?, 1)`,
    [`${inDays(12)}T16:00:00.000Z`, created, created],
  );
  // Business production agreement sent and waiting for a signature.
  await insert(
    `INSERT INTO contracts (id, contact_id, deal_id, title, body, status, token, created_at)
     VALUES ('ct_north', 'c_north', 'd_north', 'Production Services Agreement', 'Demo production agreement for Northbridge Architects.', 'sent', 'sign_north', ?)`,
    [created],
  );
  // A delivered listing.
  await insert(
    `INSERT INTO deliveries (id, contact_id, deal_id, slug, couple_names, wedding_date, venue, highlight_1080, highlight_4k, ceremony, reception, published, created_at, kind, links_json)
     VALUES ('del_oak', 'c_oak', 'd_oak', '7-oak-ridge-court', '7 Oak Ridge Court, Chester', ?, '7 Oak Ridge Court, Chester, NJ', '', '', '', '', 1, ?, 'realestate', ?)`,
    [inDays(-6), created, JSON.stringify([
      { key: "branded", label: "Branded video", url: "https://drive.google.com/file/d/demo-branded/view" },
      { key: "unbranded", label: "Unbranded video (MLS)", url: "https://drive.google.com/file/d/demo-mls/view" },
      { key: "social", label: "Vertical cuts for social", url: "https://drive.google.com/drive/folders/demo-social" },
      { key: "photos", label: "Photo gallery", url: "https://drive.google.com/drive/folders/demo-photos" },
      { key: "all", label: "Download everything", url: "https://drive.google.com/drive/folders/demo-all" },
    ])],
  );

  await insert(
    `INSERT INTO notes (id, contact_id, body, created_at) VALUES (?, ?, ?, ?)`,
    ["note_elena", "c_elena", "Consultation is on the calendar. They are leaning Signature and want speeches included.", created],
  );
  await insert(
    `INSERT INTO activities (id, contact_id, deal_id, type, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    ["act_elena", "c_elena", "d_elena", "booking", "Consultation booked. Follow-ups stopped.", created],
  );
  await insert(
    `INSERT INTO activities (id, contact_id, deal_id, type, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    ["act_amelia", "c_amelia", "d_amelia", "stage", "Marked Cold / Lost after three follow-ups with no reply.", created],
  );
}

export async function resetDemoData() {
  const { rawAll } = await import("./db");
  const rows = await rawAll<{ email: string }>("SELECT email FROM contacts");
  const foreign = rows.filter((row) => row.email && !row.email.endsWith("@example.com"));
  if (foreign.length) {
    throw new Error(
      `Refusing to reset. ${foreign.length} contact${foreign.length === 1 ? "" : "s"} are not @example.com demo records.`,
    );
  }
  const tables = [
    "activities",
    "notes",
    "appointments",
    "email_log",
    "automation_jobs",
    "contracts",
    "invoices",
    "deliveries",
    "questionnaires",
    "deals",
    "contacts",
    "stages",
    "pipelines",
    "email_templates",
    "contract_templates",
  ];
  for (const table of tables) {
    await rawRun(`DELETE FROM ${table}`);
  }
  await seedStudio(true);
}
