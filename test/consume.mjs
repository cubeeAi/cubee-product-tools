import {execFileSync} from "node:child_process";
import {mkdtemp,rm,readFile} from "node:fs/promises";
import {dirname,join} from "node:path";
import {tmpdir} from "node:os";
import {verifyPreview} from "./preview-flow.mjs";

/** 从实际打包产物生成工程，锁定到可安装的 npm 版本，验证跨目录消费。 */
const dir=await mkdtemp(join(tmpdir(),"cubee-consume-"));
const cli=process.env.npm_execpath??(process.platform==="win32"?join(dirname(process.execPath),"node_modules/npm/bin/npm-cli.js"):null);
const npm=(cwd,...args)=>execFileSync(cli?process.execPath:"npm",cli?[cli,...args]:args,{cwd,encoding:"utf8"});
try{
  const [{filename}]=JSON.parse(npm(process.cwd(),"pack","--json","--pack-destination",dir));
  npm(dir,"install","--ignore-scripts","--no-fund","--no-audit","./"+filename);
  const tool=join(dir,"node_modules/@cubee-slide/cubee-product-tools/src/cli.mjs");
  for(const name of ["lamp","blank"]){
    execFileSync(process.execPath,[tool,"create",name,"--template",name],{cwd:dir,stdio:"inherit"});
    const project=join(dir,name);
    const lock=JSON.parse(await readFile(join(project,"package-lock.json")));
    if(Object.values(lock.packages).some(pkg=>pkg.link || pkg.resolved?.startsWith("file:")))throw Error("锁文件包含本地路径");
    npm(project,"ci");
    npm(project,"run","typecheck");
    npm(project,"test");
    npm(project,"run","build","--","--version","1.0.0");
    npm(project,"run","product","--","check","--zip","dist/"+name+"-1.0.0.zip");
    if(name==="lamp")await verifyPreview(project,name);
  }
}finally{await rm(dir,{recursive:true,force:true,maxRetries:4});}
