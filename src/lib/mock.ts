// SADECE GELİŞTİRME İÇİN. Production'da asla kullanılmaz (bkz. api.ts: NEXT_PUBLIC_USE_MOCK).
// Sabit/sahte AI yanıtı puan kaybettirir — canlı sitede bu dosya devre dışı olmalı.
import type {
  Assignment, Submission, ClassAnalysis, CoachFeedback, TraceEvent, SessionUser,
} from "./types";

const now = () => new Date().toISOString();
export const MOCK_ASSIGNMENT_ID = "asg_fib";

// Geliştirmede api.me() için sahte oturum (varsayılan: hoca).
export const mockSessionUser: SessionUser = {
  id: "user_hoca",
  username: "hoca",
  role: "teacher",
  displayName: "Demo Hoca",
};

export const mockAssignment: Assignment = {
  id: MOCK_ASSIGNMENT_ID,
  title: "Özyinelemeli Fibonacci",
  description:
    "fib.py dosyasında fib(n) fonksiyonunu özyineleme kullanarak yazın. n negatifse veya tam sayı değilse ValueError fırlatın.",
  rubric: [
    { criterion: "Doğruluk", max: 40, description: "Gizli testleri geçme oranı" },
    { criterion: "Özyineleme ve base case", max: 25, description: "fib(0) ve fib(1) base case'leri" },
    { criterion: "Girdi doğrulama", max: 15, description: "Negatif / tam sayı olmayan girdide ValueError" },
    { criterion: "Okunabilirlik", max: 20, description: "İsimlendirme, sade yapı" },
  ],
  hiddenTests: "import pytest\nfrom fib import fib\n\ndef test_base_cases():\n    assert fib(0) == 0\n    assert fib(1) == 1\n# ...",
  createdAt: now(),
};

const CAN_CODE = `def h(x):
    if x == 1 or x == 2:
        return 1
    return h(x - 1) + h(x - 2)


def fib(x):
    if type(x) != int or x < 0:
        raise ValueError("hata")
    t = h(x)
    return t
`;

