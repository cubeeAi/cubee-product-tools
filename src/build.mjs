import { readFile, realpath } from "node:fs/promises";
import { extname, resolve, relative, sep } from "node:path";
import { build, transform } from "esbuild";
import { zipSync } from "fflate";
import ts from "typescript";
import { fields, pack, checkVersion } from "./archive.mjs";
import { compile } from "tailwindcss";
import { parseJson } from "./contract.mjs";

const readJson = async file => parseJson(await readFile(file, "utf8"), file);
const assetLoaders = { ".png": "dataurl", ".jpg": "dataurl", ".webp": "dataurl", ".svg": "dataurl" };

/** 内存路由不需要跨页持久化或服务端下发的远程路由，只替换路由库中的实际调用。 */
async function isolatedRouter(path) {
  const source = await readFile(path, "utf8");
  if (!source.includes("sessionStorage") && !/\bimport\s*\(/.test(source)) return;
  const module = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
  const edits = [];
  function visit(node) {
    if (node.kind === ts.SyntaxKind.ImportKeyword) {
      edits.push([node.getStart(module), node.end, "__noRemoteModule"]);
    } else if (ts.isPropertyAccessExpression(node) && node.name.text === "sessionStorage") {
      edits.push([node.getStart(module), node.end, "__routerStorage"]);
    } else ts.forEachChild(node, visit);
  }
  visit(module);
  let code = source;
  for (const [start, end, text] of edits.reverse()) code = code.slice(0, start) + text + code.slice(end);
  const result = await transform(code, {
    loader:"js", define: {sessionStorage:"__routerStorage"},
    banner:"const __routerStorage={getItem(){return null},setItem(){},removeItem(){}};" +
      "function __noRemoteModule(){return Promise.reject(new Error('产品包不支持动态加载远程路由'))}",
  });
  return {contents:result.code, loader:"js"};
}

/** 按打包器实际解析的文件检查边界，包含别名、动态导入和符号链接指向的目标。 */
function productScope(root, packages) {
  return {
    name: "cubee-product-scope",
    setup(builder) {
      builder.onLoad({ filter: /.*/ }, async ({ path }) => {
        const parts = relative(root, await realpath(path)).split(sep);
        if (parts[0] === "src") return;
        const index = parts.lastIndexOf("node_modules");
        const id = parts.slice(0, index + (parts[index + 1]?.startsWith("@") ? 3 : 2)).join("/");
        const pkg = Object.hasOwn(packages, id) && packages[id];
        if (parts[0] !== "node_modules" || !pkg || pkg.dev || pkg.link || pkg.resolved?.startsWith("file:")) {
          throw new Error("产品依赖越界或未声明：" + path);
        }
        if (parts[index + 1] === "react-router" && /\.m?js$/.test(path)) return isolatedRouter(path);
      });
    },
  };
}

/** 仅跟踪单品源码内可达的样式和图片，检查清单时无需安装各产品的运行依赖。 */
export async function productAssets(directory, entry) {
  const root = await realpath(directory);
  const { metafile } = await build({
    absWorkingDir: root, entryPoints: [entry], bundle: true, write: false, metafile: true,
    outfile: "detail.js", packages: "external", loader: assetLoaders, plugins: [productScope(root, {})],
  });
  return Object.keys(metafile.inputs).filter(path => path.endsWith(".css") || Object.hasOwn(assetLoaders, extname(path))).sort();
}

/** 检查最终模块，禁止把运行时导入、调试通道或宿主全局对象留给浏览器解析。 */
function checkDetail(source) {
  const module = ts.createSourceFile("detail.js", source, ts.ScriptTarget.Latest);
  const restricted = new Set(["Valence", "__valence", "localStorage", "sessionStorage", "cubeePreview"]);
  function visit(node) {
    if (node.kind === ts.SyntaxKind.ImportKeyword || ts.isImportDeclaration(node)
        || ts.isExportDeclaration(node) && node.moduleSpecifier
        || (ts.isIdentifier(node) || ts.isStringLiteral(node)) && restricted.has(node.text)) {
      throw new Error("详情含外部导入或宿主内部能力 "+(node.text??node.kind));
    }
    ts.forEachChild(node, visit);
  }
  visit(module);
}

/** 仅扫描本款产品实际打入详情的源码。工具类及产品样式随组件挂载和退出，不要求宿主扫描单品。 */
async function utilities(root, inputs) {
  const candidates = new Set();
  for (const file of Object.keys(inputs)) {
    if (!file.startsWith("src/") || !/\.[jt]sx?$/.test(file)) continue;
    const content = await readFile(resolve(root, file), "utf8");
    for (const token of content.split(/[\s<>"'`{}=]+/)) if (token && /^[a-z-]/.test(token)) candidates.add(token);
  }
  const theme = await readFile(new URL(import.meta.resolve("tailwindcss/theme.css")), "utf8");
  const compiler = await compile(theme.replace("@theme default", "@theme reference inline") + "\n@tailwind utilities;");
  return compiler.build([...candidates]);
}

/** 构建唯一的同步 ESM 入口。外部资源均内联，样式和组件同生共灭。 */
export async function buildProduct(directory, version) {
  checkVersion(version);
  const root = await realpath(directory);
  const config = await readJson(resolve(root, "product.config.json"));
  fields(config, ["name","entry","permissions","card","capabilities"]);
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(config.name) || typeof config.name !== "string"
      || typeof config.entry !== "string" || !/^src\/[a-zA-Z0-9_./-]+\.[jt]sx?$/.test(config.entry)) throw new Error("无效的产品名或详情入口");
  const {packages} = await readJson(resolve(root, "package-lock.json"));
  const entry = JSON.stringify("./" + config.entry);
  const source = [
    "import { mount as start } from " + entry + ";",
    "import * as product from " + entry + ";",
    "export * from " + entry + ";",
    // 详情和产品注册页共用同一份内联样式，任一页抛错或卸载时都恢复容器。
    "function withStyles(open){return (root,sdk)=>{",
    " const style=document.createElement('style');",
    " style.textContent='__CUBEE_COMPONENT_STYLES__';",
    " const previous=root.getAttribute('data-cubee-product');",
    " root.setAttribute('data-cubee-product','');",
    " if(style.textContent)document.head.append(style);",
    " function reset(){ style.remove(); if(previous===null)root.removeAttribute('data-cubee-product');else root.setAttribute('data-cubee-product',previous); }",
    " try{ const dispose=open(root,sdk); if(typeof dispose!=='function') throw Error('mount 必须同步返回清理函数');",
    " return ()=>{try{dispose()}finally{reset()}};",
    " }catch(error){reset();throw error}",
    "}}",
    "export const mount=withStyles(start);",
    "const registry=product['pages'];",
    "export const pages=Object.fromEntries(Object.entries(registry??{}).filter(([,open])=>typeof open==='function').map(([id,open])=>[id,withStyles(open)]));",
  ].join("\n");
  const result = await build({
    absWorkingDir: root, stdin: {contents:source, resolveDir:root, sourcefile:"mount.js"},
    bundle:true, write:false, metafile:true, minify:true, outfile:"detail.js",
    format:"esm",platform:"browser",target:"es2020",jsx:"automatic",
    define: {"process.env.NODE_ENV": '"production"'}, loader:assetLoaders,
    plugins:[productScope(root,packages)], logLevel:"silent",
  });
  const script = result.outputFiles.find(f => f.path.endsWith("detail.js"));
  const css = result.outputFiles.find(f => f.path.endsWith("detail.css"));
  // esbuild 将图片 loader 生成的 data URL 也记录为 CSS 引用。仅允许构建器实际内联的受支持图片。
  const hasExternal=Object.entries(result.metafile.outputs).some(([path,output]) =>
    output.imports.some(item => !path.endsWith(".css") || item.kind !== "url-token" || item.external
      || !/^data:image\/(?:png|jpeg|webp|svg\+xml)(?:;base64)?,/.test(item.path)));
  if (!script || result.outputFiles.length !== (css ? 2 : 1) || hasExternal)
    throw new Error("详情须为单个自包含模块");
  const util = await utilities(root, result.metafile.inputs);
  const styles = (util.trim() ? ":where([data-cubee-product]){\n" + util + "\n}" : "") + (css?.text ?? "");
  const code = script.text.replace(/["']__CUBEE_COMPONENT_STYLES__["']/g, () => JSON.stringify(styles));
  checkDetail(code);
  return {name:config.name,...pack(zipSync,version,config.permissions,config.card,code,config.capabilities)};
}
