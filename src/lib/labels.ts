// Hata etiketlerinin insan-okur Türkçe karşılıkları.
// Tek doğru kaynak: grader.ts'teki ERROR_TAGS enum'ının tamamını kapsar.
// (type-only import; istemci paketine node bağımlılığı sızmaz. Enum büyürse
//  Record eksik kalır ve tsc derlemeyi kırar — böylece senkron kalırlar.)
import type { ERROR_TAGS } from "@/agents/grader";

export type ErrorTag = (typeof ERROR_TAGS)[number];

export const ERROR_TAG_LABELS: Record<ErrorTag, string> = {
  missing_base_case: "Eksik taban durumu",
  off_by_one: "Sınır hatası (±1)",
  no_recursion: "Özyineleme kullanılmamış",
  missing_input_validation: "Girdi doğrulaması eksik",
  wrong_exception: "Yanlış istisna türü",
  poor_naming: "Zayıf isimlendirme",
  inefficient: "Verimsiz çözüm",
  syntax_error: "Sözdizimi hatası",
};

/** Etiketin Türkçe karşılığını döndürür; sözlükte yoksa etiketi olduğu gibi gösterir. */
export function tagLabel(tag: string): string {
  return ERROR_TAG_LABELS[tag as ErrorTag] ?? tag;
}
