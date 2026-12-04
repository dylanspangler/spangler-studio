export const SIGN_OFF =
  "Dylan Spangler | Filmmaker\nSpangler Media & DS Wedding Films\n(908) 335-5900\nDylan@SpanglerMediaco.com";

export const emailSnippets: { key: string; name: string; subject: string; body: string }[] = [
  {
    key: "snippet_inquiry_new",
    name: "Wedding Inquiry (NEW)",
    subject: "Your wedding film inquiry",
    body: `Hey {{first_name}},\n\nThanks for reaching out, and congrats on your engagement! I'd love to hear more about your wedding plans and help capture your day in a way that feels natural and true to you.\n\nYou can schedule a quick call here: {{booking_url}}\nCommon questions: {{faq_url}}\nPricing and packages: {{packages_url}}\n\nJust let me know which package feels right, and I'll send over a contract to lock in your date.\n\nBest,\n${SIGN_OFF}`,
  },
  {
    key: "snippet_consult_summary",
    name: "Consultation Summary",
    subject: "After our consultation",
    body: `Hi {{first_name}},\n\nI appreciate you taking the time to speak with me today. It was a pleasure discussing your vision for capturing your wedding day.\n\nPackage: {{package_name}} {{total}}\n\nPlease review the package we discussed. Once you're ready, the next step is the contract. I will follow up in a few days.\n\nThank you for choosing DS Wedding Films.\n\nBest regards,\n${SIGN_OFF}`,
  },
  {
    key: "snippet_consult_followup",
    name: "Consultation Follow Up",
    subject: "Following up on your wedding film",
    body: `Hey {{first_name}},\n\nI hope you have had a great week! I wanted to follow up on our recent consultation to see if any of the packages stuck out to you.\n\nIf you have any questions, I'm here. Looking forward to hearing from you soon.\n\nWarm regards,\nDylan Spangler`,
  },
  {
    key: "snippet_estimate",
    name: "Consultation Summary & Estimate",
    subject: "Your wedding film estimate",
    body: `Hey {{first_name}},\n\nIt was great chatting with you! Here is the estimate based on what we discussed: {{estimate_url}}\n\nLet me know if anything needs adjusting. If it looks good, I'd love to lock in {{wedding_date}}.\n\nBest,\n${SIGN_OFF}`,
  },
  {
    key: "snippet_contract",
    name: "Wedding Contract",
    subject: "Your wedding agreement",
    body: `Hey {{first_name}},\n\nReview and sign the agreement here: {{contract_url}}\n\nThe first payment is {{deposit}}. The balance is due one week before {{wedding_date}}. Invoice: {{invoice_url}}\n\nThere may be a card fee. I also take Zelle and Apple Pay at djspangler05@gmail.com or 9083355900.\n\nThanks,\n${SIGN_OFF}`,
  },
  {
    key: "snippet_invoice",
    name: "Invoice",
    subject: "Your deposit invoice",
    body: `Hi {{first_name}},\n\nThanks for signing. Open the invoice to review it and pay: {{invoice_url}}\n\nStripe adds a 2.9% fee. Venmo, Apple Pay, cash, and check avoid that fee. Tell me if you want one of those.\n\nWarmly,\nDylan Spangler`,
  },
  {
    key: "snippet_payment_confirmation",
    name: "Payment Confirmation",
    subject: "Payment received",
    body: `Hey {{first_name}},\n\nThank you for signing the contract and sending the deposit. This confirms I received it. I'll reach out about the timeline as we get closer to {{wedding_date}}.\n\nThanks,\n${SIGN_OFF}`,
  },
  {
    key: "snippet_questionnaire",
    name: "Send Questionnaire",
    subject: "Your wedding day questionnaire",
    body: `Hey {{first_name}},\n\nI'm looking forward to {{wedding_date}}. Please fill this out so I can plan the day: {{questionnaire_url}}\n\nIt covers the timeline, locations, and anything you want captured. Email the timeline instead if that is easier.\n\nWarm regards,\nDS Wedding Films`,
  },
  {
    key: "snippet_inquiry",
    name: "Client Inquiry",
    subject: "Thanks for reaching out",
    body: `Hey {{first_name}},\n\nThanks for reaching out and congrats on your engagement. I am available for {{wedding_date}}.\n\nAudio and drone are included in every package when the venue allows. The highlight is a faster recap. The ceremony edit is a multi-cam film of the whole ceremony. The reception edit covers the entrance, dances, toasts, and cake.\n\nBook a call: {{booking_url}}\nQuestions: {{faq_url}}\nPackages: {{packages_url}}\n\nThanks,\nDS Wedding Films\n(908) 335-5900`,
  },
  {
    key: "snippet_inquiry_short",
    name: "Client Inquiry (Short)",
    subject: "Your wedding date",
    body: `Hey {{first_name}},\n\nThanks for reaching out and congrats on your engagement. I can film {{wedding_date}}.\n\nCall: {{booking_url}}\nPackages: {{packages_url}}\n\nTell me which package you want and I will send the contract.\n\nThanks,\nDylan Spangler`,
  },
  {
    key: "snippet_delivery",
    name: "Client Video Delivery",
    subject: "Your wedding films are ready",
    body: `Hello {{first_name}},\n\nIt was a pleasure being with you on your wedding day. Download the films here: {{delivery_url}}\n\nPlease save your own copies. This page will not stay up forever. Write me if a download misbehaves.\n\nThanks,\n${SIGN_OFF}`,
  },
  {
    key: "snippet_delivery_upsell",
    name: "Client Video Delivery (Long Form Up-Sale)",
    subject: "Your films, plus the full edits",
    body: `Hello {{first_name}},\n\nYour films are here: {{delivery_url}}\n\nI also captured the formalities in full. Both the ceremony and reception films are usually $1,150. After the wedding I can do both for $800, or either one for $400. The footage is not deleted, so the offer stays open.\n\nThanks,\n${SIGN_OFF}`,
  },
  {
    key: "snippet_notify_me",
    name: "Notification wedding inquiry (To Me)",
    subject: "New wedding inquiry from {{couple_names}}",
    body: `Hey Dylan!\n\nNew inquiry from {{couple_names}}.\nEmail {{email}}\nPhone {{phone}}\nLocation {{venue}}\nDate {{wedding_date}}\nBudget {{budget}}\nDetails {{details}}\nFound you {{how_found}}`,
  },
  {
    key: "snippet_review",
    name: "Request For Review",
    subject: "A month later",
    body: `Hi {{first_name}},\n\nCan you believe it's been a month? I wanted to check in, and to ask whether you would spend five minutes sharing what you loved about working together. Reviews help the next couple find me.\n\nBest,\nDylan Spangler`,
  },
  {
    key: "snippet_review_cut",
    name: "Send Review Cut",
    subject: "First cut of your film",
    body: `Hello {{first_name}},\n\nThe first cut is ready. Please reply within 2 business days so the final delivery stays on time. Time-codes help if a note is about a specific scene.\n\nDS Wedding Films`,
  },
  {
    key: "snippet_inquiry_followup_2",
    name: "Inquiry follow-up 2",
    subject: "Any questions about the packages?",
    body: `Hey {{first_name}},\n\nAny questions about the wedding film packages? Planning is a lot, and I want this part to be easy.\n\nA call is here if you want it: {{booking_url}}\n\nDates are filling up, so I wanted to check before yours is gone.\n\nBest,\n${SIGN_OFF}`,
  },
  {
    key: "snippet_inquiry_followup_3",
    name: "Inquiry follow-up 3",
    subject: "Packages can be customized",
    body: `Hey {{first_name}},\n\nEvery package can be customized. Add coverage or swap something out and we will fit the day and the budget.\n\nIf you book within the next 5 days, I will add 2 extra hours at no charge.\n\nCall: {{booking_url}}\n\nBest,\n${SIGN_OFF}`,
  },
];
