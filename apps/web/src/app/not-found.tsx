import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { AppShell } from "@/components/layout/app-shell";

/** Unknown URLs sit outside the route groups, so this page brings the app chrome itself. */
export default function NotFound() {
  return (
    <AppShell>
      <EmptyState
        icon={SearchX}
        title="We can't find that page"
        body="The link may be broken, or the page may have moved."
        action={{ label: "Back to markets", href: "/markets" }}
      />
    </AppShell>
  );
}
