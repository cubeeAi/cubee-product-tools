import {createRoot} from "react-dom/client";
import {flushSync} from "react-dom";
import {createMockHost, scenarios} from "@cubee-slide/cubee-console-sdk/testing";
import {productPage} from "@cubee-slide/cubee-console-sdk";
import {isDeviceInfo, isSettings, visibleGroups} from "@cubee-slide/cubee-ui";
import {DeviceInfoGroups, WifiInformationRow, SettingsFields, SettingsGroup, InformationRow, NavigationRow, SettingsPage} from "@cubee-slide/cubee-ui/react";
import uiStyle from "@cubee-slide/cubee-ui/styles.css";
import previewStyle from "./style.css";

const labels = {online:"在线",offline:"离线",missing:"缺测",readonly:"只读",failed:"执行失败",timeout:"超时",
  "ack-first":"回执先到","telemetry-first":"上报先到"};

/** 手机单独导入时不携带工程 fixture。仅用已声明的控件类型推断初值，显式传入的遥测优先。 */
function initialValues(read,metrics,settings,telemetry) {
  const values={};
  for(const {identifier,unit,values:labels} of metrics) {
    if(!read.includes(identifier))continue;
    if(labels && Object.hasOwn(labels,"true") && Object.hasOwn(labels,"false")) values[identifier]=true;
    else if(unit==="%")values[identifier]=60;
  }
  function apply(groups) {
    for(const {items} of groups)for(const item of items){
      const id=item.property;
      if(item.type==="page"){apply(item.groups);continue;}
      if(!read.includes(id))continue;
      if(item.type==="switch")values[id]=true;
      if(item.type==="select")values[id]=item.options[Math.floor(item.options.length/2)].value;
      if(item.type==="slider"){
        const step=item.step??1;
        values[id]=item.min+Math.floor((item.max-item.min)*0.6/step)*step;
      }
    }
  }
  apply(settings);
  return {...values,...telemetry};
}

