/* Vercel Serverless Function — Ücretsiz AI + sıkı ÖSD A2 kural motoru
   Anahtar gerektirmez: Pollinations ücretsiz uç noktası (openai-fast).
   Yalnızca kriter puanları ve genel yorum üretir; satır içi hata işaretlemesi
   istemcideki sıkı kural motoruna aittir (yanlış AI iddiası öğrenciyi yanıltmaz). */
const POLLINATIONS = "https://text.pollinations.ai/openai";

function clampInt(v, lo, hi) { return Math.max(lo, Math.min(hi, Math.round(v))); }

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.end(JSON.stringify({ aiAvailable: false, reason: "method" }));

  let body;
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {}); }
  catch (_) { res.statusCode = 400; return res.end(JSON.stringify({ aiAvailable: false, reason: "bad_json" })); }
  const task = body.task || {};
  const text = String(body.text || "").slice(0, 6000);
  if (!text.trim()) { res.statusCode = 400; return res.end(JSON.stringify({ aiAvailable: false, reason: "empty" })); }

  const rubric = `Sen katı bir ÖSD Zertifikat A2 Schreiben değerlendiricisisin. Yalnızca geçerli JSON döndür, asla başka metin veya markdown yazma.
Resmî ÖSD 15 puan tablosu (TL hariç):
- A (Aufgabe): ÖNEMLİ: Kural motorunun "kapsam" bilgisini esas al. 4 maddenin 4'ü de öğrencinin kendi cümleleriyle cevaplanmışsa A kesinlikle 0 veya +1 olur, ASLA "nb" veya negatif verme. "nb" yalnızca kapsam 2/4 veya daha azsa ya da maddeler kelimesi kelimesine kopyalanmışsa. 4/4=0, 4/4+ekstra=+1, 3/4=-1, 2/4=-2.
- K (Textsorte/Register): 0-2 (Anrede, Gruß, du/Sie, Impulstext'e uygunluk)
- T (Kohärenz): 0-2 (cümle sayısı, bağlaç, akış)
- L (Lexik): 0-5 (A2 kelime çeşitliliği ve uygunluğu)
- F (Formale Richtigkeit): 0-5 (artikel/kasus, fiil konumu, Perfekt, yazım, noktalama; anlaşılabilirliği bozan ciddi hataları cezalandır)
- cefr: "A1" | "A2" | "A2+" | "B1"
- comment: Türkçe tek cümlelik genel öneri (belirli bir kelime veya hata uydurma; yalnızca genel yönlendirme)
Kural motorunun bulguları (referans): puan=${body.rule?.total ?? "?"}/100, kelime=${body.rule?.wordCount ?? "?"}, kapsam=${body.rule?.covered ?? "?"}/${body.rule?.bulletCount ?? "?"}, işaretli hata=${body.rule?.marks ?? 0}.
JSON şeması: {"A":0,"K":2,"T":1,"L":3,"F":3,"nb":false,"cefr":"A2","comment":"..."}`;

  const user = `Görev: ${task.title || ""}\nDurum: ${task.situation || ""}\n4 madde: ${JSON.stringify(task.bullets || [])}\nRegister: ${task.register || "informell"}\n\nÖğrenci metni:\n${text}`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 16000);
  try {
    const r = await fetch(POLLINATIONS, {
      method: "POST", signal: ctrl.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai-fast", temperature: 0.1,
        messages: [
          { role: "system", content: "Yalnızca JSON döndür." },
          { role: "user", content: rubric + "\n\n" + user }
        ]
      })
    });
    if (!r.ok) return res.end(JSON.stringify({ aiAvailable: false, reason: "ai_http_" + r.status }));
    const j = await r.json();
    const raw = j.choices?.[0]?.message?.content || "";
    const clean = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
    const obj = JSON.parse(clean);
    const nb = obj.nb === true || obj.A === "nb";
    const criteria = {
      A: nb ? -2 : clampInt(Number(obj.A) || 0, -2, 1),
      K: clampInt(Number(obj.K) || 0, 0, 2),
      T: clampInt(Number(obj.T) || 0, 0, 2),
      L: clampInt(Number(obj.L) || 0, 0, 5),
      F: clampInt(Number(obj.F) || 0, 0, 5)
    };
    const p = Math.max(0, Math.min(15, Object.values(criteria).reduce((x, y) => x + y, 0)));
    const cefr = ["A1", "A2", "A2+", "B1"].includes(obj.cefr) ? obj.cefr : null;
    const comment = typeof obj.comment === "string" ? obj.comment.slice(0, 240) : "";
    return res.end(JSON.stringify({
      aiAvailable: true, provider: "free-ai",
      ai: {
        criteria, nb, total15: p, cefr, comment, feedback: [],
        verdict: nb ? "AI: Görev kapsamı %50'nin altında (n. b.) → 0 puan."
          : `Ücretsiz AI + resmî ÖSD kural motoru: ${p}/15 P. (TL kural ile ayrı uygulanır).`
      }
    }));
  } catch (_) {
    return res.end(JSON.stringify({ aiAvailable: false, reason: "ai_unavailable" }));
  } finally { clearTimeout(timer); }
};
