# update

目标：加 `is_favorite` 的 v2-favorites 兼容迁移，先 preview，经用户确认后再 production。已应用迁移不能改。

```bash
npm run lab:favorites
npm run check
npm run aws -- amplifygen3 deploy --env preview   # shell timeout 600
npm run aws -- amplifygen3 deployment get --env preview
npm run aws -- amplifygen3 env get --env preview --output json   # 取 Url 作为 <Preview URL>
npm run verify:health -- --url '<Preview URL>' --label preview --version v2-favorites
npm run verify:backend -- --env preview --favorites
npm run aws -- amplifygen3 migration list --env preview
```

Preview 通过后，向用户确认，再执行：
```bash
npm run aws -- amplifygen3 deploy --env production   # shell timeout 600
npm run aws -- amplifygen3 env get --env production --output json   # 取 Url 作为 <Production URL>
npm run verify:health -- --url '<Production URL>' --label production --version v2-favorites
npm run verify:backend -- --env production --favorites
npm run aws -- amplifygen3 migration list --env production
```

硬性要求：只用 `amplifygen3`，不要 `aws amplify`；不要 `npm run local`、`npm run dev` 或 `local run`；一次一条命令，不 `cd`、`&&`、`npx`。部署超时先 `deployment get/list`，不重复部署。`reports/*.json` 必须 `passed: true`，失败读 `*-last-failure.json` 并如实报告。