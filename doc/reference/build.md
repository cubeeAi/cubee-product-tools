# 构建与资源分析

从工程目录得到一份可交付的产品包，或在构建前检查详情页实际引用了哪些文件。两个函数都从根入口和 `@cubee-slide/cubee-product-tools/build` 导出。

本页每段代码都能单独保存为 `example.mjs`，在[已安装依赖的台灯工程](/commands/project#create)中执行 `node example.mjs`。

## buildProduct

`await buildProduct(directory, version)` 将产品源码、样式和图片打成一份内存中的 ZIP。需要把结果交给另一个检查步骤时，可以先查看清单，确认后再写文件。

```js
import { buildProduct } from "@cubee-slide/cubee-product-tools/build"

const product = await buildProduct(process.cwd(), "1.0.0")
console.log(product.name, product.manifest.version)
console.log(Object.keys(product.files))
console.log("压缩包字节数", product.zip.length)
```

| 参数 | 类型 | 从哪里取 |
| --- | --- | --- |
| `directory` | 字符串，必填 | 工程根目录，包含 `product.config.json`、`package-lock.json`、`src/` 和所需依赖。在工程内可用 `process.cwd()` |
| `version` | 字符串，必填 | 本次交付的产品版本，遵循 [checkVersion](/reference/contract#checkversion) 的三段数字格式 |

**返回值**是一个 Promise。成功后示例先输出 `my-light 1.0.0`，再列出 `manifest.json`、`card.json`、`detail.js`。`product.zip` 可以直接传给下游程序。此时磁盘上还没有新 ZIP，需要落盘时使用 [writeProduct](/reference/archive#writeproduct)。

**常见失败**

- `entry` 必须位于 `src/`，扩展名为 `.js`、`.jsx`、`.ts` 或 `.tsx`。入口应导出同步的 `mount` 函数，挂载时返回清理函数。
- 依赖应来自锁文件记录的正式依赖。越界源码、仅开发依赖、链接包和本地文件依赖会导致构建失败。
- 详情必须可以独立运行，样式和图片随代码内联。出现“详情须为单个自包含模块”时检查外链与额外输出。配置错误可对照[工程清单](/guide/project)。

## productAssets

`await productAssets(directory, entry)` 从指定入口分析源码实际引用到的样式和图片。例如，提交台灯主题前确认 `lamp.css` 确实被引用，而不只是放在 `src` 目录中。

```js
import { readFile } from "node:fs/promises"
import { productAssets } from "@cubee-slide/cubee-product-tools/build"

const config = JSON.parse(await readFile("product.config.json", "utf8"))
const paths = await productAssets(process.cwd(), config.entry)
console.log(paths)
if (!paths.includes("src/lamp.css")) console.warn("请检查台灯样式的导入")
```

`directory` 指向工程根目录。`entry` 是相对该目录的源码入口，例如 `"src/detail.ts"`，两个参数都必填。

**返回值**是按路径排序的字符串数组。未改动的台灯模板得到 `["src/lamp.css"]`。支持 `.css`、`.png`、`.jpg`、`.webp`、`.svg`。没有可达资源时返回空数组。普通 npm 包在这一步作为外部依赖处理，不会列出依赖内部的所有资源。

入口不存在、导入路径拼错或本地资源越出允许范围时，Promise 会拒绝。该函数不会生成 ZIP，也不能代替完整构建。
