// Short service terms a realtor acknowledges before paying. Drawn from the studio's own wedding agreement
// (payment methods, drone, music, copyright). DRAFT: Dylan reviews these before real clients see them.
export const realtorTermsVersion = "realtor-2026-12";

export const realtorTerms: { title: string; text: string }[] = [
  {
    title: "Services",
    text: "Spangler Media provides the listing media named on this invoice for the property address shown.",
  },
  {
    title: "Payment",
    text: "This invoice is paid before the shoot. Card payments through Stripe include a 2.99% card fee. Zelle and Apple Pay are also accepted.",
  },
  {
    title: "Property and access",
    text: "The property is ready to photograph at the scheduled time, with access arranged by the client.",
  },
  {
    title: "Drone",
    text: "Drone work depends on weather and airspace rules. When flying is unsafe or not allowed, the drone portion is rescheduled.",
  },
  {
    title: "Music",
    text: "Music is chosen by Spangler Media from licensed tracks. Requested songs can be used only when a license is available.",
  },
  {
    title: "Use of the media",
    text: "The client may use the delivered media to market this listing, including the MLS, websites and social media. Spangler Media keeps the copyright and may show the work in its portfolio.",
  },
];

export function realtorTermsText() {
  return realtorTerms.map(term => `${term.title}: ${term.text}`).join("\n");
}
