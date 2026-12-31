// ===== Constants & Elements =====
const RING_CIRCUMFERENCE = 2 * Math.PI * 106; // matches r="106" in index.html
const STORAGE_KEYS = {
  theme: "gate_dashboard_theme",
  tasks: "gate_dashboard_tasks",
  stats: "gate_dashboard_stats",
};

const htmlEl = document.documentElement;
const themeBtns = document.querySelectorAll(".theme-btn");
const modeBtns = document.querySelectorAll(".mode-btn");
const ringProgress = document.getElementById("ring-progress");
const timeDisplay = document.getElementById("time-display");
const modeLabel = document.getElementById("mode-label");
const startPauseBtn = document.getElementById("start-pause-btn");
const resetBtn = document.getElementById("reset-btn");

const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const subjectSelect = document.getElementById("subject-select");
const taskList = document.getElementById("task-list");
const taskCount = document.getElementById("task-count");

const statSessions = document.getElementById("stat-sessions");
const statMinutes = document.getElementById("stat-minutes");
const statStreak = document.getElementById("stat-streak");

ringProgress.style.strokeDasharray = RING_CIRCUMFERENCE;

const MODE_LABELS = {
  focus: "Deep Focus",
  short: "Short Break",
  long: "Long Break",
};

// ===== State =====
let currentMode = "focus";
let totalSeconds = 25 * 60;
let remainingSeconds = totalSeconds;
let timerInterval = null;
let isRunning = false;

let tasks = JSON.parse(localStorage.getItem(STORAGE_KEYS.tasks)) || [];

// ===== Theme Switcher =====
function applyTheme(themeName) {
  htmlEl.setAttribute("data-theme", themeName);
  themeBtns.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.setTheme === themeName);
  });
  localStorage.setItem(STORAGE_KEYS.theme, themeName);
}

themeBtns.forEach((btn) => {
  btn.addEventListener("click", () => applyTheme(btn.dataset.setTheme));
});

const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || "midnight";
applyTheme(savedTheme);

// ===== Daily Stats =====
function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function loadStats() {
  const today = getTodayStr();
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.stats)) || {
    date: today,
    sessions: 0,
    minutes: 0,
    streak: 0,
    lastActiveDate: null,
  };

  if (saved.date !== today) {
    saved.date = today;
    saved.sessions = 0;
    saved.minutes = 0;
    if (saved.lastActiveDate !== getYesterdayStr()) {
      saved.streak = 0;
    }
    localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(saved));
  }
  return saved;
}

function saveFocusSession(minutesCompleted) {
  const stats = loadStats();
  const today = getTodayStr();

  stats.sessions += 1;
  stats.minutes += minutesCompleted;

  if (stats.lastActiveDate !== today) {
    stats.streak =
      stats.lastActiveDate === getYesterdayStr() ? stats.streak + 1 : 1;
    stats.lastActiveDate = today;
  }

  localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(stats));
  renderStats();
}

function renderStats() {
  const stats = loadStats();
  statSessions.textContent = stats.sessions;
  statMinutes.textContent = `${stats.minutes}m`;
  statStreak.textContent = stats.streak;
}

// ===== Gentle Chime (Web Audio API) =====
function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 0.55);
    });
  } catch (e) {
    // Audio playback blocked or unavailable
  }
}

// ===== Timer Logic =====
function formatTime(secs) {
  const m = String(Math.floor(secs / 60)).padStart(2, "0");
  const s = String(secs % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function updateDisplay() {
  const formatted = formatTime(remainingSeconds);
  timeDisplay.textContent = formatted;
  document.title = `GATE Study Dashboard — ${formatted}`;

  const progress = 1 - remainingSeconds / totalSeconds;
  const offset = RING_CIRCUMFERENCE * progress;
  ringProgress.style.strokeDashoffset = offset;
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  isRunning = false;
  startPauseBtn.textContent = "Start";
}

function startTimer() {
  if (isRunning) return;
  isRunning = true;
  startPauseBtn.textContent = "Pause";

  timerInterval = setInterval(() => {
    if (remainingSeconds > 0) {
      remainingSeconds -= 1;
      updateDisplay();
    } else {
      stopTimer();
      playChime();
      if (currentMode === "focus") {
        saveFocusSession(Math.round(totalSeconds / 60));
      }
      remainingSeconds = totalSeconds;
      updateDisplay();
    }
  }, 1000);
}

startPauseBtn.addEventListener("click", () => {
  if (isRunning) {
    stopTimer();
  } else {
    startTimer();
  }
});

resetBtn.addEventListener("click", () => {
  stopTimer();
  remainingSeconds = totalSeconds;
  updateDisplay();
});

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    stopTimer();
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    currentMode = btn.dataset.mode;
    totalSeconds = Number(btn.dataset.minutes) * 60;
    remainingSeconds = totalSeconds;
    modeLabel.textContent = MODE_LABELS[currentMode];
    updateDisplay();
  });
});

// ===== Study Checklist Logic =====
function saveTasks() {
  localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
}

function renderTasks() {
  taskList.innerHTML = "";

  tasks.forEach((task) => {
    const li = document.createElement("li");
    li.className = `task-item${task.completed ? " completed" : ""}`;

    const left = document.createElement("div");
    left.className = "task-left";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-check";
    checkbox.checked = task.completed;
    checkbox.addEventListener("change", () => {
      task.completed = checkbox.checked;
      saveTasks();
      renderTasks();
    });

    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = task.text;

    left.append(checkbox, text);

    const right = document.createElement("div");
    right.className = "task-right";

    const badge = document.createElement("span");
    badge.className = "task-badge";
    badge.textContent = task.subject;

    const delBtn = document.createElement("button");
    delBtn.className = "delete-btn";
    delBtn.type = "button";
    delBtn.title = "Delete task";
    delBtn.textContent = "×";
    delBtn.addEventListener("click", () => {
      tasks = tasks.filter((t) => t.id !== task.id);
      saveTasks();
      renderTasks();
    });

    right.append(badge, delBtn);
    li.append(left, right);
    taskList.appendChild(li);
  });

  const remaining = tasks.filter((t) => !t.completed).length;
  taskCount.textContent =
    tasks.length === 0 ? "0 tasks" : `${remaining} / ${tasks.length} left`;
}

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = taskInput.value.trim();
  if (!text) return;

  tasks.push({
    id: Date.now(),
    text,
    subject: subjectSelect.value,
    completed: false,
  });

  taskInput.value = "";
  saveTasks();
  renderTasks();
});

// ===== Initialize App =====
updateDisplay();
renderStats();
renderTasks();