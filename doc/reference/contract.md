# 清单与内容校验

当文件已经在内存中，例如浏览器里的 ZIP 读取器给出了每个文件的字节，可以直接使用 `@cubee-slide/cubee-product-tools/contract`。浏览器工程需要由打包器解析这个入口。这里的校验函数都是同步的，输入不合法时会抛出异常。

下面的代码块可分别保存为 `example.mjs`，在[已安装依赖的产品工程](/commands/project#create)中运行 `node example.mjs`。如果只有一个 ZIP 文件路径，先看 [readZip](/reference/archive#readzip)。

## validate

`validate(files)` 检查入口是否齐全、清单和卡片内容是否一致。适合在用户编辑卡片后，立刻发现“亮度指标引用了没有申请读取权限的属性”这类问题。

`files` 是以文件名为键、`Uint8Array` 为值的对象。Node.js 的 `Buffer` 也可以使用。下面先构造一个合法卡片，再把指标改成未授权的 `power`。

```js
import { validate } from "@cubee-slide/cubee-product-tools/contract"

const encoder = new TextEncoder()
const json = data => encoder.encode(JSON.stringify(data))
const files = {
  "manifest.json": json({
    format: 2, sdk: 2, version: "1.0.0",
    card: "card.json", detail: "detail.js",
    permissions: { read: ["brightness"], write: [], services: [], events: [] },
    capabilities: { required: [], optional: [] }
  }),
  "card.json": json({
    icon: "lamp",
    metrics: [{ identifier: "brightness", label: "亮度", unit: "%" }]
  }),
  "detail.js": encoder.encode("export function mount() { return () => {} }")
}

console.log(validate(files).manifest.version)
const otherCard = { metrics: [{ identifier: "power", label: "电源" }] }
try {
  validate({ ...files, "card.json": json(otherCard) })
} catch (error) {
  console.log(error.message)
}
```

第一次输出 `1.0.0`，第二次输出“卡片指标或读取权限无效 power”。如果确实要显示电源，应先核对产品物模型，再把 `power` 加到 `permissions.read`。

**成功返回** `{ manifest, files }`。`manifest` 是已解析的清单对象，`files` 保留原来的文件映射。不会生成 ZIP、检查压缩包路径、运行详情模块或授予设备权限。

| 检查对象 | 关键条件 |
| --- | --- |
| 三个入口 | 都要有内容。每份 JSON 最多 64 KiB，`detail.js` 最多 8 MiB |
| 清单 | `format` 和 `sdk` 都写数字 `2`。`card`、`detail` 必须指向约定的文件名。版本需通过下方的版本检查 |
| 权限和能力 | 四个权限数组、两个能力数组必须齐全。每个列表最多 128 项，每项是非空字符串，同一列表不能重复。必需和可选能力必须使用支持的标识且不能重叠 |
| 卡片 | `metrics` 最多 4 个，`identifier` 必须可读，`label` 不能为空。可选 `unit` 为字符串，`values` 的每项显示值也是字符串。可选图标为 `lamp` 或 `cup` |

## checkVersion

`checkVersion(version)` 提前检查构建参数。`version` 必须是三段十进制数字组成的字符串，例如 `"1.0.0"`。它不查询平台，不判断版本是否已经发布。

```js
import { checkVersion } from "@cubee-slide/cubee-product-tools/contract"

for (const version of ["1.0.0", "v1.0.0", "1.0", "1.0.0-beta"]) {
  try {
    checkVersion(version)
    console.log(version, "格式正确")
  } catch (error) {
    console.log(version, error.message)
  }
}
```

第一项通过，其余三项抛出“版本格式应为 major.minor.patch”。成功时返回 `undefined`，不能用 `if (checkVersion(version))` 判断是否通过。此函数也从根入口和 `/archive` 导出。

## parseJson

`parseJson(text, file)` 读取严格 JSON，保留检查重复键的机会。直接用 `JSON.parse` 处理同名字段可能只留下最后一个值，排查配置错误时应把原始文本交给这个函数。

```js
import { parseJson } from "@cubee-slide/cubee-product-tools/contract"

const card = parseJson('{"metrics":[]}', "card.json")
console.log(card.metrics.length)
try {
  parseJson('{"metrics":[],"metrics":[]}', "card.json")
} catch (error) {
  console.log(error.message)
}
```

| 参数 | 说明 |
| --- | --- |
| `text` | 原始 JSON 字符串，不支持注释。文件字节要先解码 |
| `file` | 用于错误定位的文件名。处理清单时传准确的 `"manifest.json"`，这样还能检查顶层 `format`、`sdk` 的原始写法 |

示例先输出 `0`，再提示“card.json 字段重复 metrics”。成功时返回解析出的 JSON 值。清单中的 `2.0`、`2e0` 也会被拒绝，请写 `2`。要检查必填字段和权限关系，继续使用 `validate`。

## fields

`fields(record, allowed)` 检查传入对象是否只用了允许的键。适合在编辑器中找出拼错的配置字段。这个函数也可从 `/archive` 导入。

```js
import { fields } from "@cubee-slide/cubee-product-tools/contract"

const allowed = ["identifier", "label", "unit", "values"]
fields({ identifier: "brightness", label: "亮度" }, allowed)
try {
  fields({ identifier: "brightness", lable: "亮度" }, allowed)
} catch (error) {
  console.log(error.message)
}
```

`record` 应是 JSON 对象，不能传 `null` 或数组。`allowed` 是允许出现的字段名数组。空对象也能通过，函数不会检查缺少的字段、嵌套值或字段类型。成功返回 `undefined`，第二次调用抛出“未知字段 lable”。

## entries

`entries` 是标准入口文件名数组。用它提示用户展开目录还缺什么，不要修改这个共享数组。

```js
import { entries } from "@cubee-slide/cubee-product-tools/contract"

const selected = new Set(["manifest.json", "detail.js"])
const missing = entries.filter(name => !selected.has(name))
console.log(missing) // ["card.json"]
```

完整数组是 `["manifest.json", "card.json", "detail.js"]`。文件名齐全后仍要检查每个文件的内容。

## maxZip

`maxZip` 是 ZIP 文件大小上限，以字节计，当前为 `8 * 1024 * 1024`，即 8 MiB。可在文件选择器里提前反馈超限。

```js
import { maxZip } from "@cubee-slide/cubee-product-tools/contract"

function hint(file) {
  return file.size > maxZip ? "文件超过 8 MiB" : "可以继续验包"
}
console.log(hint({ size: 9 * 1024 * 1024 })) // 文件超过 8 MiB
```

浏览器可直接传入选中的 `File`。压缩大小合格仍需检查条目和解压总量，具体见[验包限制](/guide/build)。
