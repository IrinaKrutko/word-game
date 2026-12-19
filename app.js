// app.js — логика игры «Слово дня»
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

  let target = null;
  let currentRow = 0;
  let currentCol = 0;
  let currentGuess = "";
  let gameOver = false;

  function loadStats() {
    try {
      return JSON.parse(localStorage.getItem("wordday_stats")) || { wins: 0, streak: 0 };
    } catch {
      return { wins: 0, streak: 0 };
    }
  }
  function saveStats(stats) {
    localStorage.setItem("wordday_stats", JSON.stringify(stats));
  }
  function renderStats() {
    const s = loadStats();
    statWinsEl.textContent = s.wins;
    statStreakEl.textContent = s.streak;
  }

  function pickWord() {
    const pool = (window.WORDS || []).filter(
      (w) => w.word && w.word.length === COLS
    );
    if (!pool.length) {
      alert("Нет слов для игры. Проверьте words.js");
      return null;
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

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
    btn.textContent = label === "BACKSPACE" ? "⌫" : label;
    btn.addEventListener("click", () => handleKey(label));
    return btn;
  }

  function handleKey(key) {
    if (gameOver) return;
    if (key === "ENTER") { submitGuess(); return; }
    if (key === "BACKSPACE") {
      if (currentCol > 0) {
        currentCol--;
        currentGuess = currentGuess.slice(0, -1);
        updateRow();
      }
      return;
    }
    if (ALPHABET.includes(key) && currentCol < COLS) {
      currentGuess += key;
      currentCol++;
      updateRow();
    }
  }

  function updateRow() {
    const tiles = boardEl.querySelectorAll(`.tile[data-row="${currentRow}"]`);
    tiles.forEach((tile, i) => {
      tile.textContent = currentGuess[i] || "";
      tile.classList.toggle("filled", Boolean(currentGuess[i]));
    });
  }

  function submitGuess() {
    if (currentGuess.length !== COLS) {
      showToast("Нужно 5 букв");
      return;
    }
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
      if (idx !== -1) {
        result[i] = "present";
        answerArr[idx] = null;
      }
    }

    const tiles = boardEl.querySelectorAll(`.tile[data-row="${currentRow}"]`);
    tiles.forEach((tile, i) => {
      setTimeout(() => {
        tile.classList.add("flip");
        setTimeout(() => {
          tile.classList.add(result[i]);
          tile.classList.remove("flip");
        }, 220);
      }, i * 120);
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
      stats.wins++;
      stats.streak++;
      saveStats(stats);
      renderStats();
      setTimeout(() => showModal(true), 900);
    } else if (currentRow >= ROWS) {
      gameOver = true;
      const stats = loadStats();
      stats.streak = 0;
      saveStats(stats);
      renderStats();
      setTimeout(() => showModal(false), 900);
    }
  }

  function updateKeyboard(guess, result) {
    const priority = { correct: 3, present: 2, absent: 1 };
    for (let i = 0; i < guess.length; i++) {
      const ch = guess[i];
      const keyEl = keyboardEl.querySelector(`.key[data-key="${ch}"]`);
      if (!keyEl) continue;
      const current = ["correct", "present", "absent"].find((c) =>
        keyEl.classList.contains(c)
      );
      const next = result[i];
      if (!current || priority[next] > priority[current]) {
        keyEl.classList.remove("correct", "present", "absent");
        keyEl.classList.add(next);
      }
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1400);
  }

  function showModal(win) {
    modalTitle.textContent = win ? "Победа! 🎉" : "Попытки закончились";
    modalText.textContent = win
      ? `Слово: ${target.word}. Категория: ${target.category}`
      : `Загаданное слово: ${target.word}. Категория: ${target.category}`;
    modalEl.classList.remove("hidden");
  }

  function newGame() {
    target = pickWord();
    if (!target) return;
    themeEl.innerHTML = `Тема: <b>${target.category}</b>`;
    currentRow = 0;
    currentCol = 0;
    currentGuess = "";
    gameOver = false;

    buildBoard();
    buildKeyboard();

    hint1El.textContent = "Подсказка 1 откроется после 2-й попытки";
    hint2El.textContent = "Подсказка 2 откроется после 4-й попытки";
    hint1El.classList.remove("revealed");
    hint2El.classList.remove("revealed");

    modalEl.classList.add("hidden");
  }

  modalBtn.addEventListener("click", newGame);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleKey("ENTER");
    else if (e.key === "Backspace") handleKey("BACKSPACE");
    else {
      const ch = e.key.toUpperCase();
      if (ALPHABET.includes(ch)) handleKey(ch);
    }
  });

  renderStats();
  newGame();
})();