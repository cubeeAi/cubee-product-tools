#!/usr/bin/env node
import {watch} from "node:fs";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {parseArgs} from "node:util";
import {buildProduct} from "./build.mjs";
import {readZip,summary,writeProduct} from "./archive.mjs";
import {create} from "./create.mjs";
import {createPreview,listen,scenarios} from "./preview.mjs";

const root=process.cwd();
const string={type:"string"},flag={type:"boolean"};
const cli={
  create:["template"],dev:["base","scenario"],build:["version"],check:["zip"],preview:["zip","base","scenario"],
  app:["host","zip"],login:[],logout:[],link:["console-id","yes"],upload:["zip"],
  publish:["version-id","wait","yes"],rollback:["version-id","wait","yes"],status:["request-id","wait"],
};
const usage="cubee-product create <name> [--template lamp|blank] | dev | build --version x.y.z | check/preview/app --zip file.zip | login/logout/link/upload/publish/status/rollback";

/** --zip 仅读原包。没有本地模拟数据时由宿主按权限生成，不回读产品源码。 */
async function preview(command,values) {
  const development=command==="dev";
  const {base,scenario="online",zip}=values;
  if(!scenarios.includes(scenario)) throw Error("模拟场景可选 "+scenarios.join(", "));
  if(!development&&!zip)throw Error("请指定 --zip");
  const compile=()=>buildProduct(root,"0.0.0");
  const sample=async()=>{
    let fixture={};
    try {fixture=JSON.parse(await readFile(resolve(root,"fixtures/device.json"),"utf8"));}
    catch(error) {if(error.code!=="ENOENT")throw error;}
    return {...fixture,scenario};
  };
  const artifact=development?await compile():await readZip(zip);
  const view=createPreview({dist:base},[artifact],await sample(),development);
  if(development){
    let revision=0,timer;
    function changed() {
      const current=++revision;
      clearTimeout(timer);
      timer=setTimeout(async()=>{
        try{
          const [next,device]=await Promise.all([compile(),sample()]);
          if(current===revision)view.refresh(next,device);
        }catch(error){if(current===revision)console.error("保留上次预览",error.message);}
      },100);
    }
    watch("src",{recursive:true},changed);
    watch("fixtures",changed);
    watch(root,(_,file)=>{if(file==="product.config.json")changed();});
  }
  listen(view.server);
}

let json=false;
async function main() {
  const {values,positionals}=parseArgs({allowPositionals:true,options:{
    template:string,version:string,zip:string,base:string,host:string,scenario:string,
    "console-id":string,"version-id":string,"request-id":string,yes:flag,wait:flag,json:flag,help:flag,
  }});
  const [command,name]=positionals;
  json=values.json;
  if(values.help||!command)return console.log(usage);
  if(!Object.hasOwn(cli,command)||positionals.length!==(command==="create"?2:1)
    || Object.keys(values).some(key=>key!=="json"&&!cli[command].includes(key)))throw Error(usage);
  switch(command) {
    case "create":return create(name,values.template);
    case "dev":case "preview":return preview(command,values);
    case "build":{
      const artifact=await buildProduct(root,values.version);
      const file=await writeProduct(resolve(root,"dist"),artifact.name,artifact);
      return {file,...summary(artifact)};
    }
    case "check":case "app":{
      if(!values.zip)throw Error("请指定 --zip");
      const artifact=await readZip(values.zip);
      if(command==="app"){
        if(json)throw Error("直传请在交互终端中显示二维码");
        const {sendApp}=await import("./transfer.mjs");
        return sendApp(artifact,values.host);
      }
      return summary(artifact);
    }
    default:{
      const {developer}=await import("./developer.mjs");
      return developer(command,values);
    }
  }
}

try {
  const output=await main();
  if(output){
    if(["FAILED","SUPERSEDED","UNKNOWN"].includes(output.state))process.exitCode=1;
    console.log(JSON.stringify(output,null,json?0:2));
  }
}catch(error){
  console.error(json?JSON.stringify({error:error.message}):error.message);
  process.exitCode=1;
}
