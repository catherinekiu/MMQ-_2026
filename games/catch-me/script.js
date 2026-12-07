(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const p = new URLSearchParams(location.search);

  /* Robust math helpers. If the shared MMQ helper is unavailable or an older
     version is loaded, Catch Me still works instead of silently freezing. */
  const ext = window.MMQMath || {};
  const fallback = {
    randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; },
    choice(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    clamp(v, min, max) { return Math.max(min, Math.min(max, v)); },
    shuffle(arr) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    multiplicationDistractors(a, b, count = 2) {
      const answer = a * b;
      const pool = new Set();
      const candidates = [
        answer + b, answer - b, answer + a, answer - a,
        answer + 1, answer - 1, answer + 2, answer - 2,
        a * Math.max(1, b - 1), a * (b + 1)
      ].filter(v => Number.isFinite(v) && v > 0 && v !== answer);
      for (const v of this.shuffle(candidates)) {
        pool.add(v);
        if (pool.size >= count) break;
      }
      while (pool.size < count) {
        const v = Math.max(1, answer + this.randInt(-10, 10));
        if (v !== answer) pool.add(v);
      }
      return [...pool].slice(0, count);
    },
    metrics(correct, attempts, sec) {
      const safeSec = Math.max(1, sec);
      const accuracyPercent = attempts ? (correct / attempts) * 100 : 0;
      const attemptRate = attempts / safeSec * 60;
      const fluency = correct / safeSec * 60;
      return { accuracyPercent, attemptRate, fluency };
    }
  };

  const M = {
    randInt(min, max) {
      try {
        const v = typeof ext.randInt === "function" ? ext.randInt(min, max) : fallback.randInt(min, max);
        return Number.isFinite(v) ? v : fallback.randInt(min, max);
      } catch (_) { return fallback.randInt(min, max); }
    },
    choice(arr) {
      try {
        const v = typeof ext.choice === "function" ? ext.choice(arr) : fallback.choice(arr);
        return v ?? fallback.choice(arr);
      } catch (_) { return fallback.choice(arr); }
    },
    clamp(v, min, max) {
      try {
        const out = typeof ext.clamp === "function" ? ext.clamp(v, min, max) : fallback.clamp(v, min, max);
        return Number.isFinite(out) ? out : fallback.clamp(v, min, max);
      } catch (_) { return fallback.clamp(v, min, max); }
    },
    shuffle(arr) {
      try {
        const copy = [...arr];
        const out = typeof ext.shuffle === "function" ? ext.shuffle(copy) : fallback.shuffle(copy);
        return Array.isArray(out) ? out : fallback.shuffle(arr);
      } catch (_) { return fallback.shuffle(arr); }
    },
    multiplicationDistractors(a, b, count = 2) {
      try {
        const out = typeof ext.multiplicationDistractors === "function"
          ? ext.multiplicationDistractors(a, b, count)
          : fallback.multiplicationDistractors.call(fallback, a, b, count);
        return Array.isArray(out) && out.length >= count
          ? out
          : fallback.multiplicationDistractors.call(fallback, a, b, count);
      } catch (_) { return fallback.multiplicationDistractors.call(fallback, a, b, count); }
    },
    metrics(correct, attempts, sec) {
      try {
        const out = typeof ext.metrics === "function" ? ext.metrics(correct, attempts, sec) : fallback.metrics(correct, attempts, sec);
        return out && Number.isFinite(out.accuracyPercent) && Number.isFinite(out.attemptRate) && Number.isFinite(out.fluency)
          ? out
          : fallback.metrics(correct, attempts, sec);
      } catch (_) { return fallback.metrics(correct, attempts, sec); }
    }
  };

  let lang = (p.get("lang") || "en").toLowerCase().startsWith("zh") ? "zh" : "en";
  let timeMode = ["timed", "untimed"].includes(p.get("timing"))
    ? p.get("timing")
    : (["timed", "untimed"].includes(p.get("mode")) ? p.get("mode") : "untimed");

  const slot = p.get("slot") || "";
  const lockTiming = p.get("lockTiming") === "1" || slot === "procedural" || slot === "competency";
  const LIMIT = 60;
  const MIN_END = 10;
  const TOTAL = 20;
  const speedPx = { slow: 88, medium: 118, fast: 154 };
  const SPACE_BOOST = 2.15;
  const assets = {
    apple: "assets/apple.png",
    good: "assets/correct.png",
    bad: "assets/wrong.png",
    gold: "assets/golden_apple.png",
    star: "assets/reward_star.png"
  };

  let speedMode = "medium";

  // Exactly one selection type is active at a time.
  let selectionMode = "single"; // single | mixed
  let selectedTable = 2;
  let mixed = new Set();
  let selectedTables = [2];

  // One authoritative state machine. No separate "gameActive" flag.
  let gameState = "SETUP"; // SETUP → SCREEN_CHECK → PLAYING → RESULT
  let attempts = 0;
  let correct = 0;
  let startAt = 0;
  let timerId = null;
  let raf = 0;
  let nextQuestionTimer = null;
  let lastFrame = 0;
  let current = null;
  let questionResolved = false;
  let basketLane = 1;
  let basketMode = "lane"; // lane | free
  let basketXPercent = 50;
  let speedBoostActive = false;
  let fallProgress = 0;
  let appleY = 0;
  let appleEls = [];

  const T = {
    en: {
      home: "MMQ! Home", subtitle: "Move the basket to catch the correct multiplication answer.",
      how: "How to play", step1: "Choose one times table or mix 2–8 tables.",
      step2: "Open the game, press START GAME, then wait five seconds.", step3: "Move the basket under the correct apple.",
      playMode: "Play mode", untimed: "Untimed", timed: "Timed • 60 s", fallSpeed: "Apple speed",
      slow: "Slow", medium: "Medium", fast: "Fast", chooseTable: "Choose a times table",
      selectionHint: "Choose one table below, or mix 2–8 tables. Selecting one type clears the other.",
      mixed: "Mixed Times Tables", mixedHelp: "Choose any 2–8 tables, or select all ×2–×9.", mixedAll: "Select all ×2–×9", mixedClear: "Clear", question: "Question",
      attempts: "Attempts", correct: "Correct", score: "Score", end: "End game",
      touchHelp: "Tap a lane or use ← → to move. Hold ⚡ to speed up.",
      fastDrop: "FAST DROP!",
      finished: "Game finished!", timeSpent: "Time", speedRate: "Attempts/min", accuracy: "Accuracy",
      fluency: "Fluency", again: "Play again", fixedTimed: "Competency mode is fixed at 60 seconds.",
      cheerAmazing: "Amazing catching!", cheerGreat: "Great job!", cheerNice: "Nice work!", cheerTry: "Keep going!",
      titleAmazing: "You are an Apple Catching Star!", titleGreat: "Super Catching!", titleNice: "Well done!", titleTry: "Good try!",
      fixedUntimed: "Practice mode is untimed. It ends after 20 catches.", freeTimed: "Timed mode lasts 60 seconds.",
      freeUntimed: "Untimed mode ends after 20 catches; you may finish after 10.", timeLeft: "Time left", time: "Time",
      good: (q, a) => `Great catch! ${q} = ${a}.`, wrong: (q, a) => `Good try. ${q} = ${a}.`,
      need10: "Make at least 10 attempts before ending.", result: (c, a) => `You caught ${c} correct answers in ${a} attempts.`,
      readyKicker: "READY TO CATCH?", readyTitle: "Your game is set.", start: "OPEN GAME",
      almostReady: "ALMOST READY!", adjustTitle: "Ready to catch?",
      adjustHelp: "Read the question and catch the correct apple.",
      fitOne: "Question", fitTwo: "Apples", fitThree: "Basket",
      timerWaits: "Press START GAME when ready. Apples and timing begin after five seconds.", startGame: "START GAME",
      readyQuestion: "Ready?", beforeStart: "Before you start", timerPaused: "Timer paused",
      mixedInactive: "Choosing mixed tables will clear the single-table choice.",
      mixedNeed: n => `Choose ${n} more table${n === 1 ? "" : "s"}.`,
      mixedReady: "Ready! You can add more tables or open the game.",
      summarySingle: n => `×${n}`,
      summaryMixed: arr => `Mixed: ${arr.map(n => `×${n}`).join("  ")}`,
      summaryMixedIncomplete: (arr, left) => `${arr.length ? `Mixed: ${arr.map(n => `×${n}`).join("  ")}` : "Mixed tables"} • choose ${left} more`,
      speedSummary: { slow: "Slow speed", medium: "Medium speed", fast: "Fast speed" },
      timingSummary: { timed: "60-second game", untimed: "Untimed practice" }
    },
    zh: {
      home: "MMQ! 主页", subtitle: "移动篮子，接住正确的乘法答案。",
      how: "玩法", step1: "选择一个乘法表，或混合 2–8 个乘法表。",
      step2: "进入游戏，按“开始游戏”，等待五秒倒计时。", step3: "把篮子移动到正确答案的苹果下面。",
      playMode: "游戏模式", untimed: "不限时", timed: "限时 • 60 秒", fallSpeed: "苹果速度",
      slow: "慢", medium: "中", fast: "快", chooseTable: "选择乘法表",
      selectionHint: "请选择一个乘法表，或混合 2–8 个乘法表。选择其中一种会清除另一种。",
      mixed: "混合乘法表", mixedHelp: "请选择 2–8 个乘法表，或全选 ×2–×9。", mixedAll: "全选 ×2–×9", mixedClear: "清除", question: "题目", attempts: "作答次数", correct: "答对", score: "得分",
      end: "结束游戏", touchHelp: "点击跑道或使用 ← → 移动。按住 ⚡ 加速。", fastDrop: "快速掉落！", finished: "游戏结束！",
      timeSpent: "用时", speedRate: "每分钟作答数", accuracy: "正确率", fluency: "流畅度", again: "再玩一次",
      cheerAmazing: "太棒了！", cheerGreat: "做得很好！", cheerNice: "做得不错！", cheerTry: "继续加油！",
      titleAmazing: "你是接苹果小明星！", titleGreat: "接得真棒！", titleNice: "表现不错！", titleTry: "继续努力！",
      fixedTimed: "达标检测固定为 60 秒。", fixedUntimed: "练习模式不限时，完成 20 次接取后结束。",
      freeTimed: "限时模式为 60 秒。", freeUntimed: "不限时模式完成 20 次后结束；做满 10 次可提前结束。",
      timeLeft: "剩余时间", time: "时间", good: (q, a) => `接对了！${q} = ${a}。`, wrong: (q, a) => `继续加油。${q} = ${a}。`,
      need10: "至少完成 10 次作答后才可结束。", result: (c, a) => `你共作答 ${a} 次，答对 ${c} 次。`,
      readyKicker: "准备接苹果了吗？", readyTitle: "游戏设置完成。", start: "进入游戏", almostReady: "快准备好了！",
      adjustTitle: "先准备好了吗？", adjustHelp: "看清题目，接住正确的苹果。",
      fitOne: "题目", fitTwo: "苹果", fitThree: "篮子", timerWaits: "按下“开始游戏”后，五秒倒计时结束才开始计时和掉落苹果。",
      startGame: "开始游戏", readyQuestion: "准备好了吗？", beforeStart: "开始之前", timerPaused: "计时已暂停",
      mixedInactive: "选择混合乘法表会清除单一乘法表选择。", mixedNeed: n => `还需选择 ${n} 个乘法表。`, mixedReady: "准备好了！可以继续选择或进入游戏。",
      summarySingle: n => `×${n}`, summaryMixed: arr => `混合：${arr.map(n => `×${n}`).join("  ")}`,
      summaryMixedIncomplete: (arr, left) => `${arr.length ? `混合：${arr.map(n => `×${n}`).join("  ")}` : "混合乘法表"} • 还需 ${left} 个`,
      speedSummary: { slow: "慢速", medium: "中速", fast: "快速" }, timingSummary: { timed: "60 秒游戏", untimed: "不限时练习" }
    }
  };

  const tr = () => T[lang];
  const isPlaying = () => gameState === "PLAYING";

  function show(id) {
    document.body.classList.toggle("mmq-playing", id === "gameScreen");
    window.scrollTo(0,0);
    ["menuScreen", "gameScreen", "resultScreen"].forEach(x => $(x).classList.toggle("active", x === id));
  }

  function setLang(x) {
    lang = x === "zh" ? "zh" : "en";
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : "en-GB";
    $("langEn")?.classList.toggle("active", lang === "en");
    $("boostBtn")?.setAttribute("aria-label", lang === "zh" ? "按住加速" : "Hold to speed up");
    $("langZh")?.classList.toggle("active", lang === "zh");
    $("langEn")?.setAttribute("aria-pressed", String(lang === "en"));
    $("langZh")?.setAttribute("aria-pressed", String(lang === "zh"));
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const k = el.dataset.i18n;
      if (typeof tr()[k] === "string") el.textContent = tr()[k];
    });
    const home = lang === "zh" ? "../../START_HERE_ZH_CN.html" : "../../START_HERE_EN_GB.html";
    $("homeLink").href = home;
    $("resultHome").href = home;
    $("langEn").setAttribute("aria-pressed", String(lang === "en"));
    $("langZh").setAttribute("aria-pressed", String(lang === "zh"));
    updateSetup();
    if (isPlaying() && current) {
      $("questionLabel").textContent = tr().question;
      $("questionText").textContent = `${current.a} × ${current.b} = ?`;
    } else if (gameState === "SCREEN_CHECK" || gameState === "COUNTDOWN") {
      renderPreGameLabels();
    }
    MMQArcade.render();
  }

  function buildTables() {
    const box = $("tableButtons");
    const mix = $("mixedButtons");
    box.innerHTML = "";
    mix.innerHTML = "";

    for (let n = 2; n <= 9; n++) {
      const singleBtn = document.createElement("button");
      singleBtn.className = "table-btn";
      singleBtn.type = "button";
      singleBtn.textContent = `×${n}`;
      singleBtn.dataset.table = String(n);
      singleBtn.dataset.selection = "single";
      singleBtn.addEventListener("click", () => selectSingle(n));
      box.appendChild(singleBtn);

      const mixedBtn = document.createElement("button");
      mixedBtn.className = "table-btn";
      mixedBtn.type = "button";
      mixedBtn.textContent = `×${n}`;
      mixedBtn.dataset.table = String(n);
      mixedBtn.dataset.selection = "mixed";
      mixedBtn.addEventListener("click", () => toggleMixed(n));
      mix.appendChild(mixedBtn);
    }
  }

  function selectSingle(n) {
    selectionMode = "single";
    selectedTable = n;
    selectedTables = [n];
    mixed.clear(); // critical: single and mixed can never coexist
    updateSetup();
  }

  function toggleMixed(n) {
    // Entering mixed mode immediately clears the single-table selection.
    if (selectionMode !== "mixed") {
      selectionMode = "mixed";
      selectedTable = null;
      selectedTables = [];
      mixed.clear();
    }

    if (mixed.has(n)) {
      mixed.delete(n);
    } else {
      mixed.add(n);
    }

    selectedTables = [...mixed].sort((a, b) => a - b);
    updateSetup();
  }

  function setMixedTables(tables) {
    selectionMode = "mixed";
    selectedTable = null;
    mixed.clear();
    tables.forEach(n => mixed.add(n));
    selectedTables = [...mixed].sort((a, b) => a - b);
    updateSetup();
  }

  function selectionReady() {
    return selectionMode === "single"
      ? Number.isInteger(selectedTable)
      : mixed.size >= 2;
  }

  function updateSetup() {
    document.querySelectorAll("[data-time]").forEach(b => {
      b.classList.toggle("selected", b.dataset.time === timeMode);
      b.disabled = lockTiming && b.dataset.time !== timeMode;
    });
    document.querySelectorAll("[data-speed]").forEach(b => b.classList.toggle("selected", b.dataset.speed === speedMode));

    document.querySelectorAll("#tableButtons .table-btn").forEach(b => {
      const active = selectionMode === "single" && Number(b.dataset.table) === selectedTable;
      b.classList.toggle("selected", active);
      b.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("#mixedButtons .table-btn").forEach(b => {
      const active = selectionMode === "mixed" && mixed.has(Number(b.dataset.table));
      b.classList.toggle("selected", active);
      b.setAttribute("aria-pressed", String(active));
    });

    $("mixedCount").textContent = `${selectionMode === "mixed" ? mixed.size : 0}/8`;
    if (selectionMode === "mixed") {
      const left = 2 - mixed.size;
      $("mixedStatus").textContent = left > 0 ? tr().mixedNeed(left) : tr().mixedReady;
      $("mixedBox").classList.add("active-mode");
    } else {
      $("mixedStatus").textContent = tr().mixedInactive;
      $("mixedBox").classList.remove("active-mode");
    }

    $("mixedAll").setAttribute("aria-pressed", String(selectionMode === "mixed" && mixed.size === 8));
    $("mixedClear").disabled = selectionMode !== "mixed" || mixed.size === 0;
    $("setupStartBtn").disabled = !selectionReady();
    $("setupStartBtn").setAttribute("aria-disabled", String(!selectionReady()));

    $("timeNote").textContent = lockTiming
      ? (timeMode === "timed" ? tr().fixedTimed : tr().fixedUntimed)
      : (timeMode === "timed" ? tr().freeTimed : tr().freeUntimed);
    $("slotPill").textContent = timeMode === "timed"
      ? (lang === "zh" ? "熟练度达标检测" : "Fluency Competency")
      : (lang === "zh" ? "程序性练习" : "Procedural Practice");

    if (gameState === "SCREEN_CHECK") {
      $("timeLabel").textContent = tr().timerPaused;
      $("timer").textContent = "--";
    } else {
      $("timeLabel").textContent = timeMode === "timed" ? tr().timeLeft : tr().time;
    }
    updateSelectionSummary();
  }

  function updateSelectionSummary() {
    let tablePart;
    if (selectionMode === "single") {
      tablePart = tr().summarySingle(selectedTable);
    } else if (mixed.size >= 2) {
      tablePart = tr().summaryMixed(selectedTables);
    } else {
      tablePart = tr().summaryMixedIncomplete(selectedTables, 2 - mixed.size);
    }
    $("selectionSummary").textContent = `${tablePart}  •  ${tr().timingSummary[timeMode]}  •  ${tr().speedSummary[speedMode]}`;
  }

  function setTime(x) {
    if (lockTiming && x !== timeMode) return;
    timeMode = x;
    updateSetup();
  }

  function setSpeed(x) {
    speedMode = x;
    updateSetup();
  }

  function activeTable() {
    return selectionMode === "mixed" ? M.choice(selectedTables) : selectedTable;
  }

  function openReadyModal() {
    const panel = $("readyPanel");
    panel.hidden = false;
    panel.classList.remove("hidden");
    document.body.classList.add("modal-open");
    requestAnimationFrame(() => $("playStartBtn").focus({ preventScroll: true }));
  }

  function closeReadyModal() {
    const panel = $("readyPanel");
    panel.classList.add("hidden");
    panel.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function renderPreGameLabels() {
    $("questionLabel").textContent = tr().beforeStart;
    $("questionText").textContent = tr().readyQuestion;
    $("timeLabel").textContent = tr().timerPaused;
    $("timer").textContent = "--";
    $("timer").closest(".hud-time")?.classList.remove("timer-warning");
  }

  function stopRuntime() {
    speedBoostActive = false;
    $("catchField")?.classList.remove("speed-boost-active");
    clearInterval(timerId);
    timerId = null;
    cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(nextQuestionTimer);
    nextQuestionTimer = null;
  }

  function prepareGame() {
    if (!selectionReady()) return;
    MMQArcade.cancelCountdown();
    MMQArcade.capturePlayer();

    stopRuntime();
    gameState = "SCREEN_CHECK";
    attempts = 0;
    correct = 0;
    current = null;
    startAt = 0;
    questionResolved = false;
    basketLane = 1;
    basketMode = "lane";
    basketXPercent = 50;
    clearApples();
    updateBasket();

    show("gameScreen");
    $("gameScreen").classList.add("pre-game");
    $("feedback").replaceChildren();
    $("feedbackOverlay").classList.add("hidden");
    $("attempts").textContent = "0";
    $("correct").textContent = "0";
    $("score").textContent = "0";
    $("progressBar").style.width = "0%";
    $("endBtn").disabled = true;
    $("endBtn").style.display = timeMode === "timed" && lockTiming ? "none" : "inline-flex";
    renderPreGameLabels();
    openReadyModal();
  }

  /* The ONLY transition that can start live gameplay. */
  function startGameplay() {
    if (gameState !== "SCREEN_CHECK") return;
    gameState = "COUNTDOWN";
    closeReadyModal();
    MMQArcade.startCountdown(beginGameplay);
  }

  function beginGameplay() {
    if (gameState !== "COUNTDOWN") return;

    stopRuntime();
    gameState = "PLAYING";
    startAt = Date.now();
    questionResolved = false;
    basketLane = 1;
    basketMode = "lane";
    basketXPercent = 50;
    updateBasket();

    $("gameScreen").classList.remove("pre-game");
    closeReadyModal();
    $("questionLabel").textContent = tr().question;
    $("timeLabel").textContent = timeMode === "timed" ? tr().timeLeft : tr().time;
    $("feedback").replaceChildren();
    $("feedbackOverlay").classList.add("hidden");

    // Create the first apples immediately, then start timing.
    newQuestion();
    syncHud();
    timerId = setInterval(tick, 250);
    tick();

    // Focus the play field so keyboard arrows work immediately.
    $("catchField").setAttribute("tabindex", "-1");
    $("catchField").focus({ preventScroll: true });
  }

  function elapsed() {
    return startAt ? Math.max(0, Math.floor((Date.now() - startAt) / 1000)) : 0;
  }

  function tick() {
    if (!isPlaying()) return;
    const e = elapsed();
    const left = Math.max(0, LIMIT - e);
    $("timer").textContent = timeMode === "timed" ? left : e;
    $("timer").closest(".hud-time")?.classList.toggle("timer-warning", timeMode === "timed" && left <= 10);
    updateProgress(e);
    if (timeMode === "timed" && left <= 0) endGame();
  }

  function updateProgress(e = elapsed()) {
    const pct = timeMode === "timed" ? (e / LIMIT * 100) : (attempts / TOTAL * 100);
    $("progressBar").style.width = Math.min(100, Math.max(0, pct)) + "%";
    const canEnd = isPlaying() && attempts >= MIN_END;
    $("endBtn").disabled = !canEnd;
    $("endBtn").style.display = timeMode === "timed" && lockTiming ? "none" : "inline-flex";
  }

  function clearApples() {
    document.querySelectorAll(".falling-apple").forEach(x => x.remove());
    appleEls = [];
  }

  function newQuestion() {
    if (!isPlaying()) return;
    if (timeMode === "untimed" && attempts >= TOTAL) {
      endGame();
      return;
    }

    cancelAnimationFrame(raf);
    questionResolved = false;
    basketLane = 1;
    basketMode = "lane";
    basketXPercent = 50;
    updateBasket();
    $("feedbackOverlay").classList.add("hidden");
    $("feedback").replaceChildren();

    const b = activeTable();
    const a = M.randInt(1, 9);
    const ans = a * b;
    current = { a, b, ans };
    $("questionText").textContent = `${a} × ${b} = ?`;

    let distractors = M.multiplicationDistractors(a, b, 2);
    if (!Array.isArray(distractors)) distractors = fallback.multiplicationDistractors.call(fallback, a, b, 2);
    const values = M.shuffle([ans, ...distractors.slice(0, 2)]);

    sizeCatchArt();
    clearApples();
    values.slice(0, 3).forEach((value, i) => {
      const lane = document.querySelector(`.lane-${i}`);
      if (!lane) return;
      const holder = document.createElement("div");
      holder.className = "falling-apple";
      holder.dataset.value = String(value);

      const img = document.createElement("img");
      img.src = assets.apple;
      img.alt = "";

      const span = document.createElement("span");
      span.className = "apple-answer";
      span.textContent = String(value);
      span.style.setProperty("--tilt", `${M.randInt(-10, 10)}deg`);
      span.style.setProperty("--answer-scale", String(value >= 10 ? 0.95 : 1));

      holder.append(img, span);
      lane.appendChild(holder);
      appleEls.push(holder);
    });

    // Safety: always guarantee three apples even if a helper returned bad data.
    if (appleEls.length !== 3) {
      clearApples();
      const safeValues = fallback.shuffle([ans, ...fallback.multiplicationDistractors.call(fallback, a, b, 2)]);
      safeValues.forEach((value, i) => {
        const holder = document.createElement("div");
        holder.className = "falling-apple";
        holder.dataset.value = String(value);
        const img = document.createElement("img"); img.src = assets.apple; img.alt = "";
        const span = document.createElement("span"); span.className = "apple-answer"; span.textContent = String(value);
        span.style.setProperty("--tilt", `${fallback.randInt(0, 20) - 10}deg`);
        span.style.setProperty("--answer-scale", String(value >= 10 ? 0.95 : 1));
        holder.append(img, span);
        document.querySelector(`.lane-${i}`).appendChild(holder);
        appleEls.push(holder);
      });
    }

    appleY = 0;
    fallProgress = 0;
    lastFrame = 0;
    raf = requestAnimationFrame(loop);
  }

  function sizeCatchArt() {
    const field = $("catchField");
    const w = field.clientWidth, h = field.clientHeight;
    if (!w || !h) return;
    const apple = Math.max(30, Math.min(128, w / 3 * .72, h * .33));
    const basket = Math.max(34, Math.min(142, w / 3 * .90, h * .39));
    field.style.setProperty("--apple-size", apple+"px");
    field.style.setProperty("--basket-size", basket+"px");
  }
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(sizeCatchArt).observe($("catchField"));
  window.addEventListener("resize", sizeCatchArt);
  function loop(ts) {
    if (!isPlaying() || questionResolved) return;
    const dt = lastFrame ? Math.min(.04, (ts - lastFrame) / 1000) : .016;
    lastFrame = ts;
    const fallSpeed = speedPx[speedMode] * (speedBoostActive ? SPACE_BOOST : 1);
    const fieldHeight = $("catchField").clientHeight || 470;
    const basketHeight = $("basket").getBoundingClientRect().height || 120;
    const appleHeight = appleEls[0]?.getBoundingClientRect().height || 112;
    // Meet the visible basket opening, rather than an arbitrary point above it.
    const catchY = Math.max(0, fieldHeight - 6 - basketHeight * 0.64 - appleHeight * 0.90);

    // Consistent answer window across different screen heights.
    fallProgress = Math.min(1, fallProgress + fallSpeed * dt / 420);
    appleY = fallProgress * catchY;
    appleEls.forEach(el => { el.style.transform = `translate(-50%, ${appleY}px)`; });
    if (fallProgress >= 1) {
      resolveCatch();
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function moveBasket(delta) {
    if (!isPlaying() || questionResolved) return;
    basketMode = "lane";
    basketXPercent = null;
    basketLane = M.clamp(basketLane + delta, 0, 2);
    updateBasket();
  }

  function setBasketLane(lane) {
    if (!isPlaying() || questionResolved) return;
    basketMode = "lane";
    basketXPercent = null;
    basketLane = M.clamp(Number(lane), 0, 2);
    updateBasket();
  }

  function moveBasketWithMouse(clientX) {
    if (!isPlaying() || questionResolved) return;
    const field = $("catchField");
    const rect = field.getBoundingClientRect();
    if (!rect.width) return;
    // Snap to one of the three actual answer lanes so the basket and scoring agree.
    basketMode = "lane";
    basketXPercent = null;
    basketLane = M.clamp(Math.floor((clientX-rect.left)/(rect.width/3)),0,2);
    updateBasket();
  }

  function updateBasket() {
    const basket = $("basket");
    basket.classList.remove("lane-pos-0", "lane-pos-1", "lane-pos-2");
    if (basketMode === "free" && Number.isFinite(basketXPercent)) {
      basket.style.left = `${basketXPercent}%`;
    } else {
      basket.style.left = "";
      basket.classList.add(`lane-pos-${basketLane}`);
    }
  }

  function resolveCatch() {
    if (!isPlaying() || questionResolved || !current) return;
    if (timeMode === "timed" && Date.now() - startAt >= LIMIT * 1000) { endGame(); return; }
    questionResolved = true;
    cancelAnimationFrame(raf);

    const chosen = Number(appleEls[basketLane]?.dataset.value);
    const good = chosen === current.ans;
    attempts++;
    if (good) correct++;
    syncHud();
    showFeedback(
      good ? tr().good(`${current.a} × ${current.b}`, current.ans) : tr().wrong(`${current.a} × ${current.b}`, current.ans),
      good,
      true
    );

    nextQuestionTimer = setTimeout(() => {
      if (isPlaying()) newQuestion();
    }, 900);
  }

  function syncHud() {
    const e = elapsed();
    $("attempts").textContent = String(attempts);
    $("correct").textContent = String(correct);
    $("score").textContent = String(correct * 10);
    $("timer").textContent = timeMode === "timed" ? Math.max(0, LIMIT - e) : e;
    updateProgress(e);
  }

  function showFeedback(text, good, overlay = false) {
    const f = $("feedback");
    f.replaceChildren();
    if (text) {
      const img = document.createElement("img");
      img.src = good ? assets.good : assets.bad;
      img.alt = "";
      const span = document.createElement("span");
      span.textContent = text;
      f.append(img, span);
      f.style.color = good ? "#267450" : "#9b4a42";
    }
    if (overlay) {
      $("feedbackImage").src = good ? assets.good : assets.bad;
      $("feedbackOverlay").dataset.kind=good?"correct":"wrong";
      $("feedbackText").textContent=lang==="zh"?(good?"接对了！":"再试下一题！"):(good?"Great catch!":"Try the next one!");
      $("feedbackFact").textContent=`${current.a} × ${current.b} = ${current.ans}`;
      $("feedbackOverlay").classList.remove("hidden");
    }
  }

  function requestEnd() {
    if (!isPlaying()) return;
    if (timeMode === "timed" && lockTiming) return;
    if (attempts < MIN_END) {
      showFeedback(tr().need10, false);
      return;
    }
    endGame();
  }

  function endGame() {
    if (!isPlaying()) return;
    const sec = timeMode === "timed" ? Math.min(LIMIT, elapsed()) : Math.max(1, elapsed());
    gameState = "RESULT";
    stopRuntime();
    clearApples();

    const met = M.metrics(correct, attempts, sec);
    $("rTime").textContent = `${sec} s`;
    $("rCorrect").textContent = String(correct);
    $("rScore").textContent = String(correct * 10);
    $("rSpeed").textContent = `${met.attemptRate.toFixed(2)}/min`;
    $("rAccuracy").textContent = `${met.accuracyPercent.toFixed(1)}%`;
    $("rFluency").textContent = `${met.fluency.toFixed(2)}/min`;

    let cheerKey = "cheerTry";
    let titleKey = "titleTry";
    if (met.accuracyPercent >= 95 && correct >= 10) { cheerKey = "cheerAmazing"; titleKey = "titleAmazing"; }
    else if (met.accuracyPercent >= 80) { cheerKey = "cheerGreat"; titleKey = "titleGreat"; }
    else if (met.accuracyPercent >= 60) { cheerKey = "cheerNice"; titleKey = "titleNice"; }

    $("resultCheer").textContent = tr()[cheerKey];
    $("resultTitle").textContent = tr()[titleKey];
    $("resultMessage").textContent = tr().result(correct, attempts);
    $("resultMascot").src = met.accuracyPercent >= 80 ? assets.gold : assets.star;
    MMQArcade.record({score: correct * 10, accuracy: met.accuracyPercent, tables: selectedTables.map(n => `×${n}`).join(" "), speed: speedMode, seconds: sec, attempts, mode: timeMode});
    show("resultScreen");
  }

  function resetMenu() {
    MMQArcade.cancelCountdown();
    stopRuntime();
    gameState = "SETUP";
    current = null;
    clearApples();
    $("gameScreen").classList.remove("pre-game");
    closeReadyModal();
    show("menuScreen");
    updateSetup();
  }

  // Gameplay controls: pointerdown gives immediate response on touch and mouse.
  $("leftBtn").addEventListener("pointerdown", e => { e.preventDefault(); moveBasket(-1); });
  $("rightBtn").addEventListener("pointerdown", e => { e.preventDefault(); moveBasket(1); });
  $("leftBtn").addEventListener("click", e => { if(e.detail===0) moveBasket(-1); });
  $("rightBtn").addEventListener("click", e => { if(e.detail===0) moveBasket(1); });
  document.querySelectorAll(".lane").forEach(lane => {
    lane.addEventListener("pointerdown", e => { e.preventDefault(); setBasketLane(lane.dataset.lane); });
  });
  $("catchField").addEventListener("pointermove", e => {
    if (e.pointerType === "mouse" || e.buttons || e.pointerType === "touch") moveBasketWithMouse(e.clientX);
  });

  function setSpeedBoost(on) {
    speedBoostActive = Boolean(on) && isPlaying();
    $("catchField")?.classList.toggle("speed-boost-active", speedBoostActive);
  }

  window.addEventListener("keydown", e => {
    if (!isPlaying()) return;
    if (e.code === "Space") {
      e.preventDefault();
      setSpeedBoost(true);
      return;
    }
    if (e.key === "ArrowLeft") { e.preventDefault(); moveBasket(-1); }
    if (e.key === "ArrowRight") { e.preventDefault(); moveBasket(1); }
  }, { passive: false });

  window.addEventListener("keyup", e => {
    if (e.code === "Space") {
      e.preventDefault();
      setSpeedBoost(false);
    }
  }, { passive: false });

  const boost = $("boostBtn");
  boost.addEventListener("pointerdown", e => { e.preventDefault(); boost.setPointerCapture(e.pointerId); setSpeedBoost(true); });
  ["pointerup","pointercancel","lostpointercapture"].forEach(type => boost.addEventListener(type, () => setSpeedBoost(false)));
  window.addEventListener("blur", () => setSpeedBoost(false));

  $("langEn").addEventListener("click", () => setLang("en"));
  $("langZh").addEventListener("click", () => setLang("zh"));
  document.querySelectorAll("[data-time]").forEach(b => b.addEventListener("click", () => setTime(b.dataset.time)));
  document.querySelectorAll("[data-speed]").forEach(b => b.addEventListener("click", () => setSpeed(b.dataset.speed)));
  $("setupStartBtn").addEventListener("click", () => { if (!selectionReady()) return; prepareGame(); });

  // Direct binding + delegated fallback prevents a modal/button replacement from breaking START GAME.
  $("playStartBtn").addEventListener("click", startGameplay);
  document.addEventListener("click", e => {
    const btn = e.target.closest?.("#playStartBtn");
    if (btn && gameState === "SCREEN_CHECK") startGameplay();
  });

  $("endBtn").addEventListener("click", requestEnd);
  $("againBtn").addEventListener("click", resetMenu);

  closeReadyModal();
  buildTables();
  $("mixedAll").addEventListener("click", () => setMixedTables([2,3,4,5,6,7,8,9]));
  $("mixedClear").addEventListener("click", () => setMixedTables([]));
  setLang(lang);
  setSpeed("medium");
  updateSetup();
})();
