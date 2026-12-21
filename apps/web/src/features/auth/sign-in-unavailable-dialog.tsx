"use client";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SIGN_IN_UNAVAILABLE } from "./copy";

/** Shown instead of Clerk's modal when sign-in is not set up (no Clerk keys). */
export function SignInUnavailableDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{SIGN_IN_UNAVAILABLE.title}</DialogTitle>
          <DialogDescription>{SIGN_IN_UNAVAILABLE.body}</DialogDescription>
        </DialogHeader>
        <a
          href={SIGN_IN_UNAVAILABLE.linkHref}
          target="_blank"
          rel="noreferrer"
          className="type-small inline-flex min-h-11 items-center text-ink underline underline-offset-2"
        >
          {SIGN_IN_UNAVAILABLE.linkLabel}
        </a>
        <DialogFooter>
          <DialogClose className="type-small inline-flex min-h-11 items-center justify-center rounded-md bg-blue px-4 text-on-blue">
            {SIGN_IN_UNAVAILABLE.close}
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
