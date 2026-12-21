import type { Metadata } from "next";
import "./globals.css";
import { GeistSans } from "geist/font/sans";
import { ThemeProvider } from "next-themes";
import { AppBar } from "@/components/layout/app-bar";
import { FeedProvider } from "@/features/feed";
import { QueryProvider } from "@/lib/query-provider";

export const metadata: Metadata = {
  title: "sarwatch",
  description: "Watch simulated stock prices move live.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={GeistSans.variable}>
      <body className="flex min-h-dvh flex-col">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <QueryProvider>
            <FeedProvider>
              <AppBar />
              <main className="flex-1">{children}</main>
            </FeedProvider>
          </QueryProvider>
          <footer className="type-caption px-5 py-6 text-mute desk:px-8">
            Market data is for information only, not investment advice.
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
