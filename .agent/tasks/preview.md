# preview

目标 preview，不发布 production。

按顺序照抄执行：
```bash
npm run check
npm run aws -- amplifygen3 app list
npm run aws -- amplifygen3 app get
npm run aws -- amplifygen3 deploy --env preview   # shell timeout 600
npm run aws -- amplifygen3 deployment get --env preview
npm run aws -- amplifygen3 env get --env preview --output json   # 取 Url 作为 <Preview URL>
npm run verify:health -- --url '<Preview URL>' --label preview --version v1-baseline
npm run verify:backend -- --env preview
npm run aws -- amplifygen3 branch list --env preview
```

`app get` 提示 App not found 时，按 Skill 先创建并核对名称。

硬性要求：只用 `amplifygen3`，不要 `aws amplify`；不要运行 `npm run local`、`npm run dev` 或 `local run`。一次一条命令，不 `cd`、`&&`、`npx`。部署 timeout 600，超时先运行 `deployment get/list`，不重复部署。只有 `reports/health-preview.json` 和 `reports/backend-preview.json` 存在且 `passed: true` 才算通过；失败读 `reports/*-last-failure.json` 的 `error` 并如实报告。