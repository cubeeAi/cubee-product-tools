import type {Mount} from "@cubee-slide/cubee-console-sdk";
import "./lamp.css";
export {settings, deviceInfo} from "./settings";

/** 详情示例将目标值与设备实际值分开显示，拖动完成才下发一次。 */
export const mount:Mount=(root,sdk)=>{
  const d=sdk.device;
  const panel=document.createElement("section");
  panel.className="lamp-demo";
  panel.innerHTML='<header><h2></h2><button role="switch"></button></header>'+
    '<label>亮度 <output></output><input type="range" min="0" max="100"></label>'+
    '<p class="reported"></p><div><button data-level="35">放松</button><button data-level="75">阅读</button></div>'+
    '<p role="status"></p>';
  root.append(panel);
  const slider=panel.querySelector("input")!;
  const power=panel.querySelector("button")!;
  const reported=panel.querySelector(".reported")!;
  const target=panel.querySelector("output")!;
  const message=panel.querySelector('[role="status"]')!;
  const scenes=panel.querySelectorAll<HTMLButtonElement>("[data-level]");
  panel.querySelector("h2")!.textContent=d.getInfo().name;
  let busy=false,active=true,paused=false,dragging=false;
  let result="";
  function render(){
    if(!active)return;
    const online=d.getInfo().online;
    const blocked=paused||!online||busy;
    const level=d.getProperty<number>("brightness");
    const on=d.getProperty<boolean>("power");
    power.textContent=typeof on==="boolean"?(on?"已开启":"已关闭"):"尚未同步";
    power.setAttribute("aria-checked",String(on===true));
    power.disabled=blocked||typeof on!=="boolean"||!d.canWrite("power");
    slider.disabled=blocked||typeof level!=="number"||!d.canWrite("brightness");
    for(const button of scenes)button.disabled=slider.disabled;
    if(!busy&&!dragging){
      slider.value=String(level??0);
      target.textContent=level===undefined?"—":level+"%";
    }
    reported.textContent=level===undefined?"等待上报":"当前亮度 "+level+"%";
    message.textContent=!online?"设备离线":!d.canWrite("brightness")?"亮度只读":result;
  }
  async function submit(id:string,value:unknown){
    if(!active||busy||paused||!d.canWrite(id)||!d.getInfo().online)return;
    busy=true;result="正在提交";render();
    try{
      const r=await d.setProperty(id,value);
      result=r.status==="confirmed"?"设备已确认":r.message??(r.status==="failed"?"操作失败":"结果未确认，请核对设备");
    }catch(error){result=error instanceof Error?error.message:"操作失败";}
    finally{busy=false;render();}
  }
  power.onclick=()=>void submit("power",!d.getProperty("power"));
  slider.oninput=()=>{dragging=true;target.textContent="目标 "+slider.value+"%";};
  slider.onchange=()=>{dragging=false;void submit("brightness",slider.valueAsNumber);};
  slider.onblur=()=>{dragging=false;render();};
  for(const button of scenes)button.onclick=()=>{
    target.textContent="目标 "+button.dataset.level+"%";
    void submit("brightness",Number(button.dataset.level));
  };
  const stops=[d.onPropertyChange(render),d.onOnlineChange(render),sdk.onCommand(r=>{
    if(r.status==="accepted")result="设备已接收";
    if(r.status==="syncing")result="等待上报";
    render();
  }),sdk.onLifecycle(event=>{
    if(event==="revoked"||event==="leave")active=false;
    paused=event==="pause";render();
  })];
  render();
  return ()=>{active=false;stops.forEach(stop=>stop());panel.remove();};
};
