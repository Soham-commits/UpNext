import { homedir } from "node:os";
import { join } from "node:path";
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error("Please install Node.js 24 or newer from https://nodejs.org/ and try again.");
  process.exit(1);
}
process.env.UPNEXT_DATA_DIR ||= join(homedir(), ".upnext");
process.env.HOST = "localhost";
if (!process.argv.includes("--no-browser")) process.argv.push("--open");
await import("./server/start.js");
