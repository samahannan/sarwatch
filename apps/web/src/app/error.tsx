"use client";

import { TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { EmptyState } from "@/components/empty-state";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  // The digest ties this browser error to the server log line for the same failure.
  useEffect(() => {
    console.error("Page error, digest:", error.digest ?? "none");
  }, [error]);

  // `reset()` alone only re-renders with the cached server payload, which is the one that failed.
  // Refresh first so the retry asks the server again, then reset to clear the boundary.
  const retry = () => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  };

  return (
    <EmptyState
      icon={TriangleAlert}
      title="Something went wrong"
      body="We couldn't load this page. Try again in a moment."
      action={{ label: "Try again", onClick: retry }}
    />
  );
}
