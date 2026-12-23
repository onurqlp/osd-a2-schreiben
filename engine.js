/* ÖSD Zertifikat A2 — Schriftlicher Ausdruck: Aufgabe 1
   Bewertung nach offiziellem Auswertungsbogen (Vers. 4.0, max. 15 P. / min. 3 P.):
   TL Textlänge | A Aufgabe | K Kommunikative Angemessenheit/Textsorte |
   T Textaufbau/Kohärenz | L Lexik | F Formale Richtigkeit (FG/F→/FO) */
(function (global) {
  "use strict";

  const CONNECTORS = [
    "weil", "deshalb", "deswegen", "dann", "zuerst", "danach", "außerdem", "aber",
    "und", "wenn", "trotzdem", "auch", "noch", "schon", "gerne", "gern", "leider",
    "stattdessen", "am besten", "deshalb", "außerdem", "zum beispiel"
  ];
  const MODALS = ["kann", "kannst", "könnte", "muss", "musst", "möchte", "möchtest", "will", "willst", "soll", "sollst", "darf", "darfst"];
  const STOP = new Set(["ich","du","er","sie","es","wir","ihr","man","der","die","das","den","dem","des","ein","eine","einen","einem","einer","und","oder","aber","weil","dass","wenn","ist","bin","bist","sind","seid","war","waren","hat","habe","hast","haben","nicht","kein","keine","keinen","mit","zu","in","am","im","auf","für","von","bei","an","aus","nach","vor","über","bitte","leider","sehr","auch","noch","schon","das","was","wer","wie","wo","wann","warum","ob","ich","mein","meine","meinen","dein","deine","deinen"]);

  const MASC = [
    "montag","dienstag","mittwoch","donnerstag","freitag","samstag","sonntag",
    "januar","februar","märz","april","juni","juli","august","september","oktober","november","dezember",
    "termin","arzttermin","arzt","kurs","kochkurs","deutschkurs","freund","mitbewohner","hausmeister",
    "postbote","zug","schlüssel","salat","kuchen","tee","gang","platz","ausflug","dienst","tag","abend",
    "kollege","lehrer","herr","vorschlag","grund","termin","film","kino","verein","nachbar","hund","tisch","stuhl"
  ];
  const FEM = [
    "heizung","wohnung","schule","prüfung","feier","nachricht","bitte","frage","aufgabe","hausübung",
    "küche","zeit","verspätung","ordination","universität","personalabteilung","bewerbung","antwort",
    "hilfe","rückmeldung","unterlage","blume","kollegin","kursleiterin","nachbarin","freundin","stadt",
    "straße","woche","uhr","karte","karten","musik","zeitung","bibliothek","abteilung","stelle","straße"
  ];
  const NEUT = ["paket","haus","feld","wetter","wasser","geschenk","praktikum","gespräch","thema","beispiel","ende","büro","zimmer","buch","kind"];

  const LOWERCASE_NOUNS = Array.from(new Set(MASC.concat(FEM.filter(w => w !== "bitte"), NEUT, [
    "geburtstag","urlaub","einkauf","supermarkt","wohnzimmer","schlafzimmer","bahnhof","haupteingang",
    "postbote","hausmeister","volkshochschule","zutaten","preis","kursbüro","putzplan","geschirr","bad",
    "nachbarschaft","krankheit","haustür","kino","training","regentag","feierabend"
  ])));

  function fold(s) {
    return String(s || "")
      .toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u");
  }
  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function words(text) {
    return String(text || "").match(/[A-Za-zÄÖÜäöüß0-9]+(?:[-'][A-Za-zÄÖÜäöüß0-9]+)*/g) || [];
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function r1(n) { return Math.round(n * 10) / 10; }

  function hintGroups(task) {
    const hints = task.checkHints || [];
    const n = Math.max(1, (task.bullets || []).length);
    if (!hints.length) return Array.from({ length: n }, () => []);
    if (Array.isArray(hints[0])) return hints.slice(0, n);
    const groups = Array.from({ length: n }, () => []);
    hints.forEach((h, i) => groups[Math.floor(i * n / hints.length)].push(h));
    return groups;
  }

  function buildRules(text, register) {
    const rules = [];
    const add = (re, cat, label, tip, suggestion, sev) => {
      const rx = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
      let m;
      while ((m = rx.exec(text)) !== null) {
        if (!m[0]) { rx.lastIndex++; continue; }
        rules.push({ from: m.index, to: m.index + m[0].length, matched: m[0], category: cat, label, tip, suggestion: suggestion || "", sev: sev || 1 });
      }
    };

    /* --- FG: Morphologie (schwer) --- */
    // "ich" yalnızca cümle başında büyük yazılır; cümle ortasında küçük kalır
    add(/(^|[.!?]\s+)ich\b/g, "Orthografie", '"ich" cümle başında büyük yazılmalı', 'Cümle başında "Ich" büyük harfle yazılır.', "Ich", 0.6);
    LOWERCASE_NOUNS.forEach(noun => {
      add(new RegExp("\\b" + noun + "\\b", "g"), "Orthografie", `İsim küçük yazılmış: „${noun}“`, "Almancada tüm isimler büyük harfle başlar.", noun.charAt(0).toUpperCase() + noun.slice(1), 0.6);
    });
    MASC.forEach(n => add(new RegExp("\\b(eine|einer)\\s+(" + n + ")\\b", "gi"), "Morphologie",
      `Artikel–cinsiyet uyuşmazlığı`, `„${n}“ eril (der): ein / einen / einem / der kullan.`, "ein " + n, 1.5));
    FEM.forEach(n => add(new RegExp("\\b(ein|einen|einem)\\s+(" + n + ")\\b", "gi"), "Morphologie",
      `Artikel–cinsiyet uyuşmazlığı`, `„${n}“ feminin (die): eine / der / die kullan.`, "eine " + n, 1.5));
    NEUT.forEach(n => add(new RegExp("\\b(eine|einen)\\s+(" + n + ")\\b", "gi"), "Morphologie",
      `Artikel–cinsiyet uyuşmazlığı`, `„${n}“ nötr (das): ein / das / dem kullan.`, "ein " + n, 1.5));
    add(/\b(mit|bei|von|zu)\s+(mich|dich)\b/gi, "Morphologie", "Önlemden sonra yanlış Kasus", "mit / bei / von / zu'dan sonra Dativ: mir, dir.", "$1 mir / dir", 1.5);
    add(/\b(für|um|durch|ohne)\s+(mir|dir|dem|der)\b/gi, "Morphologie", "Önlemden sonra yanlış Kasus", "für / um / durch / ohne'dan sonra Akkusativ: mich, dich, den, die.", "Akkusativ kullan", 1.5);
    add(/\bmit\s+(einen|meinen|deinen|seinen)\b/gi, "Morphologie", '"mit" ile Dativ gerekir', '"mit" Dativ alır: mit einem, mit meinem.', "mit einem / meinem", 1.5);
    add(/\b(habe|hast|hat|haben|habt)\s+(\w+\s+)?(gegangen|gekommen|gefahren|geflogen|gelaufen|gestanden|aufgestanden|abgefahren|angekommen|eingeschlafen)\b/gi,
      "Morphologie", "Perfekt yardımcı fiili: sein gerekir", "Hareket / durum değişimi fiilleri 'sein' ile çekilir: bin gegangen, ist gekommen.", "bin / ist …", 1.6);
    add(/\b(bin|bist|ist|sind|seid)\s+(\w+\s+)?(gemacht|gekauft|geschrieben|gegessen|getrunken|gesehen|gehört|gesagt|gelesen|gearbeitet|gespielt|gewartet|geplant|bestellt|geschickt|erhalten)\b/gi,
      "Morphologie", "Perfekt yardımcı fiili: haben gerekir", "Geçişli fiillerin çoğu 'haben' ile çekilir: habe gekauft, habe geschrieben.", "habe / hat …", 1.6);
    add(/\bdas\s+(ich|du|er|sie|es|wir|ihr|man|weil|wenn)\b/gi,
      "Morphologie", '„das“ yerine „dass“', "Yan cümle bağlacı 'dass' iki s ile yazılır.", "dass", 1.4);
    add(/\bhab[e|en|t]\s+nicht\s+(ein|eine|einen|einem|einer)\b/gi,
      "Morphologie", "„nicht ein…“ yerine „kein…“", "İsimsiz olumsuzlukta Almanca 'kein' kullanılır: Ich habe keinen Termin.", "keinen / keine", 1.3);
    add(/\bkein(e|en|er|em|es)?\b[^.!?;]{0,45}\bnicht\b|\bnicht\b[^.!?;]{0,45}\bkein(e|en|er|em|es)?\b/gi,
      "Morphologie", "Çift olumsuzluk", "Almancada tek olumsuzluk yeterlidir: 'keinen Termin' VEYA 'nicht kommen'.", "tek olumsuzluk", 1.4);

    /* --- F→: Syntax (schwer) --- */
    add(/\bweil\s+(ich|du|er|sie|es|wir|ihr|man)\s+(bin|bist|ist|sind|seid|habe|hast|hat|haben|kann|kannst|muss|musst|will|willst|möchte|möchtest|soll|sollst|darf|darfst|gehe|gehst|geht|komme|kommst|fahre|fährst|mache|machst)\b/gi,
      "Syntax", "weil-cümlesinde fiil sonda değil", "„weil“ yan cümlesinde çekimli fiil en sona gider: weil ich krank bin.", "weil … bin / kann / habe", 1.8);
    add(/\bdass\s+(ich|du|er|sie|es|wir|ihr|man)\s+(kann|kannst|muss|musst|will|willst|möchte|möchtest|soll|sollst|darf|darfst|habe|hast|hat|haben|bin|bist|ist|sind|gehe|gehst|geht|komme|kommst)\b/gi,
      "Syntax", "dass-cümlesinde fiil sonda değil", "„dass“ yan cümlesinde modal / yardımcı fiil en sona gider: dass ich kommen kann.", "dass … kommen kann", 1.8);
    add(/\b(ich|du|er|sie|wir|ihr)\s+(morgen|heute|gestern|jetzt|leider|normalerweise|wahrscheinlich|vielleicht|nächste woche|am wochenende)\s+(gehe|geht|gehen|komme|kommt|kommen|fahre|fährt|mache|macht|machen|habe|hast|hat|haben|bin|bist|ist|sind|kann|kannst|muss|musst|möchte|möchtest|will|willst|soll|sollst|arbeite|arbeiten|warte|warten|schreibe|schreiben)\b/gi,
      "Syntax", "V2 kuralı ihlali (fiil 2. sırada değil)", "Ana cümlede çekimli fiil 2. öğedir: Ich gehe morgen … / Leider kann ich …", "Ich … morgen", 1.7);
    add(/\b(ich|du|er|sie|wir|ihr)\s+(an|aus|ab|auf|mit|zu|vor|zurück|heim)\s+(komme|kommst|kommt|gehe|gehst|geht|fahre|fährst|fährt|mache|machst|macht|stehe|stehst|steht|rufe|rufst|ruft)\b/gi,
      "Syntax", "Ayrılabilir fiil ayrılmamış", "Ayrılabilir önek cümlenin sonuna gider: Ich komme an, ich rufe dich an.", "Ich … an / ab / mit …", 1.6);
    add(/\b(kann|kannst|muss|musst|will|willst|soll|sollst|darf|darfst|möchte|möchtest)\s+(gehen|kommen|fahren|machen|kaufen|schreiben|lesen|essen|trinken|anrufen|abholen|bleiben|helfen|putzen|kochen|lernen|arbeiten|warten)\b/gi,
      "Syntax", "Modal fiilden sonra mastar 'en' ile", "Modal fiilden sonra fiil mastar hâlinde kullanılır: ich kann kommen, du musst gehen.", "… kommen / gehen", 1.3);

    /* --- FO: Orthografie & Interpunktion --- */
    add(/\bzu\s+hause\b/gi, "Orthografie", '„zu Hause“ yazımı', 'Birleşik yazılır: zuhause.', "zuhause", 0.7);
    add(/\bauf\s+grund\b/gi, "Orthografie", '„aufgrund“ yazımı', '"aufgrund" tek kelime yazılır.', "aufgrund", 0.7);
    add(/\s+[,.;!?]/g, "Interpunktion", "Noktalama işaretinden önce boşluk var", "Virgül ve noktadan önce boşluk olmaz. Örnek: 'Hallo Lisa ,' → 'Hallo Lisa,'.", "", 0.5);
    // Komma vor weil / dass / wenn
    add(/(?<!,)\s+(weil|dass|wenn)\b/gi, "Interpunktion", "weil / dass / wenn öncesinde virgül eksik", "Almancada bu bağlaçlardan önce virgül zorunludur: …, weil ich krank bin.", ", $1", 0.7);
    // Satzschluss (imzadan sonra nokta gerekmez: "Liebe Grüße, Anna")
    const trimmed = text.trimEnd();
    const isSignature = /(?:Grüße|Gruss|bald|gleich|dich|bis|danke|Regards)[,\s]+[A-ZÄÖÜ][a-zäöüß-]{1,18}$/i.test(trimmed);
    if (trimmed && !/[.!?]$/.test(trimmed) && !isSignature) {
      rules.push({ from: Math.max(0, trimmed.length - 1), to: trimmed.length, matched: trimmed.slice(-1),
        category: "Interpunktion", label: "Cümle noktası eksik", tip: "Her cümle nokta, ünlem veya soru işaretiyle bitmelidir.", suggestion: ".", sev: 0.6 });
    }
    // Sehr lange Sardinen ohne Satzzeichen
    const runs = text.match(/[^.!?;]{120,}/g) || [];
    runs.forEach(run => {
      const idx = text.indexOf(run);
      const wc = words(run).length;
      if (wc > 30) rules.push({ from: idx, to: idx + run.length, matched: run.trim().slice(0, 60) + "…",
        category: "Syntax", label: "Çok uzun cümle (Satzbau)", tip: `${wc} kelimelik tek cümle A2'de riskli. Virgül ve kısa cümlelerle böl.`, suggestion: "", sev: 1.0 });
    });

    /* --- K: Register --- */
    const duForms = (text.match(/\b(du|dich|dir|dein|deine|deinen|deinem|deiner)\b/gi) || []).length;
    const sieForms = (text.match(/\b(Sie|Ihnen|Ihr|Ihre|Ihren|Ihrem|Ihrer)\b/g) || []).length;
    if (duForms > 0 && sieForms > 0) {
      add(/\b(Sie|Ihnen|Ihr|Ihre)\b/g, "Register", "du / Sie karışık kullanılmış", "Hitap tutarlı olmalı: ya 'du' ya 'Sie'. ÖSD'de bu Textsorte hatasıdır.", "", 1.2);
    } else if (register === "formell" && duForms > 0) {
      add(/\b(du|dich|dir|dein|deine|deinen)\b/gi, "Register", "Resmî görevde 'du' kullanılmış", "Bu görev formell: Sie / Ihnen kullan.", "Sie / Ihnen", 1.2);
    } else if (register === "informell" && sieForms > 0) {
      add(/\b(Sie|Ihnen|Ihr|Ihre)\b/g, "Register", "Samimi görevde 'Sie' kullanılmış", "Bu görev informell: du / dich / dir kullan.", "du / dich / dir", 1.2);
    }
    return rules;
  }

  function analyze(task, text) {
    const toks = words(text);
    const wc = toks.length;
    const norm = fold(text);
    const groups = hintGroups(task);
    const bullets = task.bullets || [];

    // Kopya tespiti: görev metni / Impulstext / sorular cevap alanına yapıştırılmış mı?
    function shingles(s, k) {
      const w = fold(s).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
      const out = [];
      for (let i = 0; i + k <= w.length; i++) out.push(w.slice(i, i + k).join(" "));
      return out;
    }
    const promptText = [task.situation || "", (task.bullets || []).join(" ")].join(" ");
    const p6 = shingles(promptText, 6), s6 = new Set(shingles(text, 6));
    const p8 = shingles(promptText, 8), s8 = new Set(shingles(text, 8));
    const ratio6 = p6.length ? p6.filter(x => s6.has(x)).length / p6.length : 0;
    const promptCopied = ratio6 >= 0.12 || p8.some(x => s8.has(x));

    const checklist = bullets.map((b, i) => {
      const hints = groups[i] || [];
      const hits = hints.filter(h => norm.includes(fold(h)));
      const clean = b.replace(/^·\s*/, "").trim();
      const stem = fold(clean).split(/\s+/).filter(w => w.length > 3).slice(0, 3).join(" ");
      const copied = stem.length > 5 && norm.includes(stem) && hits.length <= 1;
      const done = !promptCopied && (hints.length ? hits.length > 0 : wc > 15);
      return { bullet: b, done, copied, proper: done && !copied, hints, hits };
    });

    const rules = buildRules(text, task.register || "informell");
    rules.sort((a, b) => a.from - b.from || (b.to - b.from) - (a.to - a.from));
    const marks = [];
    for (const r of rules) {
      if (marks.some(m => r.from < m.to && r.to > m.from)) continue;
      marks.push(r);
    }

    /* --- TL: Textlänge (offizieller Abzug) --- */
    let tl = 0, tlNote = "40 Wörter und mehr → kein Abzug";
    let nb = false, nbReason = "";
    if (promptCopied) {
      tl = -99; tlNote = "Görev metni kopyalandı → 0 puan (n. b.)";
      nb = true; nbReason = "Görev metni / sorular kopyalanmış (ÖSD: n. b. = 0 puan)";
    } else if (wc < 26) { tl = -99; tlNote = "weniger als 26 Wörter → nicht bewertbar (n. b.)"; nb = true; nbReason = "Textlänge unter 26 Wörtern (TL: n. b.)"; }
    else if (wc <= 30) { tl = -3; tlNote = "30–26 Wörter → −3 Punkte"; }
    else if (wc <= 35) { tl = -2; tlNote = "35–31 Wörter → −2 Punkte"; }
    else if (wc <= 39) { tl = -1; tlNote = "39–36 Wörter → −1 Punkt"; }

    /* --- A: Aufgabe (gewichtetes Hauptkriterium) --- */
    const n = Math.max(1, bullets.length);
    const proper = checklist.filter(c => c.proper).length;
    const partial = checklist.filter(c => c.done && c.copied).length;
    const coverage = (proper + partial * 0.5) / n;
    let a = -2, aNote = "";
    if (promptCopied) {
      a = -99; aNote = "Görev metni / Impulstext / sorular kopyalanmış → resmî ÖSD kuralı: n. b. (0 puan). Kendi cümlenle cevap yaz.";
    } else if (coverage < 0.5 || (partial >= proper && partial > 0)) {
      a = -99; aNote = "weniger als 50 % der Vorgaben bzw. überwiegend nur zitiert → n. b. (0 Punkte)";
      nb = true; nbReason = nbReason || "Aufgabe nicht zur Hälfte erfüllt / nur abgeschrieben (A: n. b.)";
    } else if (proper === n) {
      const contentWords = toks.filter(w => !STOP.has(fold(w)) && w.length > 3);
      const extra = contentWords.length >= 12 && wc >= 50 && marks.filter(m => m.category !== "Register").length <= 2;
      a = extra ? 1 : 0;
      aNote = extra
        ? `Alle ${n} Fragen im Umfang beantwortet + eigenständige Mehrleistung → +1 Punkt`
        : `Alle ${n} Fragen im Umfang beantwortet → 0 Punkte Abzug`;
    } else if (proper === n - 1 && partial === 0) {
      a = -1; aNote = `${proper}/${n} Fragen ausreichend beantwortet, 1 fehlt/kurz → −1 Punkt`;
    } else {
      a = -2; aNote = `Nur ${proper}/${n} Fragen ausreichend beantwortet → −2 Punkte`;
    }
    if (partial > 0 && !nb) aNote += ` (${partial} Punkt(e) nur zitierend übernommen)`;

    /* --- K: Kommunikative Angemessenheit / Textsorte --- */
    const greeting = /\b(lieber|liebe|hallo|hi|guten tag|sehr geehrte|sehr geehrter|guten morgen|guten abend|liebe\s+\w+)\b/i.test(text);
    const closing = /\b(viele grüße|liebe grüße|mit freundlichen grüßen|bis bald|bis nächste|tschüss|ciao|auf bald|alles gute|dein[e]?\s*$|ihr[e]?\s*$)/i.test(text);
    const regErrors = marks.filter(m => m.category === "Register").length;
    const contextWords = fold(task.situation || "").split(/\W+/).filter(w => w.length > 4 && !STOP.has(w));
    const contextHit = contextWords.some(w => norm.includes(w));
    let k = 2;
    if (!greeting) k--;
    if (!closing) k--;
    if (regErrors > 0) k--;
    if (!contextHit && k > 0) k--;
    k = clamp(k, 0, 2);

    /* --- T: Textaufbau / Kohärenz --- */
    const sents = text.split(/[.!?]+/).map(s => s.trim()).filter(s => words(s).length >= 3);
    const connCount = new Set(CONNECTORS.filter(c => norm.includes(fold(c)))).size;
    const starts = new Set(sents.map(s => fold(words(s)[0] || "")));
    let t = 0;
    if (sents.length >= 3 && connCount >= 2 && starts.size >= 2) t = 2;
    else if (sents.length >= 2 && connCount >= 1) t = 1;

    /* --- L: Lexik --- */
    const content = toks.filter(w => !STOP.has(fold(w)));
    const uniqueRatio = content.length ? new Set(content.map(fold)).size / content.length : 0;
    const repeated = Array.from(new Set(content.map(fold))).some(w => content.filter(x => fold(x) === w).length > 3);
    let l = 0;
    if (wc >= 26) {
      if (uniqueRatio >= 0.62 && connCount >= 3 && repeated === false && wc >= 45) l = 5;
      else if (uniqueRatio >= 0.55 && connCount >= 2) l = 4;
      else if (uniqueRatio >= 0.45 && connCount >= 1) l = 3;
      else if (uniqueRatio >= 0.35) l = 2;
      else l = 1;
      if (repeated) l = Math.max(1, l - 1);
      const morphSyntax = marks.filter(m => m.category === "Morphologie" || m.category === "Syntax").length;
      if (morphSyntax >= 4) l = Math.min(l, 2);
    }

    /* --- F: Formale Richtigkeit --- */
    const weighted = marks.filter(m => m.category !== "Register")
      .reduce((s, m) => s + m.sev * (m.category === "Syntax" || m.category === "Morphologie" ? 1.3 : 0.85), 0);
    let f;
    if (weighted <= 0.5) f = 5;
    else if (weighted <= 2) f = 4;
    else if (weighted <= 3.5) f = 3;
    else if (weighted <= 5.5) f = 2;
    else if (weighted <= 8) f = 1;
    else f = 0;
    if (marks.some(m => m.category === "Syntax" && m.sev >= 1.7) && weighted > 3) f = Math.min(f, 2);

    // Resmî toplam: A(-2..+1) + TL(0..-3) + K(0..2) + T(0..2) + L(0..5) + F(0..5) = max 15
    const total15 = nb ? 0 : clamp((a === -99 ? -2 : a) + tl + k + t + l + f, 0, 15);
    const total100 = Math.round(total15 / 15 * 100);
    const cefr = total15 < 3 ? "A1" : total15 < 8 ? "A2 (gelişiyor)" : total15 < 12 ? "A2" : "A2+ / B1";
    const bestanden = !nb && total15 >= 3;
    const focusTags = Array.from(new Set(marks.map(m => m.category).concat(
      marks.some(m => m.category === "Syntax" && /weil|dass/i.test(m.matched)) ? ["Nebensatz"] : []
    )));

    /* --- Öğrenci dostu, sade Türkçe geri bildirim --- */
    const CAT_TR = {
      Morphologie: "Artikel / Kasus / Fiil",
      Syntax: "Cümle düzeni",
      Orthografie: "Büyük harf / Yazım",
      Interpunktion: "Virgül / Nokta",
      Register: "Hitap (du / Sie)"
    };
    const errCount = marks.filter(m => m.category !== "Register").length;
    const feedback = [];
    const firstFix = nb
      ? (wc < 26 ? "Önce en az 40 kelime yaz. 26 kelimenin altı sınavda otomatik 0 puan demektir." : "Verilen maddelerin en az yarısına kendi cümlenle cevap ver; maddeleri kopyalama.")
      : a < 0 ? "Önce eksik maddeleri tamamla: görev kapsamı puanının en büyük kısmını belirler."
      : k < 2 ? "Başa selamlama, sona kapanış ekle ve du/Sie kullanımını tutarlı tut."
      : f <= 2 ? "Aşağıda renkli işaretli dilbilgisi hatalarını tek tek düzelt."
      : "Çok iyi! Küçük yazım ve akış iyileştirmeleriyle puanını yükseltebilirsin.";
    if (promptCopied) {
      feedback.push({ type: "err", title: "Kopya tespiti · 0 puan (n. b.)",
        text: "Soldaki görev metnini / soruları cevap alanına yapıştırmışsın. ÖSD'de bu n. b. (= 0 puan) sayılır. Sadece kendi cevabını, yaklaşık 50 kelime ile yaz." });
    }
    feedback.push({ type: nb || a < 0 ? "err" : "ok", title: "Kısa özet", text: firstFix });

    feedback.push({
      type: nb || a < 0 ? "err" : "ok",
      title: `1) Görev kapsamı: ${proper}/${n} madde yazıldı`,
      text: a === -99 ? "Yarıdan az madde yazıldı veya maddeler kopyalandı → sınavda 0 puan (n. b.). Her maddeye kendi cümlenle cevap ver."
        : a === 1 ? "4 maddenin hepsi eksiksiz + kendi ek bilgin var → +1 puan."
        : a === 0 ? "4 maddenin hepsi yeterince cevaplanmış → bu kriterden puan düşmedi."
        : a === -1 ? "1 madde eksik veya çok kısa → -1 puan. O maddeye bir cümle ekle."
        : "2 veya daha fazla madde eksik ya da kısa → -2 puan. Önce bütün maddeleri tamamla."
    });
    feedback.push({
      type: tl < 0 ? "err" : "ok",
      title: `2) Uzunluk: ${wc} kelime`,
      text: tl === -99 ? "En az 26 kelime gerekir; 26'nın altında yazı değerlendirilmez (0 puan). Hedef: 40–55 kelime."
        : tl === 0 ? "40 kelime ve üzeri → uzunluktan puan düşmedi. Hedef 40–55 kelime."
        : `${tl} puan düşüldü. 40 kelimeye ulaşmak için eksik maddelere birer cümle ekle.`
    });
    feedback.push({
      type: k >= 2 ? "ok" : "err",
      title: `3) Selamlama ve hitap: ${k}/2`,
      text: k === 2 ? "Selamlama, kapanış ve du/Sie kullanımı doğru."
        : "Eksikleri ekle: başta 'Hallo Lisa,' veya 'Sehr geehrte ...', sonda 'Liebe Grüße,' veya 'Mit freundlichen Grüßen'. du ile Sie'yi karıştırma."
    });
    feedback.push({
      type: t >= 1 ? "ok" : "err",
      title: `4) Cümle akışı: ${t}/2`,
      text: t === 2 ? "Cümleler bağlaçlarla akıcı biçimde bağlanmış."
        : t === 1 ? "Akış var ama biraz düz: 'weil', 'deshalb', 'dann', 'außerdem' kullan."
        : "Cümleler kopuk görünüyor. En az 3 cümle yaz ve 'und', 'weil', 'deshalb' ile bağla."
    });
    feedback.push({
      type: l >= 3 ? "ok" : "err",
      title: `5) Kelime seçimi: ${l}/5`,
      text: wc < 26 ? "Yazı çok kısa olduğu için kelime puanı verilemedi. Önce 40 kelimeye ulaş."
        : l >= 4 ? "Kelimeler konuya uygun, tekrar az."
        : "Aynı kelimeleri tekrar etme; 'weil', 'deshalb', 'außerdem', 'leider' ve konuya uygun A2 kelimeleri kullan."
    });
    feedback.push({
      type: f >= 4 ? "ok" : "err",
      title: `6) Dilbilgisi ve yazım: ${f}/5`,
      text: errCount === 0 ? "Dilbilgisi ve yazım hatası bulunamadı."
        : `${errCount} hata bulundu. Aşağıda her biri renkli işaretli; önerilen doğru yazımı uygula.`
    });

    marks.slice(0, 12).forEach(m => {
      const short = m.matched.length > 1 && m.matched.trim() ? `„${escapeHtml(m.matched.trim().slice(0, 60))}“` : "Bu yerdeki boşluk";
      const tip = m.category === "Interpunktion" && m.matched.trim().length <= 1
        ? "Noktalama işaretinden önce boşluk bırakma. Örnek: 'Hallo Lisa ,' → 'Hallo Lisa,'."
        : m.tip;
      feedback.push({
        type: "err",
        title: `${CAT_TR[m.category] || m.category}: ${m.label.replace(/[„“]/g, "")}`,
        text: `${short} → ${tip}${m.suggestion ? ` Doğrusu: <code>${escapeHtml(m.suggestion)}</code>` : ""}`
      });
    });

    let marked = "", cursor = 0;
    for (const m of marks) {
      marked += escapeHtml(text.slice(cursor, m.from));
      marked += `<span class="mark ${m.category.toLowerCase()}" title="${escapeHtml(m.category + " · " + m.label + " — " + m.tip)}">${escapeHtml(text.slice(m.from, m.to))}</span>`;
      cursor = m.to;
    }
    marked += escapeHtml(text.slice(cursor));
    const categoryCounts = {};
    marks.forEach(m => { categoryCounts[m.category] = (categoryCounts[m.category] || 0) + 1; });

    return {
      total: total100, total15, bestanden, nb, nbReason, cefr,
      criteria: {
        aufgabe: a === -99 ? 0 : 3 + a,   // görsel çubuk için 0–4'e normalize
        textlange: tl === -99 ? 0 : 4 + tl,
        k, t, l, f,
        inhalt: (nb || a < 0) ? Math.max(0, 3 + a) : 4,
        grammatik: f,
        wortschatz: l,
        form: k
      },
      breakdown: { TL: tl === -99 ? "n.b." : tl, A: a === -99 ? "n.b." : (a > 0 ? "+" : "") + a, K: k, T: t, L: l, F: f },
      wordCount: wc, checklist, covered: proper, bulletCount: n, marks,
      focusTags, feedback, markedHtml: marked, categoryCounts,
      stats: { uniqueRatio: r1(uniqueRatio), connCount, sentences: sents.length, weightedErrors: r1(weighted) }
    };
  }

  function levelOrder(level) { return { A1: 0, A2: 1, "A2+": 2, B1: 3 }[level] ?? 1; }
  function levelName(n) { return n <= 0 ? "A1" : n === 1 ? "A2" : n === 2 ? "A2+" : "B1"; }

  function chooseBest(pool, seen, weak, target, lastTask, reason) {
    let best = null, bestScore = -Infinity;
    for (const t of pool) {
      if (lastTask && t.id === lastTask.id) continue;
      const d = Math.abs(levelOrder(t.level) - target);
      let s = (3 - d) * 10;
      if (!seen.has(t.id)) s += 6;
      s += (t.grammarFocus || []).filter(f => weak.has(f)).length * 5;
      s += Math.random() * 2.2;
      if (s > bestScore) { bestScore = s; best = t; }
    }
    if (best) best._reason = reason || `Seviye ${levelName(target)} için en uygun yeni görev seçildi.`;
    return best;
  }

  function pickNext(profile, pool, lastTask, lastResult, forceFocus) {
    if (!pool.length) return null;
    const ab = profile.ability || 50;
    let target = 1;
    if (ab >= 84) target = 2;
    if (ab >= 93) target = 3;
    if (ab <= 38) target = 0;
    const weak = new Set(profile.weakAreas || []);
    const seen = new Set(profile.seen || []);

    if (forceFocus && forceFocus.length) {
      const forced = pool.filter(t => (t.grammarFocus || []).some(f => forceFocus.includes(f)));
      if (forced.length) {
        return chooseBest(forced, seen, weak, target, lastTask,
          `Fehlerheft'ten seçildi: ${forceFocus.join(", ")} konusuna odaklı görev.`);
      }
    }
    let reason;
    if (lastResult && lastResult.total15 >= 12 && levelOrder(lastTask.level) < 3) {
      target = Math.min(3, levelOrder(lastTask.level) + 1);
      reason = `${lastResult.total15}/15 P. — seviye ${levelName(target)}'e yükseltildi.`;
    } else if (lastResult && (lastResult.total15 <= 4 || lastResult.nb) && levelOrder(lastTask.level) > 0) {
      target = Math.max(0, levelOrder(lastTask.level) - 1);
      reason = `${lastResult.nb ? "n. b." : lastResult.total15 + "/15 P."} — ${levelName(target)} ile görev kapsamını pekiştiriyoruz.`;
    } else if (weak.size) {
      reason = `Adaptif seçim: ${Array.from(weak).slice(0, 2).join(", ")} güçlendiriliyor (hedef ${levelName(target)}).`;
    } else {
      reason = `Seviye tahmini ${Math.round(ab)}/100 → ${levelName(target)} zorluğunda yeni görev.`;
    }
    return chooseBest(pool, seen, weak, target, lastTask, reason);
  }

  function updateProfile(profile, result, task) {
    const alpha = 0.35;
    profile.ability = Math.round(((profile.ability || 50) * (1 - alpha) + result.total * alpha) * 10) / 10;
    const map = { aufgabe: "Aufgabe (Inhalt)", k: "Textsorte / Register", t: "Kohärenz", l: "Lexik", f: "Formale Richtigkeit" };
    const c = result.criteria;
    Object.keys(map).forEach(k => {
      profile.criteria[k] = Math.round(((profile.criteria[k] || 3) * 0.65 + c[k] * 0.35) * 10) / 10;
    });
    profile.weakAreas = Object.keys(map).filter(k => c[k] <= (k === "f" || k === "l" ? 2.5 : 1.2)).map(k => map[k]);
    (result.focusTags || []).forEach(tag => { profile.errorCounts[tag] = (profile.errorCounts[tag] || 0) + 1; });
    (task.grammarFocus || []).forEach(tag => {
      if ((result.focusTags || []).includes(tag)) profile.weakFocus[tag] = (profile.weakFocus[tag] || 0) + 1;
    });
    profile.seen.push(task.id);
    profile.tasks += 1;
    profile.xp += Math.max(5, result.total15 * 3);
    profile.streak = result.bestanden ? (profile.streak || 0) + 1 : 0;
    profile.history.push({ taskId: task.id, total: result.total, total15: result.total15, cefr: result.cefr, date: Date.now() });
    if (profile.history.length > 50) profile.history.shift();
    return profile;
  }

  global.OsdEngine = { analyze, pickNext, updateProfile, fold, escapeHtml, levelName, words };
})(window);
