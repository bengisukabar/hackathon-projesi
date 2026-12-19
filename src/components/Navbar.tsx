"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Navbar() {
  const pathname = usePathname();
  const isTeacher = pathname.startsWith("/teacher");
  const isStudent = pathname.startsWith("/student");
  const isAbout = pathname.startsWith("/about");

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:px-6">
        <Link href="/teacher" className="flex shrink-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white shadow-sm sm:h-9 sm:w-9 sm:text-sm">
            DA
          </div>
          <div>
            <div className="whitespace-nowrap text-sm font-bold leading-tight text-slate-900 sm:text-base">
              Ders Asistanı
            </div>
            <div className="hidden text-xs text-slate-500 sm:block">
              Multi-Agent Ödev Değerlendirme &amp; Koçluk
            </div>
          </div>
        </Link>

        <nav className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-100 p-1">
          <Link
            href="/teacher"
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
              isTeacher
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span className="sm:hidden">Hoca</span>
            <span className="hidden sm:inline">Hoca Paneli</span>
          </Link>
          <Link
            href="/student"
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
              isStudent
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span className="sm:hidden">Öğrenci</span>
            <span className="hidden sm:inline">Öğrenci Paneli</span>
          </Link>
          <Link
            href="/about"
            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
              isAbout
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Mimari
          </Link>
        </nav>
      </div>
    </header>
  );
}
