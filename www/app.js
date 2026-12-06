/* DayPlan (offline). All data lives on this device in SQLite. */
const $app = document.getElementById("app");
const pad = (n) => String(n).padStart(2, "0");
const dstr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayTypeOf = (d) => (d.getDay() === 0 || d.getDay() === 6 ? "weekend" : "weekday");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LABEL = { both: "Every day", weekday: "Weekdays", weekend: "Weekends" };
const STREAK_THRESHOLD = 0.8;
const hhmmNow = () => { const n = new Date(); return `${pad(n.getHours())}:${pad(n.getMinutes())}`; };
const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || "");
function t12(t) {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
}

const SAMPLE = [
  ["Wake up, brush teeth", "07:30", "both"], ["Workout (1 hr)", "07:40", "both"],
  ["Bath", "08:40", "both"], ["Breakfast", "09:30", "both"],
  ["Work starts", "10:00", "weekday"], ["Work ends, dinner", "20:00", "weekday"],
  ["Uno (30 min)", "20:30", "weekday"], ["Study (1 hr)", "21:00", "weekday"],
  ["Hobby time", "22:00", "weekday"], ["Big project block", "10:30", "weekend"],
  ["Lunch", "13:00", "weekend"], ["Games with friends", "15:00", "weekend"],
  ["Dinner", "20:30", "weekend"], ["Brush teeth, sleep", "22:45", "both"],
];

/* ---------- data helpers ---------- */
function dayProgress(d) {
  const dt = dayTypeOf(d);
  const total = DB.one("SELECT COUNT(*) AS c FROM tasks WHERE day_type IN (?, 'both')", [dt]).c;
  const done = DB.one(
    `SELECT COUNT(*) AS c FROM log JOIN tasks ON tasks.id = log.task_id
     WHERE log.date = ? AND log.done = 1 AND tasks.day_type IN (?, 'both')`, [dstr(d), dt]).c;
  return { done, total };
}
function currentStreak() {
  const ok = (d) => { const p = dayProgress(d); return p.total > 0 && p.done / p.total >= STREAK_THRESHOLD; };
  let day = new Date();
  if (!ok(day)) day.setDate(day.getDate() - 1);   // today still in progress: don't break streak
  let streak = 0;
  for (let i = 0; i < 365 && ok(day); i++) { streak++; day.setDate(day.getDate() - 1); }
  return streak;
}

/* ---------- views ---------- */
function viewToday() {
  const now = new Date();
  const dt = dayTypeOf(now);
  const tasks = DB.all(
    `SELECT tasks.*, COALESCE(log.done, 0) AS done
     FROM tasks LEFT JOIN log ON log.task_id = tasks.id AND log.date = ?
     WHERE tasks.day_type IN (?, 'both') ORDER BY tasks.time`, [dstr(now), dt]);
  const done = tasks.filter((t) => t.done).length;
  const total = tasks.length;
  const hasAny = DB.one("SELECT COUNT(*) AS c FROM tasks").c > 0;
  const nowT = hhmmNow();
  let currentId = null;
  tasks.forEach((t) => { if (t.time <= nowT) currentId = t.id; });

  let rows = tasks.map((t) => `
    <li class="${t.done ? "done" : ""} ${t.id === currentId ? "now" : ""}">
      <label>
        <input type="checkbox" data-toggle="${t.id}" ${t.done ? "checked" : ""}>
        <span class="t">${t12(t.time)}</span><span class="n">${esc(t.name)}</span>
      </label></li>`).join("");
  if (!rows) {
    rows = `<li class="empty">${hasAny
      ? "No tasks for today."
      : "Welcome! Add your first task in the Tasks tab, or load a sample schedule to start quickly."}
      ${hasAny ? "" : '<br><br><button data-action="sample">Load sample schedule</button>'}</li>`;
  }
  return `
    <h1>${dt === "weekend" ? "Weekend" : "Weekday"} plan</h1>
    <p class="sub">${now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
    <div class="stats-row"><span>${done} of ${total} done</span>
      <span class="streak">🔥 <b>${currentStreak()}</b>-day streak</span></div>
    <div class="bar"><i style="width:${total ? (100 * done) / total : 0}%"></i></div>
    <ul class="list">${rows}</ul>
    <button class="ghost" data-action="notify" id="notify-btn" hidden>Turn on reminders</button>
    <p class="hint" id="notify-hint"></p>`;
}

