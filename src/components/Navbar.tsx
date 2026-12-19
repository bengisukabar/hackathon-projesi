"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { SessionUser } from "@/lib/types";

const TEACHER_LINKS = [
  { href: "/teacher", short: "Hoca", long: "Hoca Paneli" },
  { href: "/student", short: "Öğrenci", long: "Öğrenci Paneli" },
  { href: "/about", short: "Mimari", long: "Mimari" },
];

const STUDENT_LINKS = [
  { href: "/student", short: "Notlarım", long: "Notlarım" },
  { href: "/about", short: "Mimari", long: "Mimari" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [resolved, setResolved] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Oturum durumunu getir (rota değişince tazele; login/register sonrası güncellensin).
  useEffect(() => {
    let active = true;
    api
      .me()
      .then((u) => {
        if (active) setUser(u);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setResolved(true);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api.logout();
    } catch {
      /* yine de login'e gönder */
    }
    setUser(null);
    router.replace("/login");
    router.refresh();
  }

  const authPage = pathname === "/login" || pathname === "/register";
  // Giriş yoksa veya auth sayfasındaysak: sadece marka. Oturum çözülene kadar da sade tut.
  const showNav = resolved && !!user && !authPage;
  const links = user?.role === "teacher" ? TEACHER_LINKS : STUDENT_LINKS;

  return (
    <header className="sticky top-0 z-30 border-b border-stone-300 bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link href="/" className="group flex shrink-0 items-baseline gap-2">
          <span className="font-serif text-lg font-semibold leading-none tracking-tight text-stone-900 sm:text-xl">
            Ders Asistanı
          </span>
          <span className="hidden text-xs font-medium text-stone-500 sm:inline">
            multi-agent ödev değerlendirme
          </span>
        </Link>

        {showNav && (
          <nav className="flex shrink-0 items-center gap-5 sm:gap-7">
            {links.map((l) => {
              const active = pathname.startsWith(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`whitespace-nowrap border-b-2 pb-0.5 text-sm font-medium transition-colors ${
                    active
                      ? "border-ink text-ink"
                      : "border-transparent text-stone-500 hover:text-stone-900"
                  }`}
                >
                  <span className="sm:hidden">{l.short}</span>
                  <span className="hidden sm:inline">{l.long}</span>
                </Link>
              );
            })}

            <span className="hidden text-sm text-stone-400 sm:inline">·</span>
            <span className="hidden max-w-[10rem] truncate text-sm font-medium text-stone-700 sm:inline">
              {user!.displayName}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="whitespace-nowrap rounded-md border border-stone-300 px-3 py-1 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Çıkış
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
