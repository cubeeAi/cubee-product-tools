# Cubee 产品开发工具

[中文文档站](https://cubeeai.github.io/cubee-product-tools/) · [快速开始](https://cubeeai.github.io/cubee-product-tools/guide/start) · [命令参考](https://cubeeai.github.io/cubee-product-tools/cli) · [控制台 SDK](https://cubeeai.github.io/cubee-console-sdk/) · [Cubee UI](https://cubeeai.github.io/cubee-ui/) · [MIT 许可证](LICENSE)

适用于 Node.js 22.12 及以上版本、npm 和 SDK 2。每个产品在自己的目录中创建、安装、调试和构建。首次创建需要访问 npm。产品模板会固定工具、SDK、组件和预览宿主版本，随后可用 `npm ci` 复现。创建、调试、打包和传输不调用平台写接口。

当前模板从 npm 公共仓库安装 `@cubee-slide/cubee-ui@2.0.0` 和 `@cubee-slide/cubee-product-tools@2.1.1`。产品构建只允许已声明的正式运行依赖，本地文件、链接和开发依赖不能打入产品。

## 创建台灯

```sh
npm exec --package=@cubee-slide/cubee-product-tools@2.1.1 -- cubee-product create my-light --template lamp
cd my-light
npm ci
npm run typecheck
npm test
npm run dev
```

打开 [本机预览](http://127.0.0.1:5188/)，切换卡片、详情、设置和设备信息，查看模拟命令和设备上报。默认只监听本机，设置环境变量 PORT 可选择其他端口。修改源码、配置或模拟数据时自动更新，编译失败会保留上一份可用预览。只在桌面调试可信源码。也可使用 `--template blank` 创建无设备操作的最小工程。

| 文件 | 内容 |
| --- | --- |
| product.config.json | 本地工程名、详情入口、物模型权限、必需和可选能力、卡片。名称不能替代平台产品 ID |
| src/detail.ts | 导出同步 mount(root, sdk)，返回清理函数。只能操作当前设备。项目运行时导入需声明为 dependencies |
| src/settings.ts | 可选齿轮页声明，宿主校验后按可读权限显示 |
| fixtures/device.json | 本地模拟名称和上报值，调试数据不会进入 ZIP |
| dist | 交付给 App 和平台的单品 ZIP |

预览默认使用内存模拟器，不连接正式服务或真实设备。支持 online、offline、missing、readonly、failed、timeout、ack-first 和 telemetry-first。台灯演示只读状态、开关、调光、场景和色温。拖动时显示目标值，松开只提交一次。放松场景发送亮度 35。命令已接收不等于设备已确认。结果未知时请核对设备实际状态，不自动重发。模拟媒体只演示状态切换。

## 构建与校验

结束开发服务后执行。

```sh
npm run build -- --version 1.0.0
npm run product -- check --zip dist/my-light-1.0.0.zip --json
npm run preview -- --zip dist/my-light-1.0.0.zip
```

验包和预览直接读取指定文件，不重新编译。支持 `--base <预览宿主目录>` 指定包含 preview.js 的构建目录。压缩包最多 8 MiB，实际解压总量最多 16 MiB，最多 128 条，单个 JSON 最多 64 KiB。根目录必须有 manifest.json、card.json、detail.js。卡片最多四项指标，每项绑定可读属性。清单只接受 format 2、sdk 2，permissions 逐项声明 read、write、services、events，capabilities 声明 required、optional。仅声明需要的权限。服务端最终校验已发布物模型、产品开通、制品审核和用户设备授权。离线校验不能授予正式权限。

## App 本地调试

在支持隔离调试的 App 进入个人中心的「关于」，连续点击顶部 Cubee 图标 10 次，选择「上传产品 Web 包」，用系统文件选择器导入 ZIP。也可以在同一局域网执行以下命令，使用 App 的开发者调试入口扫码确认。

```sh
npm run product -- app --zip dist/my-light-1.0.0.zip
```

若电脑有多个网卡，传入 `--host <本机私网 IPv4>`。仅传所选文件，配对码限时两分钟且只可使用一次，不要转发。电脑和 App 核对文件字节数与 SHA-256。扫码失败或网络不可用时可选本地 ZIP。调试默认使用模拟设备。授权设备测试在平台测试环境另行选择测试人和范围。

## 开发者发布

先在开发者平台创建产品和控制台，确认目标工作空间、产品和已发布物模型。可直接在版本管理中上传已测的原包，再明确选择发布。支持开发者 CLI 授权的平台也可使用下列命令。登录使用浏览器批准和系统凭据库，不要复制网页票据。首次登录、切换账号或空间后重新 link。请将 `.cubee/` 加入 Git 忽略项。

```sh
npm run product -- login
npm run product -- link --console-id 123
npm run product -- upload --zip dist/my-light-1.0.0.zip
npm run product -- publish --version-id 456 --wait
npm run product -- status --request-id <原请求号> --wait
npm run product -- rollback --version-id 321 --wait
npm run product -- logout
```

以上 ID 仅作格式示例。上传不自动发布。同版本不能覆盖，文件改变请换版本。回选只适用于仍具备资格的 v2 版本。受理、组装和就绪都属于处理中，等待超时保存请求号，使用 status 续查，不重复发布。审批针对确切制品，仅卡片的版本在终端不会运行自定义详情。登录凭据失效或系统未启用凭据库时可走网页流程。

构建、验包、上传和发布命令支持 `--json` 供 CI 读取。link、publish、rollback 默认要求交互确认，在外部已核准目标的受控环境可明确传入 `--yes`。本地工程内仅记录非敏感关联和最近操作号。

## 工具仓库

`npm ci` 后执行 `npm test`。独立预览宿主在 preview-host 中安装测试。台灯示例直接从 templates/lamp 创建，杯垫见 examples/plate。公共构建 API 从包根导入 buildProduct、readZip、writeProduct。浏览器只读清单校验使用子入口 /contract。

文档正文在 `doc/`，交互示例与样式在 `site/`。在仓库根目录运行 `npm run docs:dev` 开发，`npm run docs:build` 检查类型和静态产物，`npm run docs:preview` 预览 `/cubee-product-tools/`。可通过 [llms.txt](https://cubeeai.github.io/cubee-product-tools/llms.txt) 和 [llms-full.txt](https://cubeeai.github.io/cubee-product-tools/llms-full.txt) 读取 Markdown。

GitHub Pages 的 Source 选 GitHub Actions。PR 只验证。推送 `main` 或手动运行 `main` 工作流后，待 Linux 和 Windows 检查均通过，发布 Linux 构建的 `doc_build/`。文档发布不发 npm 包，也不上传或发布产品。

## 发布设备信息和其他产品页

产品入口仍须导出同步的 `mount(root, sdk)`。台灯模板演示了从同一入口导出 `deviceInfo` 只读分组，详见 [UI 声明](https://cubeeai.github.io/cubee-ui/#guide)。在预览中打开「设置 → 设备信息」，检查在线、离线、只读与缺测场景。

若需自行编排整个页面，在入口导出 `pages`。每个键对应一个同步挂载函数，退出时返回的清理函数必须释放事件和视图。下例可以直接添加到已有的 TypeScript 入口。

```ts
import type {ProductPages} from "@cubee-slide/cubee-console-sdk"

export const pages: ProductPages = {
  deviceInfo(root, sdk) {
    const button = document.createElement("button")
    button.textContent = "返回 · " + sdk.device.getInfo().name
    button.onclick = () => sdk.close()
    root.append(button)
    return () => button.remove()
  }
}
```

`pages.deviceInfo` 优先于只读声明，`pages.settings` 优先于设置分组。其他页面如 `pages.effects` 通过设置行 `{type:"productPage",pageId:"effects",label:"光效"}` 打开，或经授权调用 `sdk.system.navigate("product/effects")`。名称只使用字母、数字、下划线和连字符，禁止路径和原型方法名。详见 [SDK 页面契约](https://cubeeai.github.io/cubee-console-sdk/guide/pages)。

页面与样式一同内联到 detail.js，无需新增清单字段。首次接入需要支持该契约的宿主，之后可单独构建、验包并按平台审核流程发布或回选单品 ZIP。旧包、缺失入口和装配失败仍可打开通用设备信息。系统操作由宿主校验，预览只记录模拟结果。
