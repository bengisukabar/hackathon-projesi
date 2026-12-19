// Docker sandbox'ta gizli testleri çalıştırır. Ağ kapalı, salt-okunur, kaynak sınırlı.
// Docker yalnızca sunucuda (Linux VM) vardır; lokalde yoksa anlamlı hata döner.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtempSync, writeFileSync, rmSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestResult, FailedTest } from "./types";

const execFileAsync = promisify(execFile);

const IMAGE = process.env.SANDBOX_IMAGE || "grader-python";
const SANDBOX_UID = process.env.SANDBOX_UID || "1001";
const TIMEOUT_MS = Number(process.env.SANDBOX_TIMEOUT_MS || 30_000);
const INNER_TIMEOUT_S = 25; // container içindeki `timeout`
const MAX_RAW_OUTPUT = 4000;

function toInt(output: string, re: RegExp): number {
  const m = output.match(re);
  return m ? parseInt(m[1], 10) : 0;
}

/** pytest -q --tb=short çıktısını TestResult'a çevirir. */
export function parsePytestOutput(output: string): TestResult {
  const passed = toInt(output, /(\d+) passed/);
  const failed = toInt(output, /(\d+) failed/);
  const errors = toInt(output, /(\d+) errors?\b/);
  const total = passed + failed + errors;

  const failedTests: FailedTest[] = [];
  // Hata başlıkları: "______ test_adi ______"
  const headerRe = /^_{3,} (.+?) _{3,}$/gm;
  const headers: { name: string; index: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = headerRe.exec(output)) !== null) {
    headers.push({ name: m[1].trim(), index: m.index });
  }
  for (let i = 0; i < headers.length; i++) {
    const start = headers[i].index;
    const end = i + 1 < headers.length ? headers[i + 1].index : output.length;
    const block = output.slice(start, end);
    // Blok içindeki son "E   ..." satırı kök hata mesajıdır.
    const eLines = block.match(/^E\s+.*$/gm);
    const message = eLines
      ? eLines[eLines.length - 1].replace(/^E\s+/, "").trim()
      : "Test başarısız (ayrıntı için ham çıktıya bakın).";
    failedTests.push({ name: headers[i].name, message: message.slice(0, 300) });
  }

  // Başlık yoksa ama hata/başarısızlık varsa (örn. toplama/sözdizimi hatası).
  if (failedTests.length === 0 && (failed > 0 || errors > 0)) {
    const errLine = output.match(/^E\s+(.*)$/m);
    failedTests.push({
      name: "collection_error",
      message: errLine ? errLine[1].trim().slice(0, 300) : "Testler toplanamadı.",
    });
  }

  return {
    passed,
    total,
    failed: failedTests,
    rawOutput: output.slice(-MAX_RAW_OUTPUT),
  };
}

export interface RunTestsOptions {
  codeDir: string; // öğrenci kodunun bulunduğu klasör (salt-okunur mount)
  hiddenTests: string; // test_hidden.py içeriği
}

/**
 * Gizli testleri Docker sandbox'ta çalıştırır.
 * Docker yoksa veya imaj bulunamazsa açıklayıcı bir Error fırlatır.
 */
export async function runTests(opts: RunTestsOptions): Promise<TestResult> {
  const testsDir = mkdtempSync(join(tmpdir(), "ders-tests-"));
  chmodSync(testsDir, 0o755); // mkdtempSync 700 verir; container'daki runner (uid 1001) /tests'i okuyamaz.
  writeFileSync(join(testsDir, "test_hidden.py"), opts.hiddenTests, "utf8");

  const innerCmd =
    "cp -r /src/. /work/ 2>/dev/null; cp /tests/test_hidden.py /work/ && cd /work && " +
    `timeout ${INNER_TIMEOUT_S} python -m pytest -q --tb=short -p no:cacheprovider test_hidden.py`;

  const args = [
    "run", "--rm",
    "--network", "none",
    "--memory", "256m",
    "--cpus", "1",
    "--pids-limit", "64",
    "--read-only",
    "--tmpfs", `/work:rw,exec,size=64m,uid=${SANDBOX_UID},gid=${SANDBOX_UID},mode=0755`,
    "--tmpfs", "/tmp:rw,size=32m,mode=1777",
    "-e", "HOME=/tmp",
    "-e", "PYTHONDONTWRITEBYTECODE=1",
    "-v", `${opts.codeDir}:/src:ro`,
    "-v", `${testsDir}:/tests:ro`,
    IMAGE,
    "sh", "-c", innerCmd,
  ];

  try {
    const { stdout, stderr } = await execFileAsync("docker", args, {
      timeout: TIMEOUT_MS,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
    });
    return parsePytestOutput(`${stdout}\n${stderr}`);
  } catch (err: any) {
    // pytest başarısızlıkta exit!=0 döner; stdout yine de dolu olur → parse et.
    if (err && typeof err.stdout === "string" && /passed|failed|error/i.test(err.stdout + (err.stderr ?? ""))) {
      return parsePytestOutput(`${err.stdout}\n${err.stderr ?? ""}`);
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (/ENOENT|not found/i.test(msg)) {
      throw new Error("Docker bulunamadı. Sandbox yalnızca sunucuda (VM) çalışır.");
    }
    if (/killed|timed out|SIGTERM|ETIMEDOUT/i.test(msg)) {
      throw new Error(`Sandbox zaman aşımına uğradı (${TIMEOUT_MS} ms).`);
    }
    if (/No such image|Unable to find image|pull access/i.test(msg)) {
      throw new Error(`'${IMAGE}' Docker imajı yok. 'docker build -t ${IMAGE} ./sandbox' çalıştırın.`);
    }
    const stderr = typeof err?.stderr === "string" ? err.stderr.trim() : "";
    const detail = stderr ? `${msg} | stderr: ${stderr}` : msg;
    throw new Error(`Sandbox çalıştırılamadı: ${detail.slice(0, 400)}`);
  } finally {
    rmSync(testsDir, { recursive: true, force: true });
  }
}
