// Z.ai GLM tool-calling duman testi.
// Çalıştır: npm run test:llm   (.env içinde LLM_API_KEY dolu olmalı)
// Basit bir get_weather tool'u tanımlar, GLM'in bunu çağırmasını bekler,
// sahte bir sonuç geri besler ve modelin final cevabını yazdırır.
import { llm } from "@/lib/llm";
import type { LlmMessage, LlmToolDef } from "@/lib/llm";

const tools: LlmToolDef[] = [
  {
    type: "function",
    function: {
      name: "get_weather",
      description: "Belirtilen şehir için güncel hava durumunu döndürür.",
      parameters: {
        type: "object",
        properties: {
          city: { type: "string", description: "Şehir adı, örn. İstanbul" },
        },
        required: ["city"],
      },
    },
  },
];

async function main() {
  console.log(`[test:llm] Model: ${llm.model}`);
  console.log(`[test:llm] Base URL: ${process.env.LLM_BASE_URL || "https://api.z.ai/api/paas/v4"}`);

  const system =
    "Sen yardımcı bir asistansın. Hava durumu sorulursa get_weather tool'unu kullan.";
  const messages: LlmMessage[] = [
    { role: "user", content: "İstanbul'da hava bugün nasıl? Kısa cevap ver." },
  ];

  // 1. tur: modelin tool çağırmasını bekle.
  console.log("\n[1] İlk çağrı yapılıyor…");
  const first = await llm.chat({ system, messages, tools });

  if (first.toolCalls.length === 0) {
    console.error("❌ BAŞARISIZ: Model tool çağırmadı. Metin:", first.text);
    process.exit(1);
  }

  console.log(`✅ Tool çağrısı geldi (${first.toolCalls.length} adet):`);
  for (const call of first.toolCalls) {
    console.log(`   → ${call.name}(${JSON.stringify(call.args)})  id=${call.id}`);
  }

  // Asistan mesajını ve sahte tool sonucunu geçmişe ekle.
  messages.push({
    role: "assistant",
    content: first.text || null,
    tool_calls: (first.raw as any)?.tool_calls,
  });
  for (const call of first.toolCalls) {
    const fake = { city: call.args.city ?? "İstanbul", tempC: 12, condition: "parçalı bulutlu" };
    console.log(`   ← tool sonucu besleniyor: ${JSON.stringify(fake)}`);
    messages.push({
      role: "tool",
      tool_call_id: call.id,
      content: JSON.stringify(fake),
    });
  }

  // 2. tur: modelin final cevabını al.
  console.log("\n[2] Tool sonucuyla ikinci çağrı yapılıyor…");
  const second = await llm.chat({ system, messages, tools });

  if (!second.text || !second.text.trim()) {
    console.error("❌ BAŞARISIZ: Model final metin dönmedi.");
    process.exit(1);
  }

  console.log("✅ Final cevap:");
  console.log("   " + second.text.trim().replace(/\n/g, "\n   "));
  console.log("\n🎉 test:llm BAŞARILI — tool çağrısı ve sonuç döngüsü çalışıyor.");
}

main().catch((err) => {
  console.error("\n❌ test:llm HATA:", err instanceof Error ? err.message : err);
  process.exit(1);
});
