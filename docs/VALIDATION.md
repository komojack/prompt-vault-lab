# 验证记录模板

本文件用于登记实验的实际结果。仓库中的版本保持空白模板；运行验收后生成的 JSON 回执在 `reports/`（默认不提交）。

## 环境信息

- 账户：（实际 Amazon 账户 ID，可省略）
- profile：（实际 profile）
- 区域：（建议 `us-west-2`）

## 云端结果登记

| 阶段 | 环境 | 部署 ID | 版本 | 迁移 | 健康/权限结果 | 时间 |
| --- | --- | --- | --- | --- | --- | --- |
| Preview 基础版 | preview | 待实跑 | `v1-baseline` | `20261208000001_create_prompts` | 待实跑 | 待实跑 |
| Production 基础版 | production | 待实跑 | `v1-baseline` | `20261208000001_create_prompts` | 待实跑 | 待实跑 |
| Preview 更新版 | preview | 待实跑 | `v2-favorites` | 增加 `20261208000002_add_favorite` | 待实跑 | 待实跑 |
| Production 更新版 | production | 待实跑 | `v2-favorites` | 增加 `20261208000002_add_favorite` | 待实跑 | 待实跑 |
| 故障演练 | production | 待实跑 | `v3-health-fault` | 保留已应用迁移 | 待实跑 | 待实跑 |
| 回滚恢复 | production | 待实跑 | `v2-favorites` | 保留已应用迁移 | 待实跑 | 待实跑 |

## 验收入口

- 健康检查：`npm run verify:health -- --url '<实际地址>' --label <label> --version <版本>`
- Backend 权限：`npm run verify:backend -- --env preview` 或 `--env production`，有常用字段时加 `--favorites`
- 环境隔离：`npm run verify:environments`
- Firewall 探针：`npm run verify:firewall -- --url '<实际地址>' --label preview`
- 5xx 指标：`npm run inspect:metrics -- --app '<应用名>' --env production --region '<区域>'`

## 记录要求

- 只登记实际执行并通过的结果；失败要记录原因与下一步。
- 健康、日志、指标以实际回执为准；空结果不能当作 0。
- 即时回滚只切换流量，不回退数据库迁移；恢复后仍需核对原有收藏与常用标记。
