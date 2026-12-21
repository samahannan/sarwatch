import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="We can't find that page"
      body="The link may be broken, or the page may have moved."
      action={{ label: "Back to markets", href: "/markets" }}
    />
  );
}
