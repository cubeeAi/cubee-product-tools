# 压缩包与文件读写

这里的函数都可以从 `@cubee-slide/cubee-product-tools/archive` 导入。本入口还导出 [checkVersion](/reference/contract#checkversion) 和 [fields](/reference/contract#fields)。

除最后的 `pack` 示例外，请在[台灯工程](/commands/project#create)中先生成示例 ZIP。每段 JavaScript 可单独保存为 `example.mjs`，运行 `node example.mjs`。

```sh
npm run build -- --version 1.0.0
```

## readZip

`await readZip(path)` 检查磁盘上的 ZIP，适合在收到交付包时读取版本和权限。它保留原始压缩字节，不会把里面的路径直接解压到磁盘。

```js
import { readZip } from "@cubee-slide/cubee-product-tools/archive"

try {
  const product = await readZip("dist/my-light-1.0.0.zip")
  const card = JSON.parse(new TextDecoder().decode(product.files["card.json"]))
  console.log(product.manifest.version, card.metrics.map(item => item.label))
} catch (error) {
  console.error("无法验包", error.message)
  process.exitCode = 1
}
```

`path` 是必填的 ZIP 文件路径，相对路径以进程当前目录为准。若维护旧代码遇到 `readZip(decoder, path)`，实际只使用第二个参数作为文件路径，新代码直接传路径即可。

**返回值**包含 `manifest`、`files`、`zip`。台灯示例会打印版本 `1.0.0` 和两个指标“电源”“亮度”。原始 ZIP 字节保存在 `zip`，用于计算摘要。工程名不包含在此结果中。

文件不存在、ZIP 损坏、条目重复、CRC 校验失败、入口缺失或大小超限时都会拒绝。先核对[大小和路径限制](/guide/build)，再核对[入口内容](/reference/contract#validate)。

## summary

`summary(artifact)` 从已构建或已验包的结果中生成一份适合记录和核对的摘要。调用时无需 `await`。

```js
import { readZip, summary } from "@cubee-slide/cubee-product-tools/archive"

const product = await readZip("dist/my-light-1.0.0.zip")
const info = summary(product)
console.log(info.version, info.bytes, info.sha256)
console.log("申请写入", info.permissions.write)
```

`artifact` 必须同时带有 `manifest` 和 `zip`。可以使用 [buildProduct](/reference/build#buildproduct)、`pack` 或 `readZip` 的结果。

| 返回字段 | 含义 |
| --- | --- |
| `version` | 清单中的版本，例如 `1.0.0` |
| `bytes`、`sha256` | 原始 ZIP 字节数和 64 位十六进制摘要。核对上传前后请使用同一份文件 |
| `permissions`、`capabilities` | 清单中的属性、服务、事件权限以及系统和媒体能力。台灯示例的写入列表为 `power`、`brightness`、`tone` |
| `checked` | 这个函数固定写入 `true`，校验实际由上游执行。对外来 ZIP 必须先调用 `readZip` |

`summary` 不会重新解析文件。缺少 `zip` 的展开目录结果不能直接传入，手工修改 `files` 也不会改变原来的 `zip`。

## writeProduct

`await writeProduct(directory, key, artifact, unpack = false)` 把已有压缩字节写入指定目录。需要同时查看卡片配置时，可以额外展开入口文件。

```js
import { readZip, writeProduct } from "@cubee-slide/cubee-product-tools/archive"

const product = await readZip("dist/my-light-1.0.0.zip")
const file = await writeProduct("dist/review", "desk-lamp", product, true)
console.log(file)
```

| 参数 | 如何填写 |
| --- | --- |
| `directory` | 输出目录，缺少时自动创建。示例将验收副本放到 `dist/review` |
| `key` | 文件名前缀。以小写字母或数字开头，后续还可包含下划线和连字符。不能包含目录分隔符 |
| `artifact` | 带有 `manifest`、`files`、`zip` 的结果。这里只保存现有字节，不重新打包 |
| `unpack` | 可选布尔值。默认只写 ZIP。传 `true` 还会写出三个标准入口，额外图片不会一起展开 |

**返回值**是 ZIP 的绝对路径，示例以 `dist/review/desk-lamp-1.0.0.zip` 结尾。旁边会出现 `desk-lamp-1.0.0/` 目录。再次写入会覆盖同名文件，修改展开文件也不会自动修改 ZIP。名称不合法或目标不可写时会报错。

## readDirectory

`await readDirectory(directory)` 适合在检查或修改展开的配置后重新校验内容。参数指向直接存放三个入口的目录。以下示例先准备该目录，再读回清单。

```js
import { readZip, writeProduct, readDirectory } from "@cubee-slide/cubee-product-tools/archive"

const product = await readZip("dist/my-light-1.0.0.zip")
await writeProduct("dist/review", "desk-lamp", product, true)
const unpacked = await readDirectory("dist/review/desk-lamp-1.0.0")
console.log(unpacked.manifest.version, Object.keys(unpacked.files))
```

返回 `{ manifest, files }`。示例读到版本 `1.0.0` 和三个入口文件。它只读取 `manifest.json`、`card.json` 和 `detail.js`，忽略其他文件。缺少其中任意一个会读文件失败，内容不符合协议会抛出校验错误。需要交付摘要时请用原包调用 `readZip`。

## pack

`pack(zipSync, version, permissions, card, source, capabilities)` 适合已经有编译器、只需要生成 Cubee 产品 ZIP 的团队。普通模板工程优先使用 `buildProduct`，它会处理依赖解析、打包和资源内联。

下面创建一个只显示设备名的最小控制台。示例直接导入 `fflate`，请先在示例工程把它声明为开发依赖。

```sh
npm install --save-dev --save-exact fflate@0.8.3
```

```js
import { zipSync } from "fflate"
import { pack, writeProduct, readZip } from "@cubee-slide/cubee-product-tools/archive"

const permissions = { read: [], write: [], services: [], events: [] }
const card = { metrics: [] }
const source = `
  export function mount(root, sdk) {
    root.textContent = sdk.device.getInfo().name
    return () => root.replaceChildren()
  }
`
const capabilities = { required: [], optional: [] }
const product = pack(zipSync, "1.0.0", permissions, card, source, capabilities)
const path = await writeProduct("dist", "name-only", product)
console.log((await readZip(path)).manifest.version)
```

| 参数 | 用法 |
| --- | --- |
| `zipSync` | 同步压缩函数本身，例如 `fflate` 的命名导出。工具传入文件映射、压缩级别和固定时间 |
| `version` | 三段数字组成的产品版本字符串 |
| `permissions` | 包含 `read`、`write`、`services`、`events` 四个数组的对象，未申请的项也要填空数组 |
| `card` | 卡片对象，必须有 `metrics` 数组。指标引用的属性要在 `read` 中 |
| `source` | 完整的自包含 JavaScript 模块文本或字节。传代码内容，不传文件名或待编译的 TypeScript |
| `capabilities` | 包含 `required`、`optional` 两个能力列表的对象 |

六个参数均要提供。函数同步返回 `{ manifest, files, zip }`。示例生成 `dist/name-only-1.0.0.zip` 并打印 `1.0.0`。入口校验失败或压缩包超过 8 MiB 时会抛错。`pack` 不执行或编译你的模块，仍需用 [preview](/commands/package#preview) 检查实际挂载效果。
