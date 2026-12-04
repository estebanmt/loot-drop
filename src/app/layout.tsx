import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { DEFAULT_LOCALE, SITE_NAME } from "@/lib/site";

import "./globals.css";

// Placeholder fonts until the art-style design lab (step 10) picks the real look.
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: SITE_NAME,
  description: "Trivia diaria de videojuegos: recorre 7 salas, abre cofres y derrota al jefe.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={DEFAULT_LOCALE}
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
