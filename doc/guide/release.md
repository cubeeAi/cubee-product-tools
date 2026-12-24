# 上传、发布与回选

本页涉及平台写入。先在[开发者平台](https://develop.cubee.chat/)创建产品和控制台，核对目标工作空间、产品及已发布物模型。可直接使用平台的版本管理上传验收过的 ZIP，再单独选择发布。以下命令适用于已开通开发者 CLI 授权的环境。

参数和输出示例见[登录与工程关联](/commands/account)与[版本操作命令](/commands/release)。

## 登录并关联

在产品工程根目录操作。示例中的 `123`、`456` 和 `321` 是不同类型的示例 ID，执行前换成实际值。

```sh
npm run product -- login
npm run product -- link --console-id 123
```

浏览器批准后，登录信息保存在系统凭据库。`link` 会显示待关联的目标，请核实后确认。首次登录、重新登录、切换账号或空间后重新关联。`.cubee/` 保存本地关联和最近一次操作信息，不要提交到 Git。

## 上传原包

```sh
npm run product -- upload --zip dist/my-light-1.0.0.zip --json
```

核对输出的版本、摘要和 `versionId`。上传不会自动发布，已存在的版本不能覆盖。若平台未就绪或已撤销该版本，先到版本管理核对处理状态。

## 选择版本并追踪

确定需要发布后，使用上传得到的版本 ID。

```sh
npm run product -- publish --version-id 456 --wait
```

记录返回的 `requestId`。如果超时、响应丢失或仍在处理，用同一工程最近的请求号续查。请将 `REQUEST_ID` 替换为原值。

```sh
npm run product -- status --request-id REQUEST_ID --wait
```

| 状态 | 处理方式 |
| --- | --- |
| `PENDING` | 仍在处理，保留请求号。 |
| `ACTIVE` | 本次请求和当前版本匹配，继续核对 `detailStatus` 与用户端效果。 |
| `FAILED` | 查看返回的错误和平台处理记录。 |
| `SUPERSEDED` | 已有其他选版操作，先核对当前版本。 |
| `UNKNOWN` | 暂不能确定结果，先查询原请求，不自动重发。 |

`--wait` 最多轮询 30 次。发布生效和详情执行资格分别核对，只有卡片资格的版本不会运行自定义详情。审批范围以[平台审核说明](https://develop.cubee.chat/docs/console-release)为准。

## 回选与退出

确需切回旧版时，先确认目标仍然有效且具备发布资格，再使用对应的版本 ID。回选同样会改变平台当前版本。

```sh
npm run product -- rollback --version-id 321 --wait
```

结束工作后可执行 `npm run product -- logout` 撤销登录并清除本地凭据。
