# 创建工程与调试源码

第一次开发时，在父目录创建工程，然后进入新目录启动开发服务。下面的两条命令都不需要开发者账号。

## create

从模板创建一个独立产品工程。例如，准备给一盏灯编写控制台，可以先创建支持开关和亮度调节的台灯示例，再替换为自己的产品。

```sh
npm exec --package=@cubee-slide/cubee-product-tools@2.1.1 -- cubee-product create my-light --template lamp
```

| 参数 | 是否必填 | 如何填写 |
| --- | --- | --- |
| `name` | 必填，第一个位置参数 | 本例为 `my-light`。以小写英文字母或数字开头，后面还可用下划线、连字符。只传一个名字，父目录由当前工作目录决定 |
| `--template` | 可选 | `lamp` 为默认值，包含完整台灯交互。`blank` 提供最小页面，适合自行设计控制台 |
| `--json` | 可选 | 将创建结果作为一行 JSON 输出 |

**创建结果**包括 `project`（新目录的绝对路径）、`template`（使用的模板）和 `next`（下一步命令）。工具会写入配置、源码、模拟数据和锁文件。它要访问 npm 生成 `package-lock.json`，尚未安装工程依赖。

```sh
cd my-light
npm ci
npm run typecheck
npm test
```

若只想从设备名开始，回到父目录，用另一个名字创建空白工程。

```sh
npm exec --package=@cubee-slide/cubee-product-tools@2.1.1 -- cubee-product create my-panel --template blank
```

**创建不成功时**，先检查是否传入了 `My Light`、`./my-light` 之类的非法名字，或目标目录已经有文件。工具不会覆盖非空目录。若生成锁文件时网络中断，先检查已写入的文件，保留自己的修改，再用新的空目录重试。

## dev

从当前工程编译一份版本为 `0.0.0` 的内存预览。适合修改页面时快速确认效果。要生成可以传给别人的文件，请用 [build](/commands/package#build)。

```sh
npm run dev -- --scenario readonly
```

打开终端输出的地址。台灯仍应显示模拟数据中的亮度 60%，但此时不能调光。按 `Ctrl+C` 停止后，再验证超时。

```sh
npm run product -- dev --scenario timeout
```

点击「阅读」会尝试把亮度设为 75%。这次设备没有确认，页面应提示核对结果，保留实际读数。

| 参数 | 默认值 | 用法 |
| --- | --- | --- |
| `--scenario` | `online` | 选择本次设备模拟条件，例如 `offline`、`readonly`、`missing`。完整的八种场景见[场景对照](/reference/preview#scenarios) |
| `--base` | 解析工程安装的预览宿主 | 传入包含 `preview.js` 的目录，例如 `--base ./host-dist`。调试自建宿主时才需要 |
| 环境变量 `PORT` | `5188` | 改成本机空闲端口。只监听本机回环地址，不能从局域网其他设备访问 |

**怎样确认改动生效？** 编辑 `fixtures/device.json` 中的 `telemetry.brightness`，保存后页面会刷新。`src/`、`fixtures/` 和 `product.config.json` 都在监听范围内。命令行指定的场景优先于文件中的 `scenario`。初次编译失败时先看终端错误。运行中重新编译失败时，页面会保留上一次成功结果。

如果端口占用，可在 PowerShell 的当前窗口临时改用 5190。服务停止后，`finally` 会恢复原来的端口设置。

```powershell
$oldPort = $env:PORT
$env:PORT = "5190"
try { npm run dev } finally { $env:PORT = $oldPort }
```

源码调试完成后，按[构建与验收](/commands/package)测试实际 ZIP。
