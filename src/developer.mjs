import {createHash,randomBytes,randomUUID} from "node:crypto";
import {createServer} from "node:http";
import {once} from "node:events";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {createInterface} from "node:readline/promises";
import {setTimeout as sleep} from "node:timers/promises";
import {readZip,summary} from "./archive.mjs";

const origin="https://develop.cubee.chat";
const authPath="/api/developer/auth/cli/";
const consoles="/api/developer/consoles/";
const config=".cubee/console.json";

function id(value) {
  if(typeof value!=="string" || !/^[1-9]\d{0,18}$/.test(value)) throw Error("资源 ID 必须是十进制字符串");
  return value;
}

/** 所有请求固定发往开发者站点，不接受工程或重定向提供的凭据目标。 */
async function api(path,{token,body,ownerId,method="GET"}={}) {
  const headers={Accept:"application/json"};
  if(token)headers.Authorization="Bearer "+token;
  if(ownerId)headers["X-Developer-Owner-Id"]=id(ownerId);
  if(body && !(body instanceof FormData)) {
    headers["Content-Type"]="application/json";
    body=JSON.stringify(body);
  }
  const response=await fetch(origin+path,{method,headers,body,redirect:"error",signal:AbortSignal.timeout(30000)});
  if(!response.ok){
    const error=await response.json().catch(()=>({}));
    throw Object.assign(new Error("开发者接口 "+response.status+" "+(error.message||"请求失败")),{status:response.status});
  }
  return response.status===204?null:response.json();
}

async function credentials() {
  const {AsyncEntry}=await import("@napi-rs/keyring");
  return new AsyncEntry("cubee-product",origin);
}

/** 登录仅接受本次 PKCE 请求和回环地址，凭据写入系统凭据库。 */
async function login(entry) {
  const verifier=randomBytes(32).toString("base64url");
  const state=randomBytes(32).toString("base64url");
  const challenge=createHash("sha256").update(verifier).digest("base64url");
  const server=createServer();
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const port=String(server.address().port);
  const local="127.0.0.1:"+port;
  let timer;
  try {
    const {default:open}=await import("open");
    const callback=new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error("授权超时，请重新登录")),180000);
      server.on("request",(req,res)=>{
        const url=new URL(req.url,"http://"+local);
        const params=url.searchParams;
        if(req.headers.host!==local || req.method!=="GET" || url.pathname!=="/oauth/callback"
          || params.get("state")!==state || !params.get("code"))return res.writeHead(400).end();
        res.writeHead(200,{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}).end("已收到授权，请返回终端查看结果。");
        resolve({code:params.get("code"),ownerId:params.get("ownerId")});
      });
    });
    const url=new URL(origin);
    url.search=new URLSearchParams({cli_port:port,cli_state:state,cli_challenge:challenge}).toString();
    const [,{code,ownerId}]=await Promise.all([open(url.href),callback]);
    const grant=await api(authPath+"exchange",{method:"POST",body:{code,verifier}});
    if(grant.ownerId!==id(ownerId) || !grant.accessToken || !(Number(grant.expiresIn)>0))throw Error("授权信息不完整或空间不匹配");
    await entry.setPassword(JSON.stringify({ownerId,token:grant.accessToken,
      expires:Date.now()+Number(grant.expiresIn)*1000,session:randomUUID()}));
    return {origin,ownerId,loggedIn:true};
  } finally { clearTimeout(timer);server.close();server.closeAllConnections(); }
}

async function confirm(action,info,yes) {
  if(yes)return;
  if(!process.stdin.isTTY)throw Error("请确认目标后显式传入 --yes");
  const prompt=createInterface({input:process.stdin,output:process.stderr});
  try {
    const answer=await prompt.question(action+" "+JSON.stringify(info)+"，确认？[y/N] ");
    if(answer.toLowerCase()!=="y")throw Error("已取消");
  } finally {prompt.close();}
}

async function save(info) {
  await mkdir(".cubee",{recursive:true});
  await writeFile(config,JSON.stringify(info,null,2)+"\n");
}

/** 有界分页定位唯一版本，上传响应丢失后只读核对原包，绝不自动重传。 */
async function findVersion(request,predicate) {
  for(let page=0;page<100;page++){
    const result=await request("/versions?page="+page+"&size=50");
    const version=result.content.find(predicate);
    if(version)return version;
    if(page+1>=result.totalPages)break;
  }
  throw Error("未查到目标版本，请在开发者平台核对版本及摘要");
}

