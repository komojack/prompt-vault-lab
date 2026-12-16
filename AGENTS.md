# Amplify 教学项目操作约定

本项目是 Amazon Amplify Gen 3 教学示例：Next.js 提示词收藏夹，前端与托管 PostgreSQL、认证、Data API 一次部署。部署与平台管理通过 Strands CLI 配合官方 Amplify Skill 完成；账户登录与需要确认的操作由使用者完成。

- 始终明确目标是 `preview` 还是 `production`；生产发布、资源删除、数据清理等有影响的操作，必须先展示目标并取得明确确认。
- 只用 `npm run aws -- amplifygen3 ...`，不要用旧版 `aws amplify`（`list-apps` 会 AccessDenied；`app get` 不需要 `--app-id`）。环境 URL 取 `env get --env <env> --output json` 的 `Url`，不用 deployment URL。
- 云端不要运行 `npm run local`、`npm run dev`、`node scripts/aws.mjs local run` 或 `--local` 验收；它们会常驻并被 shell 的 120 秒超时终止。一次只执行一条命令；不要 `cd`、`&&`、`npx`、`npm install`、`--profile`。`pwd` 应为 `/workshop/prompt-vault-lab`。
- 先完成本地检查 `npm run check`，再发布 Preview；Preview 验收通过后才发布 Production。
- 命令在项目根目录执行，运行环境是 Amazon Linux 2023 的 Bash；不要使用 PowerShell 语法或 Windows 盘符。
- 部署命令耗时较长（首次约数分钟），shell timeout 传 600 秒；超时先运行 `npm run aws -- amplifygen3 deployment get --env <env>` 和 `deployment list --env <env>` 核对，不要重复部署。
- 已应用的迁移不得修改、改名或删除；结构变化通过新增迁移表达，回滚不删除迁移。
- 业务数据访问使用登录用户身份，保持 RLS 生效；健康接口只报告应用健康与版本。
- 云端结果必须使用实际回执（URL、部署 ID、迁移、健康结果），失败不得记录为成功。
- 验收必须用完整命令：健康检查要传 `--url`、`--label`、`--version`；Backend 检查写成 `npm run verify:backend -- --env <env>`，npm 后面的 `--` 不能省。只有 `reports/health-<label>.json` 和 `reports/backend-<env>.json` 实际存在且 `passed: true` 才算通过；失败或没有回执时必须如实报告，不能用 curl 或直接运行 `node scripts/backend-acceptance.mjs` 代替。
- 不把登录凭证、token 或密码写入验收记录或仓库；运行时产物不提交。
- 清理使用 `npm run agent:cleanup`，删除应用会删除各环境 Backend、用户与备份。