"use client";

import { ArrowDownUp, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { SortKey } from "./sort";
import { parseSort, SORT_OPTIONS, sortLabel } from "./sort";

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
        className="type-small -mr-3 flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-ink"
      >
        <ArrowDownUp aria-hidden="true" className="size-4 text-mute" />
        {sortLabel(value)}
        <ChevronDown aria-hidden="true" className="size-3.5 text-mute" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44 rounded-lg p-1">
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(parseSort(next))}>
          {SORT_OPTIONS.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              closeOnClick
              className="type-small min-h-11 rounded-sm px-3 data-checked:bg-fill data-checked:font-bold"
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
