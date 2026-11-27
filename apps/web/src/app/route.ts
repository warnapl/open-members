import { redirectToLanding } from "@/server/guards";

// `/` has no content of its own (D40): it answers a 307 to `/sign-in`, `/no-membership` or
// the panel of the person's highest role (D41). The guard reads the request headers, so
// the handler runs at request time and is never prerendered.
export async function GET(): Promise<never> {
  return redirectToLanding();
}
