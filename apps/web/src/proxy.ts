import { clerkMiddleware } from "@clerk/nextjs/server";

// Next 16 calls the `middleware` convention `proxy`. Clerk runs on API routes only, so pages
// stay public (ADR-0003); route handlers call `auth()` and answer 401 themselves.
export default clerkMiddleware();

export const config = { matcher: ["/api/(.*)"] };
