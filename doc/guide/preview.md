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

## 复核原包

```sh
npm run preview -- --zip dist/my-light-1.0.0.zip --scenario timeout
```

`preview` 不重新编译源码，仍可使用本地模拟数据。修改源码后要看到新逻辑，需重新构建并指定新文件。没有对应产品源码时，也可在安装了工具和预览宿主的目录下验收 ZIP。

## 预览宿主

工具默认解析当前产品依赖中的 `@cubee-slide/cubee-preview-host/preview.js`。需要调试自建预览宿主时，向 `dev` 或 `preview` 追加 `--base`，传入包含 `preview.js` 的目录。

宿主提供卡片、详情、设置和设备信息四个入口。只对可信工程使用桌面预览，媒体、系统和设备操作是内存模拟。需要验证真实设备能力时，在授权测试环境进行。
