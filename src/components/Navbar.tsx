"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Navbar() {
  const pathname = usePathname();
  const isTeacher = pathname.startsWith("/teacher");
  const isStudent = pathname.startsWith("/student");

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/teacher" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold shadow-sm">
            DA
          </div>
          <div>
            <div className="text-sm font-bold leading-tight text-slate-900 sm:text-base">
              Ders Asistanı
            </div>
            <div className="hidden text-xs text-slate-500 sm:block">
              Multi-Agent Ödev Değerlendirme &amp; Koçluk
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          <Link
            href="/teacher"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${
              isTeacher
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Hoca Paneli
          </Link>
          <Link
            href="/student"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${
              isStudent
                ? "bg-white text-emerald-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Öğrenci Paneli
          </Link>
        </nav>
      </div>
    </header>
  );
}
