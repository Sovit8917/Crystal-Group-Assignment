import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { dbEnv } from "@/core/config/env";

const PUBLIC_PATHS = ["/login", "/auth/inactive"];

/**
 * Refreshes the Supabase session cookie and applies coarse route protection.
 * The real authorisation happens in server code (requireRole) and in RLS.
 */
export async function proxy(req: NextRequest) {
  const env = dbEnv();
  let res = NextResponse.next({ request: req });

  const supabase = createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach((c) => req.cookies.set(c.name, c.value));
        res = NextResponse.next({ request: req });
        list.forEach((c) => res.cookies.set(c.name, c.value, c.options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = req.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  const redirectTo = (path: string) => {
    const url = req.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    const r = NextResponse.redirect(url);
    res.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!user && !isPublic) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return redirectTo("/login");
  }

  if (user) {
    const role = user.app_metadata?.role as string | undefined;
    if (pathname === "/login") return redirectTo(role === "manager" ? "/manager" : role === "employee" ? "/employee" : "/");
    if (role === "employee" && pathname.startsWith("/manager")) return redirectTo("/employee");
    if (role === "manager" && pathname.startsWith("/employee")) return redirectTo("/manager");
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$).*)"],
};
