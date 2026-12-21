import { clerkSetup } from "@clerk/testing/playwright";

/** Fetches a Clerk testing token for the instance (needs CLERK_SECRET_KEY and the publishable key). */
export default async function globalSetup() {
  await clerkSetup();
}
