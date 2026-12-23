/* Vercel Serverless Function — SubQ Snap (Decisions) + optional Savant (Detail)
   Resmî ÖSD Zertifikat A2 Auswertungsbogen (A/TL/K/T/L/F, max 15 P.)temelinde.
   SUBQ_API_KEY yalnızca sunucu ortam değişkeninde tutulur, istemciye asla gönderilmez. */
const SUBQ = "https://api.subq.ai/v1";

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.statusCode = 405;
    return res.end(JSON.stringify({ aiAvailable: false, reason: "method" }));
  }
  const key = process.env.SUBQ_API_KEY;
  if (!key) return res.end(JSON.stringify({ aiAvailable: false, reason: "no_key" }));

  let body;
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {}); }
  catch (_) { res.statusCode = 400; return res.end(JSON.stringify({ aiAvailable: false, reason: "bad_json" })); }
  const task = body.task || {};
  const text = String(body.text || "").slice(0, 6000);
  if (!text.trim()) { res.statusCode = 400; return res.end(JSON.stringify({ aiAvailable: false, reason: "empty" })); }

  const aLevels = [
    "n. b. – weniger als 50 % der Vorgaben berücksichtigt oder nur zitierend übernommen",
    "-2 – Aufgabe teilweise erfüllt, z. B. nur 2 von 4 Fragen ausreichend",
    "-1 – Aufgabe zum großen Teil erfüllt, z. B. 3 von 4 Fragen ausreichend",
    "0 – Aufgabe vollständig ohne relevante Auslassungen erfüllt",
    "+1 – mehr als ausreichend, 4 Fragen ausreichend plus eigenständige Mehrleistung"
  ];
  const twoLevels = ["0 – trifft kaum/nicht zu", "1 – trifft teilweise zu", "2 – trifft voll/überwiegend zu"];
  const fiveLevels = [
    "0 – trifft kaum/nicht zu, Verständnis erheblich beeinträchtigt",
    "1 – trifft kaum zu, viele schwere Fehler",
    "2 – trifft teilweise zu",
    "3 – trifft in hohem Maße zu",
    "4 – trifft in hohem Maße/überwiegend zu",
    "5 – trifft voll zu"
  ];

  const payload = {
    model: "subq-snap-latest",
    store: false,
    state: {
      pruefung: "ÖSD Zertifikat A2 – Schriftlicher Ausdruck, Aufgabe 1 (Antwort auf E-Mail, ca. 50 Wörter, 4 Fragen)",
      auswertungsbogen: "A (Aufgabe) +1/0/-1/-2/n.b.; TL ≥40 Wörter 0 Abzug; K 0-2; T 0-2; L 0-5; F (FG Morphologie, F→ Syntax, FO Orthografie/Interpunktion) 0-5; max 15 Punkte",
      situation: task.situation || "",
      fragen: task.bullets || [],
      register: task.register || "informell",
      schuelertext: text
    },
    questions: {
      A: { type: "score", instructions: "Bewerte die inhaltliche Aufgabenerfüllung nach dem ÖSD-A2-Auswertungsbogen: Wie viele der 4 Fragen sind im Umfang ausreichend und eigenständig (nicht nur zitierend) beantwortet?", criteria: aLevels },
      K: { type: "score", instructions: "Kommunikative Angemessenheit/Textsorte: Anrede, Grußformel, Bezug auf den Impulstext, Register (du/Sie), Ton.", criteria: twoLevels },
      T: { type: "score", instructions: "Textaufbau/Textkohärenz: kohärent, logisch-stringent, unterschiedliche Satzanfänge/-strukturen/-verknüpfungen.", criteria: twoLevels },
      L: { type: "score", instructions: "Lexik: passende, verständliche Wortwahl für vertraute Alltagsthemen auf A2-Niveau.", criteria: fiveLevels },
      F: { type: "score", instructions: "Formale Richtigkeit (Morphologie, Syntax, Orthografie, Interpunktion). Zähle nur Fehler, die die Verständlichkeit oder elementare A2-Regeln betreffen.", criteria: fiveLevels },
      niveau: {
        type: "choice",
        instructions: "Welches CEFR-Niveau entspricht der Leistung am ehesten?",
        criteria: { A1: "elementar, viele Grundfehler", A2: "einfache Alltagskommunikation, typische A2-Fehler", B1: "sicher, kaum Fehler" }
      },
      naechste_stufe: {
        type: "noul",
        instructions: "Sollte die nächste Aufgabe schwerer sein?",
        criteria: { true: "12/15 Punkte oder mehr", false: "unter 12/15 Punkten zuerst festigen" }
      }
    }
  };

  try {
    const r = await fetch(SUBQ + "/systemone", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const code = data?.detail?.error_type || "";
      return res.end(JSON.stringify({
        aiAvailable: false,
        reason: r.status === 402 || code === "insufficient_credits" ? "credits" : (r.status === 401 || r.status === 403 ? "auth" : "error")
      }));
    }

    const a = data.answers || {};
    const idx = (obj, offset) => typeof obj?.score === "number" ? Math.round(obj.score) - offset : null;
    const crit = {
      A: idx(a.A, 0),  // 0..4 → -2..+1, 0 = n.b.
      K: idx(a.K, 0),
      T: idx(a.T, 0),
      L: idx(a.L, 0),
      F: idx(a.F, 0)
    };
    const nb = crit.A === 0;
    if (nb) crit.A = -2;

    // Frontend TL (Textlänge) düşümünü kesin kural ile uygular; burada TL=0 varsayılır
    const p = Math.max(0, Math.min(15, (crit.A ?? 0) + (crit.K ?? 0) + (crit.T ?? 0) + (crit.L ?? 0) + (crit.F ?? 0)));
    const verdict = nb
      ? "n. b.: Weniger als 50 % der vorgegebenen Fragen erfüllt bzw. überwiegend nur abgeschrieben → 0 Punkte."
      : p >= 12 ? `Sehr sicher: ${p}/15 P. nach ÖSD-Auswertungsbogen — bereit für die nächste Stufe.`
        : p >= 8 ? `A2 im Zielbereich: ${p}/15 P. Aufgabe konsequent zu Ende schreiben und Formalia prüfen.`
          : `Noch üben: ${p}/15 P. Zuerst alle 4 Fragen vollständig beantworten (Aufgabe bringt den größten Anteil).`;

    let feedback = [];
    if (body.detail === true) {
      try {
        const sv = await fetch(SUBQ + "/chat/completions", {
          method: "POST",
          headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "subq-savant-latest",
            reasoning_effort: "low",
            max_output_tokens: 650,
            messages: [
              { role: "system", content: "Du bist eine strenge ÖSD-A2-Prüferin. Antworte AUSSCHLIESSLICH mit einem JSON-Array von 2 bis 4 Objekten: {\"type\":\"err\"|\"ok\",\"title\":\"Kriterium + kurzer Titel auf Deutsch\",\"text\":\"maximal 2 Sätze auf Deutsch mit konkreter Korrektur\"}. Fokus zuerst auf Aufgabenerfüllung (alle 4 Fragen), dann Register und Formale Richtigkeit. Keine Markdown-Auszeichnung." },
              { role: "user", content: "Situation: " + JSON.stringify(task.situation || "") + "\n4 Fragen: " + JSON.stringify(task.bullets || []) + "\nRegister: " + (task.register || "informell") + "\nText:\n" + text }
            ]
          })
        });
        if (sv.ok) {
          const sj = await sv.json();
          const clean = (sj.choices?.[0]?.message?.content || "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
          const parsed = JSON.parse(clean);
          if (Array.isArray(parsed)) feedback = parsed.slice(0, 4).filter(x => x && x.title && x.text);
        }
      } catch (_) { /* Savant optional */ }
    }

    return res.end(JSON.stringify({
      aiAvailable: true,
      ai: { criteria: crit, nb, nbReason: nb ? "Aufgabe (A): n. b." : "", total15: p, cefr: a.niveau?.choice || null, verdict, nextHarder: typeof a.naechste_stufe?.noul === "number" ? a.naechste_stufe.noul >= 0.6 : null, feedback },
      usage: data.usage || null
    }));
  } catch (_) {
    return res.end(JSON.stringify({ aiAvailable: false, reason: "network" }));
  }
};
