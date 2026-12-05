// Google review links: DS Wedding Films for weddings, Spangler Media for business and real estate.
import { get, run } from "./db";

export type ReviewLinks = { wedding: string; media: string };

export function cleanReviewLink(value: string) {
  const text = value.trim();
  if (!text) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.protocol === "https:" ? url.toString().slice(0, 500) : "";
  } catch {
    return "";
  }
}

export async function loadReviewLinks(): Promise<ReviewLinks> {
  const row = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'review_links'");
  try {
    const parsed = row ? (JSON.parse(row.value) as Partial<ReviewLinks>) : {};
    return { wedding: cleanReviewLink(parsed.wedding ?? ""), media: cleanReviewLink(parsed.media ?? "") };
  } catch {
    return { wedding: "", media: "" };
  }
}

export async function saveReviewLinks(links: ReviewLinks) {
  const clean = { wedding: cleanReviewLink(links.wedding), media: cleanReviewLink(links.media) };
  await run("INSERT INTO settings (key, value) VALUES ('review_links', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [JSON.stringify(clean)]);
  return clean;
}

/** The review link for a client: weddings go to DS Wedding Films, everything else to Spangler Media. */
export async function reviewLinkFor(pipelineKind: string | null | undefined) {
  const links = await loadReviewLinks();
  return !pipelineKind || pipelineKind === "wedding" ? links.wedding : links.media;
}
