# 命令参考

`cubee-product` 是在电脑上开发产品控制台的命令行工具。你可以在本机创建一个台灯页面、用模拟数据调光、把页面打成 ZIP，再决定是否交给 App 或发布到平台。

## 第一次运行

准备 Node.js 22.12 或更高版本和 npm。在存放工程的父目录运行以下命令。第一次使用时，npm 可能询问是否安装工具。

```sh
npm exec --package=@cubee-slide/cubee-product-tools@2.1.1 -- cubee-product create my-light --template lamp
cd my-light
npm ci
npm run dev
```

打开终端打印的本机地址。台灯初始亮度为 60%，点击「放松」后观察读数变为 35%。按 `Ctrl+C` 停止预览，然后在同一个工程目录运行下面两条命令。

```sh
npm run build -- --version 1.0.0
npm run product -- check --zip dist/my-light-1.0.0.zip
```

成功时，`build` 输出 ZIP 文件路径，`check` 输出 `checked: true`。两次返回的 `sha256` 应相同，表示验收的是刚才生成的文件。到这一步只用到本地工程，没有创建线上版本。

## 本地命令

| 想完成的任务 | 命令 | 得到什么 |
| --- | --- | --- |
| 从模板起步 | [create](/commands/project#create) | 带独立锁文件的工程目录 |
| 边写边看 | [dev](/commands/project#dev) | 随源码更新的模拟页面 |
| 准备交付文件 | [build](/commands/package#build) | 一份带版本号的 ZIP |
| 检查收到的 ZIP | [check](/commands/package#check) | 版本、文件摘要和权限清单 |
| 确认 ZIP 里的实际画面 | [preview](/commands/package#preview) | 直接使用原包的本机预览 |
| 在手机中调试 | [app](/commands/package#app) | 仅供本次传输的一次性二维码 |

## 平台命令

先在[开发者平台](https://develop.cubee.chat/)准备产品和控制台。上传新文件、切换当前版本和查询结果是三步独立操作。

| 目的 | 命令 | 需要记住的结果 |
| --- | --- | --- |
| 授权这台电脑 | [login](/commands/account#login) | 当前工作空间 `ownerId` |
| 把工程关联到目标控制台 | [link](/commands/account#link) | 目标 `consoleId` 和 `productId` |
| 上传验过的 ZIP | [upload](/commands/release#upload) | 平台分配的 `versionId` |
| 将版本选为当前版本 | [publish](/commands/release#publish) | 这次操作的 `requestId` 和状态 |
| 追踪最近一次选版 | [status](/commands/release#status) | 当前状态、实际版本、详情资格 |
| 切回历史版本 | [rollback](/commands/release#rollback) | 新的请求号和切换结果 |
| 撤销本机授权 | [logout](/commands/account#logout) | `loggedIn: false` |

## 命令怎么读

模板在 `package.json` 中提供了 `product` 脚本。`npm run product --` 让 npm 调用工程里安装的 `cubee-product`，分隔符 `--` 后面的内容都交给工具。例如下面第一条显示简要帮助，后两条是相同预览操作的两种写法，任选一条。

```sh
npm run product -- --help
npm run product -- dev --scenario offline
npm run dev -- --scenario offline
```

`dev`、`build`、`preview` 有同名快捷脚本。`--help` 只打印总览，不执行命令。`--version` 是 `build` 要写入 ZIP 的产品版本。检查本项目安装的工具版本可以运行 `npm ls @cubee-slide/cubee-product-tools`。

## 在脚本中读取结果

```sh
npm run --silent product -- check --zip dist/my-light-1.0.0.zip --json
```

- `--silent` 交给 npm，去掉脚本标题。`--json` 交给工具，让有返回值的命令把结果压成一行 JSON，便于流水线读取。
- 默认成功退出码为 `0`。命令执行失败时返回 `1`，查看标准错误。启用 `--json` 时执行异常通常是 `{"error":"原因"}`，参数解析失败也可能是纯文本。
- 发布状态 `FAILED`、`SUPERSEDED`、`UNKNOWN` 也会以 `1` 退出，状态对象仍写到标准输出。`PENDING` 虽然返回 `0`，仍需[继续查询](/commands/release#status)。
- `dev` 和 `preview` 是长时间运行的服务，输出访问地址。`app` 要显示二维码，不能使用 `--json`。平台操作的 `--json` 不会代替授权或确认。
