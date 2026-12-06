/* SQLite (sql.js) running in the phone/browser. The whole database file is
   saved into IndexedDB after every change, so data stays on the device. */
const DB = (() => {
  const IDB_NAME = "dayplan", STORE = "kv", KEY = "sqlite";
  const SCHEMA = `
    CREATE TABLE IF NOT EXISTS tasks (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      name     TEXT NOT NULL,
      time     TEXT NOT NULL,
      day_type TEXT NOT NULL CHECK (day_type IN ('weekday','weekend','both'))
    );
    CREATE TABLE IF NOT EXISTS log (
      id      INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      date    TEXT NOT NULL,
      done    INTEGER NOT NULL DEFAULT 0,
      UNIQUE (task_id, date)
    );`;
  let db, saveTimer = null;

  function idb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbGet() {
    const d = await idb();
    return new Promise((resolve, reject) => {
      const r = d.transaction(STORE).objectStore(STORE).get(KEY);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => reject(r.error);
    });
  }
  async function idbSet(bytes) {
    const d = await idb();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(bytes, KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }

  async function init() {
    const SQL = await initSqlJs({ locateFile: (f) => f });
    const saved = await idbGet();
    db = saved ? new SQL.Database(saved) : new SQL.Database();
    db.run("PRAGMA foreign_keys = ON");
    db.run(SCHEMA);
    await persistNow();
  }
  async function persistNow() {
    try { await idbSet(db.export()); } catch (e) { console.error("save failed", e); }
  }
  function persistSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNow, 150);
  }

  function all(sql, params = []) {
    const st = db.prepare(sql);
    st.bind(params);
    const rows = [];
    while (st.step()) rows.push(st.getAsObject());
    st.free();
    return rows;
  }
  function one(sql, params = []) { return all(sql, params)[0] || null; }
  function run(sql, params = []) { db.run(sql, params); persistSoon(); }
  function flush() { return persistNow(); }

  return { init, all, one, run, flush };
})();
