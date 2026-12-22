import {defineSettings} from "@cubee-slide/cubee-ui";

/** 系统齿轮页由宿主渲染，属性标识和范围应与已发布物模型一致。 */
export const settings = defineSettings({version:1,groups:[{title:"灯光",items:[
  {type:"switch",property:"power",label:"电源",icon:"power"},
  {type:"slider",property:"brightness",label:"亮度",icon:"brightness",min:0,max:100,unit:"%"},
  {type:"select",property:"tone",label:"色温",icon:"sun",options:[
    {label:"暖光",value:2700},{label:"自然光",value:4000},{label:"冷光",value:6500}
  ]}
]}]});
