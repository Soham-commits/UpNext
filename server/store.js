import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash, randomUUID } from "node:crypto";
import { mkdirSync, chmodSync } from "node:fs";
import { resolve } from "node:path";
import { Problem } from "./sources.js";
import { validateRoutine } from "./schedule.js";
import { stages } from "../src/app/domain.js";
export const hash = (token) => createHash("sha256").update(token).digest("hex");
const token = () => randomBytes(32).toString("base64url");
const types = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};
export function validState(data) {
  if (
    !data ||
    !data.profile ||
    !data.prefs ||
    !Array.isArray(data.profile.answers) ||
    !["tracks", "letters", "notices", "searches", "routines"].every((k) => Array.isArray(data[k]))
  )
    throw new Problem("Check the workspace data.");
  if (
    data.tracks.some(
      (t) => !t.job?.title || !t.job?.id || !stages.includes(t.stage) || !Array.isArray(t.history),
    )
  )
    throw new Problem("Choose a valid job and stage.");
  if (data.routines.length > 12 || new Set(data.routines.map((r) => r.id)).size !== data.routines.length)
    throw new Problem("Use up to 12 distinct routines.");
  if (
    data.passed !== undefined &&
    (!Array.isArray(data.passed) ||
      data.passed.length > 5000 ||
      data.passed.some((id) => typeof id !== "string" || id.length > 160))
  )
    throw new Problem("Check the list of passed jobs.");
  if (data.jobView !== undefined && !["cards", "list"].includes(data.jobView))
    throw new Problem("Choose a job view.");
  data.routines.forEach(validateRoutine);
  const json = JSON.stringify(data);
  if (Buffer.byteLength(json) > 5_000_000)
    throw new Problem("This workspace is full. Export your data and remove older entries.");
  return json;
}
export function openStore(directory = process.env.UPNEXT_DATA_DIR || ".upnext") {
  let location = ":memory:";
  if (directory !== ":memory:") {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    location = resolve(directory, "upnext.sqlite");
  }
  const db = new DatabaseSync(location);
  if (location !== ":memory:") chmodSync(location, 0o600);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS workspaces(id TEXT PRIMARY KEY,code TEXT UNIQUE,data TEXT NOT NULL,version INTEGER DEFAULT 1,scheduled INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,owner TEXT REFERENCES workspaces(id) ON DELETE CASCADE,expires INTEGER);
    CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY,owner TEXT REFERENCES workspaces(id) ON DELETE CASCADE,name TEXT,size INTEGER,type TEXT,content BLOB);
    CREATE TABLE IF NOT EXISTS deliveries(owner TEXT REFERENCES workspaces(id) ON DELETE CASCADE,signature TEXT,created TEXT,status TEXT,PRIMARY KEY(owner,signature));`);
  const query = (sql) => db.prepare(sql);
  function login(id) {
    const key = token();
    query("DELETE FROM sessions WHERE expires<=?").run(Date.now());
    query("INSERT INTO sessions VALUES(?,?,?)").run(hash(key), id, Date.now() + 86400000 * 180);
    return key;
  }
  function get(id) {
    const row = query("SELECT id,data,version FROM workspaces WHERE id=?").get(id);
    if (!row) return null;
    return {
      ...row,
      data: JSON.parse(row.data),
      documents: query("SELECT id,name,size,type FROM documents WHERE owner=? ORDER BY rowid DESC").all(id),
    };
  }
  function upload(id, file) {
    const name = String(file.name || "")
      .replace(/[\r\n/\\\0]/g, "")
      .slice(0, 200);
    const type = types[name.split(".").pop().toLowerCase()];
    const bytes = Buffer.from(String(file.content || ""), "base64");
    if (typeof type !== "string" || !bytes.length || bytes.length > 5 * 1024 * 1024)
      throw new Problem("Use a PDF, DOCX or TXT file up to 5 MB.");
    if (query("SELECT COUNT(*) AS n FROM documents WHERE owner=?").get(id).n >= 10)
      throw new Problem("Remove an old document before uploading another.");
    query("INSERT INTO documents VALUES(?,?,?,?,?,?)").run(
      randomUUID(),
      id,
      name,
      bytes.length,
      type,
      bytes,
    );
    return get(id).documents;
  }
  return {
    close: () => db.close(),
    get,
    upload,
    user: (key) =>
      key &&
      query("SELECT owner FROM sessions WHERE token=? AND expires>?").get(hash(key), Date.now())?.owner,
    start(data, file) {
      const id = randomUUID(),
        json = validState(data);
      db.exec("BEGIN IMMEDIATE");
      try {
        query("INSERT INTO workspaces(id,data,scheduled) VALUES(?,?,?)").run(
          id,
          json,
          Number(data.routines.some((r) => r.enabled)),
        );
        if (file) upload(id, file);
        const key = login(id);
        db.exec("COMMIT");
        return { key, user: get(id) };
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    code(id) {
      const code = randomBytes(16).toString("hex");
      query("UPDATE workspaces SET code=? WHERE id=?").run(hash(code), id);
      return code.match(/.{4}/g).join("-");
    },
    resume(code) {
      const owner = query("SELECT id FROM workspaces WHERE code=?").get(
        hash(String(code).replace(/[\s-]/g, "").toLowerCase()),
      );
      if (!owner) throw new Problem("That access code doesn’t match a workspace on this server.", 401);
      return { key: login(owner.id), user: get(owner.id) };
    },
    signout: (key) => query("DELETE FROM sessions WHERE token=?").run(hash(key)),
    remove: (id) => query("DELETE FROM workspaces WHERE id=?").run(id),
    save(id, data, version) {
      const json = validState(data);
      const result = query(
        "UPDATE workspaces SET data=?,version=version+1,scheduled=? WHERE id=? AND version=?",
      ).run(json, Number(data.routines.some((r) => r.enabled)), id, version);
      if (!result.changes)
        throw new Problem(
          "Your workspace changed on another device. Reload to see the latest version.",
          409,
        );
      return get(id);
    },
    scheduled: () => query("SELECT id FROM workspaces WHERE scheduled=1").all(),
    file: (id, doc) => query("SELECT * FROM documents WHERE owner=? AND id=?").get(id, doc),
    removeFile(id, doc) {
      query("DELETE FROM documents WHERE owner=? AND id=?").run(id, doc);
      return get(id).documents;
    },
    reserve: (id, sig) =>
      query("INSERT OR IGNORE INTO deliveries VALUES(?,?,?,?)").run(
        id,
        sig,
        new Date().toISOString(),
        "pending",
      ).changes === 1,
    delivered: (id, sig) =>
      query("UPDATE deliveries SET status='sent' WHERE owner=? AND signature=?").run(id, sig),
    release: (id, sig) =>
      query("DELETE FROM deliveries WHERE owner=? AND signature=? AND status='pending'").run(id, sig),
    status: (id, sig) =>
      query("SELECT status FROM deliveries WHERE owner=? AND signature=?").get(id, sig)?.status,
  };
}
