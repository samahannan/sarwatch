import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import "./globals.css";
import { Figtree, Sora } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { FeedProvider } from "@/features/feed";
// PROTOTYPE — throwaway palette switcher, development only.
import { PaletteSwitcher } from "@/features/prototype/palette-switcher";
import { QueryProvider } from "@/lib/query-provider";

const sora = Sora({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-sora",
  display: "swap",
});

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-figtree",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sarwatch",
  description: "Watch simulated stock prices move live.",
};

/** Clerk's UI follows the app tokens (handoff 3.1): yellow primary, 6px radius, Figtree. */
const clerkAppearance = {
  variables: {
    colorPrimary: "var(--blue)",
    colorBackground: "var(--bg)",
    colorText: "var(--ink)",
    colorTextSecondary: "var(--mute)",
    colorInputBackground: "var(--bg)",
    colorInputText: "var(--ink)",
    borderRadius: "6px",
    fontFamily: "var(--font-figtree), system-ui, sans-serif",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider appearance={clerkAppearance}>
      <html lang="en" suppressHydrationWarning className={`${sora.variable} ${figtree.variable}`}>
        {/* The /markets split view marks itself `data-split-view`: from 720px the page is exactly the viewport. */}
        <body className="flex min-h-dvh flex-col desk:has-[[data-split-view]]:h-dvh desk:has-[[data-split-view]]:overflow-hidden">
          <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
            <QueryProvider>
              <FeedProvider>{children}</FeedProvider>
            </QueryProvider>
            <Toaster />
            {process.env.NODE_ENV !== "production" && (
              <Suspense fallback={null}>
                <PaletteSwitcher />
              </Suspense>
            )}
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
