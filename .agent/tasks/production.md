# production

目标 production。没有用户明确确认，不得 `deploy --env production`。

先确认 `reports/health-preview.json` 和 `reports/backend-preview.json` 的 `passed` 为 true，运行 `npm run check`；向用户展示应用、账户、区域、production 环境、版本和迁移，等待确认。

确认后照抄执行：
```bash
npm run aws -- amplifygen3 app get
npm run aws -- amplifygen3 deployment get --env preview
npm run aws -- amplifygen3 deploy --env production   # shell timeout 600
npm run aws -- amplifygen3 deployment get --env production
npm run aws -- amplifygen3 env get --env production --output json   # 取 Url 作为 <Production URL>
npm run verify:health -- --url '<Production URL>' --label production --version v1-baseline
npm run verify:backend -- --env production
npm run verify:environments
npm run aws -- amplifygen3 migration list --env production
```

硬性要求：只用 `amplifygen3`，不要 `aws amplify`；不要 `npm run local`、`npm run dev` 或 `local run`；一次一条命令，不 `cd`、`&&`、`npx`。部署 timeout 600，超时先 `deployment get/list`，不重复部署。只有 `reports/health-production.json`、`reports/backend-production.json`、`reports/environment-isolation.json` 存在且 `passed: true` 才算通过。