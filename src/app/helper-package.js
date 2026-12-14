import { zipSync, strToU8 } from "fflate";
import manifest from "../../form-helper/manifest.json?raw";
import html from "../../form-helper/popup.html?raw";
import css from "../../form-helper/popup.css?raw";
import popup from "../../form-helper/popup.js?raw";
import fields from "../../form-helper/fields.js?raw";
import expire from "../../form-helper/expire.js?raw";
import { download } from "./client.js";

// Build the optional download only when requested. No installation on page load.
export async function downloadHelper() {
  const assets = {
    "manifest.json": manifest,
    "popup.html": html,
    "popup.css": css,
    "popup.js": popup,
    "fields.js": fields,
    "expire.js": expire,
  };
  const files = Object.fromEntries(Object.entries(assets).map(([key, value]) => [key, strToU8(value)]));
  await Promise.all(
    ["/upnext.svg", "/fonts/InterTight-Variable.woff2", "/fonts/OFL.txt"].map(async (path) => {
      const response = await fetch(path);
      if (!response.ok) throw Error("Missing extension asset");
      files[path.split("/").pop()] = new Uint8Array(await response.arrayBuffer());
    }),
  );
  download(new Blob([zipSync(files)], { type: "application/zip" }), "upnext-form-helper.zip");
}
