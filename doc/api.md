# JavaScript API

工具使用 ES 模块。以下示例在已经安装 `@cubee-slide/cubee-product-tools` 的产品工程中运行。Node.js 版本要求与 CLI 一致。

## 构建和验包

保存为 `verify.mjs`，从工程根目录执行 `node verify.mjs`。示例会在 `dist/` 下写入指定版本的 ZIP，重复执行将写入同一路径。

```js
import {buildProduct, writeProduct, readZip, summary} from "@cubee-slide/cubee-product-tools"

const product = await buildProduct(process.cwd(), "1.0.0")
const file = await writeProduct("dist", product.name, product)
const verified = await readZip(file)
console.log(file, summary(verified))
```

| 函数 | 结果与副作用 |
| --- | --- |
| `checkVersion(version)` | 核对三段数字格式，失败时抛出异常 |
| `buildProduct(directory, version)` | 编译并返回工程名、清单、文件和 ZIP 字节 |
| `writeProduct(directory, key, artifact, unpack)` | 写入 ZIP 并返回路径，`unpack` 为真时额外展开三个入口文件 |
| `readZip(path)` | 读取并校验压缩包，保留原始字节 |
| `readDirectory(directory)` | 读取展开目录中的三个入口，返回校验过的清单和文件 |
| `summary(artifact)` | 对包含原包字节的结果返回版本、摘要、字节数及权限 |

完整限制见[构建与验包](/guide/build)。需要创建自有构建流水线时，也可查看 [archive 源码](https://github.com/cubeeAi/cubee-product-tools/blob/main/src/archive.mjs) 中的低层封包接口。

## 浏览器只读校验

已获得文件字节时，从 `/contract` 导入校验函数。传入以文件名为键、`Uint8Array` 为值的对象。此入口只检查已提取的内容，不解压 ZIP，也不执行产品代码。

```js
import {validate} from "@cubee-slide/cubee-product-tools/contract"

export function inspect(files) {
  const {manifest} = validate(files)
  return {version: manifest.version, permissions: manifest.permissions}
}
```

## 启动本机预览

只在受信的本机环境预览经过验包的产品。每个服务接收一个产品，默认使用 `5188` 端口。

```js
import {readZip, createPreview, listen} from "@cubee-slide/cubee-product-tools"

const product = await readZip("dist/my-light-1.0.0.zip")
const view = createPreview({root: process.cwd()}, [product], {scenario: "readonly"})
const server = listen(view.server)
process.once("SIGINT", () => server.close())
```

可从 `/preview` 子入口读取 `scenarios` 列表。产品页面控制设备时使用[控制台 SDK](https://cubeeai.github.io/cubee-console-sdk/)，组件与声明见 [Cubee UI](https://cubeeai.github.io/cubee-ui/)。
