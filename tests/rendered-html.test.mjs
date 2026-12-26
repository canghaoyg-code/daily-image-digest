import assert from "node:assert/strict";
import test from "node:test";
import { readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
const catalog = JSON.parse(await readFile("content/catalog.json"));
const daily = JSON.parse(await readFile(`content/editions/${catalog.latest}.json`));
const pilot = JSON.parse(await readFile("content/pilot.json"));
const edition = pilot.editionDate > daily.editionDate ? pilot : daily;
const { default: worker } = await import("../dist/server/index.js");
async function render(path) {
  return worker.fetch(new Request("https://canghaoyg-code.github.io/daily-image-digest" + path, {headers:{accept:"text/html"}}),
    {ASSETS:{fetch:async () => new Response("Not found", {status:404})}},
    {waitUntil() {}, passThroughOnException() {}});
}
test("首页条目按编辑顺序，目录锚点、图片和来源完整", async () => {
  const response = await render("/");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(html.includes(`data-edition-id="${edition.id}"`));
  let previous = -1;
  for (const item of edition.items) {
    const at = html.indexOf(`<section id="${item.id}"`);
    assert.ok(at > previous);
    assert.ok(html.includes(`href="#${item.id}"`));
    previous = at;
  }
  assert.match(html, /aria-label="阅读工具"/);
  if (edition.status === "legacy") assert.match(html, /历史版/);
  for (const match of html.matchAll(/<img[^>]+src="([^"]+)"/g)) assert.ok(match[1].startsWith("/daily-image-digest/images/") || /^https?:\/\//.test(match[1]));
});
test("往期与永久页可独立访问，未知期号返回 404", async () => {
  assert.equal((await render("/archive/")).status, 200);
  const response = await render(`/editions/${daily.id}/`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(html.includes(daily.headline));
  assert.ok(html.includes(`https://canghaoyg-code.github.io/daily-image-digest/editions/${daily.id}/`));
  assert.equal((await render("/editions/2000-01-01-morning/")).status, 404);
});
test("原声区分摘录与转述，块内已呈现的同一发言不重复，记者不替代受访者", async () => {
  const html = await (await render("/")).text();
  const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
  for (const item of edition.items) {
    const quotes = (item.blocks ?? []).filter(b => b.kind === "quote");
    const section = html.slice(html.indexOf(`<section id="${item.id}"`)).split("</section>")[0];
    for (const quote of quotes) {
      const tag = (quote.presentation ?? "paraphrase") === "paraphrase" ? "div" : "blockquote";
      assert.ok(section.includes(`<${tag} class="voice" data-presentation="${quote.presentation ?? "paraphrase"}"`));
      if (quote.speaker) {
        assert.ok(section.includes(escape(quote.speaker)));
        const source = edition.sources.find(s=>s.id===quote.sourceId);
        if (quote.speaker !== source.author) assert.ok(section.includes(escape(source.publisher)+" 报道于 "));
      }
      const sameText = quotes.filter(q => q.text === quote.text).length;
      assert.equal(section.split(`<p>${escape(quote.text)}</p>`).length - 1, sameText, item.id + ": 发言不应重复渲染");
    }
  }
});
test("试刊单独标明日期并可追溯图片、热榜和原文，历史错图不再展示", async () => {
  assert.equal(catalog.editions.includes(pilot.id), false);
  const html = (await (await render("/pilot/")).text()).split("</article>")[0];
  assert.ok(html.includes("改版试刊") && html.includes(pilot.editionDate) && html.includes("截稿"));
  assert.ok(html.includes("热榜记录"));
  for(const item of pilot.items) {
    assert.ok(html.includes(`href="${item.href.replaceAll("&","&amp;")}"`), item.id);
    for(const block of item.blocks) if (block.kind==="image") assert.ok(html.includes(`src="/daily-image-digest${block.image.path}"`));
  }
  const old = (await (await render("/editions/2026-09-21-morning/")).text()).split("</article>")[0];
  assert.ok(old.includes("原配图为人像"));
  assert.doesNotMatch(old, /sugar-choice\.jpg/);
});
test("静态产物中每个本地资源与页面链接都存在，路径不重复加前缀", async () => {
  const release = JSON.parse(await readFile("_site/release.json"));
  assert.equal(release.edition, edition.id);
  assert.equal(release.daily, catalog.latest);
  assert.equal(release.pilot, pilot.id);
  for (const route of release.routes) {
    const html = await readFile(resolve("_site", "." + route, "index.html"), "utf8");
    assert.doesNotMatch(html, /daily-image-digest\/daily-image-digest/);
    for (const [, url] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
      assert.ok(url.startsWith("/daily-image-digest/"), url);
      const path = decodeURIComponent(url.slice("/daily-image-digest".length).split(/[?#]/)[0]);
      await access(resolve("_site", "." + path, path.endsWith("/") ? "index.html" : ""));
    }
  }
});
