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
// 首页、快速开始和命令参考都应使用当前工具版本。
const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const command = "npm exec --package=" + pkg.name + "@" + pkg.version + " -- cubee-product create my-light --template lamp";
for (const page of ["index.md", "guide/start.md", "cli.md", "commands/project.md"]) {
  assert.ok((await readFile(new URL(page, dir), "utf8")).includes(command), "创建命令已过期 " + page);
}

// 逐节检查发布内容，避免索引存在但参数说明或示例没有随页面生成。
const sections = new Map();
for (const name of files) {
  if (!/^(commands|reference)\/[^/]+\.md$/.test(name)) continue;
  const markdown = await readFile(new URL(name, dir), "utf8");
  for (const section of markdown.split(/^## /m).slice(1)) {
    const title = section.split("\n")[0].trim();
    if (/^\w+$/.test(title)) sections.set(title, section);
  }
}
for (const name of ["create", "dev", "build", "check", "preview", "app", "login", "link", "logout", "upload", "publish", "status", "rollback"]) {
  const body = sections.get(name) ?? "";
  const example = body.split("```sh")[1]?.split("```")[0];
  assert.ok(example?.split(/\s+/).includes(name) && /[\u4e00-\u9fff]/.test(body), "缺少命令说明和示例 " + name);
}
// 只检查 package.json 导出的公开入口，包含仅在子路径暴露的工具。
const exported = new Set();
for (const path of Object.keys(pkg.exports)) {
  const entry = await import(pkg.name + path.slice(1));
  for (const name of Object.keys(entry)) exported.add(name);
}
for (const name of [...exported, "refresh"]) {
  const body = sections.get(name) ?? "";
  const example = body.split("```js")[1]?.split("```")[0];
  assert.ok(example?.includes(name) && /[\u4e00-\u9fff]/.test(body), "缺少 API 说明和示例 " + name);
}
console.log("文档站发布检查通过，站内链接与资源", links.size);
