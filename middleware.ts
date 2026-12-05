import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";

const handleI18nRouting = createMiddleware({
  locales: ["en", "nl", "de", "fr", "zh", "es"],
  defaultLocale: "nl",
});

export default function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip locale routing for splash screen, admin, partner portal en de losse
  // juridische pagina's (anders wordt /privacy → /nl/privacy, en dat is een 404)
  if (
    pathname === "/" || pathname.startsWith("/admin") || pathname.startsWith("/partner")
    || pathname === "/privacy" || pathname === "/terms" || pathname === "/support"
  ) {
    return NextResponse.next();
  }

  return handleI18nRouting(request);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)", "/"],
};