/** 预览器仅在隔离来源加载单份产品字节，不继承正式登录态、设备或媒体通道。 */
export async function mount(root,{manifest,card,detail,device={},scenario="online",log=()=>{}}) {
  if (manifest.format!==2 || manifest.sdk!==2 || !scenarios.includes(scenario)) throw Error("预览协议或场景不支持");
  const script=URL.createObjectURL(new Blob([detail],{type:"text/javascript"}));
  let entry;
  try { entry=await import(script); }
  finally { URL.revokeObjectURL(script); }
  if (typeof entry.mount!=="function") throw Error("缺少同步 mount");
  const style=document.createElement("style");
  style.textContent=uiStyle+"\n"+previewStyle;
  root.replaceChildren();
  const shell=document.createElement("section");
  shell.className="cubee-preview";
  shell.innerHTML='<div class="preview-controls"><strong>模拟设备</strong><select aria-label="模拟场景"></select><button class="theme">深色</button></div>'+
    '<nav><button>卡片</button><button>详情</button><button>设置</button><button>信息</button></nav><div class="product"></div>'+
    '<details><summary>调试记录</summary><ol></ol></details>';
  root.append(style,shell);
  const find=s=>shell.querySelector(s);
  const tabs=[...shell.querySelectorAll("nav button")];
  const content=find(".product");
  const records=find("ol");
  function note(text) {
    const item=document.createElement("li");
    item.textContent=String(text).slice(0,240);
    records.prepend(item);
    if (records.childElementCount>80) records.lastElementChild.remove();
    log(item.textContent);
  }
  const choice=find("select");
  for (const id of scenarios) choice.add(new Option(labels[id],id));
  choice.onchange=()=>setScenario(choice.value);
  find(".theme").onclick=()=>{
    const dark=shell.dataset.cuiTheme!=="dark";
    shell.dataset.cuiTheme=dark?"dark":"light";
    find(".theme").textContent=dark?"浅色":"深色";
  };
  const {permissions,capabilities}=manifest;
  const ids=Object.keys(entry.pages??{}).filter(id=>id!=="settings" && id!=="deviceInfo" && productPage(entry.pages,id));
  const settings=isSettings(entry.settings) ? visibleGroups(entry.settings,permissions.read,ids) : [];
  const spec=isDeviceInfo(entry.deviceInfo)?entry.deviceInfo:undefined;
  const history=[];
  function open(index) {
    if (index===mode || disposed) return;
    if(history.length===32)history.shift();
    history.push(mode);
    draw(index);
  }
  function close() {
    draw(history.pop()??(mode===3 || typeof mode==="string"?2:mode===2?1:0));
  }
  let values=initialValues(permissions.read,card.metrics,settings,device.telemetry);
  let mode=1,host,cleanup,disposed=false;
  let child,busy=false,generation=0;
  function release() {
    host?.dispose();
    host=undefined;
    try {cleanup?.();} catch {note("详情清理失败");}
    cleanup=undefined;
    content.replaceChildren();
    child=undefined;
    busy=false;
  }
  function draw(index,fallback=false) {
    if (disposed) return;
    release();
    mode=index;
    tabs.forEach((b,i)=>{b.setAttribute("aria-pressed",String(i===index));});
    if (!index) {
      const row=document.createElement("button");
      row.className="preview-card";
      row.textContent=(device.name || "模拟设备")+" · "+labels[scenario];
      for (const m of card.metrics) {
        const value=scenario==="missing"?undefined:values[m.identifier];
        const line=document.createElement("span");
        const display=value===undefined?"尚未同步":(m.values?.[String(value)]??String(value))+(m.unit??"");
        line.textContent=m.label+"  "+display;
        row.append(line);
      }
      row.onclick=()=>draw(1);
      content.append(row);
      return;
    }
    const pageId=index===2 ?"settings":index===3?"deviceInfo":index;
    const page=!fallback && index!==1 && productPage(entry.pages,pageId);
    const later=fn=>setTimeout(()=>{if(host===session && !disposed)fn();},0);
    const session=createMockHost({permissions,capabilities,scenario,telemetry:values,name:device.name,deviceId:device.deviceId,
      deviceInfo:{productKey:device.productKey,model:device.model,access:device.access},
      close,reportError:()=>{note("产品回调异常");if(page)later(()=>draw(index,true));},system:{
        async openSettings(){later(()=>open(2));},
        async navigate(path){
          if(path==="settings/info") later(()=>open(3));
          else if(path.startsWith("product/") && ids.includes(path.slice(8))) later(()=>open(path.slice(8)));
          else if(["sharing","settings/remove","settings/info/version","settings/storage"].includes(path)) note("模拟系统操作 "+path);
          else throw Error("未注册的产品页面");
        },
        async request(operation){
          if(operation!=="device.refresh") throw Error("当前模拟设备不支持此操作");
          const info=session.sdk.device.getInfo();
          const telemetry=session.sdk.device.getProperties();
          session.update({online:info.online,telemetry});
          return {...info,telemetry};
        }
      }});
    host=session;
    const {sdk}=session;
    const sequence=++generation;
    let request;
    sdk.onCommand(progress=>{
      request=sequence+" / "+progress.reqId;
      note(request+" · "+progress.status);
    });
    sdk.device.onPropertyChange(next=>{
      values={...values,...next};
      note((request??"模拟")+" · 设备上报");
      if (!page && index===2) renderSettings();
      if (!page && index===3) renderInfo();
    });
    let renderer;
    function renderSettings(){
      if (!renderer || host!==session) return;
      renderer.render(<>
        {child && <button className="return" onClick={()=>{child=undefined;renderSettings();}}>返回设置</button>}
        <SettingsFields groups={child?.groups??settings} telemetry={sdk.device.getProperties()}
          write={permissions.write.filter(id=>sdk.device.canWrite(id))} disabled={busy||!sdk.device.getInfo().online}
          onProductPage={item=>open(item.pageId)}
          onPage={page=>{child=page;renderSettings();}}
          onWrite={async(id,value)=>{
            if(busy) return;
            busy=true;renderSettings();
            try {await sdk.device.setProperty(id,value);}
            catch {if(host===session)note("写入失败");}
            finally {if(host===session){busy=false;renderSettings();}}
          }}/>
        {!child && <SettingsGroup title="设备"><NavigationRow label="设备信息" onClick={()=>open(3)}/></SettingsGroup>}
      </>);
    }
    function renderInfo(){
      const info=sdk.device.getInfo();
      const data={read:permissions.read.filter(sdk.device.canRead),online:info.online,telemetry:sdk.device.getProperties()};
      renderer.render(<SettingsPage title="设备信息" onBack={close}>
        <SettingsGroup title="基础信息">
          <InformationRow label="设备名称" value={info.name}/>
          <InformationRow label="设备状态" value={info.online?"在线":"离线"}/>
          <InformationRow label="产品标识" value={info.productKey??"未填写"}/>
          <InformationRow label="型号" value={info.model??"未填写"}/>
          <InformationRow label="序列号" value={info.deviceId}/>
          {!spec && <WifiInformationRow {...data}/>}
          <NavigationRow label="版本信息" onClick={()=>note("模拟版本信息")}/>
        </SettingsGroup>
        {spec && <DeviceInfoGroups spec={spec} {...data}/>}
      </SettingsPage>);
    }
    if(!page && typeof index==="string") {
      content.textContent="产品页面不可用";
      const button=document.createElement("button");
      button.className="return";button.textContent="返回";button.onclick=close;content.append(button);
      return;
    }
    if (!page && (index===2 || index===3)) {
      renderer=createRoot(content);
      cleanup=()=>renderer.unmount();
      flushSync(index===3?renderInfo:renderSettings);
      return;
    }
    try {
      cleanup=(page||entry.mount)(content,sdk);
      if(typeof cleanup!=="function") throw Error("详情未返回清理函数");
      note(page?"产品页挂载完成 "+pageId:"详情挂载完成");
    } catch {
      if(page){note("产品页挂载失败 "+pageId);draw(index,true);return;}
      release(); content.textContent="详情挂载失败，请检查 mount 和权限声明";note("详情挂载失败");
    }
  }
  function setScenario(next) {
    if(disposed) return;
    if(!scenarios.includes(next)) throw Error("未知模拟场景");
    choice.value=scenario=next;
    note("切换到"+labels[next]);
    draw(mode);
  }
  function back() {
    if(disposed || mode===0) return false;
    if(mode===2 && child) draw(2);
    else host?host.back():draw(0);
    return true;
  }
  function visibility(){host?.visibility(document.hidden);}
  tabs.forEach((b,i)=>{b.onclick=()=>{history.length=0;draw(i);};});
  document.addEventListener("visibilitychange",visibility);
  setScenario(scenario);
  return {
    back,setScenario,
    dispose(){
      if(disposed)return;
      disposed=true;
      document.removeEventListener("visibilitychange",visibility);
      release();shell.remove();style.remove();
    }
  };
}
