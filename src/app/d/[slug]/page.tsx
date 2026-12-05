import type { Metadata } from "next";
import { FilmGallery, type GalleryDetails } from "@/components/film-gallery";
import { notFound } from "next/navigation";
import { get } from "@/lib/db";
import { reviewLinkFor } from "@/lib/reviews";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const row = await get<GalleryDetails>("SELECT * FROM deliveries WHERE slug = ? AND published = 1", [slug]);
  return { robots: { index: false, follow: false }, title: { absolute: row ? `${row.couple_names} · Films` : "Films" } };
}

export default async function DeliveryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const row = await get<GalleryDetails>("SELECT * FROM deliveries WHERE slug = ? AND published = 1", [slug]);
  if (!row) notFound();
  return <main><FilmGallery row={row} reviewUrl={await reviewLinkFor(row.kind)} /></main>;
}
