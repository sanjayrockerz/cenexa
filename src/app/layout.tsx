import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./corporate.css";
export const viewport: Viewport = { width: "device-width", initialScale: 1 };
export const metadata: Metadata = {
  title: "Cenexa Systems | Web, Software, AI & Digital Marketing",
  description: "Websites, custom software, billing, AI automation, WhatsApp chatbots and Meta ads for businesses worldwide. Get a free consultation.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://cenexa-digital-studio.vercel.app"),
  alternates: { canonical: "/" },
  openGraph: { title: "Cenexa Systems", description: "Technology and marketing, under one roof.", type: "website", url: "/" },
  twitter: { card: "summary_large_image", title: "Cenexa Systems", description: "Technology and marketing, under one roof." },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
