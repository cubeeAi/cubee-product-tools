# 构建、验包与 App 调试

在已安装依赖的 `my-light` 工程根目录执行。后面三条命令都接收 `--zip`，用它指定同一份文件，就可以把电脑上验过的版本交给手机。

## build

把入口源码、依赖、样式和图片编译成可交付的产品 ZIP。发给同事或平台前，建议先运行工程里的类型检查和测试。

```sh
npm run typecheck
npm test
npm run build -- --version 1.0.0
```

| 参数 | 用法 |
| --- | --- |
| `--version` | 必填，三段数字组成的产品版本，例如 `1.0.0`。`v1.0.0`、`1.0`、`1.0.0-beta` 都会被拒绝 |
| `--json` | 可选，单行输出。需要在脚本里保存路径时加上 `npm run --silent` |

**成功后**，`file` 是生成文件的绝对路径，示例以 `dist/my-light-1.0.0.zip` 结尾。文件名前半部分来自 `product.config.json` 的 `name`。其他字段和下面 `check` 的结果相同。同名同版本再次构建会覆盖本机同一路径，交付修改后的包时应递增版本。

**失败时**，若提示“产品依赖越界或未声明”，检查导入的文件是否在 `src/` 内，运行时包是否为锁文件记录的正式依赖。还要确认 `entry` 指向的文件导出了 `mount`。生成的详情必须能独立运行，详见[构建要求](/guide/build)。

## check

从磁盘重新读取 ZIP，检查条目、大小、完整性、清单、卡片和权限声明。即使没有原始源码，也可以用安装了工具的工程检查别人发来的包。

```sh
npm run --silent product -- check --zip dist/my-light-1.0.0.zip --json
```

`--zip` 必填，使用绝对路径或相对当前目录的路径。路径包含空格时用引号。`--json` 可选。下面是一次台灯模板验包的实际结果，为方便阅读已换行。你的字节数和摘要可能不同。

```json
{
  "version": "1.0.0",
  "bytes": 2862,
  "sha256": "2135170cc8dd8a1b4647025ed16958d14b4b64b80533df8abfdc9af4b3bc9ccf",
  "permissions": {
    "read": ["power", "brightness", "tone"],
    "write": ["power", "brightness", "tone"],
    "services": [],
    "events": []
  },
  "capabilities": { "required": [], "optional": [] },
  "checked": true
}
```

- `version` 从包内清单读取，修改文件名不会改变它。
- `bytes` 是 ZIP 本身的字节数，`sha256` 用于核对交付前后是否为同一份文件。
- `permissions` 表示产品想读写哪些属性、执行哪些服务、监听哪些事件。`capabilities` 表示必需和可选的系统、媒体能力。
- `checked` 为 `true` 表示这次本地验包通过。验包不会执行详情代码，也不能确认设备实际授权、交互效果或平台审核结果。

校验失败时命令退出码为 `1`，不会返回 `checked: false`。例如“缺少控制台入口”时，检查 ZIP 根目录能否直接看到 `manifest.json`、`card.json`、`detail.js`，避免多包一层工程目录。

## preview

在本机加载将要交付的 ZIP，确认打包后的页面可以运行。修改源码后仍会看到原包里的旧画面，想测试新版需要重新 `build`。

```sh
npm run preview -- --zip dist/my-light-1.0.0.zip --scenario offline
```

| 参数 | 用法 |
| --- | --- |
| `--zip` | 必填，指定经过验收的原始 ZIP。启动时会再次验包 |
| `--scenario` | 默认 `online`，本例用 `offline` 验证断网时的显示和操作限制 |
| `--base` | 可选，传入包含 `preview.js` 的宿主目录。省略时使用当前工程安装的预览宿主 |

**预期效果**是终端打印本机地址，打开后能看到台灯离线提示，不能写入亮度。页面代码来自 ZIP，模拟读数仍可来自当前目录的 `fixtures/device.json`。预览不会监听文件变动。按 `Ctrl+C` 结束服务。

如果报找不到 `@cubee-slide/cubee-preview-host`，确认已执行 `npm ci` 且包含开发依赖。若端口占用，先结束原来的开发预览，或设置 [PORT](/commands/project#dev)。

## app

把指定 ZIP 传给同一局域网的手机，用于 Cubee App 中的隔离调试。该操作只传本次选定的包，不会上传到开发者平台。

```sh
npm run product -- app --zip dist/my-light-1.0.0.zip
```

`--zip` 必填。若电脑上恰好有一个可用的私网 IPv4 地址，工具自动选用。存在多个网卡时，根据终端提示选择**手机能访问的本机地址**。例如电脑的 Wi-Fi 地址是 `192.168.1.23` 时可以运行下面的命令。

```sh
npm run product -- app --zip dist/my-light-1.0.0.zip --host 192.168.1.23
```

`--host` 不能填手机地址、公共地址或通配地址。请在交互终端运行，不能加 `--json` 或把输出重定向到文件。

终端会显示一个两分钟内有效的单次二维码。进入 [App 开发者调试](/guide/app)扫码并核对包信息，不要转发二维码。传输结束或超时后服务关闭，需以手机实际导入结果为准。中断后重新运行命令生成新码。如果找不到局域网网卡，可以改用手机本地文件导入。
