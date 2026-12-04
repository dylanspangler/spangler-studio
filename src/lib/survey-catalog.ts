export const weddingAgreement = `Client Service Agreement

Entered into on {{today}}.
Event is on {{wedding_date}}, Located at {{venue}}.

Parties:
Known as "Vendor"
Dylan Spangler
dylan@spanglermediaco.com
(908) 335-5900

and

Known as "Client or Contact"
{{contact.name}}
{{contact.email}}
{{contact.phone}}

The laid-out agreement, including headings, lists, page breaks, and signature blocks, is rendered by the Client Service Agreement view. Merge fields above are filled from the couple when the agreement is sent.

Package: {{package_name}}
What is included: {{package_details}}
Total: {{total}}
Deposit: {{deposit}}
Balance: {{balance}}
`;



export const catalogSeed: {
  id: string;
  name: string;
  kind: string;
  price_cents: number;
  details: string;
}[] = [
  { id: "pkg_basic", name: "Basic", kind: "wedding_package", price_cents: 265000, details: "One videographer, 8 hours, 2–3 minute highlight, ceremony film, aerial drone where allowed" },
  { id: "pkg_classic", name: "Classic", kind: "wedding_package", price_cents: 360000, details: "Two videographers, 8 hours, 7–9 minute highlight, ceremony film, aerial drone where allowed" },
  { id: "pkg_signature", name: "Signature", kind: "wedding_package", price_cents: 435000, details: "Two videographers, 10 hours, 7–9 minute highlight, ceremony film, speeches film, aerial drone where allowed" },
  { id: "pkg_legacy", name: "Legacy", kind: "wedding_package", price_cents: 515000, details: "Two videographers, 10 hours, documentary film, 7–9 minute highlight, social media teaser, aerial drone where allowed" },
  { id: "add_hour_two", name: "Extra hour (two videographers)", kind: "addon", price_cents: 27500, details: "One additional hour with two videographers" },
  { id: "add_hour_one", name: "Extra hour (one videographer)", kind: "addon", price_cents: 17500, details: "One additional hour with one videographer" },
  { id: "add_teaser", name: "Social media teaser", kind: "addon", price_cents: 27500, details: "60-second teaser" },
  { id: "add_speeches", name: "Speeches film", kind: "addon", price_cents: 25000, details: "15–30 minute speeches film" },
  { id: "re_drone_1500", name: "Drone tour (under 1500 sqft)", kind: "real_estate", price_cents: 20000, details: "VidLead product catalog, September 2024" },
  { id: "re_drone_2500", name: "Drone tour (1500–2500 sqft)", kind: "real_estate", price_cents: 22500, details: "VidLead product catalog, September 2024" },
  { id: "re_drone_3500", name: "Drone tour (2500–3500 sqft)", kind: "real_estate", price_cents: 35000, details: "VidLead product catalog, September 2024" },
  { id: "re_drone_3500_plus", name: "Drone tour (3500+ sqft)", kind: "real_estate", price_cents: 42500, details: "VidLead product catalog, September 2024" },
];

export const stageRuleSeed: { key: string; name: string; when_label: string; target_stage: string }[] = [
  { key: "completed_won", name: "Completed - mark Won", when_label: "A delivery page is published", target_stage: "Delivered" },
  { key: "lost_lost", name: "Lost - Lost", when_label: "A deal is marked cold or lost", target_stage: "Cold / Lost" },
  { key: "contract_sent", name: "Move stage - Contract Sent", when_label: "A contract is sent", target_stage: "Contract Sent" },
  { key: "deposit_paid", name: "Move stage - Deposit Payed", when_label: "A deposit invoice is paid", target_stage: "Deposit Paid" },
  { key: "wedding_ended", name: "Wedding Ended", when_label: "The wedding date has passed", target_stage: "Delivered" },
  { key: "deposit_completed", name: "deposit payed- completed", when_label: "The deposit is paid", target_stage: "Contract Signed" },
];

export const questionnaireTemplateFields: { key: string; label: string; type: "text" | "textarea"; hint?: string }[] = [
  { key: "names", label: "Bride and groom full names", type: "text" },
  { key: "event_times", label: "Event start and end times", type: "text" },
  { key: "getting_ready", label: "Getting ready details and location", type: "textarea" },
  { key: "ceremony_location", label: "Ceremony location", type: "text" },
  { key: "reception_location", label: "Reception location", type: "text" },
  { key: "timeline", label: "Finalized timeline", type: "textarea", hint: "Email the timeline file if that is easier." },
  { key: "vows", label: "Personal vows or letters?", type: "textarea" },
  { key: "vow_audio", label: "Should that audio be private or open?", type: "text" },
  { key: "ceremony_kind", label: "What kind of ceremony?", type: "text" },
  { key: "officiant", label: "Is the officiant male or female?", type: "text" },
  { key: "special_events", label: "Special events", type: "textarea" },
  { key: "extra_shots", label: "Additional shots or sentimental objects", type: "textarea" },
  { key: "planner", label: "Wedding planner name and number", type: "text" },
  { key: "day_of_phone", label: "Bride or groom phone for the day", type: "text" },
  { key: "instagram", label: "Instagram handles", type: "text" },
  { key: "final_questions", label: "Any final questions?", type: "textarea" },
];

export const estimateTemplateBody = `Hey {{first_name}},

Here is the estimate for {{couple_names}} on {{wedding_date}} at {{venue}}.

{{estimate_url}}

Total {{total}}. Deposit to hold the date: {{deposit}}.

Accept it on that page and I will send the agreement.

Best,
Dylan Spangler | Filmmaker
Spangler Media & DS Wedding Films
(908) 335-5900
Dylan@SpanglerMediaco.com`;
