// Güvenli git clone. Yalnızca https://github.com/ adresleri, 20 sn timeout, 5MB limit.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { statSync, readdirSync } from "node:fs";
import { join } from "node:path";

const execFileAsync = promisify(execFile);

const ALLOWED_PREFIX = "https://github.com/";
const CLONE_TIMEOUT_MS = 20_000;
const MAX_REPO_BYTES = 5 * 1024 * 1024;

/** URL whitelist + path traversal / kimlik bilgisi kontrolü. */
export function isAllowedRepoUrl(url: string): boolean {
  if (typeof url !== "string" || !url.startsWith(ALLOWED_PREFIX)) return false;
  if (url.includes("..") || /\s/.test(url)) return false;
  // Kullanıcı:parola@ veya başka host enjeksiyonunu engelle.
  return /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(\.git)?\/?$/.test(url);
}

function dirSizeBytes(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      total += dirSizeBytes(full);
    } else if (entry.isFile()) {
      total += statSync(full).size;
    }
    if (total > MAX_REPO_BYTES) return total; // erken çık
  }
  return total;
}

/**
 * repoUrl'i destDir'e sığ (depth=1) klonlar.
 * Güvenli değilse, timeout olursa veya 5MB aşılırsa hata fırlatır.
 */
export async function cloneRepo(repoUrl: string, destDir: string): Promise<void> {
  if (!isAllowedRepoUrl(repoUrl)) {
    throw new Error("Yalnızca https://github.com/ adresleri klonlanabilir.");
  }
  try {
    await execFileAsync(
      "git",
      ["clone", "--depth", "1", "--single-branch", repoUrl, destDir],
      {
        timeout: CLONE_TIMEOUT_MS,
        maxBuffer: 4 * 1024 * 1024,
        // Kimlik doğrulama istemi beklememek için (özel repo → hızlı hata).
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
        windowsHide: true,
      },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/timed out|ETIMEDOUT|SIGTERM/i.test(msg)) {
      throw new Error("Repo klonlama zaman aşımına uğradı (20 sn).");
    }
    throw new Error(`Repo klonlanamadı: ${msg.slice(0, 200)}`);
  }

  if (dirSizeBytes(destDir) > MAX_REPO_BYTES) {
    throw new Error("Repo 5MB boyut sınırını aşıyor.");
  }
}
