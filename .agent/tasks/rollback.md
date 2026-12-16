# rollback

这是 Amplify Gen 3 的教学实验。遵循项目 AGENTS.md 与官方 aws-amplify Skill，使用 Bash。
项目根目录为当前工作目录；目标应用以 amplify.jsonc 的 name 为准；AWS 区域取环境变量 AWS_REGION。
凭证来自 EC2 实例角色；不运行浏览器登录，不创建静态 AWS 密钥，不启动其他 Agent 会话。
先核对真实 AWS 身份和目标应用。命令超时先查询 deployment get/list，不能当作部署失败直接重试。
任何 Production 发布、应用/资源/用户/数据删除、权限放宽或收费套餐修改，必须展示目标并等待用户明确确认。
保留已应用迁移，数据读写保持用户身份与 RLS。只有真实验证通过才记录成功，报告不得包含凭证。

目标：演练 Production 故障，并回滚到最近一次成功的 `v2-favorites`。本任务会故意让 Production 健康接口返回 500，并切换线上流量。**故障发布和回滚必须分别取得用户明确确认。**

1. 确认当前稳定版本：读取 `lab/release.json`，必须为 `v2-favorites`、`features.favorites: true`、`healthFault: false`。核对账户、应用、Production 部署和 URL：
   ```bash
   npm run aws -- sts get-caller-identity
   npm run aws -- amplifygen3 app get
   npm run aws -- amplifygen3 deployment get --env production
   npm run aws -- amplifygen3 deployment list --env production
   npm run aws -- amplifygen3 env get --env production --output json
   ```
   记录当前活动的成功部署 ID，使用 `env get` 的 URL。
2. 确认线上基线正常：
   ```bash
   npm run verify:health -- --url '<Production URL>' --label rollback-baseline --version v2-favorites
   npm run verify:backend -- --env production --favorites
   ```
   两份报告都须 `passed: true`，Backend 的 `cleanup.passed` 也须为 `true`。否则停止。
3. 准备故障版本：
   ```bash
   npm run lab:fault
   npm run check
   ```
   确认 `lab/release.json` 已变为 `v3-health-fault` 且 `healthFault: true`。再查看日志配置：
   ```bash
   npm run aws -- amplifygen3 logs-config get --env production
   ```
4. 向用户展示账户、区域、应用、Production URL、当前稳定部署 ID、故障版本和预期影响（健康接口会返回 500）。如需调整日志采样率，也必须说明 CloudWatch 费用影响。等待用户明确确认；未确认不得修改日志配置或发布故障版本。
5. 确认后，若用户明确同意把 Access log 采样率设为 100%，先执行：
   ```bash
   npm run aws -- amplifygen3 logs-config edit --access-log-cwl-sampling-rate 100 --env production
   ```
   然后发布：
   ```bash
   npm run aws -- amplifygen3 deploy --env production
   ```
   Shell timeout 设为 600 秒。超时先查 `deployment get/list`，不要重复部署。部署后读取实际部署 ID，并执行：
   ```bash
   npm run verify:health -- --url '<Production URL>' --label fault --expect unhealthy --version v3-health-fault
   npm run aws -- amplifygen3 logs get --env production --since 10m --filter lab.health
   npm run aws -- amplifygen3 logs get --log-type access --env production --since 10m
   npm run inspect:metrics -- --app prompt-vault-lab --env production --region '<AWS_REGION>'
   ```
   指标无数据时报告“无数据”，不能当作 0。健康报告 `passed: true` 表示预期的 500 已出现。
6. 回滚前重新运行 `deployment get/list`。确认当前活动部署就是本次故障部署，且最近一次成功部署 ID 与第 1 步记录的稳定部署 ID 一致；不一致就停止。
7. 向用户展示故障部署 ID 和将恢复的稳定部署 ID/版本，说明回滚只切换流量、不撤销数据库迁移。等待第二次明确确认；未确认不得回滚。
8. 确认后执行，`--id` 必须是当前活动的故障部署 ID：
   ```bash
   npm run aws -- amplifygen3 rollback --env production --id '<当前活动的故障部署 ID>'
   npm run aws -- amplifygen3 deployment get --env production
   npm run verify:health -- --url '<Production URL>' --label recovered --version v2-favorites
   npm run verify:backend -- --env production --favorites
   npm run aws -- amplifygen3 migration list --env production
   ```
   健康、Backend、清理均通过，且迁移仍保留，才报告回滚成功。最后运行 `npm run lab:recover` 和 `npm run check` 恢复本地故障开关。

