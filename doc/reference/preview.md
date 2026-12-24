# 本机预览与模拟数据

预览分两步。`createPreview` 决定显示哪个产品、用什么模拟设备，`listen` 才让浏览器能打开它。一般开发使用 [dev](/commands/project#dev)，想在自己的工具里启动预览、换包或做自动检查时再用以下 API。

本页的导出都可以从 `@cubee-slide/cubee-product-tools/preview` 或根入口导入。在台灯工程运行 `npm run build -- --version 1.0.0` 后，每段代码都能单独保存为 `example.mjs` 并执行 `node example.mjs`。

## createPreview

`createPreview(options, products, sample = {}, development = false)` 为一个产品准备本机预览服务。下面模拟书桌台灯亮度为 60%，当前用户只可查看。

```js
import { readZip, createPreview, listen } from "@cubee-slide/cubee-product-tools"

const product = await readZip("dist/my-light-1.0.0.zip")
const view = createPreview(
  { root: process.cwd() },
  [product],
  {
    name: "书桌台灯",
    telemetry: { power: true, brightness: 60, tone: 4000 },
    scenario: "readonly"
  }
)
const server = listen(view.server, 0)
server.on("error", error => console.error(error.message))
process.once("SIGINT", () => server.close())
```

打开终端打印的地址，详情应显示亮度 60% 并禁用调节。用 `Ctrl+C` 关闭。请只在本机加载可信产品，打开页面会执行包中的详情代码。

| 参数 | 用法 |
| --- | --- |
| `options` | 必填对象。传 `{}` 时从当前工作目录解析预览宿主。自定义位置见下方 |
| `products` | 必填数组，必须恰好包含一个产品。传入 `[product]`，其中 `product` 至少有已校验的 `manifest` 和 `files` |
| `sample` | 模拟设备对象，可设置 `name`、`telemetry` 和 `scenario`。直接调用 API 时需自行传入模拟数据，不会自动读取工程的 `fixtures/device.json` |
| `development` | 布尔值，默认 `false`。设为 `true` 后，已打开的页面可在调用 `refresh` 时自动刷新。文件监听由调用方负责 |

**如何找到预览宿主？** 在 `options` 里按以下优先级选择一项。

1. `source` 直接指定预览脚本的文件路径，例如 `"./host-dist/preview.js"`。
2. `dist` 指定含 `preview.js` 的目录，例如 `"./host-dist"`，对应命令行的 `--base`。
3. `root` 是安装了 `@cubee-slide/cubee-preview-host` 的工程根目录，默认当前目录。工具从这里解析依赖中的 `preview.js`。

函数同步返回 `{ server, refresh }`。`server` 是尚未监听的 Node.js HTTP 服务器。数组为空、一次传多个产品或场景名不合法时会抛错。自定义宿主路径写错时，服务可能已经启动，但浏览器加载脚本会失败，请检查 `preview.js` 文件是否存在。

## refresh

`view.refresh(next, device)` 更新正在预览的产品和数据。`next` 是**单个产品对象**，与创建预览时的数组写法不同。`device` 可选，省略时使用创建预览时的 `sample`，不会沿用上一次临时传入的数据。

下面用同一个 ZIP 模拟台灯先在线、再离线。运行后会自动检查两次状态并关闭服务。

```js
import { once } from "node:events"
import { readZip, createPreview, listen } from "@cubee-slide/cubee-product-tools"

const product = await readZip("dist/my-light-1.0.0.zip")
const view = createPreview({}, [product], { scenario: "online" }, true)
const server = listen(view.server, 0)
await once(server, "listening")
try {
  const url = "http://127.0.0.1:" + server.address().port + "/product"
  const sample = async () => (await fetch(url)).json()
  console.log((await sample()).scenario)
  view.refresh(product, { scenario: "offline" })
  console.log((await sample()).scenario)
} finally {
  server.close()
}
```

除监听地址外，终端依次打印 `online` 和 `offline`。`refresh` 同步更新预览数据，返回 `undefined`。如果没有启用 `development`，已打开的浏览器页面需要手动刷新。传入未知场景时更新会抛错，先前的数据仍可使用。

## listen

`listen(server, port)` 把 `createPreview` 返回的 `server` 绑定到本机回环地址，并返回同一个服务器对象。下面检验预览脚本能否正常读取，适合放在自动化测试里。

```js
import { once } from "node:events"
import { readZip, createPreview, listen } from "@cubee-slide/cubee-product-tools"

const product = await readZip("dist/my-light-1.0.0.zip")
const view = createPreview({}, [product])
const server = listen(view.server, 0)
await once(server, "listening")
try {
  const url = "http://127.0.0.1:" + server.address().port + "/preview.js"
  const res = await fetch(url)
  if (!res.ok) throw new Error("预览宿主读取失败 " + res.status)
  console.log("脚本可读取", (await res.text()).length > 0)
} finally {
  server.close()
}
```

- `server` 必填，传 `view.server`。`port` 是可选的数字端口，省略时优先读取环境变量 `PORT`，未设置时使用 `5188`。显式传 `0` 让系统分配空闲端口。
- 监听是异步的。等到 `listening` 后再读 `server.address().port`。成功时示例打印“脚本可读取 true”。端口占用通常会产生 `EADDRINUSE` 错误。
- 只接受终端所示的本机地址。不要自行替换成机器名或局域网地址。结束时执行 `server.close()`。开发模式若有未断开的自动刷新连接，先关闭相应的浏览器页面。

## scenarios

`scenarios` 是可用于 `sample.scenario`、`dev --scenario` 和 `preview --scenario` 的字符串数组。用它校验用户选择，无需自己维护另一份列表。

```js
import { scenarios } from "@cubee-slide/cubee-product-tools/preview"

const scenario = process.argv[2] ?? "online"
if (!scenarios.includes(scenario)) {
  throw new Error("场景可选 " + scenarios.join(", "))
}
console.log("准备预览", scenario)
```

运行 `node example.mjs readonly` 会输出“准备预览 readonly”。改成 `node example.mjs busy` 会列出支持的名称并以错误退出。

| 名称 | 模拟条件 | 台灯页面要检查的现象 |
| --- | --- | --- |
| `online` | 正常在线 | 点击「放松」后实际亮度变成 35% |
| `offline` | 离线 | 保留已知值并禁用控制 |
| `readonly` | 只有读取权限 | 能看亮度，不能调节 |
| `missing` | 没有初始上报 | 显示等待上报，不把缺失读数当成零 |
| `failed` | 命令执行失败 | 展示失败提示并保留原值 |
| `timeout` | 未收到最终确认 | 提示核对，避免自动重发 |
| `ack-first` | 先收到回执 | 等到设备上报后再更新实际读数 |
| `telemetry-first` | 先收到属性上报 | 允许读数先更新，随后处理确认 |

模拟场景用于验证页面交互和结果处理。真实设备权限和网络行为仍要在授权测试环境核对。
