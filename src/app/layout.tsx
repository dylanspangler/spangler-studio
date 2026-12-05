import type { Metadata } from "next";
import { Geist, Geist_Mono, Great_Vibes, Lora, Plus_Jakarta_Sans, Raleway, Ubuntu } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
const lora = Lora({ subsets: ["latin"], variable: "--font-lora" });
const raleway = Raleway({ subsets: ["latin"], variable: "--font-raleway" });
const ubuntu = Ubuntu({ subsets: ["latin"], weight: ["300", "400", "500", "700"], variable: "--font-ubuntu" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const script = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--font-script" });

export const metadata: Metadata = {
  title: { default: "DS Wedding Films", template: "%s · DS Wedding Films" },
  description: "Wedding films by Dylan Spangler, based in Clinton, New Jersey. Artful, timeless films for couples across NJ, NY, and PA.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} ${lora.variable} ${raleway.variable} ${ubuntu.variable} ${script.variable} ${jakarta.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
