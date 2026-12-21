import { cn } from "@/lib/utils";

export function SoonTag({ className }: { className?: string }) {
  return (
    <span className={cn("type-tag inline-block rounded-sm bg-fill px-1.5 text-mute", className)}>
      Soon
    </span>
  );
}
