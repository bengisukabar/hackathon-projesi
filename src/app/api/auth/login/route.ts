import bcrypt from "bcryptjs";
import { getUserByUsername } from "@/lib/db";
import { json, errorJson, getClientIp, rateLimit } from "@/lib/http";
import { signSession, buildSessionCookie } from "@/lib/auth";
import type { LoginBody, SessionUser } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // Rate limit: IP başına dakikada 10 deneme (kaba kuvvet koruması).
  const ip = getClientIp(req);
  if (!rateLimit(`login:${ip}`, 10, 60_000)) {
    return errorJson("Çok fazla giriş denemesi. Lütfen bir dakika sonra tekrar deneyin.", 429);
  }

  let body: LoginBody;
  try {
    body = (await req.json()) as LoginBody;
  } catch {
    return errorJson("Geçersiz istek gövdesi (JSON bekleniyor).");
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!username || !password) {
    return errorJson("Kullanıcı adı ve şifre zorunludur.");
  }

  // Kullanıcı yok ya da şifre yanlış → aynı mesaj (kullanıcı adı sızdırma).
  const user = getUserByUsername(username);
  const ok = user ? await bcrypt.compare(password, user.password_hash) : false;
  if (!user || !ok) {
    return errorJson("Kullanıcı adı veya şifre hatalı.", 401);
  }

  const sessionUser: SessionUser = {
    id: user.id,
    username: user.username,
    role: user.role,
    displayName: user.display_name,
    studentName: user.student_name ?? undefined,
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
