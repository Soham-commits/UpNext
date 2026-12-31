import { createHmac, randomBytes } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { boards } from "../src/app/domain.js";
import { Problem } from "./sources.js";

export const lifetime = 15 * 60_000;
const stored = (key) => Object.hasOwn(boards, key.replace(/:full$/, ""));

// The reusable cache contains public board responses, never a profile,
// selected filters, document, browser image or a person's search history.
export function openCatalog(db, signingKey) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS boards(source TEXT PRIMARY KEY, checked INTEGER NOT NULL, count INTEGER NOT NULL, content BLOB NOT NULL);" +
      "CREATE TABLE IF NOT EXISTS closed_posts(id TEXT PRIMARY KEY, until INTEGER NOT NULL);" +
      "CREATE TABLE IF NOT EXISTS installation(name TEXT PRIMARY KEY, value BLOB NOT NULL);",
  );
  // Invalidate normalized public rows when interpretation of a source changes.
  if (db.prepare("INSERT OR IGNORE INTO installation VALUES('feed-format-6',?)").run(6).changes)
    db.exec("DELETE FROM boards");
  db.prepare("INSERT OR IGNORE INTO installation VALUES('listings',?)").run(randomBytes(32));
  const secret =
    signingKey || db.prepare("SELECT value FROM installation WHERE name='listings'").get().value;
  const read = db.prepare("SELECT checked,content FROM boards WHERE source=? AND checked>? AND checked<=?");
  const write = db.prepare("INSERT OR REPLACE INTO boards VALUES(?,?,?,?)");
  const forget = db.prepare("DELETE FROM boards WHERE source=?");
  db.prepare("DELETE FROM boards WHERE checked<=? OR checked>?").run(Date.now() - lifetime, Date.now());

  // A detail lookup may report a withdrawal before the index catches up.
  // Keep that signal for one cache lifetime, including across a restart.
  db.prepare("DELETE FROM closed_posts WHERE until<=?").run(Date.now());
  const closed = new Map(
    db
      .prepare("SELECT * FROM closed_posts")
      .all()
      .map((r) => [r.id, r.until]),
  );
  const hide = db.prepare("INSERT OR REPLACE INTO closed_posts VALUES(?,?)");
  const hidden = (id) => closed.get(id) > Date.now();

  // A profile update cannot create its own listing or rewrite an employer
  // link. The installation signs exactly the JSON returned to the client.
  const proof = (item) => createHmac("sha256", secret).update(JSON.stringify(item)).digest("base64url");
  function seal(job) {
    const { receipt, ...entry } = job;
    return { ...entry, receipt: proof(entry) };
  }
  const records = (data) => [
    ...data.tracks.map((t) => t.job),
    ...data.routines.flatMap((r) => r.results || []),
  ];
  function verify(next, previous) {
    const known = new Set(records(previous).map((j) => JSON.stringify(j)));
    for (const job of records(next)) {
      if (known.has(JSON.stringify(job))) continue; // Retain past jobs and personal notes.
      if (
        !job ||
        !job.receipt ||
        hidden(job.id) ||
        job.receipt !== seal(job).receipt ||
        Date.parse(job.expires) <= Date.now()
      )
        throw new Problem("Open the current employer listing in UpNext before saving this job.", 409);
    }
  }
  return {
    seal,
    verify,
    hidden,
    withdraw(source, id) {
      const until = Date.now() + lifetime;
      if (stored(source)) hide.run(id, until);
      closed.set(id, until);
      for (const [key, expires] of closed) if (expires <= Date.now()) closed.delete(key);
    },
    read(source, since, now) {
      if (!stored(source)) return;
      const row = read.get(source, since, now);
      if (!row) return;
      try {
        const jobs = JSON.parse(inflateRawSync(row.content, { maxOutputLength: 32_000_000 }).toString());
        if (Array.isArray(jobs)) return { jobs, fetched: row.checked };
      } catch {
        // Recover a damaged or obsolete cache by requesting the live feed.
      }
      forget.run(source);
    },
    write(source, jobs, checked) {
      if (!stored(source)) return;
      const json = Buffer.from(JSON.stringify(jobs));
      if (json.length > 32_000_000) return forget.run(source);
      write.run(source, checked, jobs.length, deflateRawSync(json, { level: 1 }));
    },
    forget(source) {
      forget.run(source);
    },
  };
}
