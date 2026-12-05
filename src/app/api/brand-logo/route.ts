import { loadLogo } from "@/lib/profile";

export const dynamic = "force-dynamic";

export async function GET() {
  const logo = await loadLogo();
  if (!logo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(logo.bytes), {
    headers: { "Content-Type": logo.type, "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
}