function taskForm(t, error) {
  const opts = ["both", "weekday", "weekend"].map(
    (v) => `<option value="${v}" ${t && t.day_type === v ? "selected" : ""}>${LABEL[v]}</option>`).join("");
  return `
    ${error ? `<p class="error">${esc(error)}</p>` : ""}
    <form class="card form" id="${t ? "edit-form" : "add-form"}" data-id="${t ? t.id : ""}">
      <input type="text" name="name" placeholder="Task name" maxlength="80" required value="${t ? esc(t.name) : ""}">
      <div class="row"><input type="time" name="time" required value="${t ? t.time : ""}">
        <select name="day_type">${opts}</select></div>
      <button type="submit">${t ? "Save" : "Add task"}</button>
      ${t ? '<a class="small" href="#/tasks">Cancel</a>' : ""}
    </form>`;
}

function viewTasks(error, msg) {
  const tasks = DB.all("SELECT * FROM tasks ORDER BY time");
  const rows = tasks.map((t) => `
    <li class="task-row"><div class="info"><span class="n">${esc(t.name)}</span>
      <span class="t">${t12(t.time)} · ${LABEL[t.day_type]}</span></div>
      <a class="small" href="#/edit/${t.id}">Edit</a>
      <button class="small danger" data-delete="${t.id}">Delete</button></li>`).join("");
  return `
    <h1>Tasks</h1><p class="sub">Type your own tasks. They're saved on this device.</p>
    ${msg ? `<p class="ok">${esc(msg)}</p>` : ""}
    ${taskForm(null, error)}
    <ul class="list">${rows || '<li class="empty">No tasks yet.</li>'}</ul>
    <h2>Backup</h2>
    <p class="hint">Your data lives only on this device. Back it up so you can restore it on a new phone.</p>
    <div class="row"><button class="ghost" data-action="export">Download backup</button>
      <button class="ghost" data-action="copy">Copy backup</button></div>
    <textarea id="restore-text" placeholder="Paste backup text here to restore…" rows="3"></textarea>
    <button class="ghost" data-action="restore">Restore from backup</button>
    ${tasks.length ? "" : '<br><br><button data-action="sample">Load sample schedule</button>'}`;
}

function viewEdit(id) {
  const t = DB.one("SELECT * FROM tasks WHERE id = ?", [id]);
  if (!t) { location.hash = "#/tasks"; return ""; }
  return `<h1>Edit task</h1>${taskForm(t)}`;
}

function viewStats() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const p = dayProgress(d);
    days.push({ label: d.toLocaleDateString(undefined, { weekday: "short" }), done: p.done, total: p.total,
      pct: p.total ? Math.round((100 * p.done) / p.total) : 0 });
  }
  const avg = Math.round(days.reduce((s, x) => s + x.pct, 0) / days.length);
  const cols = days.map((d) => `
    <div class="col"><div class="pct">${d.pct}%</div>
      <div class="barv"><i style="height:${d.pct}%"></i></div>
      <div class="lbl">${d.label}</div><div class="lbl small-l">${d.done}/${d.total}</div></div>`).join("");
  return `
    <h1>Progress</h1><p class="sub">Last 7 days. A day counts toward your streak at 80% or more.</p>
    <div class="stats-row"><span>Weekly average: <b>${avg}%</b></span>
      <span class="streak">🔥 <b>${currentStreak()}</b>-day streak</span></div>
    <div class="chart">${cols}</div>`;
}

