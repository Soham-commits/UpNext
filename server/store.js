import { DatabaseSync } from "node:sqlite";
import { openCatalog } from "./catalog.js";
import { randomBytes, createHash, randomUUID } from "node:crypto";
import { mkdirSync, chmodSync } from "node:fs";
import { resolve } from "node:path";
import { Problem, queryOf } from "./sources.js";
import { validateRoutine } from "./schedule.js";
import { sharedKey } from "./ai.js";
import { trim, stages, initialPrefs, openingKey, canonical } from "../src/app/domain.js";
export const hash = (token) => createHash("sha256").update(token).digest("hex");
const token = () => randomBytes(32).toString("base64url");
const codeDigest = (code) => hash(String(code).replace(/[\s-]/g, "").toLowerCase());
const types = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};
const oldId = (id) => /^example-\d+$/.test(id);
const oldJob = (job) => job?.example || oldId(job?.id);
// Preserve notes on previous practice listings in a private, export-only
// archive. They must not reappear in a search, reminder, or outreach queue.
function migrateWorkspaces(db) {
  const rows = db
    .prepare(
      "SELECT id,data FROM workspaces WHERE data LIKE '%example-%' OR data LIKE '%\"example\":true%' OR json_type(data, '$.prefs.start') IS NULL OR COALESCE(json_extract(data, '$.prefs.boardVersion'), 0) < ?",
    )
    .all(initialPrefs.boardVersion);
  for (const row of rows) {
    const data = JSON.parse(row.data);
    const removed = {};
    function separate(items, key, test) {
      const old = items.filter(test);
      if (old.length) removed[key] = old;
      return items.filter((item) => !test(item));
    }
    data.tracks = separate(data.tracks, "tracks", (t) => oldJob(t.job));
    data.letters = separate(data.letters, "letters", (l) => l.example || oldId(l.jobId));
    data.notices = separate(data.notices, "notices", (n) => /^(job|apply)\/example-\d+$/.test(n.to));
    data.passed = separate(data.passed || [], "passed", oldId);
    for (const r of data.routines)
      if (r.results) r.results = separate(r.results, "routine-" + r.id, oldJob);
    // Upgrade older search preferences once. Preserve custom board lists,
    // saved searches and routine queries, even on subsequent restarts.
    const early = !Object.hasOwn(data.prefs, "start");
    const upgrade = early || (data.prefs.boardVersion ?? 0) < initialPrefs.boardVersion;
    if (upgrade) {
      const had = data.prefs.sources.length;
      const counts = early
        ? [9]
        : ({ 2: [60], 3: [75], 4: [142], 5: [161], 6: [558, 588] }[data.prefs.boardVersion] ?? [30]);
      const oldDefaults = initialPrefs.sources.slice(0, counts.includes(had) ? had : counts[0]);
      data.prefs = { ...initialPrefs, ...data.prefs, boardVersion: initialPrefs.boardVersion };
      if (data.prefs.sources.join(",") === oldDefaults.join(","))
        data.prefs.sources = [...initialPrefs.sources];
    }
    const archived = Object.keys(removed).length > 0;
    if (!archived && !upgrade) continue;
    db.exec("BEGIN IMMEDIATE");
    try {
      if (archived)
        db.prepare("INSERT INTO archive(owner,data) VALUES(?,?)").run(row.id, JSON.stringify(removed));
      db.prepare("UPDATE workspaces SET data=?, version=version+1 WHERE id=?").run(
        JSON.stringify(data),
        row.id,
      );
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}
export function validState(data) {
  if (
    !data ||
    !data.profile ||
    !Array.isArray(data.prefs?.sources) ||
    !Array.isArray(data.profile.answers) ||
    !["tracks", "letters", "notices", "searches", "routines"].every((k) => Array.isArray(data[k]))
  )
    throw new Problem("Check the workspace data.");
  queryOf(data.prefs);
  for (const saved of data.searches) {
    if (!Array.isArray(saved?.query?.sources) || !saved.name || !saved.id)
      throw new Problem("Check your saved searches.");
    queryOf(saved.query);
  }
  if (
    data.routines.some((r) => !r || (r.results != null && !Array.isArray(r.results))) ||
    data.letters.some((l) => !l) ||
    data.notices.some((n) => !n)
  )
    throw new Problem("Check your routines and activity.");
  if (
    data.tracks.some(
      (t) =>
        !t?.job?.title ||
        typeof t.job.title !== "string" ||
        !t.job.id ||
        typeof t.job.id !== "string" ||
        !stages.includes(t.stage) ||
        !Array.isArray(t.history),
    )
  )
    throw new Problem("Choose a valid job and stage.");
  if (
    data.tracks.some((t) => oldJob(t.job)) ||
    data.letters.some((l) => l.example || oldId(l.jobId)) ||
    data.routines.some((r) => r.results?.some(oldJob)) ||
    (Array.isArray(data.passed) && data.passed.some(oldId)) ||
    data.notices.some((n) => /^(job|apply)\/example-\d+$/.test(n.to))
  )
    throw new Problem(
      "This entry is from a retired practice listing. Reload to see your current workspace.",
    );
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
  if (
    data.automation !== undefined &&
    (!["review", "fill", "submit"].includes(data.automation?.mode) ||
      typeof data.automation.document !== "string" ||
      ["terms", "writes"].some(
        (k) => data.automation[k] !== undefined && typeof data.automation[k] !== "boolean",
      ) ||
      data.automation.document.length > 80)
  )
    throw new Problem("Choose how a right swipe should work.");
  if (
    data.outreach !== undefined &&
    (typeof data.outreach?.auto !== "boolean" ||
      typeof data.outreach.document !== "string" ||
      data.outreach.document.length > 80 ||
      (data.outreach.daily !== undefined &&
        !(
          Number.isInteger(data.outreach.daily) &&
          data.outreach.daily > 0 &&
          data.outreach.daily <= 200
        )) ||
      Number.isNaN(Date.parse(data.outreach.since)))
  )
    throw new Problem("Choose how UpNext should email employers.");
  data.routines.forEach(validateRoutine);
  const json = JSON.stringify(data);
  if (Buffer.byteLength(json) > 5_000_000)
    throw new Problem("This workspace is full. Export your data and remove older entries.");
  return json;
}
export function openStore(
  directory = process.env.UPNEXT_DATA_DIR || ".upnext",
  { catalog: sharedCatalog, namespace = "" } = {},
) {
  let location = ":memory:";
  if (directory !== ":memory:") {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    location = resolve(directory, "upnext.sqlite");
  }
  const db = new DatabaseSync(location);
  if (location !== ":memory:") chmodSync(location, 0o600);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS workspaces(id TEXT PRIMARY KEY,code TEXT UNIQUE,data TEXT NOT NULL,version INTEGER DEFAULT 1,scheduled INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS identities(owner TEXT PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,name TEXT NOT NULL UNIQUE,salt BLOB NOT NULL,digest BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS archive(owner TEXT PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,owner TEXT REFERENCES workspaces(id) ON DELETE CASCADE,expires INTEGER);
    CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY,owner TEXT REFERENCES workspaces(id) ON DELETE CASCADE,name TEXT,size INTEGER,type TEXT,content BLOB);
    CREATE TABLE IF NOT EXISTS applications(owner TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      job TEXT NOT NULL, task TEXT NOT NULL, session TEXT NOT NULL, token TEXT, status TEXT NOT NULL, message TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(owner,job));
    CREATE TABLE IF NOT EXISTS application_attempts(owner TEXT REFERENCES workspaces(id) ON DELETE CASCADE,job TEXT NOT NULL,created TEXT NOT NULL,PRIMARY KEY(owner,job));
    CREATE TABLE IF NOT EXISTS connections(owner TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,kind TEXT NOT NULL,value TEXT NOT NULL,PRIMARY KEY(owner,kind));
    CREATE TABLE IF NOT EXISTS deliveries(owner TEXT REFERENCES workspaces(id) ON DELETE CASCADE,signature TEXT,created TEXT,status TEXT,PRIMARY KEY(owner,signature));`);
  // A waiting application keeps what was agreed when the card was swiped. A
  // paused one keeps the questions the employer still needs answered.
  const columns = db.prepare("PRAGMA table_info(applications)").all();
  for (const [name, type] of [
    ["request", "TEXT NOT NULL DEFAULT ''"],
    ["questions", "TEXT NOT NULL DEFAULT ''"],
    ["created", "INTEGER NOT NULL DEFAULT 0"],
  ])
    if (!columns.some((c) => c.name === name))
      db.exec(`ALTER TABLE applications ADD COLUMN ${name} ${type}`);
  // The words in a résumé, read in the person's browser. Missing until read.
  if (
    !db
      .prepare("PRAGMA table_info(documents)")
      .all()
      .some((c) => c.name === "text")
  )
    db.exec("ALTER TABLE documents ADD COLUMN text TEXT");
  migrateWorkspaces(db);
  const catalog = sharedCatalog || openCatalog(db);
  const query = (sql) => db.prepare(sql);
  function protect(id, identity) {
    const inserted = query("INSERT OR IGNORE INTO identities VALUES(?,?,?,?)").run(
      id,
      identity.name,
      identity.salt,
      identity.digest,
    );
    if (!inserted.changes) throw new Problem("That username is already in use on this installation.", 409);
  }
  function login(id) {
    const key = namespace ? namespace + "." + token() : token();
    query("DELETE FROM sessions WHERE expires<=?").run(Date.now());
    query("INSERT INTO sessions VALUES(?,?,?)").run(hash(key), id, Date.now() + 86400000);
    return key;
  }
  // A live browser token belongs to the initiating session. It is never
  // included in account JSON, notifications, exports, or another tab.
  function tasks(id) {
    const rows = query(
      "SELECT a.job,a.task,a.status,a.message,a.updated,a.questions,a.request,b.created AS attempted FROM applications a LEFT JOIN application_attempts b ON a.owner=b.owner AND a.job=b.job WHERE a.owner=? ORDER BY a.updated DESC",
    ).all(id);
    return rows.map(({ attempted: attempt, questions, request, ...entry }) => {
      // Show what UpNext wrote, never the rest of the private request.
      const { written, batch } = request ? JSON.parse(request) : {};
      const row = { ...entry, ...(written?.length ? { written } : {}), ...(batch ? { batch } : {}) };
      if (attempt && row.status !== "confirmed")
        return {
          ...row,
          status: "attempted",
          message: "Submission attempted. Check the employer’s confirmation before marking this applied.",
        };
      if (row.status === "running" && Date.now() - row.updated > 180000)
        return {
          ...row,
          status: "needs",
          message: "Processing took too long. Check the employer’s form before continuing.",
        };
      if (row.status === "needs" && questions) return { ...row, questions: JSON.parse(questions) };
      return row;
    });
  }
  const signedIn = (id, session) =>
    !!query("SELECT 1 FROM sessions WHERE owner=? AND substr(token,1,24)=? AND expires>?").get(
      id,
      session,
      Date.now(),
    );
  function attemptKeys(owner, id) {
    const entry = get(owner)?.data.tracks.find((t) => t.job.id === id)?.job;
    const keys = [id];
    if (entry) {
      const link = entry.url && canonical(entry.url);
      if (link) keys.push("url-" + hash(link));
      const fingerprint = openingKey(entry);
      if (fingerprint) keys.push("opening-" + hash(fingerprint));
    }
    return keys;
  }
  function get(id) {
    const row = query(
      "SELECT id,data,version,code IS NOT NULL AS hasCode,name AS username FROM workspaces LEFT JOIN identities ON owner=id WHERE id=?",
    ).get(id);
    if (!row) return null;
    const data = JSON.parse(row.data);
    return {
      ...row,
      data,
      connections: connected(id),
      tasks: tasks(id),
      documents: query(
        "SELECT id,name,size,type,text IS NOT NULL AS read FROM documents WHERE owner=? ORDER BY rowid DESC",
      ).all(id),
    };
  }
  const connection = (id, kind) =>
    JSON.parse(
      query("SELECT value FROM connections WHERE owner=? AND kind=?").get(id, kind)?.value || "null",
    );
  // The app only learns that something is connected, never the secret itself.
  function connected(id) {
    const mail = connection(id, "gmail"),
      ai = connection(id, "ai");
    const lent = ai ? null : sharedKey();
    return {
      ...(mail ? { gmail: mail.email } : {}),
      ...(ai ? { ai: ai.name } : lent ? { ai: lent.name, shared: true } : {}),
    };
  }
  const wordsOf = (text) => (typeof text === "string" ? trim(text).slice(0, 20000) : null);
  function upload(id, file) {
    const name = String(file.name || "")
      .replace(/[\r\n/\\\0]/g, "")
      .slice(0, 200);
    const type = types[name.split(".").pop().toLowerCase()];
    const bytes = Buffer.from(String(file.content || ""), "base64");
    if (namespace && bytes.length > 3 * 1024 * 1024)
      throw new Problem("Choose a file up to 3 MB for this hosted workspace.", 413);
    if (typeof type !== "string" || !bytes.length || bytes.length > 5 * 1024 * 1024)
      throw new Problem("Use a PDF, DOCX or TXT file up to 5 MB.");
    if (query("SELECT COUNT(*) AS n FROM documents WHERE owner=?").get(id).n >= 10)
      throw new Problem("Remove an old document before uploading another.");
    query("INSERT INTO documents(id,owner,name,size,type,content,text) VALUES(?,?,?,?,?,?,?)").run(
      randomUUID(),
      id,
      name,
      bytes.length,
      type,
      bytes,
      wordsOf(file.text),
    );
    return get(id).documents;
  }
  return {
    close: () => db.close(),
    changes: () => query("SELECT total_changes() AS n").get().n,
    empty: () => !query("SELECT 1 FROM workspaces LIMIT 1").get(),
    catalog,
    get,
    connection,
    connect: (id, kind, value) =>
      value
        ? query("INSERT OR REPLACE INTO connections VALUES(?,?,?)").run(id, kind, JSON.stringify(value))
        : query("DELETE FROM connections WHERE owner=? AND kind=?").run(id, kind),
    upload,
    identity: (name) => query("SELECT owner,salt,digest FROM identities WHERE name=?").get(name),
    archive: (id) => JSON.parse(query("SELECT data FROM archive WHERE owner=?").get(id)?.data || "null"),
    signin: (id) => ({ key: login(id), user: get(id) }),
    matchesCode: (id, code) =>
      !!query("SELECT id FROM workspaces WHERE id=? AND code=?").get(id, codeDigest(code)),
    replacePassword(id, identity, key) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const change = query("UPDATE identities SET salt=?,digest=? WHERE owner=? AND name=?").run(
          identity.salt,
          identity.digest,
          id,
          identity.name,
        );
        if (!change.changes) throw new Problem("Sign in to this profile again.");
        query("UPDATE workspaces SET code=NULL WHERE id=?").run(id);
        query("DELETE FROM sessions WHERE owner=? AND token<>?").run(id, hash(key));
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    protect(id, identity, key) {
      protect(id, identity);
      query("DELETE FROM sessions WHERE owner=? AND token<>?").run(id, hash(key));
      return get(id);
    },
    user: (key) =>
      key &&
      query("SELECT owner FROM sessions WHERE token=? AND expires>?").get(hash(key), Date.now())?.owner,
    start(data, file, identity) {
      const id = randomUUID(),
        json = validState(data);
      db.exec("BEGIN IMMEDIATE");
      try {
        query("INSERT INTO workspaces(id,data,scheduled) VALUES(?,?,?)").run(
          id,
          json,
          Number(data.routines.some((r) => r.enabled)),
        );
        if (identity) protect(id, identity);
        if (file) upload(id, file);
        const key = login(id);
        db.exec("COMMIT");
        return { key, user: get(id) };
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    code(id, currentKey) {
      const code = namespace + randomBytes(16).toString("hex");
      query("UPDATE workspaces SET code=? WHERE id=?").run(hash(code), id);
      if (currentKey) query("DELETE FROM sessions WHERE owner=? AND token<>?").run(id, hash(currentKey));
      return code.match(/.{4}/g).join("-");
    },
    resume(code) {
      const owner = query("SELECT id FROM workspaces WHERE code=?").get(codeDigest(code));
      if (!owner) throw new Problem("That access code doesn’t match a workspace on this server.", 401);
      return { key: login(owner.id), user: get(owner.id) };
    },
    signout: (key) => query("DELETE FROM sessions WHERE token=?").run(hash(key)),
    remove: (id) => query("DELETE FROM workspaces WHERE id=?").run(id),
    save(id, data, version, { fromClient = false } = {}) {
      const json = validState(data);
      if (fromClient) {
        const prior = get(id);
        if (!prior) throw new Problem("Sign in to continue.", 401);
        catalog.verify(data, prior.data);
      }
      const result = query(
        "UPDATE workspaces SET data=?,version=version+1,scheduled=? WHERE id=? AND version=?",
      ).run(json, Number(data.routines.some((r) => r.enabled)), id, version);
      if (!result.changes)
        throw new Problem(
          "Your workspace changed on another device. Reload to see the latest version.",
          409,
        );
      for (const task of tasks(id)) {
        if (!data.tracks.some((t) => t.job.id === task.job && t.stage === "Preparing"))
          query("DELETE FROM applications WHERE owner=? AND job=?").run(id, task.job);
      }
      return get(id);
    },
    owners: () => query("SELECT id FROM workspaces").all(),
    waiting: (id) => !!query("SELECT 1 FROM applications WHERE owner=? AND status='queued'").get(id),
    scheduled: () => query("SELECT id FROM workspaces WHERE scheduled=1").all(),
    file: (id, doc) => query("SELECT * FROM documents WHERE owner=? AND id=?").get(id, doc),
    readFile(id, doc, text) {
      query("UPDATE documents SET text=? WHERE owner=? AND id=? AND text IS NULL").run(
        wordsOf(text) ?? "",
        id,
        String(doc),
      );
      return get(id).documents;
    },
    // The résumé being sent, or the newest one that could be read.
    resumeText: (id, doc) =>
      query(
        "SELECT text FROM documents WHERE owner=? AND text<>'' ORDER BY id=? DESC, rowid DESC LIMIT 1",
      ).get(id, doc || "")?.text || "",
    removeFile(id, doc) {
      query("DELETE FROM documents WHERE owner=? AND id=?").run(id, doc);
      return get(id).documents;
    },
    task: (id, job) => query("SELECT * FROM applications WHERE owner=? AND job=?").get(id, job),
    tasks,
    // Leaving out the request or the place in line keeps the current one.
    setTask(id, entry) {
      const { job, task, session, token = "", status, message, updated = Date.now() } = entry;
      const { request = null, created = null, questions } = entry;
      query(
        "INSERT INTO applications(owner,job,task,session,token,status,message,updated,questions,request,created) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,COALESCE(?10,''),COALESCE(?11,?8)) " +
          "ON CONFLICT(owner,job) DO UPDATE SET task=?3, session=?4, token=?5, status=?6, message=?7, updated=?8, questions=?9, request=COALESCE(?10,request), created=COALESCE(?11,created)",
      ).run(
        id,
        job,
        task,
        session,
        token,
        status,
        message,
        updated,
        questions?.length ? JSON.stringify(questions) : "",
        request && JSON.stringify(request),
        created,
      );
    },
    signedIn,
    // Start the applications that have waited longest, up to the limit. One
    // left behind by a closed session waits for its owner instead.
    claimWaiting(id, limit, allowed = (session) => signedIn(id, session)) {
      const now = Date.now();
      const claimed = [];
      db.exec("BEGIN IMMEDIATE");
      try {
        let free =
          limit -
          query(
            "SELECT COUNT(*) AS n FROM applications WHERE owner=? AND status='running' AND updated>?",
          ).get(id, now - 180000).n;
        for (const row of query(
          "SELECT * FROM applications WHERE owner=? AND status='queued' ORDER BY created,rowid",
        ).all(id)) {
          if (free <= 0) break;
          const live = allowed(row.session);
          const message = live
            ? "Checking the opening and preparing your form."
            : "This one stopped before it started, because you signed out or changed the routine. Continue when you’re ready.";
          query("UPDATE applications SET status=?,message=?,updated=? WHERE owner=? AND job=?").run(
            live ? "running" : "needs",
            message,
            now,
            id,
            row.job,
          );
          if (!live) continue;
          free--;
          claimed.push(row);
        }
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      return claimed;
    },
    // Browsers held open for someone. Each one costs memory, so few can wait.
    paused: (id, except, since) =>
      query(
        "SELECT COUNT(*) AS n FROM applications WHERE owner=? AND job<>? AND status='needs' AND token<>'' AND updated>?",
      ).get(id, except, since).n,
    applicationSessions: (id) =>
      query("SELECT session,token FROM applications WHERE owner=? AND token<>''").all(id),
    attempted: (id, job) => {
      const find = query("SELECT created FROM application_attempts WHERE owner=? AND job=?");
      for (const key of attemptKeys(id, job)) {
        const date = find.get(id, key)?.created;
        if (date) return date;
      }
    },
    claimApplication(id, job) {
      // Reserve all known identities atomically, including a syndicated copy.
      const keys = attemptKeys(id, job),
        date = new Date().toISOString();
      db.exec("BEGIN IMMEDIATE");
      try {
        const add = query("INSERT OR IGNORE INTO application_attempts VALUES(?,?,?)");
        const won = keys.every((key) => add.run(id, key, date).changes === 1);
        db.exec(won ? "COMMIT" : "ROLLBACK");
        return won;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    // Only for a form that never left the browser or was refused outright.
    releaseApplication(id, job) {
      const drop = query("DELETE FROM application_attempts WHERE owner=? AND job=?");
      for (const key of attemptKeys(id, job)) drop.run(id, key);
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
