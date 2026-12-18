import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Only the dashboard needs server-side session refresh. The auth callback exchanges its own code.
  matcher: ["/dashboard/:path*"],
};
