import {resolve} from "node:path";
import {defineConfig} from "@rspress/core";

const guide = [
  {text:"快速开始", link:"/guide/start"},
  {text:"模板与工程配置", link:"/guide/project"},
  {text:"本地预览与模拟", link:"/guide/preview"},
  {text:"构建与验包", link:"/guide/build"},
  {text:"App 本地调试", link:"/guide/app"},
  {text:"上传、发布与回选", link:"/guide/release"},
  {text:"常见问题", link:"/guide/faq"},
];
const reference = [
  {text:"命令参考", link:"/cli"},
  {text:"JavaScript API", link:"/api"},
];

export default defineConfig({
  root:"doc",
  title:"Cubee 产品开发工具",
  description:"使用 cubee-product 创建产品控制台，运行本地模拟，构建和校验 ZIP，并在 App 中调试。",
  lang:"zh",
  logo:"/cube.svg",
  logoText:"Cubee Tools",
  icon:"/cube.svg",
  base:"/cubee-product-tools/",
  siteOrigin:"https://cubeeai.github.io",
  globalStyles:resolve("site/styles.css"),
  llms:true,
  builderConfig:{
    plugins:[{
      name:"flexsearch-worker-url",
      setup(api) {
        // 主线程搜索不使用 Worker，避免备用地址被展开为构建机文件路径。
        api.transform({test:/flexsearch\.bundle\.module\.min\.mjs$/},
          ({code}: {code:string}) => code.replace("import.meta.url","document.baseURI"));
      },
    }],
  },
  themeConfig:{
    nav:[
      {text:"开发指南", link:guide[0].link, activeMatch:"^/guide/"},
      reference[0],
      {text:"API", link:"/api"},
      {text:"控制台 SDK", link:"https://cubeeai.github.io/cubee-console-sdk/"},
      {text:"Cubee UI", link:"https://cubeeai.github.io/cubee-ui/"},
      {text:"开发者平台", link:"https://develop.cubee.chat/docs"},
    ],
    socialLinks:[{icon:"github", mode:"link", content:"https://github.com/cubeeAi/cubee-product-tools"}],
    sidebar:{"/":[{text:"开发指南", items:guide}, {text:"工具参考", items:reference}]},
  },
});
