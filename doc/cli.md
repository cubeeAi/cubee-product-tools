# 命令参考

可执行文件名是 `cubee-product`。新工程内用 `npm run product --` 转发参数。`dev`、`build` 和 `preview` 另有同名快捷脚本。查看帮助可运行 `npm run product -- --help`。

## 本地命令

| 子命令 | 参数 | 用途 |
| --- | --- | --- |
| `create` | 工程名、`--template lamp` 或 `--template blank` | 创建模板与锁文件，默认台灯 |
| `dev` | 可选 `--scenario` 和 `--base` | 开发预览与自动刷新 |
| `build` | `--version 1.0.0` | 构建产品 ZIP |
| `check` | `--zip 文件路径` | 读取原包，输出摘要和权限 |
| `preview` | `--zip 文件路径`，可选 `--scenario`、`--base` | 验收指定 ZIP |
| `app` | `--zip 文件路径`，可选 `--host 私网地址` | 交互式扫码传输，不支持 `--json` |

在父目录[创建新工程](/guide/start)后，从工程根目录执行下面的命令。将 `my-light` 和版本替换为自己的值。

```sh
npm run build -- --version 1.0.0
npm run product -- check --zip dist/my-light-1.0.0.zip --json
npm run preview -- --zip dist/my-light-1.0.0.zip --scenario offline
```

`--base` 指向预览宿主目录。模拟场景见[本地预览](/guide/preview)，ZIP 要求和传输步骤见[构建与验包](/guide/build)与 [App 调试](/guide/app)。

## 平台命令

以下命令需要开发者平台支持。实际写入前请核对[目标工作空间与发布流程](/guide/release)。

| 子命令 | 参数 | 用途 |
| --- | --- | --- |
| `login` | 无 | 浏览器批准并保存开发者授权 |
| `link` | `--console-id ID` | 关联当前工程和控制台 |
| `upload` | `--zip 文件路径` | 上传已验收版本 |
| `publish` | `--version-id ID`，可选 `--wait` | 选择要发布的版本 |
| `status` | `--request-id 请求号`，可选 `--wait` | 续查当前工程最近一次选版 |
| `rollback` | `--version-id ID`，可选 `--wait` | 回选有资格的历史版本 |
| `logout` | 无 | 撤销授权并清除本机凭据 |

`link`、`publish` 和 `rollback` 默认要求交互确认。只有已在外部核准目标的受控流程才使用 `--yes`。

## 自动化输出

构建、验包和平台操作可追加 `--json`。在脚本中可用 `npm run --silent product -- check --zip dist/my-light-1.0.0.zip --json` 避免 npm 的脚本标题混入输出。检查退出码并解析结果。`FAILED`、`SUPERSEDED` 和 `UNKNOWN` 会返回非零退出码，`PENDING` 仍需续查。
