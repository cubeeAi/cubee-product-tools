# 本地预览与模拟

开发过程中运行 `dev` 观察源码变化，交付前运行 `preview` 验证要发送的原包。两个命令都只监听本机回环地址，默认端口 `5188`，可通过环境变量 `PORT` 修改。一次只需运行一个服务。

## 调试源码

```sh
npm run dev -- --scenario readonly
```

`dev` 会监听 `src/`、`fixtures/` 和 `product.config.json`。编译出错时旧预览仍可用，先根据终端错误修复源码，确认刷新后再验收。模拟数据来自工程内的 `fixtures/device.json`。

```json file="../../templates/lamp/fixtures/device.json"
```

## 选择模拟场景

| `--scenario` | 检查重点 |
| --- | --- |
| `online` | 默认在线，操作后等待上报更新读数 |
| `offline` | 显示离线并阻止写入 |
| `readonly` | 展示已知值，禁用控制 |
| `missing` | 未上报时不把数值当成零或关闭 |
| `failed` | 显示失败并保留已确认值 |
| `timeout` | 提醒核对设备状态，不自动重发 |
| `ack-first` | 回执先到，继续等待上报 |
| `telemetry-first` | 上报先到，正确处理后续确认 |

## 验证设备消息订阅

页面直接使用 `mount(root, sdk)` 收到的会话。宿主负责接收设备消息，产品代码只需要注册回调。`dev` 和 `preview` 使用内存中的模拟设备，不会连到真实设备。

| 想观察的变化 | 首次读取 | 后续订阅 |
| --- | --- | --- |
| 台灯亮度 | `sdk.device.getProperty("brightness")` | [onPropertyChange](https://cubeeai.github.io/cubee-console-sdk/api/interfaces/index.Device#onpropertychange) 收到全部可读属性，包含未变化的属性 |
| 上线、离线 | `sdk.device.getInfo().online` | [onOnlineChange](https://cubeeai.github.io/cubee-console-sdk/api/interfaces/index.Device#ononlinechange) 收到布尔值 |
| 设备发出的某类告警 | 无历史回放 | [onEvent](https://cubeeai.github.io/cubee-console-sdk/api/interfaces/index.Device#onevent) 按授权的事件标识监听 |
| 本次控制请求是否执行成功 | 按已有请求号调用 `sdk.getCommand(reqId)` | [onCommand](https://cubeeai.github.io/cubee-console-sdk/api/interfaces/index.ConsoleSdk#oncommand) 收到带 `reqId` 的进度 |

在台灯模板里点击「放松」可以观察属性变化。如果还要测试设备主动上报的事件，在工程根目录把下面的代码保存为 `messages.mjs`，执行 `node messages.mjs`。这里单独创建了一台允许发送 `alarm` 事件的模拟设备。台灯模板默认的 `permissions.events` 为空。

```js
import { createMockHost } from "@cubee-slide/cubee-console-sdk/testing"

const host = createMockHost({
  deviceId: "lamp-1",
  permissions: { read: ["brightness"], write: [], events: ["alarm"] },
  telemetry: { brightness: 60 }
})
const { device } = host.sdk
console.log("初始亮度", device.getProperty("brightness"))
const offValue = device.onPropertyChange(values => console.log("新亮度", values.brightness))
const offEvent = device.onEvent("alarm", event => console.log("事件", event.eventType))
try {
  host.update({ online: true, telemetry: { brightness: 35 } })
  host.event("lamp-1", "alarm", { eventType: "alarm" })
} finally {
  offEvent()
  offValue()
  host.dispose()
}
```

输出依次是“初始亮度 60”“新亮度 35”“事件 alarm”。`host.update` 和 `host.event` 在这里用来模拟消息，正式页面由宿主调用。页面卸载时在 `mount` 返回的清理函数中取消订阅。真实事件类型需要产品清单和宿主同时授权，未授权的 `onEvent` 会在注册时抛出 `FORBIDDEN`。

## 复核原包

```sh
npm run preview -- --zip dist/my-light-1.0.0.zip --scenario timeout
```

`preview` 不重新编译源码，仍可使用本地模拟数据。修改源码后要看到新逻辑，需重新构建并指定新文件。没有对应产品源码时，也可在安装了工具和预览宿主的目录下[验收 ZIP](/commands/package#preview)。

## 预览宿主

工具默认解析当前产品依赖中的 `@cubee-slide/cubee-preview-host/preview.js`。需要调试自建预览宿主时，向 `dev` 或 `preview` 追加 `--base`，传入包含 `preview.js` 的目录。

宿主提供卡片、详情、设置和设备信息四个入口。只对可信工程使用桌面预览，媒体、系统和设备操作是内存模拟。需要验证真实设备能力时，在授权测试环境进行。
