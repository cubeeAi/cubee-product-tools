import {networkInterfaces} from "node:os";
import {createServer} from "node:https";
import {randomBytes,X509Certificate,timingSafeEqual} from "node:crypto";
import {once} from "node:events";
import {generate} from "selfsigned";
import QRCode from "qrcode";
import {summary} from "./archive.mjs";

/** 仅监听用户选定的私有 IPv4，不允许通配网卡、回环或公网地址。 */
export function chooseAddress(host, interfaces = networkInterfaces()) {
  const addresses = Object.values(interfaces).flat().filter(a=>a && a.family==="IPv4" && !a.internal &&
    /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(a.address)).map(a=>a.address);
  if(host && addresses.includes(host))return host;
  if(!host && addresses.length===1)return addresses[0];
  throw new Error(addresses.length?"请使用 --host 选择本机网卡 "+addresses.join(" / "):"未找到局域网 IPv4，请在 App 选择本地 ZIP");
}

/** 临时凭据绑定一次 GET、固定 ZIP 和临时证书指纹。握手或响应中断后须重新配对。 */
export async function transfer(artifact,host) {
  const token=randomBytes(32).toString("hex");
  const expected=Buffer.from("Bearer "+token);
  const {sha256,bytes}=summary(artifact);
  const pair=await generate([{name:"commonName",value:host}],{
    keySize:2048, algorithm:"sha256",
    notBeforeDate:new Date(Date.now()-300000),notAfterDate:new Date(Date.now()+600000),
    extensions:[{name:"subjectAltName",altNames:[{type:7,ip:host}]},{name:"extKeyUsage",serverAuth:true}],
  });
  const cert=new X509Certificate(pair.cert).fingerprint256.replaceAll(":","").toLowerCase();
  const expires=Date.now()+120000;
  let used=false;
  const server=createServer({key:pair.private,cert:pair.cert,minVersion:"TLSv1.2"},(req,res)=>{
    const actual=Buffer.from(req.headers.authorization??"");
    if(used || Date.now()>=expires || req.method!=="GET" || req.url!=="/"
      || actual.length!==expected.length || !timingSafeEqual(expected,actual))return res.writeHead(403).end();
    used=true;
    res.once("close",stop);
    res.writeHead(200,{"Content-Type":"application/zip","Content-Length":bytes,"Cache-Control":"no-store","Connection":"close"});
    res.end(artifact.zip);
  });
  server.maxConnections=6;
  server.setTimeout(15000);
  server.listen(0,host);
  await once(server,"listening");
  const timer=setTimeout(stop,120000);
  function stop(){
    if(!server.listening)return;
    clearTimeout(timer);
    server.close();
    server.closeAllConnections();
  }
  return {payload:{v:2,host,port:server.address().port,expires,token,sha256,bytes,cert},stop,server,certificate:pair.cert};
}

export async function sendApp(artifact,address) {
  if(!process.stdout.isTTY)throw new Error("请在交互终端中显示一次性二维码");
  const {payload,stop,server}=await transfer(artifact,chooseAddress(address));
  process.once("SIGINT",stop);
  try {
    const code=await QRCode.toString(JSON.stringify(payload),{type:"terminal",small:true});
    console.log("在 App 开发者调试中扫码，2 分钟内有效。请勿转发二维码。\n"+code);
    if(server.listening)await once(server,"close");
  } finally {process.off("SIGINT",stop);stop();}
}
