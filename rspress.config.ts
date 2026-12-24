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
const commands = [
  {text:"命令参考", link:"/cli"},
  {text:"创建工程与调试源码", link:"/commands/project"},
  {text:"构建、验包与 App 调试", link:"/commands/package"},
  {text:"登录与工程关联", link:"/commands/account"},
  {text:"版本操作命令", link:"/commands/release"},
];
const api = [
  {text:"JavaScript API", link:"/api"},
  {text:"构建与资源分析", link:"/reference/build"},
  {text:"压缩包与文件读写", link:"/reference/archive"},
  {text:"清单与内容校验", link:"/reference/contract"},
  {text:"本机预览与模拟数据", link:"/reference/preview"},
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
      {...commands[0], activeMatch:"^/(cli$|commands/)"},
      {text:"API", link:api[0].link, activeMatch:"^/(api$|reference/)"},
      {text:"控制台 SDK", link:"https://cubeeai.github.io/cubee-console-sdk/"},
      {text:"Cubee UI", link:"https://cubeeai.github.io/cubee-ui/"},
      {text:"开发者平台", link:"https://develop.cubee.chat/docs"},
    ],
    socialLinks:[{icon:"github", mode:"link", content:"https://github.com/cubeeAi/cubee-product-tools"}],
    sidebar:{"/":[
      {text:"开发指南", items:guide},
      {text:"命令行", items:commands},
      {text:"编程接口", items:api},
    ]},
  },
});