/* ---------- router ---------- */
let flash = { error: null, msg: null };
function render() {
  const h = location.hash || "#/today";
  let html, nav = "today";
  if (h.startsWith("#/tasks")) { html = viewTasks(flash.error, flash.msg); nav = "tasks"; }
  else if (h.startsWith("#/edit/")) { html = viewEdit(Number(h.split("/")[2])); nav = "tasks"; }
  else if (h.startsWith("#/stats")) { html = viewStats(); nav = "stats"; }
  else html = viewToday();
  flash = { error: null, msg: null };
  $app.innerHTML = html;
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.dataset.nav === nav));
  if (nav === "today") setupNotifyUI();
}
function rerender() { const y = window.scrollY; render(); window.scrollTo(0, y); }
window.addEventListener("hashchange", render);

/* ---------- actions ---------- */
function formData(form) {
  const f = new FormData(form);
  return { name: String(f.get("name") || "").trim(), time: String(f.get("time") || ""), day_type: String(f.get("day_type") || "both") };
}
function checkTask(t) {
  if (!t.name) return "Please enter a task name.";
  if (!validTime(t.time)) return "Please choose a valid time.";
  if (!LABEL[t.day_type]) return "Invalid day type.";
  return null;
}

$app.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target, t = formData(form);
  const err = checkTask(t);
  if (err) { flash.error = err; render(); return; }
  if (form.id === "add-form") {
    DB.run("INSERT INTO tasks (name, time, day_type) VALUES (?, ?, ?)", [t.name, t.time, t.day_type]);
    flash.msg = "Task added.";
    rerender();
  } else if (form.id === "edit-form") {
    DB.run("UPDATE tasks SET name=?, time=?, day_type=? WHERE id=?", [t.name, t.time, t.day_type, Number(form.dataset.id)]);
    location.hash = "#/tasks";
  }
  scheduleReminders();
});

$app.addEventListener("change", (e) => {
  const box = e.target;
  if (box.dataset.toggle) {
    DB.run(
      `INSERT INTO log (task_id, date, done) VALUES (?, ?, ?)
       ON CONFLICT(task_id, date) DO UPDATE SET done = excluded.done`,
      [Number(box.dataset.toggle), dstr(new Date()), box.checked ? 1 : 0]);
    rerender();
  }
});

$app.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action],[data-delete]");
  if (!el) return;
  if (el.dataset.delete) {
    if (confirm("Delete this task?")) {
      DB.run("DELETE FROM tasks WHERE id = ?", [Number(el.dataset.delete)]);
      rerender(); scheduleReminders();
    }
    return;
  }
  const a = el.dataset.action;
  if (a === "sample") {
    SAMPLE.forEach((s) => DB.run("INSERT INTO tasks (name, time, day_type) VALUES (?, ?, ?)", s));
    flash.msg = "Sample schedule loaded. Edit it to match your day."; rerender(); scheduleReminders();
  } else if (a === "export" || a === "copy") {
    const text = exportJSON();
    if (a === "copy") {
      try { await navigator.clipboard.writeText(text); alert("Backup copied. Paste it somewhere safe."); }
      catch (_) { prompt("Copy this backup text:", text); }
    } else {
      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url; link.download = `dayplan-backup-${dstr(new Date())}.json`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
  } else if (a === "restore") {
    const txt = document.getElementById("restore-text").value.trim();
    if (!txt) { alert("Paste your backup text first."); return; }
    if (!confirm("This replaces all current tasks and history. Continue?")) return;
    try { importJSON(txt); flash.msg = "Backup restored."; rerender(); scheduleReminders(); }
    catch (err) { flash.error = "That backup could not be read."; rerender(); }
  } else if (a === "notify") {
    await enableReminders();
  }
});

