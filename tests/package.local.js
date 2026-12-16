import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { unzipSync } from "fflate";

test("portable archive boots in a clean folder with no npm install, keeps profiles across a restart and contains no user data", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "upnext-package-"));
  const archive = unzipSync(await readFile("release/UpNext-local.zip"));
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.ok(archive["UpNext/Start UpNext.cmd"] && archive["UpNext/Start UpNext.command"]);
  assert.ok(archive["UpNext/docs/images/live-application.jpg"]);
  for (const [name, bytes] of Object.entries(archive)) {
    assert.match(name, /^UpNext\//);
    assert.doesNotMatch(
      name,
      /(^|\/)\.|\.(?:db|sqlite|pem|key|log)(\b|$)|\/tests\/|\/preview\/|\/documents\//i,
    );
    if (name.includes("/assets/") && name.endsWith(".js"))
      assert.doesNotMatch(
        Buffer.from(bytes).toString(),
        /Orbit Studio|Fold Press|jobs\/examples|practice application/i,
      );
    const target = join(root, name);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }
  const cwd = join(root, "UpNext");
  async function run(callback) {
    const child = spawn(process.execPath, ["start.mjs", "--no-browser"], {
      env: {
        ...process.env,
        PORT: "0",
        UPNEXT_DATA_DIR: join(root, "private"),
        UPNEXT_HTTPS: "0",
        NODE_PATH: "",
      },
      cwd,
      stdio: ["ignore", "pipe", "inherit"],
    });
    const exit = once(child, "exit");
    try {
      const line = await Promise.race([
        once(child.stdout, "data", { signal: AbortSignal.timeout(10000) }),
        exit,
      ]);
      const url = String(line[0]).match(/http:\/\/localhost:\d+/)?.[0];
      assert.ok(url, "The extracted copy should start its local server.");
      await callback(url);
    } finally {
      child.kill();
      await exit;
    }
  }
  const credentials = { username: "package-check", password: "Temporary local package check" };
  const request = (url, action, body) =>
    fetch(url + "/api/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-UpNext": "workspace" },
      body: JSON.stringify(body),
    });
  await run(async (url) => {
    const markup = await (await fetch(url + "/app/")).text();
    assert.match(markup, /id="app"/);
    const asset = markup.match(/src="(\/assets\/workspace-[^"]+\.js)"/)?.[1];
    assert.ok(asset);
    for (const path of [
      asset,
      "/",
      "/fonts/InterTight-Variable.woff2",
      "/fonts/OFL.txt",
      "/upnext.svg",
      "/pictures/work.webp",
    ]) {
      const file = await fetch(url + path);
      assert.equal(file.status, 200, path);
      assert.ok((await file.arrayBuffer()).byteLength > 0);
    }
    assert.ok(Object.keys(archive).some((path) => /pdf\.worker.*\.mjs$/.test(path)));
    const start = await request(url, "start", {
      ...credentials,
      data: { profile: { name: "Private guest" } },
      document: { name: "student.txt", content: Buffer.from("A private CV").toString("base64") },
    });
    assert.equal(start.status, 200);
    assert.equal((await fetch(url + "/.upnext/upnext.sqlite")).status, 404);
    assert.equal((await fetch(url + "/server/start.js")).status, 404);
    assert.equal((await fetch(url + "/api/session", { headers: { "x-upnext": "workspace" } })).status, 200);
  });
  await run(async (url) => {
    const result = await request(url, "login", credentials);
    assert.equal(result.status, 200);
    const owner = await result.json();
    assert.equal(owner.data.profile.name, "Private guest");
    const documentUrl = url + "/api/documents/" + owner.documents[0].id;
    const getFile = (r, profile) =>
      fetch(documentUrl, {
        headers: {
          "X-UpNext": "workspace",
          "X-UpNext-Id": profile.id,
          "X-UpNext-Session": profile.session,
          cookie: r.headers.get("set-cookie").split(";")[0],
        },
      });
    assert.equal(await (await getFile(result, owner)).text(), "A private CV");
    const another = await request(url, "start", { ...credentials, username: "classmate" });
    assert.equal(another.status, 200);
    const other = await another.json();
    assert.deepEqual(other.documents, []);
    assert.equal((await getFile(another, other)).status, 404);
  });
});
