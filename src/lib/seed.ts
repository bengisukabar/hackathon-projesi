// Demo ödevi + 5 öğrenciyi `paste` olarak ekler ve GERÇEK pipeline'ı çalıştırır (sahte puan yok).
// Çalıştır:  npm run seed          → eksik olanları ekler/değerlendirir (tekrar çalıştırılabilir)
//            npm run seed -- --reset → tüm tabloları temizleyip baştan kurar
// NOT: Grader run_tests (Docker) ve LLM gerektirir; sunumdan önce bir kez çalıştırılır.
import "@/lib/llm"; // .env'i erken yükle (loadEnvFile side-effect)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { db, toJson } from "@/lib/db";
import { runGrader } from "@/agents/grader";
import { runAnalyzer } from "@/agents/analyzer";

const DEMO = join(process.cwd(), "demo");
export const ASSIGNMENT_ID = "asg_fib";

const STUDENTS = [
  { dir: "ayse", name: "Ayşe" },
  { dir: "mehmet", name: "Mehmet" },
  { dir: "zeynep", name: "Zeynep" },
  { dir: "can", name: "Can" },
  { dir: "elif", name: "Elif" },
];

function resetDb(): void {
  db.exec(`
    DELETE FROM coach_feedback;
    DELETE FROM class_analysis;
    DELETE FROM agent_traces;
    DELETE FROM submissions;
    DELETE FROM assignments;
  `);
}

async function main() {
  const doReset = process.argv.includes("--reset");
  if (doReset) {
    resetDb();
    console.log("DB temizlendi (--reset).");
  }

  // ---------- Ödev ----------
  const aj = JSON.parse(readFileSync(join(DEMO, "assignment.json"), "utf8"));
  const hiddenTests = readFileSync(join(DEMO, "hidden", "test_hidden.py"), "utf8");

  const exists = db.prepare("SELECT id FROM assignments WHERE id = ?").get(ASSIGNMENT_ID);
  if (!exists) {
    db.prepare(
      "INSERT INTO assignments (id, title, description, rubric, hidden_tests) VALUES (?, ?, ?, ?, ?)",
    ).run(ASSIGNMENT_ID, aj.title, aj.description, toJson(aj.rubric), hiddenTests);
    console.log(`Ödev eklendi: ${aj.title}`);
  } else {
    console.log("Ödev zaten var, atlandı.");
  }

  // ---------- Öğrenciler (paste) ----------
  const toGrade: string[] = [];
  for (const s of STUDENTS) {
    const already = db
      .prepare("SELECT id FROM submissions WHERE assignment_id = ? AND student_name = ?")
      .get(ASSIGNMENT_ID, s.name);
    if (already) {
      console.log(`- ${s.name}: zaten var, atlandı.`);
      continue;
    }
    const code = readFileSync(join(DEMO, "students", s.dir, "fib.py"), "utf8");
    const id = `sub_${s.dir}`;
    db.prepare(
      `INSERT INTO submissions (id, assignment_id, student_name, source, code, status, error_tags, approval_status)
       VALUES (?, ?, ?, 'paste', ?, 'queued', '[]', 'pending')`,
    ).run(id, ASSIGNMENT_ID, s.name, code);
    toGrade.push(id);
    console.log(`+ ${s.name}: eklendi (${id}).`);
  }

  if (toGrade.length === 0) {
    console.log("\nDeğerlendirilecek yeni teslim yok. Seed tamam.");
    return;
  }

  // ---------- Gerçek pipeline: sırayla Grader, sonra tek Analyzer ----------
  // Bütçe/limit koruması: teslimler arasında 2 sn bekle (hız limiti nefesi).
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < toGrade.length; i++) {
    const id = toGrade[i];
    if (i > 0) await sleep(2000);
    console.log(`\n▶ Grader çalışıyor: ${id}`);
    await runGrader(id);
  }

  console.log("\n▶ Analyzer çalışıyor…");
  await runAnalyzer(ASSIGNMENT_ID);

  console.log("\n✓ Seed tamam. Değerlendirilen teslim sayısı:", toGrade.length);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("\nSeed hatası:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
