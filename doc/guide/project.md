# 模板与工程配置

## 选择起点

| 起点 | 适用场景 | 自带内容 |
| --- | --- | --- |
| `lamp` | 从完整控制台开始 | 开关、亮度、场景按钮、设置和设备信息 |
| `blank` | 已有设计，从最少权限开始 | 读取设备名称，退出时清理页面 |
| [智能杯垫](https://github.com/cubeeAi/cubee-product-tools/tree/main/examples/plate) | 参考独立产品工程 | 饮水提醒、灯环、设备信息自定义页 |

`create` 支持前两种模板。杯垫示例有独立的依赖和锁文件，在其目录运行 `npm ci` 和 `npm run dev`。

## 工程结构

| 位置 | 用途 |
| --- | --- |
| `product.config.json` | 工程名、入口、设备权限、能力与卡片 |
| `src/detail.ts` | 详情挂载和资源清理，支持导出设置、设备信息和页面 |
| `src/settings.ts` | 台灯模板中的设置项与只读信息分组 |
| `fixtures/device.json` | 本地模拟名称和上报值，不打入 ZIP |
| `tests/` | 工程自带的回归测试 |
| `dist/` | 构建生成的产品 ZIP |

新工程固定 SDK 2.1.0、Cubee UI 2.0.0 和预览宿主 2.1.0。产品依赖放在 `dependencies`，仅测试和开发所需的包放在 `devDependencies`。

## 工程配置

下方直接引用仓库中的台灯配置。创建时 `name` 会被替换为输入的工程名。它影响 ZIP 文件名，不能用作平台产品 ID。

```json file="../../templates/lamp/product.config.json"
```

- `entry` 位于 `src/` 下，支持 JS、TS、JSX 和 TSX。保持同步导出 `mount(root, sdk)`，返回清理函数。
- `permissions` 逐项列出读取、写入、服务和事件标识。不要省略空数组。每个列表最多 128 项，标识不能重复。
- `capabilities` 分为 `required` 和 `optional`，同一能力不能重复声明。宿主会核对当前可用范围。
- `card.metrics` 最多四项，每项 `identifier` 都要有读权限。可选图标为 `lamp` 或 `cup`。

## 扩展页面

普通信息展示可沿用台灯的 `deviceInfo` 声明。若同时导出 `pages.deviceInfo`，宿主优先挂载自定义页。设置页对应 `pages.settings`，其他自定义页面可通过设置行 `productPage` 进入。

参考 [SDK 自定义页面](https://cubeeai.github.io/cubee-console-sdk/guide/pages) 和 [Cubee UI 指南](https://cubeeai.github.io/cubee-ui/#guide)。
