# verify

这是 Amplify Gen 3 的教学实验。遵循项目 AGENTS.md 与官方 aws-amplify Skill，使用 Bash。
项目根目录为当前工作目录；目标应用以 amplify.jsonc 的 name 为准；AWS 区域取环境变量 AWS_REGION。
凭证来自 EC2 实例角色；不运行浏览器登录，不创建静态 AWS 密钥，不启动其他 Agent 会话。
先核对真实 AWS 身份和目标应用。命令超时先查询 deployment get/list，不能当作部署失败直接重试。
任何 Production 发布、应用/资源/用户/数据删除、权限放宽或收费套餐修改，必须展示目标并等待用户明确确认。
保留已应用迁移，数据读写保持用户身份与 RLS。只有真实验证通过才记录成功，报告不得包含凭证。

目标：只检查当前 `preview` 的部署、健康、Backend 和 Firewall。**不要部署、不要操作 Production、不要修改云端日志配置。**

1. 读取 `lab/release.json` 的 `version`，获取 Preview 状态和 URL：
   ```bash
   npm run aws -- amplifygen3 app get
   npm run aws -- amplifygen3 deployment get --env preview
   npm run aws -- amplifygen3 deployment list --env preview
   npm run aws -- amplifygen3 branch list --env preview
   npm run aws -- amplifygen3 migration list --env preview
   npm run aws -- amplifygen3 env get --env preview --output json
   ```
   使用 `env get` 返回的 `Url`，不要使用 Deployment URL。
2. 检查健康和 Backend：
   ```bash
   npm run verify:health -- --url '<Preview URL>' --label preview --version '<version>'
   npm run verify:backend -- --env preview
   ```
   健康检查失败就停止。Backend 的 `passed` 和 `cleanup.passed` 都必须为 `true`。
3. 查看日志配置：
   ```bash
   npm run aws -- amplifygen3 logs-config get --env preview
   ```
   Firewall 验收要求 Access CloudWatch 100%、Firewall CloudWatch 100%，且 Firewall scope 为 `all-requests`。配置不满足时停止并报告缺项；本任务不修改配置，也不把未完成的 Firewall 验收说成通过。
4. 配置满足时运行探针并读取 Firewall 日志：
   ```bash
   npm run verify:firewall -- --url '<Preview URL>' --label preview
   npm run aws -- amplifygen3 logs get --log-type firewall --env preview --since 10m
   ```
   用 `reports/firewall-preview.json` 的 `cloudFrontRequestId` 查找同一请求，确认日志中有 `BLOCK` 和 `SizeRestrictions_QUERYSTRING`。HTTP 403 本身不能证明命中目标规则。
5. 只有本次生成的健康、Backend 报告均 `passed: true`，Backend 的 `cleanup.passed` 为 `true`，且 Firewall 请求 ID 与规则日志匹配，才报告三项全部通过。失败时读取 `reports/*-last-failure.json` 的 `error` 并如实报告。

