import { WeddingFooter, WeddingHeader } from "@/components/wedding/chrome";

export default function WeddingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#f6f4f1] text-neutral-950">
      <WeddingHeader />
      <main className="flex-1">{children}</main>
      <WeddingFooter />
    </div>
  );
}