export const mockSubmissions: Submission[] = [
  {
    id: "sub_ayse", assignmentId: MOCK_ASSIGNMENT_ID, studentName: "Ayşe", source: "repo",
    repoUrl: "https://github.com/demo/ogrenci-ayse", status: "graded",
    testResult: { passed: 5, total: 5, failed: [], rawOutput: "5 passed in 0.01s" },
    graderScore: 96, errorTags: [], graderSummary: "Tüm testler geçti, base case'ler ve doğrulama eksiksiz.",
    breakdown: [
      { criterion: "Doğruluk", score: 40, max: 40, justification: "5/5 test geçti.", evidence: [{ test: "test_base_cases", note: "geçti" }] },
      { criterion: "Özyineleme ve base case", score: 25, max: 25, justification: "fib(0) ve fib(1) ayrı ayrı tanımlı.", evidence: [{ file: "fib.py", lineStart: 7, lineEnd: 11, note: "base case'ler" }] },
      { criterion: "Girdi doğrulama", score: 15, max: 15, justification: "Negatif ve tip kontrolü var.", evidence: [{ file: "fib.py", lineStart: 3, lineEnd: 6, note: "ValueError" }] },
      { criterion: "Okunabilirlik", score: 16, max: 20, justification: "Docstring var; doğrulama iki if'e bölünebilirdi.", evidence: [{ file: "fib.py", lineStart: 1, lineEnd: 2, note: "docstring" }] },
    ],
    approvalStatus: "approved", finalScore: 96, createdAt: now(), approvedAt: now(),
  },
  {
    id: "sub_mehmet", assignmentId: MOCK_ASSIGNMENT_ID, studentName: "Mehmet", source: "repo",
    repoUrl: "https://github.com/demo/ogrenci-mehmet", status: "graded",
    testResult: {
      passed: 2, total: 5, rawOutput: "3 failed, 2 passed in 0.01s",
      failed: [
        { name: "test_base_cases", message: "ValueError: n negatif olmayan bir tam sayı olmalı" },
        { name: "test_small_values", message: "ValueError: n negatif olmayan bir tam sayı olmalı" },
        { name: "test_larger_value", message: "ValueError: n negatif olmayan bir tam sayı olmalı" },
      ],
    },
    graderScore: 46, errorTags: ["missing_base_case"],
    graderSummary: "fib(1) base case'i yok; fib(1) → fib(-1) çağrısı kendi doğrulamasına takılıyor.",
    approvalStatus: "pending", createdAt: now(),
  },
  {
    id: "sub_zeynep", assignmentId: MOCK_ASSIGNMENT_ID, studentName: "Zeynep", source: "paste",
    status: "graded",
    testResult: { passed: 2, total: 5, rawOutput: "3 failed, 2 passed", failed: [
      { name: "test_base_cases", message: "assert 1 == 0" },
      { name: "test_negative_raises", message: "DID NOT RAISE ValueError" },
      { name: "test_non_integer_raises", message: "TypeError: 'float' object cannot be interpreted as an integer" },
    ] },
    graderScore: 38, errorTags: ["no_recursion", "off_by_one", "missing_input_validation"],
    graderSummary: "Döngü kullanılmış (özyineleme yok), fib(0)=1 dönüyor, doğrulama yok.",
    approvalStatus: "pending", createdAt: now(),
  },
  {
    id: "sub_can", assignmentId: MOCK_ASSIGNMENT_ID, studentName: "Can", source: "repo",
    repoUrl: "https://github.com/demo/ogrenci-can", code: CAN_CODE, status: "graded",
    testResult: { passed: 4, total: 5, rawOutput: "1 failed, 4 passed", failed: [
      { name: "test_base_cases", message: "RecursionError: maximum recursion depth exceeded" },
    ] },
    graderScore: 55, errorTags: ["missing_base_case", "poor_naming"],
    graderSummary: "fib(0) için base case yok → sonsuz özyineleme. İsimler (h, x, t) anlamsız.",
    breakdown: [
      { criterion: "Doğruluk", score: 32, max: 40, justification: "4/5 test geçti.", evidence: [{ test: "test_base_cases", note: "RecursionError" }] },
      { criterion: "Özyineleme ve base case", score: 10, max: 25, justification: "Base case'ler 1 ve 2; fib(0) negatife iniyor.", evidence: [{ file: "fib.py", lineStart: 2, lineEnd: 4, note: "eksik base case" }] },
      { criterion: "Girdi doğrulama", score: 13, max: 15, justification: "type() kontrolü var ama mesaj belirsiz.", evidence: [{ file: "fib.py", lineStart: 8, lineEnd: 9, note: "ValueError(\"hata\")" }] },
      { criterion: "Okunabilirlik", score: 0, max: 20, justification: "h, x, t isimleri anlam taşımıyor.", evidence: [{ file: "fib.py", lineStart: 1, lineEnd: 10, note: "isimlendirme" }] },
    ],
    approvalStatus: "pending", createdAt: now(),
  },
  {
    id: "sub_elif", assignmentId: MOCK_ASSIGNMENT_ID, studentName: "Elif", source: "repo",
    repoUrl: "https://github.com/demo/ogrenci-elif", status: "graded",
    testResult: { passed: 4, total: 5, rawOutput: "1 failed, 4 passed", failed: [
      { name: "test_base_cases", message: "RecursionError: maximum recursion depth exceeded" },
    ] },
    graderScore: 40, errorTags: ["missing_base_case"],
    graderSummary: "fib(0) için base case yok → sonsuz özyineleme.",
    approvalStatus: "pending", createdAt: now(),
  },
];

