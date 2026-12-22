import type {Mount} from "@cubee-slide/cubee-console-sdk";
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
