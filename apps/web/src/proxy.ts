import { clerkMiddleware } from "@clerk/nextjs/server";
import { type NextFetchEvent, type NextRequest, NextResponse } from "next/server";
import { isAuthConfigured } from "@/lib/auth-config";

// Next 16 calls the `middleware` convention `proxy`. Clerk runs on API routes only, so pages
// stay public (ADR-0003); route handlers call `auth()` and answer 401 themselves. Unless sign-in is
// fully configured (see `isAuthConfigured`) the proxy does nothing and the Watchlist handlers answer 503 before they reach `auth()`.
const clerk = clerkMiddleware();

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!isAuthConfigured()) return NextResponse.next();
  return clerk(request, event);
}

export const config = { matcher: ["/api/(.*)"] };
