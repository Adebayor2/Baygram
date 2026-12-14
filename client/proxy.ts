import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const pathname = request.nextUrl.pathname;
  const isPublic = [
    "/",
    "/terms",
    "/privacy",
    "/design",
    "/offline",
    "/auth/callback",
  ].some((path) => pathname === path || pathname.startsWith(`${path}/`));

  if (!url || !key) {
    return !isPublic
      ? NextResponse.redirect(new URL("/", request.url))
      : NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // This session check only improves navigation redirects. Feed/profile data
  // still requires a token that the API verifies with Supabase.
  const { data, error } = await supabase.auth.getSession();
  const isAuthenticated = Boolean(data.session) && !error;
  if (!isPublic && !isAuthenticated) {
    const destination = NextResponse.redirect(new URL("/", request.url));
    for (const cookie of response.cookies.getAll())
      destination.cookies.set(cookie);
    return destination;
  }
  if (pathname === "/" && isAuthenticated) {
    const destination = NextResponse.redirect(new URL("/feed", request.url));
    for (const cookie of response.cookies.getAll())
      destination.cookies.set(cookie);
    return destination;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)"],
};
