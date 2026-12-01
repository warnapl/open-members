import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { APPEARANCE_SCRIPT } from "@/features/appearance/appearance-script";
import { AppearanceRouteGuard } from "@/features/appearance/components/appearance-route-guard";
import "./globals.css";

// next/font downloads fonts at build time and serves them from our own origin,
// so visitors' browsers never contact Google (.ai/specs/engineering-standards.md, security and privacy).
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "Open Members",
  description: "Kartoteka członków i rozliczanie składek",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The head script sets `data-theme` before hydration, hence suppressHydrationWarning.
    <html
      lang="pl"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* A static string with no user input; it applies the saved appearance before the
            first paint (appearance-switch spec). The root layout stays static. */}
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <AppearanceRouteGuard />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
