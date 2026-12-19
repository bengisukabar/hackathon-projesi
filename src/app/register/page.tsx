"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Role } from "@/lib/types";

function destForRole(role: Role): string {
  return role === "teacher" ? "/teacher" : "/student";
}

export default function RegisterPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const name = displayName.trim();
    const user = username.trim();
    if (name.length < 2) {
      setError("Ad Soyad en az 2 karakter olmalıdır.");
      return;
    }
    if (!/^[a-zA-Z0-9._]{3,30}$/.test(user)) {
      setError("Kullanıcı adı 3-30 karakter olmalı ve yalnızca harf, rakam, nokta ve alt çizgi içerebilir.");
      return;
    }
    if (password.length < 6) {
      setError("Şifre en az 6 karakter olmalıdır.");
      return;
    }
    if (password !== password2) {
      setError("Şifreler eşleşmiyor.");
      return;
    }

    setBusy(true);
    api
      .register({ username: user, password, displayName: name })
      .then(({ user: u }) => {
        router.replace(destForRole(u.role));
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Kayıt oluşturulamadı.");
        setBusy(false);
      });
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
          Öğrenci hesabı oluştur.
        </p>
      </div>

      <p className="mt-6 rounded-md border border-stone-300 bg-surface px-3 py-2.5 text-xs leading-relaxed text-stone-600">
        Kayıt yalnızca öğrenciler içindir. Ad Soyad, hocanın teslimlerde kullandığı
        adla <span className="font-semibold text-stone-800">birebir aynı</span> olmalı.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-3">
        <div>
          <label htmlFor="displayName" className="mb-1 block text-xs font-semibold text-stone-700">
            Ad Soyad
          </label>
          <input
            id="displayName"
            type="text"
            maxLength={60}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="örn: Can"
            className="w-full rounded-md border border-stone-300 bg-paper px-3 py-2 text-sm outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/15"
          />
        </div>

        <div>
          <label htmlFor="username" className="mb-1 block text-xs font-semibold text-stone-700">
            Kullanıcı adı
          </label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="örn: can"
            className="w-full rounded-md border border-stone-300 bg-paper px-3 py-2 text-sm outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/15"
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1 block text-xs font-semibold text-stone-700">
            Şifre
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="en az 6 karakter"
            className="w-full rounded-md border border-stone-300 bg-paper px-3 py-2 text-sm outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/15"
          />
        </div>

        <div>
          <label htmlFor="password2" className="mb-1 block text-xs font-semibold text-stone-700">
            Şifre (tekrar)
          </label>
          <input
            id="password2"
            type="password"
            autoComplete="new-password"
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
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
          {busy ? "Kayıt oluşturuluyor…" : "Kayıt ol"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-stone-600">
        Zaten hesabın var mı?{" "}
        <Link href="/login" className="font-semibold text-ink underline-offset-4 hover:underline">
          Giriş yap →
        </Link>
      </p>
    </div>
  );
}
