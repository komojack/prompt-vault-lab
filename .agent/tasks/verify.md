# verify

这是 Amplify Gen 3 的教学实验。遵循项目 AGENTS.md 与官方 aws-amplify Skill，使用 Bash。
项目根目录为当前工作目录；目标应用以 amplify.jsonc 的 name 为准；AWS 区域取环境变量 AWS_REGION。
凭证来自 EC2 实例角色；不运行浏览器登录，不创建静态 AWS 密钥，不启动其他 Agent 会话。
先核对真实 AWS 身份和目标应用。命令超时先查询 deployment get/list，不能当作部署失败直接重试。
任何 Production 发布、应用/资源/用户/数据删除、权限放宽或收费套餐修改，必须展示目标并等待用户明确确认。
保留已应用迁移，数据读写保持用户身份与 RLS。只有真实验证通过才记录成功，报告不得包含凭证。

只核对指定的 preview。读取 app、environment、branch、deployment 状态；按 `docs/LAB_GUIDE.md` 的完整命令验收，不能省参数：

- 运行 `npm run aws -- amplifygen3 env get --env preview --output json`，取 `Url` 作为 `<Preview URL>`。
- 运行 `npm run verify:health -- --url '<Preview URL>' --label preview --version v1-baseline`。不传 `--url` 会检查 localhost:3000。
- 运行 `npm run verify:backend -- --env preview`。必须保留 `npm run` 后面的 `--`。
- 运行 `npm run verify:firewall -- --url '<Preview URL>' --label preview`。

按 docs/LAB_GUIDE.md 核对 Auth、A/B RLS、默认 Firewall 与 HTTPS。只有 `reports/health-preview.json` 和 `reports/backend-preview.json` 实际存在且 `passed` 为 true 才算通过；Firewall 报告还要用日志核对请求 ID 和规则。失败要读 `reports/*-last-failure.json` 的 `error` 并如实报告；不得用 curl、直接运行 `node scripts/backend-acceptance.mjs ...` 或别的命令代替。需要改变日志配置时说明目标；不发布生产、不删除资源。
