import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pages, site, staticPages } from "../scripts/role-pages.js";
import { matchingRole, searchFromUrl } from "../src/app/domain.js";

const files = staticPages();
const html = Object.entries(files).filter(([name]) => name.endsWith(".html"));

test("every profession page is unique, described and listed in the sitemap", () => {
  const seen = new Set();
  for (const [name, [, body]] of html) {
    const title = /<title>(.*?)<\/title>/.exec(body)[1];
    const description = /name="description" content="(.*?)"/.exec(body)[1];
    const url = /rel="canonical" href="(.*?)"/.exec(body)[1];
    assert.ok(description.length >= 100 && description.length <= 165, name);
    assert.equal(body.match(/<h1>/g).length, 1, name);
    for (const value of [title, description, url]) {
      assert.ok(!seen.has(value), value);
      seen.add(value);
    }
    assert.ok(files["sitemap.xml"][1].includes(`<loc>${url}</loc>`), url);
    assert.doesNotThrow(() => JSON.parse(/ld\+json">(.*?)<\/script>/.exec(body)[1]));
  }
  assert.ok(files["robots.txt"][1].includes(site + "/sitemap.xml"));
});

test("page links open the matching search and only real pages", () => {
  for (const [name, [, body]] of html)
    for (const [, raw] of body.matchAll(/href="(\/[^"]*)"/g)) {
      const url = new URL(raw.replaceAll("&amp;", "&"), site);
      if (url.pathname.startsWith("/jobs/") && !url.pathname.endsWith(".css"))
        assert.ok(files[url.pathname.slice(1) + "index.html"], name + " links to " + raw);
      if (url.pathname === "/app/" && url.search)
        assert.equal(searchFromUrl({}, url.search).location, "India", raw);
    }
  for (const page of pages)
    for (const role of page.roles) assert.ok(matchingRole({ title: role }, role), role);
});

test("the home page can be indexed and the workspace can't", () => {
  const home = readFileSync("index.html", "utf8");
  assert.ok(home.includes(`rel="canonical" href="${site}/"`));
  assert.ok(!home.includes("noindex"));
  assert.doesNotThrow(() => JSON.parse(/ld\+json">([\s\S]*?)<\/script>/.exec(home)[1]));
  assert.ok(readFileSync("app/index.html", "utf8").includes('content="noindex"'));
  for (const [, path] of home.matchAll(/href="\/(jobs\/[^"]*)"/g)) assert.ok(files[path + "index.html"], path);
});
