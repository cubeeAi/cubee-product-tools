import {build} from "esbuild";
import {readFile} from "node:fs/promises";

/** App 在隔离页面里原样加载此脚本，全部资源内联且不包含任何正式服务配置。 */
await build({entryPoints:["src/preview.jsx"],outfile:"dist/preview.js",bundle:true,format:"iife",globalName:"CubeePreview",
  target:"es2020",minify:true,jsx:"automatic",loader:{".css":"text"},
  define:{"process.env.NODE_ENV":'"production"'}});
const source=await readFile("dist/preview.js","utf8");
if (source.includes("Valence") || source.includes("api.cubee.chat") || source.includes("localStorage")) throw Error("预览宿主包含受限入口");
