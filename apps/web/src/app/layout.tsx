import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import "./globals.css";
import { GeistSans } from "geist/font/sans";
import { ThemeProvider } from "next-themes";
import { AppBar } from "@/components/layout/app-bar";
import { Toaster } from "@/components/ui/sonner";
import { FeedProvider } from "@/features/feed";
import { QueryProvider } from "@/lib/query-provider";

export const metadata: Metadata = {
  title: "sarwatch",
  description: "Watch simulated stock prices move live.",
};

/** Clerk's UI follows the app tokens (handoff 3.1): blue primary, 12px radius, Geist. */
const clerkAppearance = {
  variables: {
    colorPrimary: "var(--blue)",
    colorBackground: "var(--bg)",
    colorText: "var(--ink)",
    colorTextSecondary: "var(--mute)",
    colorInputBackground: "var(--bg)",
    colorInputText: "var(--ink)",
    borderRadius: "12px",
    fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider appearance={clerkAppearance}>
      <html lang="en" suppressHydrationWarning className={GeistSans.variable}>
        {/* The /markets split view marks itself `data-split-view`: from 720px the page is exactly the viewport. */}
        <body className="flex min-h-dvh flex-col desk:has-[[data-split-view]]:h-dvh desk:has-[[data-split-view]]:overflow-hidden">
          <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
            <QueryProvider>
              <FeedProvider>
                <AppBar />
                <main className="flex-1 desk:has-[[data-split-view]]:flex desk:has-[[data-split-view]]:min-h-0 desk:has-[[data-split-view]]:flex-col">
                  {children}
                </main>
              </FeedProvider>
            </QueryProvider>
            <footer className="type-caption px-5 py-6 text-mute desk:px-8">
              Market data is for information only, not investment advice.
            </footer>
            <Toaster />
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
