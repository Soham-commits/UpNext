// Vercel functions have no durable local disk. Each private account is a
// separate encrypted SQLite file. Read a fresh copy for each request and
// conditionally publish the edit before acknowledging it.
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { DatabaseSync } from "node:sqlite";
import { openCatalog } from "./catalog.js";
import { openStore } from "./store.js";
import { Problem } from "./sources.js";
import { get, put as upload, del, list } from "@vercel/blob";
import { mailDue } from "./providers.js";
import { timetable } from "./schedule.js";

const auth = () => (process.env.BLOB_READ_WRITE_TOKEN ? { token: process.env.BLOB_READ_WRITE_TOKEN } : {});
const blobAdapter = {
  async read(path) {
    // Compression changes a strong ETag to W/"…", which cannot be used
    // for an If-Match write. Fetch the original encrypted bytes directly.
    const r = await get(path, {
      ...auth(),
      access: "private",
      useCache: false,
      headers: { "accept-encoding": "identity" },
    });
    if (!r) return null;
    if (r.statusCode !== 200) throw Error("Unavailable");
    return { etag: r.blob.etag, data: Buffer.from(await new Response(r.stream).arrayBuffer()) };
  },
  async write(path, data, etag) {
    const r = await upload(path, data, {
      ...auth(),
      access: "private",
      addRandomSuffix: false,
      contentType: "application/octet-stream",
      ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
    });
    return r.etag;
  },
  async remove(path, etag) {
    await del(path, { ...auth(), ifMatch: etag });
  },
  async list(prefix) {
    const names = [];
    let cursor;
    do {
      const page = await list({ ...auth(), prefix, cursor, limit: 1000 });
      names.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return names;
  },
};
const valid = (name) => /^[a-f0-9]{32}$/.test(name);
// Another request saved first and nothing from this one was kept, so the same
// request can safely run again on the newer copy.
const conflict = () =>
  Object.assign(new Problem("Your workspace changed. Reload before continuing.", 409), { retry: true });

export function accountVault(secret, storage = blobAdapter) {
  if (!/^[0-9a-f]{64}$/i.test(secret || "")) throw Error("Set a private UpNext vault key.");
  const hmac = (purpose) => createHmac("sha256", Buffer.from(secret, "hex")).update(purpose).digest();
  const publicDB = new DatabaseSync(":memory:");
  const catalog = openCatalog(publicDB, hmac("listings"));
  const aad = (id) => Buffer.from("upnext:profile:v1:" + id);
  function seal(id, bytes) {
    const nonce = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", hmac("profile:" + id), nonce);
    c.setAAD(aad(id));
    const result = Buffer.concat([c.update(deflateRawSync(bytes, { level: 1 })), c.final()]);
    return Buffer.concat([nonce, c.getAuthTag(), result]);
  }
  function decrypt(id, bytes) {
    const c = createDecipheriv("aes-256-gcm", hmac("profile:" + id), bytes.subarray(0, 12));
    c.setAAD(aad(id));
    c.setAuthTag(bytes.subarray(12, 28));
    return inflateRawSync(Buffer.concat([c.update(bytes.subarray(28)), c.final()]), {
      maxOutputLength: 80 * 1024 * 1024,
    });
  }
  function namespace(path, headers, body) {
    if (path === "start" || path === "login") {
      if (path === "login" && body.code) {
        const code = String(body.code).replace(/[\s-]/g, "").toLowerCase();
        if (!/^[a-f0-9]{64}$/.test(code)) throw new Problem("Check your access code.", 401);
        return code.slice(0, 32);
      }
      const name = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
      return hmac("username:" + name)
        .toString("hex")
        .slice(0, 32);
    }
    const tab = headers["x-upnext-session"];
    if (!tab) return "";
    if (!/^[0-9a-f]{24}$/.test(tab)) throw new Problem("Sign in again.", 401);
    const cookie = headers.cookie
      ?.split(/;\s*/)
      .find((s) => s.startsWith("upnext_" + tab + "="))
      ?.split("=")[1];
    const id = cookie?.split(".")[0];
    return valid(id) ? id : "";
  }
  // Who has a routine and when it is due, so a scheduled check reads one small
  // file instead of every account. The accounts stay the source of truth.
  const timetables = "schedules/index.vault";
  async function readIndex() {
    const item = await storage.read(timetables);
    return item && { etag: item.etag, accounts: JSON.parse(decrypt("schedules", item.data)) };
  }
  const writeIndex = (accounts, etag) =>
    storage.write(timetables, seal("schedules", Buffer.from(JSON.stringify(accounts))), etag);
  async function editIndex(change) {
    for (let tries = 1; ; tries++) {
      const index = await readIndex();
      // The next scheduled check builds a missing index from the accounts.
      if (!index) return;
      const before = JSON.stringify(index.accounts);
      change(index.accounts);
      if (JSON.stringify(index.accounts) === before) return;
      try {
        return await writeIndex(index.accounts, index.etag);
      } catch (error) {
        if (tries === 6) throw error;
        await new Promise((resolve) => setTimeout(resolve, tries * 50 + Math.random() * 100));
      }
    }
  }
  // "wait" marks an account with an application in line or an email to send,
  // and the earliest time to look at it.
  const planOf = (store) => [
    ...store.scheduled().flatMap((row) => timetable(store.get(row.id)?.data.routines || [])),
    ...store.owners().flatMap(({ id }) => {
      const wait = store.waiting(id) ? 0 : mailDue(store, id);
      return wait === null ? [] : [{ wait }];
    }),
  ];
  const put = (accounts, id, plan) => {
    if (plan.length) accounts[id] = plan;
    else delete accounts[id];
  };
  async function index() {
    const found = await readIndex();
    if (found) return found.accounts;
    const accounts = {};
    for (const path of await storage.list("profiles/")) {
      const id = path.slice(9, -6);
      if (!valid(id)) continue;
      try {
        const store = await open(id);
        put(accounts, id, planOf(store));
        await store.close();
      } catch (e) {
        console.warn("Schedule index error", e.name);
      }
    }
    await writeIndex(accounts);
    return accounts;
  }
  async function open(id) {
    if (!id) return openStore(":memory:", { catalog });
    if (!valid(id)) throw new Problem("Check your sign-in.", 401);
    const path = "profiles/" + id + ".vault";
    const item = await storage.read(path);
    let etag = item?.etag;
    if (item && !etag) throw Error("Missing profile revision");
    const folder = await mkdtemp(join(tmpdir(), "upnext-"));
    const file = join(folder, "upnext.sqlite");
    const clean = () => rm(folder, { recursive: true, force: true });
    try {
      if (item) await writeFile(file, decrypt(id, item.data), { mode: 0o600 });
      const store = openStore(folder, { catalog, namespace: id });
      let changes = store.changes();
      let plan = JSON.stringify(planOf(store));
      store.plan = () => planOf(store);
      let poisoned = false;
      const close = store.close;
      store.close = async () => {
        try {
          close();
        } finally {
          await clean();
        }
      };
      store.persist = async () => {
        if (poisoned) throw conflict();
        const next = store.changes();
        if (changes === next) return;
        try {
          if (!etag && store.empty()) {
            changes = next;
            return;
          }
          if (store.empty()) {
            await storage.remove(path, etag);
            etag = undefined;
          } else {
            const buffer = seal(id, await readFile(file));
            etag = await storage.write(path, buffer, etag);
            if (!etag) throw Error("Unconfirmed edit");
          }
          changes = next;
          const latest = planOf(store);
          if (!store.scheduling && JSON.stringify(latest) !== plan)
            await editIndex((accounts) => put(accounts, id, latest)).catch((e) =>
              console.warn("Schedule index error", e.name),
            );
          plan = JSON.stringify(latest);
        } catch (e) {
          poisoned = true;
          const reason = e.constructor?.name || e.name;
          console.warn("Profile save error", reason);
          if (/PreconditionFailed|already exists|conflict/i.test(reason + " " + e.message))
            throw conflict();
          throw new Problem("Couldn’t confirm the save. Reload and check your workspace.", 503);
        }
      };
      return store;
    } catch (e) {
      await clean();
      throw e;
    }
  }
  return { namespace, open, catalog, index, editIndex, close: () => publicDB.close() };
}
