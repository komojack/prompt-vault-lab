# 实验操作指南

采用已确认的流程：本地开发与验证，然后让 Strands CLI 读取 Amplify 官方 Skill，执行平台部署与管理。学员的主要验收对象是 Amplify 的全栈连接、数据权限、环境隔离、兼容更新和恢复。

## 阶段与版本

| 阶段 | 本地代码 | 数据库 | 要观察的结果 |
| --- | --- | --- | --- |
| 基础版 | `v1-baseline` | 初始 prompts 表与 RLS | 登录、CRUD、刷新读取、A/B 隔离 |
| 更新版 | `v2-favorites` | 新增 is_favorite，已有行默认 false | 新功能可用，旧记录和旧字段查询可用 |
| 故障版 | `v3-health-fault` | 保留已应用迁移 | 健康接口 500、运行日志、Web5xxErrors |
| 云端回滚 | 流量切回已部署的 v2 | 数据库保留新结构 | 健康接口 200，数据和常用标记保留 |
| 本地修正 | `lab:recover` 还原健康开关 | 迁移文件保留 | 下次部署不会再次带入故障 |

首次发布时项目仅有初始迁移。`lab:favorites` 才把第二个 SQL 文件加入 `migrations/`。新增迁移后不要删除它来模拟回滚。

## 0. 准备环境

在项目终端执行 `npm run doctor`。项目依赖、Amazon CLI、Strands CLI 和官方 Skill 准备完成后执行。完整本地 Backend 还需要 Docker 或 Finch，账户和模型登录由用户完成。

首次使用可参考 README 运行 `Prepare-Lab.ps1` 与 `skill:install` 准备工具；Docker 的镜像与数据目录建议放在空间充足的磁盘。首次本地启动会下载官方 Backend 镜像。

## 1. 本地开发与功能验证

启动 Docker 或 Finch，然后执行：

```powershell
npm run local
```

本地 CLI 不创建 Amazon 云端资源。它读取 `amplify.jsonc` 和迁移，启动 PostgreSQL、Auth 与 Data API，并为开发服务器设置连接信息。页面地址取终端实际输出。

在两个独立浏览器会话中注册用户 A、B。使用不同邮箱；普通标签页共享登录状态时，使用无痕窗口或不同浏览器会话。

1. A 新建收藏，刷新后仍可读取。
2. A 编辑标题或正文，刷新后仍是修改后的内容。
3. B 只能看到自己的收藏。
4. A 删除一条指定收藏，页面和数据库都不再返回它。
5. 退出后回到登录页面，已有收藏不显示在未登录视图。

自动验收：

```powershell
npm run verify:backend -- --local
npm run verify:health
npm run check
```

`verify:backend` 使用真实客户端 SDK 创建两个合成验收用户，检查注册/退出/登录、保存后重新读取、所有者编辑删除、越权查询为空、越权写入受阻。只按 ID 清理自建收藏，并分别记录清理结果；测试用户留在该本地分支，后续按具体用户名清理。

`check` 中的 PGlite 测试在真实 PostgreSQL 引擎执行原 SQL。测试通过可证明这些 SQL 的权限和兼容行为；Managed Auth 与 JWT 的实际验证取决于 `verify:backend` 的真实服务回执。

## 2. Strands CLI 发布 Preview

用户完成 Amazon 登录，并在当前终端设置 profile 与应用区域。执行：

```powershell
npm run aws -- sts get-caller-identity
npm run aws -- amplifygen3 app list
npm run agent -- --setup
npm run agent:preview
```

初次部署前检查应用名。若账户中已有同名应用，先确定实际目标或为本实验取一个新的唯一名称。Strands CLI 会获得项目中 Amazon CLI 的 PATH，读取官方 Skill 和任务文件。

底层部署命令为：

```powershell
npm run aws -- amplifygen3 deploy --env preview
```

这次是源码部署。Amplify 先应用该分支的迁移，再在云端注入 Backend URL / publishable key、安装依赖、运行 Next.js 适配器并发布。连接信息在构建时进入浏览器代码，所以发布后应显示登录页，而不是未配置指引。

从实际回执记录 Preview URL、部署 ID、代码版本和后端分支。CLI Preview 部署使用该环境的 `source-upload` 分支，多次部署保留它的数据；本地用户和记录不上传。

## 3. Preview 安全与平台防护验收

```powershell
npm run verify:health -- --url '<实际 Preview Web URL>' --label preview --version v1-baseline
npm run verify:backend -- --env preview
npm run aws -- amplifygen3 branch list --env preview
npm run aws -- amplifygen3 migration list --env preview
npm run aws -- amplifygen3 app get
```

在 Preview 再次注册或使用该分支自己的用户。用户 B 读取 A 的指定记录应返回空；修改或删除应影响 0 行。伪造 `user_id` 被策略拒绝。测试通过 Data API/SDK 执行，管理员 SQL 查询不代替用户权限检查。

在 `app get` 核对默认 Firewall，记录实际 URL 使用 HTTPS。为演练捕获所有请求，设置该 Preview 环境的日志采样：

```powershell
npm run aws -- amplifygen3 logs-config edit --access-log-cwl-sampling-rate 100 --firewall-log-cwl-sampling-rate 100 --firewall-log-scope all-requests --env preview
```

使用默认 CommonRuleSet 的长度规则做受控请求：

```powershell
npm run verify:firewall -- --url '<实际 Preview Web URL>' --label preview
npm run aws -- amplifygen3 logs get --log-type firewall --env preview --since 10m
```

