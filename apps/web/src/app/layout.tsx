import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import "./globals.css";
import { Figtree, Sora } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/features/auth";
import { FeedProvider } from "@/features/feed";
import { isClerkUiConfigured } from "@/lib/auth-config";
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
  // Without Clerk keys the app boots with no ClerkProvider (ADR-0003, amendment).
  const configured = isClerkUiConfigured();
  const page = (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${sora.variable} ${figtree.variable}`}
    >
      <body className="flex min-h-dvh flex-col">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <QueryProvider>
            <FeedProvider>
              <AuthProvider configured={configured}>{children}</AuthProvider>
            </FeedProvider>
          </QueryProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
  return configured ? <ClerkProvider appearance={clerkAppearance}>{page}</ClerkProvider> : page;
}
