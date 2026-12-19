"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Role } from "@/lib/types";

function destForRole(role: Role): string {
  return role === "teacher" ? "/teacher" : "/student";
}

export default function LoginPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true); // ilk api.me kontrolü
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Zaten giriş yapılmışsa rolüne göre yönlendir.
  useEffect(() => {
    let active = true;
    api
      .me()
      .then((user) => {
        if (active && user) router.replace(destForRole(user.role));
        else if (active) setChecking(false);
      })
      .catch(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function login(u: string, p: string) {
    setError(null);
    setBusy(true);
    try {
      const { user } = await api.login({ username: u, password: p });
      // Başarılı: navigasyon devralır, butonu kapalı bırak.
      router.replace(destForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş yapılamadı.");
      setBusy(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Kullanıcı adı ve şifre zorunludur.");
      return;
    }
    void login(username.trim(), password);
  }

  if (checking) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-stone-300 border-t-ink" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm flex-col justify-center py-10">
      <div className="text-center">
        <h1 className="font-serif text-3xl font-semibold leading-tight text-stone-900">
          Ders Asistanı
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Devam etmek için hoca veya öğrenci hesabınızla giriş yapın.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-3">
        <div>
          <label
            htmlFor="username"
            className="mb-1 block text-xs font-semibold text-stone-700"
          >
            Kullanıcı adı
          </label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="örn: hoca"
            className="w-full rounded-md border border-stone-300 bg-paper px-3 py-2 text-sm outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/15"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1 block text-xs font-semibold text-stone-700"
          >
            Şifre
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-md border border-stone-300 bg-paper px-3 py-2 text-sm outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/15"
          />
        </div>

        {error && (
          <div className="rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          )}
          {busy ? "Giriş yapılıyor…" : "Giriş yap"}
        </button>
      </form>

      {/* Jüri için hızlı giriş */}
      <div className="mt-8 border-t border-stone-300 pt-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
          Jüri için hızlı giriş
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void login("hoca", "hoca123")}
            className="rounded-md border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Hoca olarak dene
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void login("can", "ogrenci123")}
            className="rounded-md border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Öğrenci olarak dene — Can
          </button>
        </div>
        <p className="mt-3 font-mono text-[11px] leading-relaxed text-stone-500">
          hoca / hoca123 · can / ogrenci123
        </p>
      </div>

      <div className="mt-8 text-center">
        <Link
          href="/about"
          className="text-xs font-medium text-ink underline-offset-4 hover:underline"
        >
          Mimariyi incele →
        </Link>
      </div>
    </div>
  );
}
