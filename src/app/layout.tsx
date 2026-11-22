import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/app-providers";
import { JsonLd } from "@/components/marketing/json-ld";
import { site, absoluteUrl } from "@/lib/site";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display", display: "swap", axes: ["SOFT", "opsz"] });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Twogether — Online Games for Couples & Long-Distance Relationships",
    template: "%s · Twogether",
  },
  description: site.description,
  applicationName: site.name,
  keywords: ["couple games", "games for couples", "long distance couple games", "online games for couples", "two player games for couples", "romantic games online"],
  authors: [{ name: site.creators }],
  creator: site.creators,
  openGraph: {
    type: "website",
    siteName: site.name,
    title: "Twogether — Distance means nothing when you play together",
    description: site.description,
    url: site.url,
  },
  twitter: { card: "summary_large_image", title: "Twogether — games for couples", description: site.description },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  manifest: "/manifest.webmanifest",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#fff9f5",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh bg-dreamy">
        <JsonLd
          data={[
            { "@context": "https://schema.org", "@type": "Organization", name: site.name, url: site.url, logo: absoluteUrl("/icon.svg") },
            { "@context": "https://schema.org", "@type": "WebSite", name: site.name, url: site.url, description: site.description },
          ]}
        />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
