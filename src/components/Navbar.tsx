"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/teacher", short: "Hoca", long: "Hoca Paneli" },
  { href: "/student", short: "Öğrenci", long: "Öğrenci Paneli" },
  { href: "/about", short: "Mimari", long: "Mimari" },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-stone-300 bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link href="/teacher" className="group flex shrink-0 items-baseline gap-2">
          <span className="font-serif text-lg font-semibold leading-none tracking-tight text-stone-900 sm:text-xl">
            Ders Asistanı
          </span>
          <span className="hidden text-xs font-medium text-stone-500 sm:inline">
            multi-agent ödev değerlendirme
          </span>
        </Link>

        <nav className="flex shrink-0 items-center gap-5 sm:gap-7">
          {LINKS.map((l) => {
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
        </nav>
      </div>
    </header>
  );
}
