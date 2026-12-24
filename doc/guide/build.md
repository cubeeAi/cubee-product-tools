# 构建与验包

想核对终端输出，请看[构建与验包命令](/commands/package)。要把这些步骤集成到脚本中，请看 [JavaScript API](/api)。

## 从工程生成 ZIP

在工程根目录执行。版本由三段非负十进制数字组成，不带 `v` 前缀或预发布后缀。

```sh
npm run typecheck
npm test
npm run build -- --version 1.0.0
```

输出路径由工程名和版本组成，例如 `dist/my-light-1.0.0.zip`。只使用 `src/` 内的代码和锁文件中允许的正式依赖。开发依赖、本地文件依赖与链接包不能直接进入产品。样式与资源由构建器内联。

## 检查交付文件

```sh
npm run product -- check --zip dist/my-light-1.0.0.zip --json
```

验包通过时 `checked` 为 `true`。`version`、`bytes`、`sha256` 分别给出产品版本、原包字节数和摘要，`permissions`、`capabilities` 可用于复核申请范围。构建命令还会返回 `file` 路径。校验失败时检查命令退出码和错误输出。

| 项目 | 约束 |
| --- | --- |
| 根目录 | `manifest.json`、`card.json`、`detail.js` 均非空 |
| 协议 | `format`、`sdk` 使用数字 `2` |
| ZIP | 最大 8 MiB，最多 128 个条目，解压总量最多 16 MiB |
| 单文件 | JSON 最大 64 KiB，其他文件最大 8 MiB |
| 路径 | 禁止重复路径、加密条目和越界路径，额外资源仅允许 PNG、JPG、WebP |

清单和卡片按固定字段校验，重复 JSON 键会被拒绝。若卡片引用未申请读取的标识，请核对[工程配置](/guide/project)和物模型。

## 保留验收对象

用 `preview --zip` 复测同一份 ZIP，确认后将原包交给 App 或平台。更改内容时递增版本，避免混淆同名文件。平台仍会复核物模型、能力开通、审核和设备授权。
