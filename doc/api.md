# JavaScript API

想在自己的脚本里构建控制台、检查 ZIP 或启动本机预览时，使用 `@cubee-slide/cubee-product-tools`。如果你要在产品页面上读写设备属性，请用[控制台 SDK](https://cubeeai.github.io/cubee-console-sdk/reference)。

## 写一个交付前检查脚本

先用[台灯模板](/commands/project#create)创建 `my-light`，进入目录并执行 `npm ci`。工具随模板一起安装。以下示例使用 Node.js 22.12 或更高版本和 ES 模块。把代码保存为工程根目录的 `verify.mjs`，执行 `node verify.mjs`。

```js
import {
  buildProduct, writeProduct, readZip, summary
} from "@cubee-slide/cubee-product-tools"

try {
  const product = await buildProduct(process.cwd(), "1.0.0")
  const path = await writeProduct("dist", product.name, product)
  const checked = await readZip(path)
  const info = summary(checked)

  if (info.sha256 !== summary(product).sha256) {
    throw new Error("交付文件与构建结果不一致")
  }
  console.log("交付文件", path)
  console.log("版本", info.version, "验包", info.checked)
  console.log("可调节亮度", info.permissions.write.includes("brightness"))
} catch (error) {
  console.error("检查未通过", error.message)
  process.exitCode = 1
}
```

对于未修改的台灯模板，文件名以 `dist/my-light-1.0.0.zip` 结尾，接着输出“版本 1.0.0 验包 true”和“可调节亮度 true”。最后一行检查的是产品**申请**的写权限，实际能否调光仍由宿主和设备授权决定。

## 每一步拿到什么

同一份控制台在三个阶段有不同的表示。先看手里是源码、压缩包还是已展开的文件，再选择方法。

| 你手里有 | 方法 | 返回内容 |
| --- | --- | --- |
| 工程目录、版本号 | [buildProduct](/reference/build#buildproduct) | `name`、`manifest`、`files`、`zip` |
| 自编译的详情代码、配置 | [pack](/reference/archive#pack) | `manifest`、`files`、`zip` |
| 一个 ZIP 文件路径 | [readZip](/reference/archive#readzip) | `manifest`、`files` 和原始 `zip` |
| 展开目录 | [readDirectory](/reference/archive#readdirectory) | `manifest`、`files` |
| 按文件名组织的字节 | [validate](/reference/contract#validate) | `manifest`、`files` |

- `name` 是本地工程名。只有构建时才有它，从 ZIP 读回后要自己提供写入用的名字。
- `manifest` 是解析后的清单对象，可以直接读取 `manifest.version` 和 `manifest.permissions`。
- `files` 的键是文件名，值是文件字节。读取卡片可用 `new TextDecoder().decode(files["card.json"])`。
- `zip` 是压缩后的整体字节。[summary](/reference/archive#summary) 和 [writeProduct](/reference/archive#writeproduct) 都需要它。展开目录不能还原交付时的原包摘要。

## 按用途导入

根入口导出 12 项常用功能。四个子入口也允许单独导入，表中注明了只在子入口提供的成员。工具的异步函数需要 `await`，同步校验失败会直接抛出异常。

| 导入入口 | 导出与用法 |
| --- | --- |
| [`/build`](/reference/build) | `buildProduct` 编译工程，`productAssets` 查源码引用的样式和图片 |
| [`/archive`](/reference/archive) | `pack`、`writeProduct`、`readZip`、`readDirectory`、`summary`，另导出 `checkVersion`、`fields` |
| [`/contract`](/reference/contract) | `validate`、`checkVersion`，以及根入口没有的 `parseJson`、`fields`、`entries`、`maxZip` |
| [`/preview`](/reference/preview) | `createPreview` 创建预览，`listen` 开始监听，`scenarios` 列出模拟场景 |

例如 `/archive` 的完整写法是 `import { readZip } from "@cubee-slide/cubee-product-tools/archive"`。浏览器打包项目只需要校验已提取的字节时，直接使用 `/contract`，避免加载 Node.js 文件和服务器模块。

创建工程、App 扫码传输、登录和发布通过[命令行](/cli)使用。若开发自己的构建脚本，使用上表中的公开入口即可。
