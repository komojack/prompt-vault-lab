# preview

这是 Amplify Gen 3 的教学实验。遵循项目 AGENTS.md 与官方 aws-amplify Skill，使用 Bash。
项目根目录为当前工作目录；目标应用以 amplify.jsonc 的 name 为准；AWS 区域取环境变量 AWS_REGION。
凭证来自 EC2 实例角色；不运行浏览器登录，不创建静态 AWS 密钥，不启动其他 Agent 会话。
先核对真实 AWS 身份和目标应用。命令超时先查询 deployment get/list，不能当作部署失败直接重试。
任何 Production 发布、应用/资源/用户/数据删除、权限放宽或收费套餐修改，必须展示目标并等待用户明确确认。
保留已应用迁移，数据读写保持用户身份与 RLS。只有真实验证通过才记录成功，报告不得包含凭证。

目标：把当前代码发布到 `preview` 并完成验收。**不要部署或修改 `production`。**

按顺序执行：

1. 读取 `lab/release.json`，记下 `version`；运行 `npm run check`。失败就停止。
2. 核对 AWS 身份和应用：
   ```bash
   npm run aws -- sts get-caller-identity
   npm run aws -- amplifygen3 app get
   ```
   只有明确返回 `App not found` 时，才按官方 Skill 的首次创建流程创建应用，并再次确认应用名称。
3. 发布 Preview：
   ```bash
   npm run aws -- amplifygen3 deploy --env preview
   ```
   Shell timeout 设为 600 秒。超时先查 `deployment get/list`，不要重复部署。
4. 获取部署状态和 URL：
   ```bash
   npm run aws -- amplifygen3 deployment get --env preview
   npm run aws -- amplifygen3 env get --env preview --output json
   ```
   只使用 `env get` 返回的 `Url` 作为 Preview URL。
5. 使用第 1 步的版本验收：
   ```bash
   npm run verify:health -- --url '<Preview URL>' --label preview --version '<version>'
   npm run verify:backend -- --env preview
   npm run aws -- amplifygen3 branch list --env preview
   ```
6. 检查 `reports/health-preview.json` 和 `reports/backend-preview.json` 是本次生成且 `passed: true`；Backend 的 `cleanup.passed` 也必须为 `true`。

只有部署成功、URL 可用、健康版本匹配、Backend 验收及清理全部通过，才报告 Preview 成功。失败时读取对应 `reports/*-last-failure.json` 的 `error` 并如实报告。

