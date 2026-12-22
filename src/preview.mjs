import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createRequire} from "node:module";

export const scenarios=["online","offline","readonly","missing","failed","timeout","ack-first","telemetry-first"];

/** 限定本机的预览服务器只提供预览脚本、已验包的字节和模拟数据，不提供文件代理。 */
export function createPreview({dist,root=process.cwd(),source},products,sample={},development=false) {
  function payload(items,device) {
    if(items.length!==1) throw new Error("每个预览服务只接受一个产品");
    const [{manifest,files}]=items;
    if(device.scenario && !scenarios.includes(device.scenario)) throw new Error("未知模拟场景");
    return JSON.stringify({manifest,card:JSON.parse(Buffer.from(files["card.json"]).toString("utf8")),
      detail:new TextDecoder("utf-8",{fatal:true}).decode(files["detail.js"]),device,scenario:device.scenario});
  }
  let state=payload(products,sample);
  const clients=new Set();
  const entry=source??(dist?resolve(dist,"preview.js"):createRequire(resolve(root,"package.json")).resolve("@cubee-slide/cubee-preview-host/preview.js"));
  const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<title>Cubee 产品预览</title><style>body{margin:0;background:#f2f5f9}</style><main></main>'+
    '<script src="/preview.js"></script><script src="/start.js"></script></html>';
  const start='const root=document.querySelector("main");fetch("/product").then(r=>r.json()).then(input=>CubeePreview.mount(root,input))'+
    '.then(view=>{window.cubeePreview=view;addEventListener("pagehide",()=>view.dispose(),{once:true});})'+
    '.catch(e=>{root.textContent="预览失败 "+e.message});'+
    (development?'new EventSource("/reload").onmessage=()=>location.reload();':"");
  const server=createServer(async(req,res)=>{
    res.setHeader("Content-Security-Policy","default-src 'none'; script-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    const send=(type,body)=>{res.writeHead(200,{"Content-Type":type+"; charset=utf-8"});res.end(body);};
    try {
      if(req.headers.host!=="127.0.0.1:"+server.address().port || req.method!=="GET") return res.writeHead(403).end();
      if(req.url==="/" || req.url==="/devices") return send("text/html",html);
      if(req.url==="/preview.js")return send("text/javascript",await readFile(entry));
      if(req.url==="/product")return send("application/json",state);
      if(req.url==="/start.js")return send("text/javascript",start);
      if(req.url==="/reload" && development && clients.size<16) {
        clients.add(res);
        res.writeHead(200,{"Content-Type":"text/event-stream"});res.write(": ready\n\n");
        res.on("close",()=>clients.delete(res));
        return;
      }
      res.writeHead(404).end();
    } catch { res.writeHead(500).end(); }
  });
  return {server,refresh(next,device=sample) {
    state=payload([next],device);
    for (const response of clients) response.write("data: ready\n\n");
  }};
}

export function listen(server,port=Number(process.env.PORT||5188)) {
  return server.listen(port,"127.0.0.1",()=>console.log("本机模拟预览 http://127.0.0.1:"+server.address().port+"/"));
}
