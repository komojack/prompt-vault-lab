# verify

只核对 preview。不要重新部署，不发布 production。

先运行：
```bash
npm run aws -- amplifygen3 app get
npm run aws -- amplifygen3 deployment get --env preview
npm run aws -- amplifygen3 deployment list --env preview
npm run aws -- amplifygen3 branch list --env preview
npm run aws -- amplifygen3 migration list --env preview
npm run aws -- amplifygen3 env get --env preview --output json
```

把 env get 的 `Url` 作为 `<Preview URL>`。再照抄：
```bash
npm run verify:health -- --url '<Preview URL>' --label preview --version v1-baseline
npm run verify:backend -- --env preview
npm run verify:firewall -- --url '<Preview URL>' --label preview
npm run aws -- amplifygen3 logs-config edit --access-log-cwl-sampling-rate 100 --firewall-log-cwl-sampling-rate 100 --firewall-log-scope all-requests --database-log-cwl-sampling-rate 100 --env preview
npm run aws -- amplifygen3 logs-config get --env preview
npm run aws -- amplifygen3 logs get --log-type firewall --env preview --since 10m
```

硬性要求：只用 `amplifygen3`，不要 `aws amplify`（list-apps 会 AccessDenied）；不要 `npm run local`、`npm run dev` 或 `local run`。一次一条命令，不 `cd`、`&&`、`npx`。`logs-config get` 须看到 Access、Firewall、Database 的 CloudWatch 都是 Enabled 100%，Firewall scope 是 all-requests；缺 `--database-log-cwl-sampling-rate 100` 时 Database logs 会显示 Not configured。用 request id 在 firewall 日志里核对 BLOCK 和 SizeRestrictions_QUERYSTRING。通过标准：`reports/health-preview.json`、`reports/backend-preview.json` 存在且 `passed: true`；失败读 `reports/*-last-failure.json` 的 `error` 并如实报告，不用 curl 或 `node scripts/backend-acceptance.mjs` 代替。