# 版本操作命令

以下命令使用当前工程的[登录与关联信息](/commands/account)。`upload` 会在平台创建版本，`publish` 和 `rollback` 会改变目标控制台的选版。请按需执行单个操作，先确认工作空间、产品和版本。

## 分清四个标识

| 示例 | 从哪里来 | 在哪里用 |
| --- | --- | --- |
| `123` | 平台已有控制台的 `consoleId` | `link --console-id`，决定操作目标 |
| `1.0.0` | 构建时填写的 `version` | `build --version`，写在 ZIP 清单里 |
| `456` | 上传成功后平台返回的 `versionId` | `publish --version-id` 或 `rollback --version-id` |
| `requestId` | 每次发布或回选新生成的请求号 | `status --request-id`，追踪对应的切换操作 |

示例 ID 仅用于说明。资源 ID 用字符串保存，避免长数字在 JavaScript 中丢失精度。运行下列命令前换成自己的值。

## upload

把已经通过 [check](/commands/package#check) 和 [preview](/commands/package#preview) 的 ZIP 原样上传。文件上传成功后，用户端仍然使用原来选中的版本。

```sh
npm run --silent product -- upload --zip dist/my-light-1.0.0.zip --json
```

`--zip` 必填，指向本机原包。工具会先核对当前工程的目标，再检查 ZIP，随后直接上传，没有二次确认。它读取包内的版本号，无需另传 `--version`。

**返回结果**包括 `ownerId`、`productId`、`consoleId`、`origin` 等目标信息。下面节选本次上传需要保存的字段，摘要应与本机 `check` 一致。

```json
{
  "versionId": "456",
  "version": "1.0.0",
  "sha256": "2135170cc8dd8a1b4647025ed16958d14b4b64b80533df8abfdc9af4b3bc9ccf",
  "processStatus": "READY"
}
```

`READY` 表示版本已通过处理，可以进一步核对发布资格。版本已撤销、尚未就绪或摘要不匹配时，命令会报错。上传响应丢失时，工具会按版本号和摘要查找已收到的记录。如果仍未查到，先在平台核实，避免重复上传。`status` 只查选版，不能用它查询上传进度。

## publish

让目标控制台使用已上传的版本。假设上一步拿到的 `versionId` 是 `456`，确认需要上线时执行以下命令。

```sh
npm run product -- publish --version-id 456 --wait
```

| 参数 | 用法 |
| --- | --- |
| `--version-id` | 必填，使用平台版本 ID，1 到 19 位十进制数字，不能以 0 开头。填 `1.0.0` 会报资源 ID 格式错误 |
| `--wait` | 可选。持续检查本次选版，最多轮询 30 次。省略时可能立即返回 `PENDING` |
| `--yes` | 可选。跳过确认，只在外部已核准目标和摘要的自动化里使用 |
| `--json` | 可选。把返回对象压成一行。不会替代确认或等待 |

确认前核对当前版本、目标版本、工作空间和摘要。输入 `y` 后工具记录本次请求号，再提交切换。若返回下面的结果，目标是 `456`，当前仍是 `321`，应保存请求号继续查询。这里仅展示与判断有关的字段。

```json
{
  "requestId": "e2a2f154-b90d-4f16-8b61-82657c497f43",
  "versionId": "456",
  "currentVersionId": "321",
  "state": "PENDING"
}
```

目标版本未就绪、被撤销或没有发布权限时，先处理平台提示。若提交后连接中断，使用原请求号核对，不要为了查询状态再次发起 `publish`。

## status

查询本工程最近一次发布或回选，不创建新请求。请在执行选版的同一个工程目录操作。

```sh
npm run --silent product -- status --request-id e2a2f154-b90d-4f16-8b61-82657c497f43 --wait --json
```

`--request-id` 必填，替换为上次返回的完整请求号。若响应丢失，可在本机 `.cubee/console.json` 查看最近记录。不要把整个配置文件发给他人。`--wait` 和 `--json` 与发布命令相同。

| `state` | 退出码 | 怎样处理 |
| --- | --- | --- |
| `PENDING` | 0 | 平台仍在处理，稍后用同一个请求号再查 |
| `ACTIVE` | 0 | 本次请求和目标版本已匹配，继续看 `detailStatus` 和设备实际效果 |
| `FAILED` | 1 | 查看 `error` 和平台记录，排查失败原因 |
| `SUPERSEDED` | 1 | 平台当前请求号或目标已变化，先确认是否有其他人重新选版 |
| `UNKNOWN` | 1 | 读不到可靠结果或等待次数已用尽。核实原请求后再决定下一步 |

`versionId` 是目标，`currentVersionId` 是查询时的当前版本。`UNKNOWN` 时部分字段可能缺失。`detailStatus` 说明详情执行资格，例如 `CARD_ONLY` 表示仅能展示卡片。即使 `state` 为 `ACTIVE`，也要单独核对这项资格。

若提示“请使用本工程最近一次操作的 --request-id 查询”，检查目录和请求号。旧请求、其他电脑发起的请求或重新关联前的记录，请到平台核对。

## rollback

需要切回已确认可用的旧版本时，先在平台版本记录中找到旧版 ID，并核对它仍未撤销、处理已就绪、可用于目标设备。假设确认过的旧版本 ID 为 `321`。

```sh
npm run product -- rollback --version-id 321 --wait
```

`--version-id` 必填，直接指定要切回的历史版本。工具不会自动挑选上一版，也不会根据本地 ZIP 推断目标。`--wait`、`--yes`、`--json` 和交互确认与 `publish` 相同。

回选会生成**新的** `requestId`。用这个新请求号执行 `status`。当 `state` 为 `ACTIVE` 且 `currentVersionId` 为 `"321"` 时，本次选版已生效。继续检查详情资格并用目标设备复测。回选不删除新版本，也不修改本地源码。
