import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthenticatedClaims } from "@/lib/auth";

const PRIVATE_CACHE = "private, no-cache, no-store, must-revalidate, max-age=0";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        },
      },
    },
  );

  // Refresh and verify the session before any other proxy work.
  const { data } = await supabase.auth.getClaims();
  const authenticated = isAuthenticatedClaims(data?.claims);
  const { pathname } = request.nextUrl;

  if (!authenticated && pathname !== "/login" && !isDevelopmentPreview(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return finish(NextResponse.redirect(url), supabaseResponse);
  }

  if (authenticated && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return finish(NextResponse.redirect(url), supabaseResponse);
  }

  return finish(supabaseResponse, supabaseResponse);
}

function isDevelopmentPreview(pathname: string) {
  return (
    process.env.NODE_ENV === "development" &&
    (pathname === "/dev/preview" || pathname.startsWith("/dev/preview/"))
  );
}

function finish(response: NextResponse, session: NextResponse) {
  if (response !== session) {
    session.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie);
    });
  }

  response.headers.set("Cache-Control", PRIVATE_CACHE);
  response.headers.set("Expires", "0");
  response.headers.set("Pragma", "no-cache");
  return response;
}
