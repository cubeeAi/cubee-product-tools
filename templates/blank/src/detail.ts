import type {Mount} from "@cubee-slide/cubee-console-sdk";

/** 只使用当前设备名称，不请求额外的物模型权限。 */
export const mount:Mount=(root,sdk)=>{
  root.textContent=sdk.device.getInfo().name;
  return ()=>root.replaceChildren();
};
