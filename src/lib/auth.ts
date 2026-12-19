// Oturum = imzalı JWT, httpOnly cookie içinde. Sunucu HTTP üzerinden çalıştığı
// için secure=false (bkz. README notu); SameSite=Lax, 8 saat ömür.
// Bu dosya DB ve node:crypto / bcrypt İÇERMEZ; böylece Edge runtime'daki
// middleware.ts de verifySession'ı buradan kullanabilir (DB'siz doğrulama).
import { SignJWT, jwtVerify } from "jose";
import type { Role, SessionUser } from "./types";

export const SESSION_COOKIE = "ders_session";
const MAX_AGE_SECONDS = 8 * 60 * 60; // 8 saat

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "SESSION_SECRET tanımlı değil veya çok kısa (en az 16 karakter). .env dosyasına ekleyin.",
    );
  }
  return new TextEncoder().encode(secret);
}

/** SessionUser'ı imzalı bir JWT'ye çevirir (8 saat geçerli). */
export async function signSession(user: SessionUser): Promise<string> {
  return new SignJWT({
    username: user.username,
    role: user.role,
    displayName: user.displayName,
    ...(user.studentName ? { studentName: user.studentName } : {}),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(getSecret());
}

/** JWT'yi doğrular. Geçersiz/süresi dolmuşsa null döner (asla throw etmez). */
export async function verifySession(token: string | undefined | null): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    const role = payload.role;
    if (typeof payload.sub !== "string" || (role !== "teacher" && role !== "student")) {
      return null;
    }
    return {
      id: payload.sub,
      username: String(payload.username ?? ""),
      role,
      displayName: String(payload.displayName ?? ""),
      studentName: typeof payload.studentName === "string" ? payload.studentName : undefined,
    };
  } catch {
    return null; // imza hatası, süre dolması, bozuk token
  }
}

/** Cookie başlığından (ham) belirli bir cookie'yi okur. */
export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return undefined;
}

/** İstekteki oturum cookie'sinden SessionUser döner (yoksa/geçersizse null). */
export async function getSessionUser(req: Request): Promise<SessionUser | null> {
  return verifySession(readCookie(req, SESSION_COOKIE));
}

// ---------- Cookie başlıkları ----------
// secure=false: sunucu HTTP (https yok). Üretimde https arkasında true yapılmalı.
export function buildSessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${MAX_AGE_SECONDS}`;
}

export function buildClearCookie(): string {
  return `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

// ---------- Route korumaları ----------
// Başarısızlıkta hazır bir Response döndürürler; route şöyle kullanır:
//   const auth = await requireRole(req, "teacher");
//   if (auth instanceof Response) return auth;
//   const user = auth;
function authError(message: string, status: 401 | 403): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/** Giriş yapılmış olmasını şart koşar (herhangi bir rol). */
export async function requireAuth(req: Request): Promise<SessionUser | Response> {
  const user = await getSessionUser(req);
  if (!user) return authError("Giriş yapmanız gerekiyor.", 401);
  return user;
}

/** Giriş + belirli rolü şart koşar. Giriş yoksa 401, rol uymazsa 403. */
export async function requireRole(req: Request, role: Role): Promise<SessionUser | Response> {
  const user = await getSessionUser(req);
  if (!user) return authError("Giriş yapmanız gerekiyor.", 401);
  if (user.role !== role) return authError("Bu işlem için yetkiniz yok.", 403);
  return user;
}

/** Hoca her öğrencinin verisine erişebilir; öğrenci yalnızca kendi teslimine. */
export function canAccessStudentData(user: SessionUser, studentName: string): boolean {
  return user.role === "teacher" || user.studentName === studentName;
}

export { authError };
