// app.js — логика игры «5букв» (тема, звук, конфетти, история)
(function () {
  "use strict";

  const ROWS = 6;
  const COLS = 5;
  const ALPHABET = "АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ";

  const boardEl = document.getElementById("board");
  const keyboardEl = document.getElementById("keyboard");
  const toastEl = document.getElementById("toast");
  const modalEl = document.getElementById("modal");
  const modalTitle = document.getElementById("modal-title");
  const modalText = document.getElementById("modal-text");
  const modalBtn = document.getElementById("modal-btn");
  const hint1El = document.getElementById("hint-1");
  const hint2El = document.getElementById("hint-2");
  const statWinsEl = document.getElementById("stat-wins");
  const statStreakEl = document.getElementById("stat-streak");
  const themeEl = document.getElementById("theme");
  const soundBtn = document.getElementById("sound-btn");
  const menuBtn = document.getElementById("menu-btn");
  const historyModal = document.getElementById("history-modal");
  const historyListEl = document.getElementById("history-list");
  const historyCloseBtn = document.getElementById("history-close-btn");
  const confettiCanvas = document.getElementById("confetti");

  let target = null;
  let currentRow = 0;
  let currentCol = 0;
  let currentGuess = "";
  let gameOver = false;
  let soundOn = true;

  // --- Звук ---
  let audioCtx = null;
  function playTone(freq, duration, type = "sine", gain = 0.08) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.value = gain;
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start();
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) {}
  }
  function playKeySound() { playTone(520, 0.06, "triangle", 0.05); }
  function playWinSound() {
    [523, 659, 784, 1047].forEach((f, i) =>
      setTimeout(() => playTone(f, 0.18, "sine", 0.09), i * 110)
    );
  }
  function playLoseSound() {
    [392, 330, 262].forEach((f, i) =>
      setTimeout(() => playTone(f, 0.25, "sawtooth", 0.06), i * 140)
    );
  }

  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? "🔊" : "🔇";
  });

  // --- Статистика ---
  function loadStats() {
    try {
      return JSON.parse(localStorage.getItem("wordday_stats")) || { wins: 0, streak: 0 };
    } catch { return { wins: 0, streak: 0 }; }
  }
  function saveStats(stats) {
    try { localStorage.setItem("wordday_stats", JSON.stringify(stats)); } catch {}
  }
  function renderStats() {
    const s = loadStats();
    statWinsEl.textContent = s.wins;
    statStreakEl.textContent = s.streak;
  }

  // --- История ---
  function loadHistory() {
    try {
      return JSON.parse(localStorage.getItem("wordday_history")) || [];
    } catch { return []; }
  }
  function saveHistory(history) {
    try { localStorage.setItem("wordday_history", JSON.stringify(history)); } catch {}
  }
  function addHistoryEntry(word, category, win, attempts) {
    const history = loadHistory();
    history.unshift({
      word,
      category,
      win,
      attempts,
      date: new Date().toISOString()
    });
    if (history.length > 100) history.length = 100;
    saveHistory(history);
  }
  function renderHistory() {
    const history = loadHistory();
    historyListEl.innerHTML = "";
    if (!history.length) {
      historyListEl.innerHTML = `<div class="history-empty">Пока нет сыгранных партий</div>`;
      return;
    }
    history.forEach((item) => {
      const row = document.createElement("div");
      row.className = "history-item";
      const date = new Date(item.date);
      const dateStr = date.toLocaleDateString("ru-RU", {
        day: "2-digit", month: "2-digit", year: "2-digit"
      });
      row.innerHTML = `
        <div>
          <div class="history-word">${item.word}</div>
          <div class="history-meta">${item.category} · ${dateStr} · попыток: ${item.attempts}</div>
        </div>
        <span class="history-badge ${item.win ? "win" : "lose"}">
          ${item.win ? "Победа" : "Поражение"}
        </span>
      `;
      historyListEl.appendChild(row);
    });
  }
  menuBtn.addEventListener("click", () => {
    renderHistory();
    historyModal.classList.remove("hidden");
  });
  historyCloseBtn.addEventListener("click", () => {
    historyModal.classList.add("hidden");
  });

  // --- Выбор слова ---
  function pickWord() {
    const pool = (window.WORDS || []).filter((w) => w.word && w.word.length === COLS);
    if (!pool.length) { alert("Нет слов для игры. Проверьте words.js"); return null; }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // --- Доска ---
  function buildBoard() {
    boardEl.innerHTML = "";
    for (let r = 0; r < ROWS; r++) {
      const row = document.createElement("div");
      row.className = "row";
      row.dataset.row = r;
      for (let c = 0; c < COLS; c++) {
        const tile = document.createElement("div");
        tile.className = "tile";
        tile.dataset.row = r;
        tile.dataset.col = c;
        row.appendChild(tile);
      }
      boardEl.appendChild(row);
    }
  }

  // --- Клавиатура ---
  function buildKeyboard() {
    keyboardEl.innerHTML = "";
    const rows = ["ЙЦУКЕНГШЩЗХЪ", "ФЫВАПРОЛДЖЭ", "ЯЧСМИТЬБЮ"];
    rows.forEach((letters, idx) => {
      const rowEl = document.createElement("div");
      rowEl.className = "kb-row";
      if (idx === 2) rowEl.appendChild(makeKey("ENTER", "wide"));
      for (const ch of letters) rowEl.appendChild(makeKey(ch));
      if (idx === 2) rowEl.appendChild(makeKey("BACKSPACE", "wide"));
      keyboardEl.appendChild(rowEl);
    });
  }

  function makeKey(label, extraClass) {
    const btn = document.createElement("button");
    btn.className = "key" + (extraClass ? " " + extraClass : "");
    btn.dataset.key = label;
    btn.textContent =
      label === "BACKSPACE" ? "⌫" :
      label === "ENTER" ? "OK" :
      label;
    btn.addEventListener("click", () => handleKey(label));
    return btn;
  }

  // --- Ввод ---
  function handleKey(key) {
    if (gameOver) return;
    if (key === "ENTER") { submitGuess(); return; }
    if (key === "BACKSPACE") {
      if (currentCol > 0) {
        currentCol--;
        currentGuess = currentGuess.slice(0, -1);
        updateRow();
        playKeySound();
      }
      return;
    }
    if (ALPHABET.includes(key) && currentCol < COLS) {
      currentGuess += key;
      currentCol++;
      updateRow();
      playKeySound();
    }
  }

  function updateRow() {
    const tiles = boardEl.querySelectorAll(`.tile[data-row="${currentRow}"]`);
    tiles.forEach((tile, i) => {
      tile.textContent = currentGuess[i] || "";
      tile.classList.toggle("filled", Boolean(currentGuess[i]));
    });
  }

  // --- Проверка ---
  function submitGuess() {
    if (currentGuess.length !== COLS) { showToast("Нужно 5 букв"); return; }

    const guess = currentGuess.toUpperCase();
    const answer = target.word.toUpperCase();

    const result = new Array(COLS).fill("absent");
    const answerArr = answer.split("");
    const guessArr = guess.split("");

    for (let i = 0; i < COLS; i++) {
      if (guessArr[i] === answerArr[i]) {
        result[i] = "correct";
        answerArr[i] = null;
        guessArr[i] = null;
      }
    }
    for (let i = 0; i < COLS; i++) {
      if (guessArr[i] === null) continue;
      const idx = answerArr.indexOf(guessArr[i]);
      if (idx !== -1) { result[i] = "present"; answerArr[idx] = null; }
    }

    const tiles = boardEl.querySelectorAll(`.tile[data-row="${currentRow}"]`);
    tiles.forEach((tile, i) => {
      setTimeout(() => {
        tile.classList.add("flip");
        setTimeout(() => {
          tile.classList.add(result[i]);
          tile.classList.remove("flip");
        }, 250);
      }, i * 130);
    });

    updateKeyboard(guess, result);

    const isWin = guess === answer;
    const attempts = currentRow + 1;

    if (attempts >= 2 && hint1El.textContent.includes("откроется")) {
      hint1El.textContent = target.hint1;
      hint1El.classList.add("revealed");
    }
    if (attempts >= 4 && hint2El.textContent.includes("откроется")) {
      hint2El.textContent = target.hint2;
      hint2El.classList.add("revealed");
    }

    currentRow++;
    currentCol = 0;
    currentGuess = "";

    if (isWin) {
      gameOver = true;
      const stats = loadStats();
      stats.wins++; stats.streak++;
      saveStats(stats);
      renderStats();
      addHistoryEntry(target.word, target.category, true, attempts);
      playWinSound();
      setTimeout(() => { showModal(true); launchConfetti(); }, 1100);
    } else if (currentRow >= ROWS) {
      gameOver = true;
      const stats = loadStats();
      stats.streak = 0;
      saveStats(stats);
      renderStats();
      addHistoryEntry(target.word, target.category, false, attempts);
      playLoseSound();
      setTimeout(() => showModal(false), 1100);
    }
  }

  function updateKeyboard(guess, result) {
    const priority = { correct: 3, present: 2, absent: 1 };
    for (let i = 0; i < guess.length; i++) {
      const ch = guess[i];
      const keyEl = keyboardEl.querySelector(`.key[data-key="${ch}"]`);
      if (!keyEl) continue;
      const current = ["correct", "present", "absent"].find((c) => keyEl.classList.contains(c));
      const next = result[i];
      if (!current || priority[next] > priority[current]) {
        keyEl.classList.remove("correct", "present", "absent");
        keyEl.classList.add(next);
      }
    }
  }

  // --- Toast ---
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1400);
  }

  // --- Модалка результата ---
  function showModal(win) {
    modalTitle.textContent = win ? "Победа! 🎉" : "Попытки закончились";
    modalText.textContent = win
      ? `Слово: ${target.word}. Тема: ${target.category}`
      : `Загаданное слово: ${target.word}. Тема: ${target.category}`;
    modalEl.classList.remove("hidden");
  }

  // --- Конфетти ---
  function launchConfetti() {
    const canvas = confettiCanvas;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#7c9cff", "#b07cff", "#2ecc71", "#f1c40f", "#ff6b9d", "#00d4ff"];
    const particles = [];
    for (let i = 0; i < 160; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.4,
        size: 6 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        speedY: 2 + Math.random() * 4,
        speedX: -1.5 + Math.random() * 3,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: -0.1 + Math.random() * 0.2,
        life: 0
      });
    }

    let frame = 0;
    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      particles.forEach((p) => {
        p.y += p.speedY;
        p.x += p.speedX;
        p.rotation += p.rotSpeed;
        p.life++;
        if (p.y < canvas.height + 40) {
          alive = true;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
        }
      });
      frame++;
      if (alive && frame < 300) {
        requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    animate();
  }

  // --- Новая игра ---
  function newGame() {
    target = pickWord();
    if (!target) return;

    themeEl.innerHTML = `Тема: <b>${target.category}</b>`;
    currentRow = 0; currentCol = 0; currentGuess = ""; gameOver = false;

    buildBoard();
    buildKeyboard();

    hint1El.textContent = "Подсказка 1 откроется после 2-й попытки";
    hint2El.textContent = "Подсказка 2 откроется после 4-й попытки";
    hint1El.classList.remove("revealed");
    hint2El.classList.remove("revealed");

    modalEl.classList.add("hidden");
  }

  // --- Слушатели ---
  modalBtn.addEventListener("click", newGame);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleKey("ENTER");
    else if (e.key === "Backspace") handleKey("BACKSPACE");
    else {
      const ch = e.key.toUpperCase();
      if (ALPHABET.includes(ch)) handleKey(ch);
    }
  });

  window.addEventListener("resize", () => {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  });

  renderStats();
  newGame();
})();
