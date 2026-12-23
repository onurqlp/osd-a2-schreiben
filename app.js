(function () {
  "use strict";
  const E = window.OsdEngine;
  const STORE = "osd_a2_aufgabe1_v1";
  const $ = id => document.getElementById(id);

  const defaultProfile = () => ({
    ability: 50, criteria: {}, weakAreas: [], weakFocus: {}, errorCounts: {},
    seen: [], tasks: 0, xp: 0, streak: 0, history: []
  });

  let state = { profile: defaultProfile(), customTasks: [], aiEnabled: true, mode: "practice", poolFilter: "all" };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || "null");
    if (saved && typeof saved === "object") state = Object.assign(state, saved);
    if (!state.profile) state.profile = defaultProfile();
    if (!Array.isArray(state.customTasks)) state.customTasks = [];
  } catch (_) {}

  function save() { localStorage.setItem(STORE, JSON.stringify(state)); }
  function pool() { return (window.BUILTIN_TASKS || []).concat(state.customTasks); }
  function activePool() {
    const f = state.poolFilter || "all";
    return f === "all" ? pool() : pool().filter(t => (t.source || "temel") === f);
  }
  function taskById(id) { return pool().find(t => t.id === id); }

  let currentTask = null;
  let lastResult = null;
  let seconds = 0;
  let timerId = null;
  let aiInfo = { available: true, provider: "free-ai", reason: "" };

  const levelClass = l => "level-" + String(l).replace("+", "p").toLowerCase();

  function renderTask(task) {
    currentTask = task;
    seconds = 0;
    $("taskTitle").textContent = task.title || "Kurze Nachricht / E-Mail";
    $("taskHeading").textContent = task.title || "";
    $("taskSituation").textContent = task.situation || "";
    $("taskLevel").textContent = task.level || "A2";
    $("taskLevel").className = "badge " + levelClass(task.level || "A2");
    $("taskRegister").textContent = task.register || "informell";
    $("taskWords").textContent = `${task.minWords || 45}–${(task.targetWords || 75) + 10} Wörter`;
    $("taskFocus").textContent = (task.grammarFocus || []).slice(0, 2).join(" · ");
    $("taskBullets").innerHTML = (task.bullets || []).map(b => `<li>${E.escapeHtml(b)}</li>`).join("");
    $("taskPhrases").innerHTML = (task.usefulPhrases || []).map(p => `<span class="phrase">${E.escapeHtml(p)}</span>`).join("");
    $("editor").value = "";
    $("resultPanel").classList.add("hidden");
    $("checklist").innerHTML = "";
    updateLive();
    save();
  }

  function liveCheck() {
    if (!currentTask) return;
    const text = $("editor").value;
    const r = E.analyze(currentTask, text);
    $("wordCount").textContent = `${r.wordCount} / ${currentTask.targetWords || 65} Wörter`;
    $("wordCount").className = "wordcount " + (r.wordCount >= (currentTask.minWords || 45) ? "ok" : r.wordCount > 5 ? "low" : "");
    $("checklist").innerHTML = r.checklist.map((c, i) => `
      <div class="check-item ${c.done ? "done" : ""}">
        <span class="check-mark">${c.done ? "✓" : i + 1}</span>
        <span>${E.escapeHtml(c.bullet)}</span>
      </div>`).join("");
    const hint = r.wordCount >= 15 ? "Kontrol için Auswerten'e bas · Renkli hata işaretlemesi sonda görünür" : "Kısa bir mesaj yazmaya başla …";
    $("liveHint").textContent = hint;
  }

  function updateLive() { liveCheck(); renderStats(); }

  function fmt(sec) {
    const m = Math.floor(Math.abs(sec) / 60), s = Math.abs(sec) % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }
  function startTimer() {
    clearInterval(timerId);
    seconds = state.mode === "exam" ? 30 * 60 : 0;
    $("timer").textContent = fmt(seconds);
    timerId = setInterval(() => {
      if (state.mode === "exam") {
        seconds--;
        $("timer").textContent = fmt(seconds);
        if (seconds <= 0) { clearInterval(timerId); evaluate(true); }
      } else {
        seconds++;
        $("timer").textContent = fmt(seconds);
      }
    }, 1000);
  }

  function renderStats() {
    const p = state.profile;
    const ab = p.ability || 50;
    $("statTasks").textContent = p.tasks || 0;
    $("statStreak").textContent = (p.streak || 0) + " 🔥";
    $("statXp").textContent = p.xp || 0;
    const avg = p.history && p.history.length ? Math.round(p.history.slice(-5).reduce((a, b) => a + b.total, 0) / Math.min(5, p.history.length)) : null;
    $("scoreAvg").textContent = avg != null ? avg + " / 100" : "— / 100";
    $("levelFill").style.width = clampWidth(ab);
    $("levelBadge").textContent = E.levelName(ab <= 38 ? 0 : ab >= 93 ? 3 : ab >= 84 ? 2 : 1);
    $("levelLabel").textContent = p.tasks ? (ab >= 84 ? "A2+ / B1'e yakın" : ab <= 38 ? "A1 pekiştirme" : "A2 hedefi") : "Başlangıç kalibrasyonu";
    $("errorCount").textContent = Object.values(p.errorCounts || {}).reduce((a, b) => a + b, 0);
    const weak = Object.entries(p.weakFocus || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
    $("weakAreas").innerHTML = weak.length
      ? weak.map(([k, v]) => `<button class="weak-chip" data-focus="${E.escapeHtml(k)}">${E.escapeHtml(k)} · ${v}</button>`).join("")
      : '<span class="muted" style="color:#8f9aa5">Henüz veri yok</span>';
    $("aiStatus").className = "dot " + (aiInfo.available ? "on" : "off");
    $("aiStatus").textContent = aiInfo.available ? "AI: ücretsiz aktif" : "AI: kural motoru";
  }
  function clampWidth(v) { return Math.max(8, Math.min(100, v)) + "%"; }

  function criterionHtml(label, display, pct, good, warn) {
    const cls = pct >= good ? "good" : pct >= warn ? "warn" : "bad";
    return `<div class="criterion"><div class="c-top"><span>${label}</span><span>${display}</span></div>
      <div class="c-bar"><div class="c-fill ${cls}" style="width:${pct}%"></div></div></div>`;
  }

  const CAT_LABELS = {
    Syntax: ["Sözdizimi (F→)", "#d43f3f"],
    Morphologie: ["Artikel / Kasus / Perfekt (FG)", "#9a4fc0"],
    Orthografie: ["Yazım & büyük harf (FO)", "#d4891a"],
    Interpunktion: ["Noktalama (FO)", "#2c6fb5"],
    Register: ["Hitap / Register (K)", "#c42e6c"]
  };
  function renderLegend(targetId, counts) {
    const entries = Object.entries(counts || {});
    $(targetId).innerHTML = entries.length
      ? entries.map(([k, v]) => {
          const info = CAT_LABELS[k] || [k, "#888"];
          return `<span class="legend-chip"><span class="swatch" style="background:${info[1]}"></span>${info[0]} · ${v}</span>`;
        }).join("")
      : '<span class="legend-chip" style="color:var(--good)">✓ Biçimsel hata bulunamadı</span>';
  }

  function renderResult(r) {
    lastResult = r;
    $("resultPanel").classList.remove("hidden");
    $("resultTitle").textContent = currentTask.title;
    $("totalScore").textContent = r.nb ? "0" : r.total15;
    $("resultPercent").textContent = r.nb
      ? "n. b. · Aufgabe nicht bestanden (0 P.)"
      : `${r.total}/100 · ${r.bestanden ? (r.total15 >= 10 ? "sicher bestanden" : "bestanden (min. 3/15)") : "noch nicht bestanden (< 3/15)"}`;
    $("resultLevel").textContent = r.cefr;
    $("resultVerdict").textContent = r.verdict;
    const b = r.breakdown;
    const aNum = typeof b.A === "number" ? b.A : -2;
    const tlNum = typeof b.TL === "number" ? b.TL : -3;
    $("criteria").innerHTML =
      criterionHtml("A · Görev kapsamı (Aufgabe)", `${b.A === "n.b." ? "n. b." : (b.A > 0 ? "+" : "") + b.A + " P."}`, Math.round((aNum + 2) / 3 * 100), 95, 65) +
      criterionHtml("TL · Kelime sayısı (Textlänge)", `${r.wordCount} kel. (${b.TL === 0 ? "0" : b.TL} P.)`, Math.round((tlNum + 3) / 3 * 100), 100, 65) +
      criterionHtml("K · Metin türü / Hitap", `${b.K} / 2`, b.K / 2 * 100, 100, 50) +
      criterionHtml("T · Akış / Bağlaçlar", `${b.T} / 2`, b.T / 2 * 100, 100, 50) +
      criterionHtml("L · Söz varlığı (Lexik)", `${b.L} / 5`, b.L / 5 * 100, 80, 60) +
      criterionHtml("F · Dilbilgisi & yazım", `${b.F} / 5`, b.F / 5 * 100, 80, 60);
    renderLegend("legendResult", r.categoryCounts);
    $("markedText").innerHTML = r.markedHtml;
    $("feedbackList").innerHTML = r.feedback.map(f => `
      <div class="fb ${f.type}"><div class="fb-icon">${f.type === "ok" ? "✓" : "!"}</div>
        <div class="fb-body"><strong>${E.escapeHtml(f.title)}</strong><p>${f.text}</p></div></div>`).join("");
    $("modelAnswer").textContent = currentTask.modelAnswer || "";
    $("aiNote").classList.toggle("hidden", !r.aiNote);
    if (r.aiNote) $("aiNote").textContent = r.aiNote;
    $("resultPanel").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function fetchAi(task, text, rule) {
    // 1) Vercel serverless fonksiyonu varsa onu kullan (GitHub Pages'te atlanır)
    if (!location.hostname.endsWith("github.io")) try {
      const res = await fetch("/api/evaluate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, text, ruleTotal: rule.total, ruleCriteria: rule.criteria })
      });
      if (res.ok) {
        const d = await res.json();
        if (d.aiAvailable && d.ai) return d;
      }
    } catch (_) { /* statik sayfada /api yok */ }

    // 2) GitHub Pages gibi statik ortamda doğrudan anahtarsız ücretsiz AI
    try {
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), 16000);
      const prompt = `Sen katı bir ÖSD Zertifikat A2 Schreiben değerlendiricisisin. Yalnızca geçerli JSON döndür, markdown yazma.
Resmî ÖSD 15 puan tablosu (TL hariç): A: -2/-1/0/+1 (4 maddenin 4'ü tamamsa kesin 0 veya +1, ASLA n.b.; yarıdan az veya kopyalama ise nb:true ve A:-2), K 0-2, T 0-2, L 0-5, F 0-5, cefr "A1"|"A2"|"A2+"|"B1".
Kural motoru referansı: puan=${rule.total}/100, kelime=${rule.wordCount}, kapsam=${rule.covered}/${rule.bulletCount}, işaretli hata=${rule.marks.length}.
Şema: {"A":0,"K":2,"T":1,"L":3,"F":3,"nb":false,"cefr":"A2"}

Görev: ${task.title || ""}
Durum: ${task.situation || ""}
4 madde: ${JSON.stringify(task.bullets || [])}
Register: ${task.register || "informell"}
Öğrenci metni:\n${text}`;
      const res = await fetch("https://text.pollinations.ai/openai", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "openai-fast", temperature: 0.1,
          messages: [{ role: "system", content: "Yalnızca JSON döndür." }, { role: "user", content: prompt }] })
      });
      clearTimeout(tm);
      if (!res.ok) return null;
      const j = await res.json();
      const raw = (j.choices?.[0]?.message?.content || "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
      const o = JSON.parse(raw);
      const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
      const nb = o.nb === true || o.A === "nb";
      return { aiAvailable: true, provider: "free-ai", ai: {
        criteria: { A: nb ? -2 : cl(o.A, -2, 1), K: cl(o.K, 0, 2), T: cl(o.T, 0, 2), L: cl(o.L, 0, 5), F: cl(o.F, 0, 5) },
        nb, cefr: ["A1", "A2", "A2+", "B1"].includes(o.cefr) ? o.cefr : null,
        verdict: "Ücretsiz AI + resmî ÖSD kural motoru birlikte değerlendirdi.", feedback: []
      } };
    } catch (_) { return null; }
  }

  function applyAi(r, ai) {
    const w = 0.25;
    const bd = Object.assign({}, r.breakdown);
    const blend = (rv, av, lo, hi) => typeof av === "number" ? Math.max(lo, Math.min(hi, Math.round((rv * (1 - w) + av * w)))) : rv;
    // Kural motoru otorite: AI'nın n.b. demesi tek başına 0 puan vermez.
    const aiA = ai.nb && !r.nb ? Math.max(-1, ai.criteria?.A ?? 0) : ai.criteria?.A;
    const ruleA = typeof bd.A === "number" ? bd.A : 0;
    if (!r.nb) {
      const aLo = Math.max(-2, ruleA - 1), aHi = Math.min(1, ruleA + 1);
      bd.A = blend(ruleA, typeof aiA === "number" ? Math.max(aLo, Math.min(aHi, aiA)) : ruleA, -2, 1);
      bd.K = blend(bd.K, ai.criteria?.K, 0, 2);
      bd.T = blend(bd.T, ai.criteria?.T, 0, 2);
      bd.L = blend(bd.L, ai.criteria?.L, 0, 5);
      bd.F = blend(bd.F, ai.criteria?.F, 0, 5);
      r.breakdown = bd;
      r.total15 = Math.max(0, Math.min(15, bd.A + (typeof bd.TL === "number" ? bd.TL : 0) + bd.K + bd.T + bd.L + bd.F));
      r.total = Math.round(r.total15 / 15 * 100);
      r.bestanden = r.total15 >= 3;
    }
    r.cefr = ai.cefr || r.cefr;
    r.verdict = ai.verdict || "Ücretsiz AI + resmî ÖSD kural motoru birlikte değerlendirdi.";
    r.aiNote = "Ücretsiz AI katkısı: resmî ÖSD A2 kriterleri (A/K/T/L/F) kural motoruyla %75 / %25 birleştirildi. Renkli hata işaretleri tamamen sıkı kural motorundan gelir.";
  }

  async function evaluate(auto) {
    const text = $("editor").value.trim();
    if (!text) { $("editor").focus(); return; }
    $("evaluateBtn").disabled = true;
    $("evaluateBtn").textContent = "Auswertung …";
    const rule = E.analyze(currentTask, text);
    let r = Object.assign({}, rule, {
      verdict: "Resmî ÖSD A2 kurallarına göre değerlendirildi. Neyi düzeltmen gerektiği aşağıda sade Türkçe yazıyor.",
      aiNote: ""
    });

    if (state.aiEnabled && !rule.nb) {
      const data = await fetchAi(currentTask, text, rule);
      aiInfo = { available: !!data, provider: data?.provider || "free-ai" };
      if (data && data.ai) applyAi(r, data.ai);
      else r.aiNote = "AI servisine şu an ulaşılamadı; değerlendirme sıkı kural motoruyla tamamlandı.";
    }

    E.updateProfile(state.profile, r, currentTask);
    if (auto) r.aiNote = (r.aiNote ? r.aiNote + " " : "") + "Süre dolduğu için otomatik değerlendirildi.";
    save();
    renderStats();
    renderResult(r);
    $("evaluateBtn").disabled = false;
    $("evaluateBtn").textContent = "Auswerten →";
  }

  function nextTask(focus) {
    const p = state.profile;
    const t = E.pickNext(p, activePool(), currentTask, lastResult, focus);
    if (t) {
      $("nextReason").textContent = t._reason || "Yeni görev seçildi.";
      renderTask(t);
      startTimer();
      setView("work");
    }
  }

  function openModal(id) { $(id).classList.remove("hidden"); }
  function closeModals() { document.querySelectorAll(".modal").forEach(m => m.classList.add("hidden")); }

  function renderErrorBook() {
    const counts = Object.entries(state.profile.errorCounts || {}).sort((a, b) => b[1] - a[1]);
    const tips = {
      "Grossschreibung": "İsimler ve 'ich' her zaman büyük yazılır.",
      "Perfekt": "sein / haber yardımcı fiilini doğru seç.",
      "dass": "Yan cümle bağlacı 'dass' iki s ile yazılır.",
      "Trennbare Verben": "Ayrılabilir önek cümlenin sonuna gider.",
      "Verneinung": "Tek olumsuzluk kullan (kein veya nicht).",
      "Register": "du / Sie kullanımını tutarlı tut.",
      "Interpunktion": "Noktalama öncesi boşluk bırakma.",
      "Rechtschreibung": "Birleşik yazım kurallarına dikkat et."
    };
    $("errorBookList").innerHTML = counts.length ? counts.map(([k, v]) => `
      <div class="eb-item"><div><strong>${E.escapeHtml(k)}</strong><p>${E.escapeHtml(tips[k] || "Bu konuya dikkat et.")}</p></div>
        <div style="display:flex;align-items:center;gap:8px"><span class="eb-count">${v}×</span>
        <button class="soft-btn" data-focus="${E.escapeHtml(k)}">Bu konuda çalış</button></div></div>`).join("")
      : '<p class="muted">Henüz kayıtlı hata yok. Birkaç görev çözdükçe burada birikecek.</p>';
  }

  /* --- AYDA 20 Deneme · Tek Liste --- */
  const aydaTasks = () => (window.BUILTIN_TASKS || [])
    .filter(t => t.source === "ayda")
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));

  function renderExamList() {
    const list = aydaTasks();
    const hist = {};
    (state.profile.history || []).forEach(h => { hist[h.taskId] = h; });
    $("examListBody").innerHTML = list.map((t, i) => {
      const h = hist[t.id];
      const status = h ? `<span class="exam-status done">✓ ${h.total15}/15 P.</span>` : '<span class="exam-status">Çözülmedi</span>';
      const sub = (t.bullets || []).map(b => b.replace(/^·\s*/, "")).join(" · ");
      const sender = (t.situation.match(/Von:\s*(\w+)@/) || [])[1] || "";
      const who = sender ? sender.charAt(0).toUpperCase() + sender.slice(1) : "—";
      return `<tr class="exam-row ${currentTask && currentTask.id === t.id ? "active" : ""}" data-exam-id="${E.escapeHtml(t.id)}">
        <td><span class="exam-num">${String(i + 1).padStart(2, "0")}</span></td>
        <td><div class="exam-title">${E.escapeHtml(t.title)}</div><div class="exam-sub">${E.escapeHtml(sub.slice(0, 155))}${sub.length > 155 ? "…" : ""}</div></td>
        <td>${E.escapeHtml(who)}</td>
        <td>${status}</td>
        <td><button class="exam-open" data-exam-open="${E.escapeHtml(t.id)}">Çöz →</button></td>
      </tr>`;
    }).join("");
  }

  function setView(v) {
    $("examListView").classList.toggle("hidden", v !== "list");
    $("workArea").classList.toggle("hidden", v === "list");
    const isAyda = currentTask && currentTask.source === "ayda";
    $("examNav").classList.toggle("hidden", !isAyda || v === "list");
    if (isAyda) {
      const idx = aydaTasks().findIndex(t => t.id === currentTask.id);
      $("examNavLabel").textContent = `${currentTask.title} · ${idx + 1}/20`;
    }
    if (v === "list") renderExamList();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openExam(id) {
    const t = taskById(id);
    if (!t) return;
    $("nextReason").textContent = `${t.title} · AYDA Deneme Sınavı.`;
    renderTask(t);
    startTimer();
    setView("work");
  }

  function stepExam(delta) {
    const list = aydaTasks();
    const idx = list.findIndex(t => currentTask && t.id === currentTask.id);
    if (idx >= 0 && list[idx + delta]) openExam(list[idx + delta].id);
  }

  // Events
  $("openExamList").addEventListener("click", () => setView("list"));
  $("closeExamList").addEventListener("click", () => setView("work"));
  $("examListBody").addEventListener("click", e => {
    const row = e.target.closest("[data-exam-open], .exam-row");
    if (row) openExam(row.dataset.examOpen || row.dataset.examId);
  });
  $("prevExamBtn").addEventListener("click", () => stepExam(-1));
  $("nextExamBtn").addEventListener("click", () => stepExam(1));
  $("editor").addEventListener("input", updateLive);
  $("evaluateBtn").addEventListener("click", () => evaluate(false));
  $("clearBtn").addEventListener("click", () => { $("editor").value = ""; updateLive(); $("editor").focus(); });
  $("newTaskBtn").addEventListener("click", () => nextTask(null));
  $("nextTaskBtn").addEventListener("click", () => nextTask(null));

  $("modeSwitch").addEventListener("click", e => {
    const btn = e.target.closest("button[data-mode]");
    if (!btn) return;
    state.mode = btn.dataset.mode;
    document.querySelectorAll("#modeSwitch button").forEach(b => b.classList.toggle("active", b === btn));
    $("timerBox").querySelector(".timer-label").textContent = state.mode === "exam" ? "Kalan" : "Süre";
    startTimer();
    save();
  });

  $("openErrors").addEventListener("click", () => { renderErrorBook(); openModal("errorModal"); });
  $("openSettings").addEventListener("click", () => { $("aiToggle").checked = state.aiEnabled; openModal("settingsModal"); });
  document.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", closeModals));
  document.querySelectorAll(".modal").forEach(m => m.addEventListener("click", e => { if (e.target === m) closeModals(); }));

  document.addEventListener("click", e => {
    const focus = e.target.closest("[data-focus]");
    if (focus) { closeModals(); nextTask([focus.dataset.focus]); }
  });

  $("aiToggle").addEventListener("change", e => { state.aiEnabled = e.target.checked; save(); renderStats(); });
  $("importBtn").addEventListener("click", () => {
    try {
      const arr = JSON.parse($("importJson").value);
      if (!Array.isArray(arr) || !arr.length) throw new Error("Boş veya geçersiz dizi");
      const valid = arr.filter(t => t && t.situation && Array.isArray(t.bullets));
      if (!valid.length) throw new Error("Her örnekte situation ve bullets alanları olmalı");
      valid.forEach((t, i) => { if (!t.id) t.id = "custom_" + Date.now() + "_" + i; t.source = "custom"; });
      state.customTasks = state.customTasks.concat(valid);
      $("importJson").value = "";
      $("importMsg").textContent = `${valid.length} örnek havuza eklendi. Toplam ${pool().length} görev.`;
      save();
    } catch (err) {
      $("importMsg").textContent = "JSON hatası: " + err.message;
    }
  });
  $("resetBtn").addEventListener("click", () => {
    if (!confirm("Tüm ilerleme ve Fehlerheft silinsin mi?")) return;
    state.profile = defaultProfile();
    state.customTasks = [];
    state.poolFilter = "all";
    $("poolFilter").value = "all";
    save(); renderStats(); renderTask(pool()[0]); nextTask(null);
  });

  $("poolFilter").addEventListener("change", e => {
    state.poolFilter = e.target.value;
    save();
    const list = activePool();
    if (list.length) {
      renderTask(list[Math.floor(Math.random() * Math.min(4, list.length))] || list[0]);
      $("nextReason").textContent = state.poolFilter === "ayda" ? "AYDA 20 Deneme Sınavı havuzundan seçildi." : "Seçili havuzdan yeni görev.";
      startTimer();
      setView("work");
    }
  });

  // Init
  $("aiToggle").checked = state.aiEnabled;
  $("poolFilter").value = state.poolFilter || "all";
  const list0 = activePool();
  const initial = list0[Math.floor(Math.random() * Math.min(4, list0.length))] || list0[0];
  if (initial) {
    renderTask(initial);
    $("nextReason").textContent = "A2 kalibrasyonu için başlangıç görevi.";
    startTimer();
  }
  renderStats();
})();
