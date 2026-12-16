# production

这是 Amplify Gen 3 的教学实验。遵循项目 AGENTS.md 与官方 aws-amplify Skill，使用 Bash。
项目根目录为当前工作目录；目标应用以 amplify.jsonc 的 name 为准；AWS 区域取环境变量 AWS_REGION。
凭证来自 EC2 实例角色；不运行浏览器登录，不创建静态 AWS 密钥，不启动其他 Agent 会话。
先核对真实 AWS 身份和目标应用。命令超时先查询 deployment get/list，不能当作部署失败直接重试。
任何 Production 发布、应用/资源/用户/数据删除、权限放宽或收费套餐修改，必须展示目标并等待用户明确确认。
保留已应用迁移，数据读写保持用户身份与 RLS。只有真实验证通过才记录成功，报告不得包含凭证。

目标：把已通过 Preview 验收的版本发布到 `production`。**没有用户对本次具体发布的明确确认，绝不部署 Production。**

1. 读取 `lab/release.json`。记录 `version`、`features.favorites` 和 `healthFault`；若 `healthFault` 为 `true`，立即停止。
2. 确认 Preview 报告属于当前版本且本次生成：`reports/health-preview.json`、`reports/backend-preview.json` 均须 `passed: true`，Backend 的 `cleanup.passed` 也须为 `true`。否则先完成 Preview 验收。
3. 检查本地代码和目标环境：
   ```bash
   npm run check
   npm run aws -- sts get-caller-identity
   npm run aws -- amplifygen3 app get
   npm run aws -- amplifygen3 deployment get --env preview
   npm run aws -- amplifygen3 env get --env preview --output json
   npm run aws -- amplifygen3 migration list --env preview
   npm run aws -- amplifygen3 env get --env production --output json
   ```
   `npm run check` 失败就停止。若 Production 已存在，再查 `deployment get --env production` 和 `migration list --env production`。
4. 向用户展示 AWS 账户、区域、应用、Production 环境/URL、待发布版本、迁移和 Preview 验收结果，说明会切换 Production 流量。等待明确确认；未确认不得继续。
5. 确认后发布：
   ```bash
   npm run aws -- amplifygen3 deploy --env production
   ```
   Shell timeout 设为 600 秒。超时先查 `deployment get/list`，不要重复部署。
6. 部署后获取状态和 URL，并验收：
   ```bash
   npm run aws -- amplifygen3 deployment get --env production
   npm run aws -- amplifygen3 env get --env production --output json
   npm run verify:health -- --url '<Production URL>' --label production --version '<version>'
   npm run verify:backend -- --env production
   npm run verify:environments
   npm run aws -- amplifygen3 migration list --env production
   ```
   若 `features.favorites` 为 `true`，Backend 命令使用 `npm run verify:backend -- --env production --favorites`。
7. 只有 `reports/health-production.json`、`reports/backend-production.json`、`reports/environment-isolation.json` 均为本次生成且 `passed: true`，Backend 的 `cleanup.passed` 为 `true`，才报告成功。

失败或结果不明确时停止并如实报告；不要自动回滚、删除迁移或伪造成功记录。

