import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { db, getUserByUsername } from "@/lib/db";
import { errorJson, getClientIp, rateLimit } from "@/lib/http";
import { signSession, buildSessionCookie } from "@/lib/auth";
import type { RegisterBody, SessionUser } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const USERNAME_RE = /^[a-zA-Z0-9._]{3,30}$/;
const SALT_ROUNDS = 10;

export async function POST(req: Request) {
  // Rate limit: IP başına dakikada 5 kayıt.
  const ip = getClientIp(req);
  if (!rateLimit(`register:${ip}`, 5, 60_000)) {
    return errorJson("Çok fazla kayıt denemesi. Lütfen bir dakika sonra tekrar deneyin.", 429);
  }

  let body: RegisterBody;
  try {
    body = (await req.json()) as RegisterBody;
  } catch {
    return errorJson("Geçersiz istek gövdesi (JSON bekleniyor).");
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";

  // Doğrulama (rol ASLA istekten alınmaz; her zaman "student").
  if (!USERNAME_RE.test(username)) {
    return errorJson("Kullanıcı adı 3-30 karakter olmalı ve yalnızca harf, rakam, nokta ve alt çizgi içerebilir.");
  }
  if (password.length < 6) {
    return errorJson("Şifre en az 6 karakter olmalıdır.");
  }
  if (displayName.length < 2 || displayName.length > 60) {
    return errorJson("Ad Soyad 2 ile 60 karakter arasında olmalıdır.");
  }

  // Benzersizlik kontrolleri (net mesaj için; unique index yarış durumunda da korur).
  if (getUserByUsername(username)) {
    return errorJson("Bu kullanıcı adı zaten alınmış.", 409);
  }
  const existingByName = db
    .prepare("SELECT id FROM users WHERE student_name = ?")
    .get(displayName);
  if (existingByName) {
    return errorJson("Bu öğrenci adı zaten kayıtlı.", 409);
  }

  const id = `user_${randomUUID().slice(0, 12)}`;
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    db.prepare(
      `INSERT INTO users (id, username, password_hash, role, display_name, student_name)
       VALUES (?, ?, ?, 'student', ?, ?)`,
    ).run(id, username, passwordHash, displayName, displayName);
  } catch (err) {
    // Yarış durumu: unique index (username veya student_name) ihlali.
    const msg = err instanceof Error ? err.message : String(err);
    if (/student_name/i.test(msg)) return errorJson("Bu öğrenci adı zaten kayıtlı.", 409);
    if (/UNIQUE|constraint/i.test(msg)) return errorJson("Bu kullanıcı adı zaten alınmış.", 409);
    return errorJson("Kayıt oluşturulamadı.", 500);
  }

  const sessionUser: SessionUser = {
    id,
    username,
    role: "student",
    displayName,
    studentName: displayName,
  };

  const token = await signSession(sessionUser);
  return new Response(JSON.stringify({ user: sessionUser }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Set-Cookie": buildSessionCookie(token),
    },
  });
}
