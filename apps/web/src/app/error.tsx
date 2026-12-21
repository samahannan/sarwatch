"use client";

import { TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <EmptyState
      icon={TriangleAlert}
      title="Something went wrong"
      body="We couldn't load this page. Try again in a moment."
      action={{ label: "Try again", onClick: reset }}
    />
  );
}