/* ---------- backup ---------- */
function exportJSON() {
  return JSON.stringify({
    app: "dayplan", version: 1,
    tasks: DB.all("SELECT id, name, time, day_type FROM tasks"),
    log: DB.all("SELECT task_id, date, done FROM log"),
  });
}
function importJSON(text) {
  const data = JSON.parse(text);
  if (data.app !== "dayplan" || !Array.isArray(data.tasks) || !Array.isArray(data.log)) throw new Error("bad");
  data.tasks.forEach((t) => { if (checkTask(t)) throw new Error("bad task"); });
  DB.run("BEGIN");
  try {
    DB.run("DELETE FROM log"); DB.run("DELETE FROM tasks");
    data.tasks.forEach((t) => DB.run("INSERT INTO tasks (id, name, time, day_type) VALUES (?, ?, ?, ?)", [t.id, t.name, t.time, t.day_type]));
    data.log.forEach((l) => DB.run("INSERT OR REPLACE INTO log (task_id, date, done) VALUES (?, ?, ?)", [l.task_id, l.date, l.done ? 1 : 0]));
    DB.run("COMMIT");
  } catch (e) { DB.run("ROLLBACK"); throw e; }
}

/* ---------- reminders ---------- */
const isNative = () => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const LN = () => window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.LocalNotifications;

async function scheduleReminders() {
  if (!isNative() || !LN()) return;
  try {
    const perm = await LN().checkPermissions();
    if (perm.display !== "granted") return;
    const pending = await LN().getPending();
    if (pending.notifications.length) await LN().cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    const list = [];
    DB.all("SELECT * FROM tasks").forEach((t) => {
      const days = t.day_type === "weekday" ? [2, 3, 4, 5, 6] : t.day_type === "weekend" ? [1, 7] : [1, 2, 3, 4, 5, 6, 7];
      const [hour, minute] = t.time.split(":").map(Number);
      days.forEach((wd) => list.push({
        id: t.id * 10 + wd, title: "DayPlan", body: t.name,
        schedule: { on: { weekday: wd, hour, minute }, allowWhileIdle: true },
      }));
    });
    if (list.length) await LN().schedule({ notifications: list });
  } catch (e) { console.error("reminders", e); }
}

async function enableReminders() {
  const hint = document.getElementById("notify-hint");
  if (isNative() && LN()) {
    const r = await LN().requestPermissions();
    if (r.display === "granted") { await scheduleReminders(); }
  } else if ("Notification" in window) {
    await Notification.requestPermission();
  }
  setupNotifyUI();
}

function setupNotifyUI() {
  const btn = document.getElementById("notify-btn"), hint = document.getElementById("notify-hint");
  if (!btn) return;
  if (isNative() && LN()) {
    LN().checkPermissions().then((p) => {
      btn.hidden = p.display === "granted";
      hint.textContent = p.display === "granted" ? "Reminders are on, even when the app is closed." : "";
    }).catch(() => {});
  } else if ("Notification" in window) {
    const p = Notification.permission;
    btn.hidden = p !== "default";
    hint.textContent = p === "granted" ? "Reminders are on while this app is open."
      : p === "denied" ? "Reminders are blocked in your settings." : "";
  }
}

const notified = new Set();
setInterval(() => {
  if (isNative() || !("Notification" in window) || Notification.permission !== "granted") return;
  const t = hhmmNow(), now = new Date(), dt = dayTypeOf(now);
  DB.all(
    `SELECT tasks.id, tasks.name FROM tasks
     LEFT JOIN log ON log.task_id = tasks.id AND log.date = ?
     WHERE tasks.time = ? AND tasks.day_type IN (?, 'both') AND COALESCE(log.done, 0) = 0`,
    [dstr(now), t, dt]).forEach((x) => {
      const key = `${x.id}@${dstr(now)}@${t}`;
      if (!notified.has(key)) { notified.add(key); new Notification("DayPlan", { body: x.name, icon: "icon-192.png" }); }
    });
}, 20000);
setInterval(() => { if (location.hash === "" || location.hash === "#/today") rerender(); }, 60000);

/* ---------- start ---------- */
DB.init().then(() => {
  render();
  scheduleReminders();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}).catch((e) => { $app.innerHTML = `<p class="error">Could not start the app: ${esc(e.message || e)}</p>`; });