/** 请求号与实际选版都匹配才算本次切换成功。 */
export function releaseState(item,requestId,versionId) {
  if(item.requestId!==requestId || item.requestedVersionId!==versionId)return "SUPERSEDED";
  if(item.releaseStatus==="FAILED")return "FAILED";
  if(item.releaseStatus==="ACTIVE" && item.status==="PUBLISHED" && item.currentVersionId===versionId)return "ACTIVE";
  return "PENDING";
}

export async function developer(command,options) {
  const entry=await credentials();
  if(command==="login")return login(entry);
  const stored=await entry.getPassword();
  if(!stored)throw Error("请先执行 login");
  const auth=JSON.parse(stored);
  if(command==="logout"){
    try{await api(authPath+"revoke",{...auth,method:"POST"});}finally{await entry.deleteCredential();}
    return {loggedIn:false};
  }
  if(auth.expires<=Date.now())throw Error("开发者授权已过期，请重新登录");
  const link=command==="link"?undefined:JSON.parse(await readFile(config,"utf8").catch(()=>{throw Error("请先创建控制台并执行 link --console-id <ID>");}));
  if(link&&(link.ownerId!==auth.ownerId||link.origin!==origin||link.session!==auth.session))throw Error("账号或空间已变化，请重新执行 link");
  const consoleId=id(link?link.consoleId:options["console-id"]);
  const request=(suffix="",params={})=>api(consoles+consoleId+suffix,{...auth,...params});
  let item=await request();
  if(item.id!==consoleId || link && item.productId!==link.productId)throw Error("控制台或产品不匹配");
  const target={origin,ownerId:auth.ownerId,consoleId,productId:id(item.productId)};
  if(command==="link") {
    await confirm("关联",{...target,product:item.productName,console:item.name},options.yes);
    await save({...target,session:auth.session});
    return target;
  }
  if(command==="upload") {
    if(!options.zip)throw Error("请通过 --zip 选择已验收的制品");
    const artifact=await readZip(options.zip);
    const {version,sha256}=summary(artifact);
    const body=new FormData();
    body.set("version",version);
    body.set("file",new Blob([artifact.zip],{type:"application/zip"}),"product-"+version+".zip");
    let uploaded;
    try {uploaded=await request("/versions",{method:"POST",body});}
    catch(error) {
      if(error.status && error.status<500 && error.status!==408)throw error;
      uploaded=await findVersion(request,v=>v.version===version&&v.sha256===sha256);
    }
    if(uploaded.version!==version||uploaded.sha256!==sha256)throw Error("上传版本或摘要不符，请核对原包");
    if(uploaded.status==="REVOKED"||uploaded.processStatus!=="READY")throw Error(uploaded.processError||"版本尚未通过处理");
    return {...target,versionId:id(uploaded.id),version,sha256,processStatus:uploaded.processStatus};
  }

  const status=command==="status";
  const requestId=status?options["request-id"]:randomUUID();
  if(status && (!requestId||requestId!==link.requestId))throw Error("请使用本工程最近一次操作的 --request-id 查询");
  const versionId=id(status?link.versionId:options["version-id"]);
  const version=await findVersion(request,v=>v.id===versionId);
  if(!status){
    if(version.status==="REVOKED"||version.processStatus!=="READY")throw Error("目标版本尚未就绪或已撤销");
    await confirm(command==="rollback"?"回选版本":"发布",{...target,current:item.currentVersion,version:version.version,versionId,sha256:version.sha256},options.yes);
    await save({...link,requestId,versionId});
    try {item=await request("/versions/"+versionId+"/publish",{method:"POST",body:{requestId}});}
    catch(error){
      if(error.status && error.status<500 && error.status!==408)throw error;
      item=await request().catch(()=>null);
      if(item?.requestId!==requestId)return {...target,requestId,versionId,state:"UNKNOWN"};
    }
  }
  let state=releaseState(item,requestId,versionId);
  for(let attempt=0;options.wait && state==="PENDING" && attempt<30;attempt++){
    await sleep(attempt<3?1000:3000);
    item=await request().catch(()=>null);
    if(!item)return {...target,requestId,versionId,state:"UNKNOWN"};
    state=releaseState(item,requestId,versionId);
  }
  if(options.wait && state==="PENDING")state="UNKNOWN";
  const visible=state==="ACTIVE"?await findVersion(request,v=>v.id===versionId):version;
  return {...target,requestId,versionId,currentVersionId:item.currentVersionId,state,
    error:state==="FAILED"?item.releaseError:undefined,detailStatus:visible.detailStatus??"详情执行资格待核实"};
}
