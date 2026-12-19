// Demo giriş hesaplarını SADECE `users` tablosuna ekler. Tekrar çalıştırılabilir (upsert).
// LLM'e, pipeline'a veya diğer tablolara DOKUNMAZ.
// Çalıştır:  npm run seed:users
//
// student_name alanları, seed.ts'teki öğrenci adlarıyla (ve dolayısıyla
// submissions.student_name ile) BİREBİR aynı olmalı; yoksa öğrenci kendi
// teslimini göremez.
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

interface SeedUser {
  id: string;
  username: string;
  password: string;
  role: "teacher" | "student";
  displayName: string;
  studentName?: string;
}

const USERS: SeedUser[] = [
  { id: "user_hoca", username: "hoca", password: "hoca123", role: "teacher", displayName: "Hoca" },
  { id: "user_ayse", username: "ayse", password: "ogrenci123", role: "student", displayName: "Ayşe", studentName: "Ayşe" },
  { id: "user_mehmet", username: "mehmet", password: "ogrenci123", role: "student", displayName: "Mehmet", studentName: "Mehmet" },
  { id: "user_zeynep", username: "zeynep", password: "ogrenci123", role: "student", displayName: "Zeynep", studentName: "Zeynep" },
  { id: "user_can", username: "can", password: "ogrenci123", role: "student", displayName: "Can", studentName: "Can" },
  { id: "user_elif", username: "elif", password: "ogrenci123", role: "student", displayName: "Elif", studentName: "Elif" },
];

const SALT_ROUNDS = 10;

// username UNIQUE → çakışmada mevcut satırı günceller (id korunur). Tekrar çalıştırılabilir.
const upsert = db.prepare(`
  INSERT INTO users (id, username, password_hash, role, display_name, student_name)
  VALUES (@id, @username, @password_hash, @role, @display_name, @student_name)
  ON CONFLICT(username) DO UPDATE SET
    password_hash = excluded.password_hash,
    role          = excluded.role,
    display_name  = excluded.display_name,
    student_name  = excluded.student_name
`);

function main() {
  for (const u of USERS) {
    upsert.run({
      id: u.id,
      username: u.username,
      password_hash: bcrypt.hashSync(u.password, SALT_ROUNDS),
      role: u.role,
      display_name: u.displayName,
      student_name: u.studentName ?? null,
    });
    console.log(`✓ ${u.username} (${u.role})`);
  }
  console.log(`\n${USERS.length} demo hesabı hazır. Hesaplar: hoca/hoca123, <öğrenci>/ogrenci123`);
}

main();
