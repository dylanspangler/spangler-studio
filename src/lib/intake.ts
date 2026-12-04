export const intake = {
  wedding: {
    brand: "DS Wedding Films", title: "Check your wedding date",
    description: "Tell Dylan when and where you’re getting married. Share the moments you want to remember, from your vows to the last dance.",
    kind: "wedding", date: "Wedding date", location: "Venue or town", detail: "What matters most in your film?", button: "Check availability",
  },
  commercial: {
    brand: "Spangler Media", title: "Plan a commercial shoot",
    description: "Brief Dylan on your audience, filming location, and where the finished video will run. Include any drone or FPV shots you have in mind.",
    kind: "business", date: "Target shoot date", location: "Shoot location", detail: "What are we filming, and where will the video run?", button: "Send project brief",
  },
  listing: {
    brand: "Spangler Media", title: "Book a listing shoot",
    description: "Request photos, a property film, or aerial coverage. Include your listing deadline so Dylan can check the schedule.",
    kind: "realestate", date: "Preferred shoot date", location: "Property address or town", detail: "Property size, coverage, and listing deadline", button: "Request a shoot",
  },
} as const;
export type Service = keyof typeof intake;
