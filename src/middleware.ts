// Sayfa düzeyinde rol koruması (Edge runtime, DB'siz; yalnızca jose ile JWT doğrular).
// - /teacher  → hoca değilse /login
// - /student  → giriş yoksa /login (hoca da öğrenci paneline girebilir)
// /login, /about, /api/* ve statik dosyalar matcher dışında kaldığı için serbesttir.
// API route'ları kendi yetki denetimini yapıp doğru JSON (401/403) döndürür; bu yüzden
// middleware API'ları yönlendirmez (fetch'i bozmamak için).
import { NextRequest, NextResponse } from "next/server";
import { verifySession, SESSION_COOKIE } from "@/lib/auth";

function redirectToLogin(req: NextRequest): NextResponse {
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user = await verifySession(token);

  if (pathname === "/teacher" || pathname.startsWith("/teacher/")) {
    if (!user || user.role !== "teacher") return redirectToLogin(req);
  } else if (pathname === "/student" || pathname.startsWith("/student/")) {
    if (!user) return redirectToLogin(req);
    // hoca öğrenci paneline girebilir → ek kontrol yok
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/teacher", "/teacher/:path*", "/student", "/student/:path*"],
};
