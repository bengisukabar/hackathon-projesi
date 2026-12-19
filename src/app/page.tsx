import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { verifySession, SESSION_COOKIE } from "@/lib/auth";

// Rol bazlı giriş: hoca → /teacher, öğrenci → /student, girişsiz → /login.
export default async function Home() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  const user = await verifySession(token);
  if (!user) redirect("/login");
  redirect(user.role === "teacher" ? "/teacher" : "/student");
}
