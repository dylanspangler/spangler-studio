import { notFound } from "next/navigation";
import { intake, type Service } from "@/lib/intake";
import { LeadBrief } from "@/components/lead-brief";

export const dynamic = "force-dynamic";

export default async function RequestPage({params}: {params: Promise<{service: string}>}) {
  const {service} = await params;
  if (!Object.hasOwn(intake, service)) notFound();
  return <LeadBrief service={service as Service} preview={process.env.STUDIO_STATIC_PREVIEW === "1"} />;
}
