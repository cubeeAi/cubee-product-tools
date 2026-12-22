import {execFileSync} from "node:child_process";
import {cp,lstat,mkdir,readFile,readdir,writeFile} from "node:fs/promises";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";

const here=fileURLToPath(new URL("../",import.meta.url));
const json=async path=>JSON.parse(await readFile(path,"utf8"));
const save=(path,v)=>writeFile(path,JSON.stringify(v,null,2)+"\n");

/** 只复制公开模板，生成精确版本和独立锁文件。不会自动创建或绑定线上控制台。 */
export async function create(name,template="lamp") {
  if(!name || !/^[a-z0-9][a-z0-9_-]*$/.test(name) || !["lamp","blank"].includes(template)) throw Error("请指定合法工程名及 lamp 或 blank 模板");
  const target=resolve(name);
  await mkdir(target,{recursive:true});
  if(!(await lstat(target)).isDirectory() || (await readdir(target)).length)throw Error("目标目录非空或指向外部，不会覆盖");
  const tool=await json(join(here,"package.json"));
  const pkg=await json(join(here,"templates/project.json"));
  pkg.name=name;
  pkg.devDependencies[tool.name]=tool.version;
  const source=join(here,"templates",template);
  // 目标根目录已经创建，Node 26 的 errorOnExist 会拒绝复制到该目录。逐项复制仍可防止覆盖用户新增文件。
  for(const entry of await readdir(source)){
    await cp(join(source,entry),join(target,entry),{recursive:true,force:false,errorOnExist:true});
  }
  const config=await json(join(target,"product.config.json"));
  config.name=name;
  await save(join(target,"product.config.json"),config);
  await save(join(target,"package.json"),pkg);
  await cp(join(here,"templates/tsconfig.json"),join(target,"tsconfig.json"));
  await writeFile(join(target,".gitignore"),"node_modules/\ndist/\n.cubee/\n");
  const args=["install","--package-lock-only","--ignore-scripts","--no-audit","--no-fund"];
  const cwd={cwd:target,stdio:["ignore","pipe","inherit"]};
  const npm=process.env.npm_execpath??(process.platform==="win32"?join(dirname(process.execPath),"node_modules/npm/bin/npm-cli.js"):null);
  if(npm)execFileSync(process.execPath,[npm,...args],cwd);
  else execFileSync("npm",args,cwd);
  return {project:target,template,next:"cd "+name+" && npm ci"};
}
