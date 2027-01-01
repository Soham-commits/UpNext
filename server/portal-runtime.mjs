// Runs only inside one disposable browser. The control socket is local to
// this machine. Command arguments and logs contain no form data or images.
import { createConnection, createServer } from "node:net";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createBrotliDecompress } from "node:zlib";
import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { createAgent } from "./agent.js";
import { Problem } from "./sources.js";

const endpoint = "/tmp/upnext-control.sock";
const valid = (id) => /^[0-9a-f-]{36}$/.test(id);
async function invoke(id) {
  if (!valid(id)) throw Error();
  for (let n = 0; n < 80; n++) {
    const client = createConnection(endpoint);
    try {
      await once(client, "connect");
    } catch {
      client.destroy();
      await delay(100);
      continue;
    }
    client.write(id + "\n");
    // A disconnected call is never replayed, even if the reply was lost.
    const [answer] = await once(client, "data");
    client.destroy();
    if (answer.toString() !== "done") throw Error();
    return;
  }
  throw Error();
}

async function serve() {
  const { default: chromium } = await import("@sparticuz/chromium");
  const unpack = spawn("tar", ["x", "-C", "/tmp"], { stdio: ["pipe", "ignore", "ignore"] });
  const completed = once(unpack, "exit");
  await pipeline(
    createReadStream("node_modules/@sparticuz/chromium/bin/al2023.tar.br"),
    createBrotliDecompress(),
    unpack.stdin,
  );
  if ((await completed)[0] !== 0) throw Error();
  process.env.FONTCONFIG_PATH = "/tmp/fonts";
  process.env.FONTCONFIG_FILE = "/tmp/fonts/fonts.conf";
  process.env.LD_LIBRARY_PATH = "/tmp/lib";
  process.env.UPNEXT_CHROMIUM = await chromium.executablePath();
  let agent,
    record,
    attachment,
    reserved = false;
  const store = {
    get: () => record,
    file: (_, id) =>
      attachment?.id === id ? { ...attachment, content: Buffer.from(attachment.bytes, "base64") } : null,
    attempted: () => reserved,
    claimApplication: () => {
      if (reserved) return false;
      reserved = true;
      return true;
    },
    releaseApplication: () => {
      reserved = false;
    },
  };
  async function handle({ route, body, job, profile, file, policy, authorized }) {
    if (route === "start" || route === "prepare") {
      if (agent) throw new Problem("This browser already has a form.", 409);
      record = { data: { profile, tracks: [{ job, stage: "Preparing", history: [] }] } };
      agent = createAgent(store, { verified: job });
    }
    if (!agent) throw new Problem("Open a new form.", 410);
    if (["submit", "send"].includes(body.action) && authorized !== true)
      throw new Problem("Review and confirm this form first.", 403);
    if (profile) record.data.profile = profile;
    attachment = file;
    try {
      return route === "prepare" || route === "resume"
        ? await agent[route]("owner", "tab", { ...body, policy })
        : await agent.handle("owner", "tab", route, body);
    } finally {
      attachment = undefined;
    }
  }
  let processing = false;
  createServer((socket) => {
    socket.on("error", () => {});
    let text = "";
    socket.on("data", async (chunk) => {
      text += chunk.toString();
      if (!text.includes("\n")) return;
      const id = text.trim();
      if (!valid(id)) return socket.destroy();
      socket.pause();
      const input = "request-" + id,
        output = "reply-" + id;
      try {
        let reply;
        try {
          const buf = await readFile(input);
          await unlink(input);
          if (processing) throw new Problem("Wait for the current form action.", 409);
          processing = true;
          try {
            reply = { value: await handle(JSON.parse(buf)) };
          } finally {
            processing = false;
          }
        } catch (e) {
          reply =
            e instanceof Problem
              ? // Nothing was reserved here, so nothing can have been sent.
                { error: e.message, status: e.status, unsent: !reserved }
              : { error: "Couldn’t read the live form.", status: 409 };
        }
        await writeFile(output, JSON.stringify(reply), { mode: 0o600, flag: "wx" });
        setTimeout(() => unlink(output).catch(() => {}), 25000).unref();
        socket.end("done");
      } catch {
        socket.destroy();
      }
    });
  }).listen(endpoint);
}
try {
  if (process.argv[2] === "serve") await serve();
  else await invoke(process.argv[2]);
} catch {
  process.exitCode = 1;
}