export const mockAnalysis: ClassAnalysis = {
  assignmentId: MOCK_ASSIGNMENT_ID,
  updatedAt: now(),
  submissionCount: 5,
  averageScore: 55,
  summary: "Sınıfın %60'ı base case tanımında takıldı; özellikle fib(0) unutulmuş.",
  clusters: [
    { tag: "missing_base_case", label: "Eksik base case", count: 3, ratio: 0.6, students: ["Mehmet", "Can", "Elif"], description: "fib(0) veya fib(1) tanımlanmamış; özyineleme negatife iniyor." },
    { tag: "missing_input_validation", label: "Girdi doğrulama yok", count: 1, ratio: 0.2, students: ["Zeynep"], description: "Negatif ve tam sayı olmayan girdi kontrol edilmiyor." },
    { tag: "poor_naming", label: "Anlamsız isimlendirme", count: 1, ratio: 0.2, students: ["Can"], description: "Tek harfli isimler okunabilirliği düşürüyor." },
  ],
  flags: [
    {
      id: "flag_1", tag: "missing_base_case", submissionIds: ["sub_can", "sub_elif"],
      studentNames: ["Can", "Elif"], scores: [55, 40],
      message: "Can ve Elif'in kodu aynı base case hatasını içeriyor ve aynı testleri geçiyor (4/5), ancak puanlar 55 ve 40. 'Özyineleme ve base case' kriterini kontrol edin.",
      resolved: false,
    },
  ],
  nextLesson: {
    title: "Base case: özyinelemenin fren pedalı",
    concepts: ["Base case", "Özyinelemenin durma koşulu", "Edge case: n = 0"],
    steps: [
      { minute: "0-3", action: "Tahtaya fib(3) çağrı ağacını çizin; fib(1) ve fib(0)'da durması gerektiğini gösterin." },
      { minute: "3-7", action: "Can'ın versiyonunu (isimsiz) gösterip fib(0) çağrısını birlikte izleyin: neden hiç durmuyor?" },
      { minute: "7-10", action: "Öğrencilerden 'en küçük girdi ne olabilir?' sorusuyla kendi base case'lerini yazmalarını isteyin." },
    ],
    boardExample: {
      title: "Bu kod fib(0) için ne yapar?",
      code: "def fib(n):\n    if n == 1 or n == 2:\n        return 1\n    return fib(n-1) + fib(n-2)",
      question: "fib(0) çağrıldığında hangi değerlerle devam eder? Ne zaman durur?",
    },
  },
};

export const mockCoach: Record<string, CoachFeedback> = {
  sub_ayse: {
    submissionId: "sub_ayse", finalScore: 96,
    summary: "Harika iş! Tüm testleri geçtin ve base case'lerin net.",
    strengths: ["İki base case de doğru", "Girdi doğrulama eksiksiz", "Docstring yazmışsın"],
    whyPointsLost: ["Okunabilirlik: doğrulama mantığı biraz daha sade yazılabilirdi (-4)"],
    hints: [
      { level: 1, text: "Aynı fonksiyon fib(35) için neden yavaşlıyor sence?" },
      { level: 2, text: "Aynı fib(k) değerini kaç kez hesapladığına bak." },
      { level: 3, text: "Hesapladığın değerleri bir sözlükte saklarsan (memoization) ne değişir?" },
    ],
    practiceTask: { title: "Memoization ile hızlandır", description: "fib(35)'i 1 saniyenin altında hesaplayan bir versiyon yaz.", starterCode: "def fib_memo(n, cache=None):\n    ..." },
    createdAt: now(),
  },
};

// TracePanel geliştirmesi için sahte akış. Gerçekte SSE'den gelir.
export function mockTraceStream(submissionId: string, onEvent: (e: TraceEvent) => void): () => void {
  const steps: Omit<TraceEvent, "id" | "createdAt">[] = [
    { submissionId, agentName: "grader", kind: "tool_call", toolName: "clone_repo", status: "running", summary: "Repo klonlanıyor…" },
    { submissionId, agentName: "grader", kind: "tool_result", toolName: "clone_repo", status: "ok", summary: "Repo klonlandı (1 dosya)" },
    { submissionId, agentName: "grader", kind: "tool_call", toolName: "read_file", status: "ok", summary: "fib.py okundu (4 satır)" },
    { submissionId, agentName: "grader", kind: "tool_call", toolName: "run_tests", status: "running", summary: "Sandbox'ta testler çalışıyor…" },
    { submissionId, agentName: "grader", kind: "tool_result", toolName: "run_tests", status: "ok", summary: "3/5 test geçti", output: { passed: 3, total: 5 } },
    { submissionId, agentName: "grader", kind: "thought", status: "ok", summary: "Negatif girdi testleri başarısız → girdi doğrulama eksik." },
    { submissionId, agentName: "grader", kind: "tool_call", toolName: "score_criterion", status: "ok", summary: "Girdi doğrulama: 0/15" },
    { submissionId, agentName: "grader", kind: "final", status: "ok", summary: "Değerlendirme tamamlandı: 72/100" },
    { submissionId: null, agentName: "analyzer", kind: "tool_call", toolName: "get_all_submissions", status: "ok", summary: "Sınıf verisi okundu (6 teslim)" },
    { submissionId: null, agentName: "analyzer", kind: "final", status: "ok", summary: "Sınıf analizi ve 'İlk 10 Dakika' kartı güncellendi" },
  ];
  let i = 0;
  const timer = setInterval(() => {
    if (i >= steps.length) return clearInterval(timer);
    onEvent({ ...steps[i], id: i + 1, createdAt: now() });
    i++;
  }, 900);
  return () => clearInterval(timer);
}
