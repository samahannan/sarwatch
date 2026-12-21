"use client";

import { Search, X } from "lucide-react";
import { useId } from "react";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
}

/** Handoff 5.1 item 3: 44px grey pill with a magnifier and, once there is text, a clear button. */
export function SearchField({ value, onChange, onClear }: SearchFieldProps) {
  const id = useId();
  return (
    <div className="relative flex h-11 items-center rounded-full bg-fill">
      <label htmlFor={id} className="sr-only">
        Search by symbol or name
      </label>
      <Search aria-hidden="true" className="pointer-events-none absolute left-4 size-5 text-mute" />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search by symbol or name"
        autoComplete="off"
        spellCheck={false}
        className="type-body h-full w-full rounded-full bg-transparent pr-11 pl-12 text-ink outline-none placeholder:text-mute focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value !== "" && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={onClear}
          className="absolute right-0 flex size-11 items-center justify-center rounded-full text-mute"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      )}
    </div>
  );
}
