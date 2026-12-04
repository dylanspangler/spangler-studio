export function filmUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

export type DeliveryKind = "wedding" | "realestate" | "business";
export type DeliveryLink = { key: string; label: string; url: string };

/** What a non-wedding delivery page can hold, in the order the client sees it. */
export function mediaLinkFields(kind: DeliveryKind) {
  return [
    { key: "branded", label: "Branded video" },
    { key: "unbranded", label: kind === "realestate" ? "Unbranded video (MLS)" : "Unbranded video" },
    { key: "social", label: "Vertical cuts for social" },
    { key: "photos", label: "Photo gallery" },
    { key: "all", label: "Download everything" },
  ];
}

export function deliveryKind(pipelineKind: string | null | undefined): DeliveryKind {
  return pipelineKind === "realestate" ? "realestate" : pipelineKind === "business" ? "business" : "wedding";
}

export function parseDeliveryLinks(json: string | null | undefined): DeliveryLink[] {
  try {
    const value = JSON.parse(json || "[]");
    return Array.isArray(value) ? value.filter(link => link && typeof link.url === "string" && filmUrl(link.url)) : [];
  } catch {
    return [];
  }
}
