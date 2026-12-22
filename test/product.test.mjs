import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,rm,readFile} from "node:fs/promises";
import {once} from "node:events";
import {tmpdir} from "node:os";
import {resolve,join} from "node:path";
import {X509Certificate} from "node:crypto";
import https from "node:https";
import {zipSync} from "fflate";
import {buildProduct,readZip,summary,writeProduct,createPreview,pack,validate} from "../src/index.mjs";
import {chooseAddress,transfer} from "../src/transfer.mjs";
import {releaseState} from "../src/developer.mjs";
import {create} from "../src/create.mjs";

const template=new URL("../templates/blank/",import.meta.url);
const config=JSON.parse(await readFile(new URL("product.config.json",template)));
const source=await readFile(new URL("src/detail.ts",template),"utf8");

async function project(t){
  const root=await mkdtemp(join(tmpdir(),"cubee-product-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,"src"));
  await writeFile(join(root,"src/detail.ts"),source);
  await writeFile(join(root,"product.config.json"),JSON.stringify(config));
  await writeFile(join(root,"package-lock.json"),JSON.stringify({packages:{}}));
  return root;
}
function sample(){
  return pack(zipSync,"1.0.0",config.permissions,config.card,"export function mount() {return ()=>{}}",config.capabilities);
}

test("非空目录不得覆盖，非法模板与越界名称拒绝",async()=>{
  await assert.rejects(create("src"),/非空/);
  await assert.rejects(create("../move"));
  await assert.rejects(create("my-device","official"));
});

test("可复现的 v2 单文件构建和原包校验，预览不依赖源码",async t=>{
  const root=await project(t);
  const a=await buildProduct(root,"1.0.1");
  const b=await buildProduct(root,"1.0.1");
  assert.deepEqual(a.zip,b.zip);
  const path=await writeProduct(join(root,"dist"),a.name,a);
  await rm(join(root,"src/detail.ts"));
  const z=await readZip(path);
  assert.deepEqual(summary(z),summary(b));
  assert.equal(z.manifest.sdk,2);
  const preview=createPreview({source:resolve("test/product.test.mjs")},[z]);
  t.after(()=>preview.server.close());
  preview.server.listen(0,"127.0.0.1");
  await once(preview.server,"listening");
  const base="http://127.0.0.1:"+preview.server.address().port;
  const response=await fetch(base+"/product");
  assert.equal((await response.json()).detail,Buffer.from(a.files["detail.js"]).toString());
  assert.equal((await fetch(base+"/package.json")).status,404);
  assert.equal((await fetch(base+"/api/me")).status,404);
});

test("缺少 mount、越界导入、访问宿主对象都禁止进入 ZIP",async t=>{
  const root=await project(t);
  for(const detail of ["export const other=1","import '../private.js'; export function mount(){}",
    "export function mount(){return window.Valence}", "export function mount(root){return import(root.id)}",
    "export function mount(){return window.sessionStorage}"]){
    await writeFile(join(root,"src/detail.ts"),detail);
    await writeFile(join(root,"private.js"),"console.log('private')");
    await assert.rejects(buildProduct(root,"1.0.0"));
  }
});

test("内存路由保留组件功能，屏蔽路由库内的跨页面存储及远程模块加载",async t=>{
  const root=await project(t);
  const router="node_modules/react-router";
  await mkdir(join(root,router),{recursive:true});
  await writeFile(join(root,"package-lock.json"),JSON.stringify({packages:{[router]:{version:"7.0.0"}}}));
  await writeFile(join(root,router,"index.js"),'export function route(url){return window.sessionStorage.getItem(url)??import(url)}');
  await writeFile(join(root,"src/detail.ts"),'import {route} from "react-router";export function mount(root){route(root.id);return ()=>{}}');
  const result=await buildProduct(root,"1.0.0");
  assert.doesNotMatch(Buffer.from(result.files["detail.js"]).toString(),/sessionStorage|\bimport\s*\(/);
});

test("样式图片允许构建器内联，外链和外部导入不得绕过单文件限制",async t=>{
  const root=await project(t);
  await writeFile(join(root,"src/detail.ts"),"import './style.css';\n"+source);
  await writeFile(join(root,"src/test.svg"),'<svg xmlns="http://www.w3.org/2000/svg"/>');
  await writeFile(join(root,"src/test.webp"),Buffer.concat([Buffer.from("RIFF0000WEBP"),Buffer.of(255,254,253)]));
  const file=join(root,"src/style.css");
  await writeFile(file,".a{background:url(test.svg)} .b{background:url(test.webp)}");
  const result=await buildProduct(root,"1.0.0");
  const detail=Buffer.from(result.files["detail.js"]).toString();
  assert.match(detail,/data:image\/svg\+xml,/);
  assert.match(detail,/data:image\/webp;base64,/);
  for(const css of [".a{background:url(https://example.invalid/test.svg)}",'@import "https://example.invalid/file.css";']){
    await writeFile(file,css);
    await assert.rejects(buildProduct(root,"1.0.0"),/自包含/);
  }
});

test("清单、权限、卡片、版本和重复 JSON 字段必须拒绝错误输入",()=>{
  const {manifest,files}=sample();
  for(const change of [{sdk:1},{format:1},{productApi:1},{capabilities:{}},
    {permissions:{...config.permissions,read:["a","a"]}},
    {capabilities:{required:["media.live"],optional:["media.live"]}},
    {capabilities:{required:["unknown"],optional:[]}}]){
    assert.throws(()=>validate({...files,"manifest.json":Buffer.from(JSON.stringify({...manifest,...change}))}));
  }
  assert.throws(()=>validate({...files,"manifest.json":Buffer.from(JSON.stringify(manifest).replace("{",'{"sdk":2,'))}),/重复/);
  assert.throws(()=>validate({...files,"card.json":Buffer.from('{"metrics":[{"label":"灯","identifier":"power"}]}')}),/权限/);
  assert.throws(()=>validate({...files,"manifest.json":Buffer.alloc(65537)}),/64 KiB/);
});

test("路径穿越、额外脚本、超限内容、缺失入口和损坏条目拒绝",async t=>{
  const root=await project(t);
  const path=join(root,"sample.zip");
  const {files}=sample();
  for(const extra of [{"../escape.png":Buffer.of(1)},{"other.js":Buffer.of(1)},{"card.json":Buffer.alloc(65537)},{"detail.js":Buffer.alloc(0)}]){
    await writeFile(path,zipSync({...files,...extra}));
    await assert.rejects(readZip(path),Object.keys(extra)[0]);
  }
  const corrupted=Buffer.from(zipSync(files,{level:0}));
  corrupted[corrupted.indexOf(Buffer.from("export function"))]^=1;
  await writeFile(path,corrupted);
  await assert.rejects(readZip(path),/损坏/);
});

test("发布受理、别人的改选、失败及确切生效状态严格区分",()=>{
  const item={status:"PUBLISHED",requestId:"abc",requestedVersionId:"20",currentVersionId:"20",releaseStatus:"ACTIVE"};
  assert.equal(releaseState(item,"abc","20"),"ACTIVE");
  assert.equal(releaseState(item,"abc","21"),"SUPERSEDED");
  assert.equal(releaseState(item,"def","20"),"SUPERSEDED");
  for(const releaseStatus of ["READY","ASSEMBLING","ACCEPTED"]){
    assert.equal(releaseState({...item,releaseStatus},"abc","20"),"PENDING");
  }
  assert.equal(releaseState({...item,currentVersionId:"1"},"abc","20"),"PENDING");
  assert.equal(releaseState({...item,releaseStatus:"FAILED"},"abc","20"),"FAILED");
});

test("传包网卡限制与一次性会话，拒绝错误凭据并以原字节完成",async t=>{
  const network={a:[{family:"IPv4",address:"192.168.1.8",internal:false}]};
  assert.equal(chooseAddress(undefined,network),"192.168.1.8");
  assert.throws(()=>chooseAddress("0.0.0.0",network));
  const artifact=sample();
  const {payload,stop,server,certificate}=await transfer(artifact,"127.0.0.1");
  t.after(stop);
  assert.equal(payload.sha256,summary(artifact).sha256);
  assert.equal(payload.cert,new X509Certificate(certificate).fingerprint256.replaceAll(":","").toLowerCase());
  function request(token){
    return new Promise((resolve,reject)=>{
      const req=https.get({host:payload.host,port:payload.port,path:"/",ca:certificate,
        headers:{Authorization:"Bearer "+token},agent:false},res=>{
        const chunks=[];
        res.on("data",d=>chunks.push(d));
        res.once("end",()=>resolve([res.statusCode,Buffer.concat(chunks)]));
      });
      req.once("error",reject);
    });
  }
  assert.equal((await request("invalid"))[0],403);
  assert.deepEqual(await request(payload.token),[200,Buffer.from(artifact.zip)]);
  assert.equal(server.listening,false);
});

test("单品 ZIP 的信息页和其他页面独立挂载，退出和异常清理样式",async t=>{
  const root=await project(t);
  await writeFile(join(root,"src/style.css"),".lamp-info{color:red}");
  await writeFile(join(root,"src/detail.ts"),`
    import "./style.css";
    export function mount(){return ()=>{}}
    export const pages={deviceInfo(root,sdk){root.textContent=sdk.name;return ()=>{root.textContent=""}},effects(){throw Error("failed")}};
  `);
  const {files}=await buildProduct(root,"2.0.1");
  const entry=await import("data:text/javascript;base64,"+Buffer.from(files["detail.js"]).toString("base64"));
  const styles=new Set();
  globalThis.document={createElement(){return {remove(){styles.delete(this)}}},head:{append(style){styles.add(style)}}};
  t.after(()=>{delete globalThis.document;});
  const node={getAttribute:()=>null,setAttribute(){},removeAttribute(){}};
  const stop=entry.pages.deviceInfo(node,{name:"台灯"});
  assert.match([...styles][0].textContent,/lamp-info/);
  assert.equal(node.textContent,"台灯");
  stop();
  assert.equal(node.textContent,"");
  assert.equal(styles.size,0);
  assert.throws(()=>entry.pages.effects(node),/failed/);
  assert.equal(styles.size,0);
});
