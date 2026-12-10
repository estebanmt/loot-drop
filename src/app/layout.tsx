import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";

import { LocaleSwitch } from "@/components/game/locale-switch";
import { SiteChrome } from "@/components/game/site-chrome";
import { SiteFooter } from "@/components/game/site-footer";
import { dictionary } from "@/i18n";
import { getLocale } from "@/i18n/server";
import { SITE_NAME, siteUrl } from "@/lib/site";

import { pixelFont } from "./fonts";
import "./globals.css";

// Placeholder fonts until the art-style design lab (step 10) picks the real look.
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const dict = dictionary(await getLocale());
  return { metadataBase: new URL(siteUrl()), title: SITE_NAME, description: dict.meta.description };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const dict = dictionary(locale);
  return (
    <html lang={locale} className={`${geistSans.variable} ${geistMono.variable} ${pixelFont.variable} dark h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SiteChrome>
          <header className="flex items-center justify-between px-4 py-3" data-testid="site-header">
            <Link href="/" className="font-semibold tracking-tight">
              {SITE_NAME}
            </Link>
            <LocaleSwitch locale={locale} label={dict.common.language} />
          </header>
        </SiteChrome>
        {children}
        <SiteChrome>
          <SiteFooter dict={dict} />
        </SiteChrome>
      </body>
    </html>
  );
}
