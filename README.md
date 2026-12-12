# 从 Vibe Coding 到生产部署：Amazon Amplify 全栈应用实战（实验项目）

个人提示词收藏夹教学项目：先在本地完成开发与验证，再用 Strands CLI 加载 Amplify 官方 Skill，把 Next.js 前端与托管 PostgreSQL、认证和 Data API 一起部署到 Amazon Amplify Gen 3，并完成用户权限验证、环境隔离、兼容迁移与故障回滚。

完整实验步骤见 [docs/LAB_GUIDE.md](docs/LAB_GUIDE.md)；实际验证记录模板见 [docs/VALIDATION.md](docs/VALIDATION.md)。配套手册若已随仓库提供，位于 `manual/` 目录。

## 环境要求

- Node.js 22.12+，npm 10+
- Amazon CLI v2，需要 `aws login` 与 `aws amplifygen3`（v2.43+）
- Strands CLI（`npm install -g @strands-agents/cli`，或使用项目内的 `scripts/Prepare-Lab.ps1` 安装到 `.tools`）
- 本地 Backend 需要 Docker 或 Finch；云端实验不依赖本地容器
- 默认区域 `us-west-2`，示例应用名 `prompt-vault-lab`，可按实际情况调整

## 快速开始

```
npm install
npm run skill:install
npm run doctor -- --cloud
npm run check
```

登录 Amazon 并核对身份：

```
npm run online:login
npm run online:status
```

`online:login` 默认使用 profile `prompt-vault-lab`、区域 `us-west-2`，浏览器完成授权后凭证保存在本机；也可直接使用 `npm run aws -- login`。

发布并验收 Preview：

```
npm run agent:preview
npm run verify:health -- --url '<Preview 地址>' --label preview --version v1-baseline
npm run verify:backend -- --env preview
```

发布教学 Production、兼容更新、故障与回滚：

```
npm run agent:production
npm run lab:favorites
npm run agent:update
npm run lab:fault
npm run aws -- amplifygen3 deploy --env production
npm run verify:health -- --url '<Production 地址>' --label fault --expect unhealthy --version v3-health-fault
npm run aws -- amplifygen3 rollback --env production --id '<当前活动的故障部署 ID>'
npm run verify:health -- --url '<Production 地址>' --label recovered --version v2-favorites
npm run lab:recover
```

每项 Strands 任务都可以先用 `-- --plan` 查看完整指令，例如 `npm run agent:preview -- --plan`。

## 阶段与版本

| 阶段 | 代码版本 | 数据库 | 观察结果 |
| --- | --- | --- | --- |
| 基础版 | `v1-baseline` | 初始 prompts 表与 RLS | 登录、CRUD、刷新读取、A/B 隔离 |
| 更新版 | `v2-favorites` | 新增 `is_favorite`，已有行默认 false | 新功能可用，旧记录与旧字段查询可用 |
| 故障版 | `v3-health-fault` | 保留已应用迁移 | 健康接口 500、运行日志、`Web5xxErrors` |
| 云端回滚 | 流量切回已部署 v2 | 数据库保留新结构 | 健康接口 200，数据与常用标记保留 |
| 本地修正 | `lab:recover` 还原健康开关 | 迁移文件保留 | 下次部署不再次带入故障 |

首次发布时 `migrations/` 只有初始迁移；`npm run lab:favorites` 会把 `lab/updates/` 中的第二个迁移加入 `migrations/`。新增迁移后不要删除它来模拟回滚。

## 目录

| 路径 | 内容 |
| --- | --- |
| `app/`、`components/`、`lib/` | 页面、客户端连接、业务读写与健康接口 |
| `migrations/` | 当前阶段要应用的迁移历史 |
| `lab/updates/` | 教学更新的迁移模板，执行升级后加入 `migrations/` |
| `lab/release.json` | 当前代码版本、常用功能与健康故障开关 |
| `.agent/tasks/` | 六项 Strands CLI 任务 |
| `scripts/` | 工具入口、阶段操作、环境诊断与验收 |
| `docs/` | 实验操作指南与验证记录模板 |
| `reports/` | 运行时生成的验收回执，不提交 |
| `manual/` | 配套教学手册（如提供） |

## 说明

- `reports/`、`.tools/`、`.task_tmp/`、`.agent/sessions/`、`.agent/memory/`、`.agent/skills/` 为运行时产物或下载内容，已在 `.gitignore` 中忽略。
- 固定版本：Next.js `16.2.12`、React `19.3.1`、Backend client `1.0.0`、Next.js adapter `1.1.0`、Strands CLI `0.7.0`。
- 应用名、profile、区域以实际环境为准；删除应用会删除各环境 Backend、用户与备份，清理前先确认目标。
- 遵守 `.agent/tasks/` 中的确认要求，生产发布与资源删除不应由脚本自动确认。
