import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import "./globals.css";
import { Figtree, Sora } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { FeedProvider } from "@/features/feed";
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

/**
 * Clerk's UI follows the app tokens. `colorPrimary` is `ink`, not the yellow button token: Clerk
 * also uses the primary colour for text (the active item in the account menu, links), and yellow
 * text is unreadable on its light panels. The primary button is styled directly as our yellow button.
 */
const clerkAppearance = {
  variables: {
    colorPrimary: "var(--ink)",
    colorBackground: "var(--bg)",
    colorText: "var(--ink)",
    colorTextSecondary: "var(--mute)",
    colorInputBackground: "var(--bg)",
    colorInputText: "var(--ink)",
    borderRadius: "6px",
    fontFamily: "var(--font-figtree), system-ui, sans-serif",
  },
  elements: {
    formButtonPrimary: {
      backgroundColor: "var(--blue)",
      color: "var(--on-blue)",
      fontWeight: 600,
      boxShadow: "none",
      "&:hover, &:focus": { backgroundColor: "var(--blue)", opacity: 0.9 },
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider appearance={clerkAppearance}>
      <html
        lang="en"
        suppressHydrationWarning
        data-scroll-behavior="smooth"
        className={`${sora.variable} ${figtree.variable}`}
      >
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
