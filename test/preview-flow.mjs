import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {readFile,writeFile,rm} from "node:fs/promises";
import {join} from "node:path";

/** 只操作消费测试创建的临时台灯，验证错误恢复与 ZIP 独立预览。 */
export async function verifyPreview(project,name){
  const tool=join(project,"node_modules/@cubee-slide/cubee-product-tools/src/cli.mjs");
  const file=join(project,"src/detail.ts");
  const source=await readFile(file,"utf8");
  async function withServer(args,check){
    const child=spawn(process.execPath,[tool,...args],{cwd:project,env:{...process.env,PORT:"0"},stdio:["ignore","pipe","pipe"]});
    const closed=once(child,"close");
    const signal=AbortSignal.timeout(20000);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    try{
      const line=await Promise.race([once(child.stdout,"data",{signal}).then(([s])=>s),closed.then(([code])=>{throw Error("预览启动失败 "+code)})]);
      const base=line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
      assert.ok(base,"预览未在回环地址启动");
      const product=()=>fetch(base+"product",{signal}).then(r=>r.json());
      assert.equal((await fetch(base+"preview.js",{signal})).status,200);
      await check({base,product,child,signal});
    }finally{child.kill();await closed;}
  }
  let initial;
  await withServer(["dev","--scenario","readonly"],async({base,product,child,signal})=>{
    const sample=await product();
    initial=sample.detail;
    assert.equal(sample.scenario,"readonly");
    const stream=(await fetch(base+"reload",{signal})).body.getReader();
    try{
      await stream.read();
      const failed=once(child.stderr,"data",{signal});
      await writeFile(file,source+"\nexport const = ;");
      const [error]=await failed;
      assert.match(error,/保留上次预览/);
      assert.equal((await product()).detail,initial);
      await writeFile(file,source+'\nexport const revision = "updated";');
      await stream.read();
      assert.match((await product()).detail,/updated/);
    }finally{await stream.cancel();}
  });
  await rm(file);
  await withServer(["preview","--zip","dist/"+name+"-1.0.0.zip"],async({product})=>{
    assert.equal((await product()).detail,initial);
  });
  console.log("开发热更新、错误恢复和删除源码后的 ZIP 预览均通过");
}
