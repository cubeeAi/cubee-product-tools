import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {copyFile,mkdir,mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {zipSync} from "fflate";
import {pack,summary} from "../src/index.mjs";

/** 模拟系统凭据库和浏览器，测试真实的回环回调及开发者协议，禁止访问任何平台环境。 */
test("开发者授权、同包上传、响应丢失、状态续查和历史版本回选",async t=>{
  const previous=process.cwd();
  const root=await mkdtemp(join(previous,".developer-test-"));
  const fetchLocal=globalThis.fetch;
  t.after(async()=>{
    process.chdir(previous);
    globalThis.fetch=fetchLocal;
    delete globalThis.approve;
    await rm(root,{recursive:true,force:true,maxRetries:4});
  });
  for(const name of ["developer","archive","contract"])await copyFile("src/"+name+".mjs",join(root,name+".mjs"));
  for(const [name,source] of Object.entries({
    "@napi-rs/keyring":"let value;export class AsyncEntry{async getPassword(){return value}async setPassword(data){value=data}async deleteCredential(){value=null}}",
    open:"export default url=>globalThis.approve(url)",
  })){
    const module=join(root,"node_modules",name);
    await mkdir(module,{recursive:true});
    await writeFile(join(module,"package.json"),JSON.stringify({name,type:"module",exports:"./index.js"}));
    await writeFile(join(module,"index.js"),source);
  }
  const config=JSON.parse(await readFile("templates/blank/product.config.json"));
  const artifact=pack(zipSync,"1.2.3",config.permissions,config.card,"export function mount(){return ()=>{}}",config.capabilities);
  const {version,sha256}=summary(artifact);
  const ownerId="9007199254740911111", consoleId="9007199254740911112", token="mock-local-only";
  const target={id:consoleId,productId:"3",status:"DRAFT"};
  const approved={id:"2",version,sha256,status:"UPLOADED",processStatus:"READY",detailStatus:"CARD_ONLY"};
  const old={...approved,id:"1",version:"1.0.0",detailStatus:"APPROVED"};
  let challenge,uploads=0,publications=0,deny=false;
  globalThis.approve=async path=>{
    const {origin,searchParams:q}=new URL(path);
    assert.equal(origin,"https://develop.cubee.chat");
    const state=q.get("cli_state");
    challenge=q.get("cli_challenge");
    assert.match(state,/^[\w-]{43}$/);
    const url="http://127.0.0.1:"+q.get("cli_port")+"/oauth/callback?code=mock&ownerId="+ownerId+"&state=";
    assert.equal((await fetchLocal(url+"invalid")).status,400);
    assert.equal((await fetchLocal(url+state)).status,200);
  };
  globalThis.fetch=async(url,{method,body,headers,redirect})=>{
    assert.equal(redirect,"error");
    const {pathname,origin,searchParams}=new URL(url);
    assert.equal(origin,"https://develop.cubee.chat");
    if(pathname==="/api/developer/auth/cli/exchange"){
      const {code,verifier}=JSON.parse(body);
      assert.equal(code,"mock");
      assert.equal(createHash("sha256").update(verifier).digest("base64url"),challenge);
      return Response.json({accessToken:token,ownerId,expiresIn:300});
    }
    assert.equal(headers.Authorization,"Bearer "+token);
    assert.equal(headers["X-Developer-Owner-Id"],ownerId);
    if(pathname==="/api/developer/auth/cli/revoke")return new Response(null,{status:204});
    const base="/api/developer/consoles/"+consoleId;
    if(pathname===base)return Response.json(target);
    if(pathname===base+"/versions" && method==="GET"){
      const page=Number(searchParams.get("page"));
      return Response.json({totalPages:2,content:page?[approved]:[old]});
    }
    if(pathname===base+"/versions" && method==="POST"){
      uploads++;
      assert.equal(body.get("version"),version);
      assert.deepEqual(Buffer.from(await body.get("file").arrayBuffer()),Buffer.from(artifact.zip));
      throw Error("模拟上传响应丢失");
    }
    if(pathname.endsWith("/publish") && method==="POST"){
      if(deny)return Response.json({message:"无发布权限"},{status:403});
      publications++;
      const {requestId}=JSON.parse(body);
      Object.assign(target,{requestId,releaseStatus:"ACCEPTED",requestedVersionId:pathname.split("/").at(-2)});
      throw Error("模拟选版响应丢失");
    }
    throw Error("意外调用 "+pathname);
  };
  process.chdir(root);
  await writeFile("sample.zip",artifact.zip);
  const {developer}=await import(pathToFileURL(join(root,"developer.mjs")));
  await developer("login",{});
  await developer("link",{"console-id":consoleId,yes:true});
  assert.equal((await developer("upload",{zip:"sample.zip"})).versionId,"2");
  assert.equal(uploads,1);
  deny=true;
  await assert.rejects(developer("publish",{"version-id":"2",yes:true}),/无发布权限/);
  deny=false;
  const result=await developer("publish",{"version-id":"2",yes:true});
  assert.equal(result.state,"PENDING");
  assert.equal(publications,1);
  const query={"request-id":result.requestId};
  Object.assign(target,{status:"PUBLISHED",releaseStatus:"ACTIVE",currentVersionId:"2"});
  const status=await developer("status",query);
  assert.equal(status.state,"ACTIVE");
  assert.equal(status.detailStatus,"CARD_ONLY");
  const rollback=await developer("rollback",{"version-id":"1",yes:true});
  assert.notEqual(rollback.requestId,result.requestId);
  assert.equal(publications,2);
  assert.equal(uploads,1);
  target.requestId="other";
  assert.equal((await developer("status",{"request-id":rollback.requestId})).state,"SUPERSEDED");
  old.status="REVOKED";
  await assert.rejects(developer("rollback",{"version-id":"1",yes:true}),/撤销/);
  target.productId="999";
  await assert.rejects(developer("upload",{zip:"sample.zip"}),/不匹配/);
  const saved=await readFile(".cubee/console.json","utf8");
  assert.ok(!saved.includes(token));
  await developer("logout",{});
  await assert.rejects(developer("status",query),/login/);
});