探针先验证正常健康请求，再发送一个超过 2,048 字节、只有字母的查询串。默认 `SizeRestrictions_QUERYSTRING` 应阻止它。把 HTTP 403、时间、CloudFront request id 与 Firewall 日志中的 BLOCK/规则对应；只有 HTTP 状态的回执不计作规则日志验收。日志可能延迟或因采样而缺失，先确认日志配置再复现。

## 4. 发布教学 Production 并验证隔离

Preview 验收成功后执行 `npm run agent:production`。任务会展示账户、应用、production 环境、代码版本、迁移和 Preview 结果，按官方 Skill 请求用户确认；确认后才执行：

```powershell
npm run aws -- amplifygen3 deploy --env production
```

随后：

```powershell
npm run verify:health -- --url '<实际 Production Web URL>' --label production --version v1-baseline
npm run verify:backend -- --env production
npm run verify:environments
```

隔离脚本读取两环境的实际 URL / key，在 Preview 创建一个合成用户和收藏，确认它不能直接登录 Production，再在 Production 创建该环境自己的同名验收用户，确认没有复制那条收藏。脚本按 ID 清理自建收藏，保留测试账户。

生产数据库与登录用户独立。部署复用代码和迁移，业务数据不从 Preview 复制。

## 5. 增加常用标记

在目标环境已有基础数据之后：

```powershell
npm run lab:favorites
npm run aws -- amplifygen3 local migration apply
npm run verify:backend -- --local --favorites
npm run check
```

迁移应用后刷新页面，检查常用星标和常用筛选。`lab:favorites` 会新增：

```sql
alter table public.prompts
  add column is_favorite boolean not null default false;
```

已有记录获得 `false`，标题和正文保持原值。原四项 RLS 继续限制用户的行，B 不能改变 A 的标记。

使用 `agent:update` 或按 Preview 任务部署，再执行：

```powershell
npm run verify:backend -- --env preview --favorites
npm run verify:health -- --url '<实际 Preview Web URL>' --label preview --version v2-favorites
```

Preview 通过后按 production 任务发布，并验证同样的更新。在生产发布前明确确认。

本地若要单独观察旧版兼容性，可在保留第二个迁移的情况下执行 `npm run lab:compatibility`。页面改用旧字段，仍然能读取和新增；观察结束运行 `npm run lab:recover` 返回 v2。线上旧页面由 Skew Protection 匹配对应部署，数据库仍使用新的兼容结构。

## 6. 故障、日志、指标与回滚

记录目标环境已验证的 v2 稳定部署。先在本地准备故障代码与构建：

```powershell
npm run lab:fault
npm run check
```

仅健康接口返回 500，收藏业务仍走原生 Backend。用 `agent:rollback` 展示故障版本、目标环境、稳定部署 ID 和演练步骤；教学 Production 的故障发布与随后回滚需要用户明确确认具体范围。

故障版本发布后：

```powershell
npm run verify:health -- --url '<目标 Web URL>' --label fault --expect unhealthy --version v3-health-fault
npm run aws -- amplifygen3 logs get --env '<目标环境>' --since 10m --filter lab.health
npm run aws -- amplifygen3 logs get --log-type access --env '<目标环境>' --since 10m
npm run inspect:metrics -- --app '<实际应用名>' --env '<目标环境>' --region '<应用区域>'
```

健康 JSON 与运行日志对应同一个应用生成的 requestId、版本与时间。该接口属于网站服务端，所以 5xx 观察指标是 `AWS/AmplifyGen3` 的 `Web5xxErrors`。指标脚本从 `list-metrics` 取实际完整维度，再查询最近 30 分钟。空 series 或空数据点不当作 0；Web 指标通常需要等该分钟结束后的约 60–70 秒才完整。

确认恢复目标后：

```powershell
npm run aws -- amplifygen3 rollback --env '<目标环境>'
npm run verify:health -- --url '<目标 Web URL>' --label recovered --version v2-favorites
npm run verify:backend -- --env '<目标环境>' --favorites
npm run lab:recover
```

即时回滚将环境入口切到此前成功版本，不重新构建。探针不携带浏览器的旧部署 cookie，并带随机查询参数，便于验证实际入口版本。变更传播也需要几秒。

成功执行的数据库迁移保持生效，构建失败时也一样。恢复后再次读取原有用户的真实收藏，确认数据和常用标记仍在；验收脚本同时确认原字段查询和 RLS 仍可用。本地 `lab:recover` 只修正源码开关，避免下一次部署再引入同一故障。

## 7. 记录与清理

每个阶段将真实 URL、部署 ID、Backend branch、迁移状态、健康结果和检查时间登记到 VALIDATION。脚本 JSON 回执在 `reports/`。浏览器测试、SQL 引擎测试、真实 Backend 和云端结果分别登记。

停止本地服务使用 `npm run local:stop`，数据保留。云端清理使用 `agent:cleanup`：先列出本实验具体资源和合成用户，按官方 Skill 取得用户确认后删除。删除应用会删除所有环境的数据库、备份与用户。

## 官方依据

- [Amplify 全栈教程](https://docs.aws.amazon.com/amplify/latest/userguide/getting-started-tutorial-fullstack.html)
- [本地开发](https://docs.aws.amazon.com/amplify/latest/userguide/backend-local.html)
- [SQL 迁移](https://docs.aws.amazon.com/amplify/latest/userguide/backend-data.html)和 [RLS](https://docs.aws.amazon.com/amplify/latest/userguide/backend-rls.html)
- [环境分支](https://docs.aws.amazon.com/amplify/latest/userguide/multi-environments.html)和 [即时回滚](https://docs.aws.amazon.com/amplify/latest/userguide/instant-rollback.html)
- 项目下载的官方 `.agent/skills/aws-amplify/SKILL.md` 及其 `references/`，来源与版本在同目录 `SOURCE.json`。
