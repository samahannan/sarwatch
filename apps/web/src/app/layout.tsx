import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import "./globals.css";
import { GeistSans } from "geist/font/sans";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { FeedProvider } from "@/features/feed";
import { QueryProvider } from "@/lib/query-provider";

export const metadata: Metadata = {
  title: "Sarwatch",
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
              <FeedProvider>{children}</FeedProvider>
            </QueryProvider>
            <Toaster />
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
