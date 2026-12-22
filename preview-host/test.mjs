import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {JSDOM} from "jsdom";

test("隔离宿主加载真实模块，返回、切换场景与卸载",async()=>{
  const dom=new JSDOM("<main></main>");
  for(const key of ["document","window","Option","HTMLElement"])globalThis[key]=dom.window[key];
  const source=await readFile("dist/preview.js","utf8");
  // Node 测试环境只支持 data: 模块，浏览器使用瞬时 Blob URL。
  const script=source.replace(/import\(([a-zA-Z_$][\w$]*)\)/g,"import(globalThis.testDetail)");
  const preview=Function(script+";return CubeePreview")();
  globalThis.testDetail="data:text/javascript,"+encodeURIComponent("export function mount(root,sdk){root.textContent=sdk.device.canWrite('level')?'可写':'只读';return ()=>root.replaceChildren()}");
  const root=document.querySelector("main");
  const controller=await preview.mount(root,{manifest:{format:2,sdk:2,permissions:{read:["level"],write:["level"]}},
    card:{metrics:[{identifier:"level",label:"亮度"}]},detail:"",device:{telemetry:{level:30}}});
  assert.match(root.textContent,/可写/);
  controller.setScenario("readonly");
  assert.match(root.textContent,/只读/);
  controller.back();
  assert.match(root.textContent,/亮度  30/);
  controller.dispose();
  assert.equal(root.textContent,"");
  const standalone=await preview.mount(root,{manifest:{format:2,sdk:2,permissions:{read:["level","enabled"],write:[]}},
    card:{metrics:[{identifier:"level",label:"亮度",unit:"%"},{identifier:"enabled",label:"开关",values:{true:"打开",false:"关闭"}}]},detail:""});
  standalone.back();
  assert.match(root.textContent,/亮度  60%/);
  assert.match(root.textContent,/开关  打开/);
  standalone.dispose();
  async function show(source){
    globalThis.testDetail="data:text/javascript,"+encodeURIComponent("export function mount(){return ()=>{}};"+source);
    const view=await preview.mount(root,{manifest:{format:2,sdk:2,permissions:{read:["brightness"],write:[]}},
      card:{metrics:[]},detail:"",device:{name:"台灯",telemetry:{brightness:0,rssi:-70}}});
    root.querySelectorAll("nav button")[2].click();
    [...root.querySelectorAll(".product button")].find(b=>b.textContent.includes("设备信息")).click();
    return view;
  }
  for(const source of ["", 'export const pages={deviceInfo(){throw Error()}}']) {
    const view=await show(source);
    assert.match(root.querySelector(".product").textContent,/台灯/);
    assert.doesNotMatch(root.querySelector(".product").textContent,/Wi-Fi/);
    view.back();
    assert.equal(root.querySelectorAll(".product button").length,1);
    view.dispose();
  }
  const declared=await show('export const deviceInfo={version:1,groups:[{title:"灯光",items:[{type:"info",label:"亮度",property:"brightness",unit:"%"},{type:"info",label:"机密",property:"secret"}]}]}');
  assert.match(root.textContent,/亮度0%/);
  assert.doesNotMatch(root.textContent,/机密|Wi-Fi/);
  declared.setScenario("missing");
  assert.match(root.textContent,/尚未同步/);
  declared.setScenario("offline");
  assert.match(root.querySelector(".product").textContent,/离线/);
  declared.dispose();
  const custom=await show('export const pages={deviceInfo(root,sdk){root.textContent="自定义 "+sdk.device.getInfo().name;return ()=>root.replaceChildren()}}');
  assert.equal(root.querySelector(".product").textContent,"自定义 台灯");
  custom.back();
  assert.match(root.querySelector(".product").textContent,/设备信息/);
  custom.dispose();
  dom.window.close();
});
