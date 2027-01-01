// Assemble from an allowlist. Never walk the user's workspace or include
// an installation's SQLite files, environment, tests or development server.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { strToU8, zipSync } from "fflate";

const files = {};
function add(name, body, executable = false) {
  if (!/^[a-zA-Z0-9_. /@-]+$/.test(name) || /(^|\/)\.|\.(db|sqlite|pem|key|log)(\b|$)/i.test(name)) {
    throw new Error("Unrecognized release file: " + name);
  }
  const mode = executable ? 0o100755 : 0o100644;
  files["UpNext/" + name] = [
    typeof body === "string" ? strToU8(body) : body,
    {
      os: 3,
      attrs: mode * 65536,
      level: /\.(woff2|webp|glb)$/.test(name) ? 0 : 6,
    },
  ];
}
function include(file) {
  add(file, readFileSync(file));
}
function folder(path, pattern) {
  for (const item of readdirSync(path, { withFileTypes: true })) {
    const name = path + "/" + item.name;
    if (item.isDirectory()) folder(name, pattern);
    else if (item.isFile() && pattern.test(name)) include(name);
  }
}

include("dist/index.html");
include("dist/app/index.html");
include("dist/upnext.svg");
for (const dir of ["assets", "devices", "customization", "fonts", "pictures"]) {
  folder("dist/" + dir, /\.(js|css|mjs|woff2|webp|glb|svg|txt)$/i);
}
folder("dist/jobs", /\.(html|css)$/);
for (const module of [
  "api",
  "accounts",
  "agent",
  "form",
  "portal-browser",
  "catalog",
  "feeds",
  "sources",
  "directories",
  "queue",
  "schedule",
  "site",
  "start",
  "store",
  "providers",
  "ai",
  "writer",
])
  include("server/" + module + ".js");
include("src/app/domain.js");
include("src/app/portal.js");
for (const file of [
  "index.js",
  "index.mjs",
  "package.json",
  "browsers.json",
  "NOTICE",
  "ThirdPartyNotices.txt",
])
  include("node_modules/playwright-core/" + file);
folder("node_modules/playwright-core/lib", /\.(js|mjs|json|txt|wasm|LICENSE)$/);
for (const dep of ["he", "nodemailer"]) {
  include("node_modules/" + dep + "/package.json");
  folder("node_modules/" + dep + (dep === "he" ? "/src" : "/dist"), /\.(js|mjs|cjs|json|txt|dat)$/);
}
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
for (const dep of Object.keys(pkg.dependencies)) {
  const directory = "node_modules/" + dep;
  const license = readdirSync(directory).find((name) => /^licen[sc]e/i.test(name));
  const info = JSON.parse(readFileSync(directory + "/package.json", "utf8"));
  add(
    "licenses/" + dep + ".txt",
    dep +
      " " +
      info.version +
      "\n" +
      (license ? readFileSync(directory + "/" + license, "utf8") : info.license),
  );
}
include("LICENSE");
include("docs/hosting.md");
include("docs/job-sources.md");
include("docs/images/live-application.jpg");
add(
  "package.json",
  JSON.stringify(
    {
      name: "upnext-local",
      version: pkg.version,
      private: true,
      type: "module",
      scripts: { start: "node start.mjs" },
    },
    null,
    2,
  ),
);
add("start.mjs", readFileSync("scripts/portable.mjs"));
add("Start UpNext.command", readFileSync("Start UpNext.command"), true);
add("Start UpNext.cmd", readFileSync("Start UpNext.cmd", "utf8").replace(/\r?\n/g, "\r\n"));
add(
  "Read me.txt",
  `UpNext
======

Install Node.js 24 or newer from https://nodejs.org/ if needed.
Unzip the entire folder. On macOS open Start UpNext.command. On Windows
open Start UpNext.cmd. On any platform, run "node start.mjs" in this folder.

Open http://localhost:4173/app/#jobs and keep the terminal running.
Use Filters to choose a role, location, job type and preferred start.
To see recent internships in India, open this link while UpNext is running.
http://localhost:4173/app/?type=Internship&location=India&postedWithin=30#jobs

Get started creates your own local profile. Keep your passphrase and
save a recovery code from Profile → Access & data.

Tap an opening to read it. Swipe right to prepare an application.
Install Chrome or Edge for live forms. Review each answer before sharing it.
Use Take control to edit. Sign in or complete verification in the portal
if asked. For other sites, use the original listing. Only mark Applied
when the employer has confirmed submission.

See docs/hosting.md for profiles, storage and troubleshooting.
See docs/job-sources.md for supported employers and application steps.

Live searches need internet access. Schedules need this computer awake
and UpNext running. Stop with Ctrl+C. This copy stores data in .upnext
in your home directory. Your OS account can read those files. Keep
that directory private and share only the original ZIP.
`,
);
const archive = zipSync(files);
mkdirSync("release", { recursive: true });
writeFileSync("release/UpNext-local.zip", archive);
const sum = createHash("sha256").update(archive).digest("hex");
writeFileSync("release/UpNext-local.sha256", sum + "  UpNext-local.zip\n");
console.log(
  "Created release/UpNext-local.zip (" +
    Object.keys(files).length +
    " files, " +
    (archive.length / 1e6).toFixed(1) +
    " MB)",
);
