"use client";

import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { parseSort, SORT_OPTIONS, sortLabel } from "./sort";
import type { SortKey } from "./sort";

/** Handoff 5.3: a button showing the current sort, opening a menu of radio items. */
export function SortMenu({
  value,
  onChange,
}: {
  value: SortKey;
  onChange: (sort: SortKey) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Sort: ${sortLabel(value)}`}
        className="type-small -mr-3 flex min-h-11 items-center gap-1 rounded-full px-3 text-ink"
      >
        {sortLabel(value)}
        <ChevronDown aria-hidden="true" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(parseSort(next))}>
          {SORT_OPTIONS.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              closeOnClick
              className="type-small min-h-10 rounded-lg px-3 data-checked:bg-fill data-checked:font-bold"
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
