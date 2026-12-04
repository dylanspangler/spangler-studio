import type { Metadata } from "next";
import { MediaFooter, MediaHeader } from "@/components/media/chrome";

export const metadata: Metadata = {
  title: { absolute: "Spangler Media" },
  description: "Aerial and ground videography for businesses, brands, and real estate across NY, NJ, and PA. Dylan Spangler, Clinton, New Jersey.",
};

export default function MediaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white font-media text-neutral-950">
      <MediaHeader />
      <main>{children}</main>
      <MediaFooter />
    </div>
  );
}
