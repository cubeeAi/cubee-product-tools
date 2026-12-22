import type {Mount, ProductPages} from "@cubee-slide/cubee-console-sdk";
import "./info.css";
import {defineSettings} from "@cubee-slide/cubee-ui";

export const settings=defineSettings({version:1,groups:[{title:"饮水提醒",items:[
  {type:"switch",label:"提醒",property:"reminderEnabled"},
  {type:"slider",label:"提醒间隔",property:"reminderIntervalMinutes",min:1,max:120,unit:" 分钟"}
]}]});

/** 杯垫只展示真实上报，提醒灯环的计时由设备负责。 */
export const mount:Mount=(root,sdk)=>{
  const {device}=sdk;
  const state=document.createElement("p");
  const preset=document.createElement("button");
  preset.textContent="设为 45 分钟";
  const status=document.createElement("p");
  root.append(state,preset,status);
  let pending=false,active=true;
  function render(){
    if(!active)return;
    const {cupState,reminderActive,reminderIntervalMinutes}=device.getProperties();
    state.textContent=(cupState==="PRESENT"?"有杯":cupState==="ABSENT"?"无杯":"杯子状态未知")+
      " · "+(reminderActive===undefined?"未上报":reminderActive?"提醒中":"未亮")+" · "+(reminderIntervalMinutes??"—")+" 分钟";
    preset.disabled=pending||!device.getInfo().online||!device.canWrite("reminderIntervalMinutes");
  }
  preset.onclick=async()=>{
    pending=true;render();status.textContent="等待设备确认";
    try {
      const result=await device.setProperty("reminderIntervalMinutes",45);
      status.textContent=result.status==="confirmed"?"已确认":result.message??"结果未确认";
    }catch{status.textContent="操作失败";}
    finally{pending=false;render();}
  };
  render();
  const stop=device.onPropertyChange(render);
  return ()=>{active=false;stop();root.replaceChildren();};
};

/** 独立信息页只依赖 SDK，名称与状态按当前会话更新，退出后移除监听。 */
export const pages: ProductPages = {
  deviceInfo(root, sdk) {
    const panel=document.createElement("section");
    panel.className="plate-info";
    panel.innerHTML='<header><button type="button">返回</button><h1>设备信息</h1></header>'+
      '<h2></h2><dl><dt>序列号</dt><dd></dd><dt>连接状态</dt><dd></dd><dt>杯子</dt><dd></dd></dl>';
    const name=panel.querySelector("h2")!;
    const [serial,online,cup]=Array.from(panel.querySelectorAll("dd"));
    const button=panel.querySelector("button")!;
    button.onclick=()=>sdk.close();
    const render=()=>{
      const info=sdk.device.getInfo();
      name.textContent=info.name;
      serial.textContent=info.deviceId;
      online.textContent=info.online?"在线":"离线";
      const state=sdk.device.getProperty("cupState");
      cup.textContent=state==="PRESENT"?"有杯":state==="ABSENT"?"无杯":"尚未同步";
      cup.hidden=!sdk.device.canRead("cupState");
      cup.previousElementSibling!.toggleAttribute("hidden",cup.hidden);
    };
    render();
    root.append(panel);
    const off=sdk.device.onPropertyChange(render);
    return ()=>{off();panel.remove();};
  }
};
