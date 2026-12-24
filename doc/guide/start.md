# 快速开始

用 `cubee-product` 创建一个台灯控制台，验证开关和亮度，再把同一份 ZIP 交给 App 调试。这个流程不需要开发者账号，也不会写入平台。

## 环境

准备 Node.js 22.12 或更高版本、npm 和可访问 npm 公共仓库的网络。先检查终端环境。

```sh
node -v
npm -v
```

## 创建台灯

在准备存放工程的父目录中执行。下方示例使用产品工具 2.1.1，默认模板为 `lamp`。也可在[首页](/)选择空白模板并生成命令。

```sh
npm exec --package=@cubee-slide/cubee-product-tools@2.1.1 -- cubee-product create my-light --template lamp
cd my-light
npm ci
npm run typecheck
npm test
npm run dev
```

`create` 生成独立的工程配置和锁文件，随后用 `npm ci` 安装项目依赖。请保留 `package-lock.json`，方便其他开发者复现。

## 验证交互

1. 打开终端输出的本机地址，默认端口为 `5188`。
2. 进入台灯详情，点击「放松」。等待亮度上报为 35%，再返回卡片核对读数。
3. 打开「设置 → 设备信息」，查看当前亮度和电源。切换到只读场景，确认页面无法写入。

遇到问题时先看[预览和模拟数据](/guide/preview)。也可以直接在 [SDK 在线台灯](https://cubeeai.github.io/cubee-console-sdk/examples/) 观察命令进度。

## 交付第一份 ZIP

在终端按 `Ctrl+C` 停止开发服务，再从工程根目录执行。

```sh
npm run build -- --version 1.0.0
npm run product -- check --zip dist/my-light-1.0.0.zip --json
npm run preview -- --zip dist/my-light-1.0.0.zip
```

核对输出中的 `version` 和 `checked`，再复测详情与设置。`preview` 直接使用指定文件。确认结果后可[导入 App](/guide/app) 或查看[平台发布流程](/guide/release)。
