import assert from "node:assert/strict";
import {readFile, readdir} from "node:fs/promises";
import {relative} from "node:path";
import {fileURLToPath} from "node:url";

const dir = new URL("../doc_build/", import.meta.url);
const base = "/cubee-product-tools/";
const files = new Set();
const links = new Set();

// 公开目录按 Pages 的子路径解析，防止静态资源回到组织根站或引用本机文件。
for (const entry of await readdir(dir, {recursive: true, withFileTypes: true})) {
  if (entry.isDirectory()) continue;
  const path = entry.parentPath + "/" + entry.name;
  assert.ok(entry.isFile() && /\.(html|md|txt|xml|json|js|svg|css)$/.test(entry.name), path);
  const text = await readFile(path, "utf8");
  assert.doesNotMatch(text, /file:\/\/\/|[A-Z]:[\\/]+Users[\\/]|\/home\/runner\/work\/|localhost:\d+|127\.0\.0\.1:\d+|github_pat_|gh[pousr]_[\w]{28,}|BEGIN [A-Z ]*PRIVATE KEY/i, path);
  const name = relative(fileURLToPath(dir), path).replaceAll("\\", "/");
  files.add(name);
  if (name.endsWith(".html")) {
    for (const [, href] of text.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
      if (/^(https?:|data:|mailto:|#)/.test(href)) continue;
      assert.ok(href.startsWith(base), name + " → " + href);
      links.add(href.slice(base.length).split(/[?#]/)[0]);
    }
  }
}

for (const link of links) {
  assert.ok(files.has(link) || files.has(link + ".html") || files.has(link + "index.html"), "未找到 " + link);
}
for (const page of ["index", "guide/start", "guide/project", "guide/preview", "guide/build", "guide/app", "guide/release", "guide/faq", "cli", "api"]) {
  assert.ok(files.has(page + ".html") && files.has(page + ".md"), "缺少文档 " + page);
}
const search = [...files].find(name => name.startsWith("static/search_index.zh."));
assert.ok(search, "缺少中文搜索索引");
const index = await readFile(new URL(search, dir), "utf8");
const summary = await readFile(new URL("llms.txt", dir), "utf8");
const full = await readFile(new URL("llms-full.txt", dir), "utf8");
for (const term of ["快速开始", "本地预览", "构建与验包", "命令参考"]) {
  for (const source of [index, summary, full]) assert.ok(source.includes(term), "索引缺少 " + term);
}
// 首页命令和快速开始都应使用当前工具版本，不能把旧包命令随新版站点发布。
const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const command = "npm exec --package=" + pkg.name + "@" + pkg.version + " -- cubee-product create my-light --template lamp";
for (const page of ["index.md", "guide/start.md"]) {
  assert.ok((await readFile(new URL(page, dir), "utf8")).includes(command), "创建命令已过期 " + page);
}
console.log("文档站发布检查通过，站内链接与资源", links.size);
