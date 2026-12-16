# update

这是 Amplify Gen 3 的教学实验。遵循项目 AGENTS.md 与官方 aws-amplify Skill，使用 Bash。
项目根目录为当前工作目录；目标应用以 amplify.jsonc 的 name 为准；AWS 区域取环境变量 AWS_REGION。
凭证来自 EC2 实例角色；不运行浏览器登录，不创建静态 AWS 密钥，不启动其他 Agent 会话。
先核对真实 AWS 身份和目标应用。命令超时先查询 deployment get/list，不能当作部署失败直接重试。
任何 Production 发布、应用/资源/用户/数据删除、权限放宽或收费套餐修改，必须展示目标并等待用户明确确认。
保留已应用迁移，数据读写保持用户身份与 RLS。只有真实验证通过才记录成功，报告不得包含凭证。

目标：把应用升级到 `v2-favorites`。先发布并验收 Preview；Preview 通过后，取得用户明确确认，再发布 Production。**已应用的迁移不能修改、改名或删除。**

1. 读取 `lab/updates/20261208000002_add_favorite.sql` 和 `migrations/`，确认迁移内容；然后执行：
   ```bash
   npm run lab:favorites
   npm run check
   ```
   若迁移内容不一致或检查失败，立即停止，不要覆盖已有迁移。
2. 核对 AWS 身份和应用，再发布 Preview：
   ```bash
   npm run aws -- sts get-caller-identity
   npm run aws -- amplifygen3 app get
   npm run aws -- amplifygen3 deploy --env preview
   ```
   Shell timeout 设为 600 秒。超时先查 `deployment get/list`，不要重复部署。
3. 获取 Preview 部署和 URL，再验收：
   ```bash
   npm run aws -- amplifygen3 deployment get --env preview
   npm run aws -- amplifygen3 env get --env preview --output json
   npm run verify:health -- --url '<Preview URL>' --label preview --version v2-favorites
   npm run verify:backend -- --env preview --favorites
   npm run aws -- amplifygen3 migration list --env preview
   ```
   确认本次 `health-preview.json`、`backend-preview.json` 均 `passed: true`，Backend 的 `cleanup.passed` 为 `true`，且目标迁移已应用。否则停止，不得发布 Production。
4. 核对 Production 当前状态：
   ```bash
   npm run aws -- amplifygen3 env get --env production --output json
   npm run aws -- amplifygen3 deployment get --env production
   npm run aws -- amplifygen3 migration list --env production
   ```
   若 Production 尚未创建，按官方 Skill 处理首次创建；其他错误停止。
5. 向用户展示账户、区域、应用、Production 当前状态、版本 `v2-favorites`、迁移和 Preview 验收结果，说明发布影响。等待明确确认；未确认不得部署。
6. 确认后执行：
   ```bash
   npm run aws -- amplifygen3 deploy --env production
   ```
   Shell timeout 设为 600 秒。超时先查 `deployment get/list`，不要重复部署。
7. 部署后执行：
   ```bash
   npm run aws -- amplifygen3 deployment get --env production
   npm run aws -- amplifygen3 env get --env production --output json
   npm run verify:health -- --url '<Production URL>' --label production --version v2-favorites
   npm run verify:backend -- --env production --favorites
   npm run verify:environments
   npm run aws -- amplifygen3 migration list --env production
   ```
   健康、Backend、清理、环境隔离报告均须为本次生成且通过，Production 迁移列表须包含目标迁移，才报告成功。

失败就停止并报告真实结果；不自动回滚，不删除或修改已应用迁移。

