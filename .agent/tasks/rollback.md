# rollback

教学故障演练。发布故障与回滚前必须得到用户对具体目标的明确确认。

```bash
npm run aws -- amplifygen3 deployment get --env production
npm run aws -- amplifygen3 deployment list --env production
npm run aws -- amplifygen3 env get --env production --output json   # 取 Url 作为 <Production URL>
npm run lab:fault
npm run check
npm run aws -- amplifygen3 logs-config edit --access-log-cwl-sampling-rate 100 --env production
npm run aws -- amplifygen3 deploy --env production   # shell timeout 600
npm run verify:health -- --url '<Production URL>' --label fault --expect unhealthy --version v3-health-fault
npm run aws -- amplifygen3 logs get --env production --since 10m --filter lab.health
npm run aws -- amplifygen3 logs get --log-type access --env production --since 10m
npm run inspect:metrics -- --app prompt-vault-lab --env production --region us-west-2
npm run aws -- amplifygen3 rollback --env production --id '<当前活动的故障部署 ID>'
npm run verify:health -- --url '<Production URL>' --label recovered --version v2-favorites
npm run verify:backend -- --env production --favorites
npm run lab:recover
```

硬性要求：只用 `amplifygen3`，不要 `aws amplify`；不要 `npm run local`、`npm run dev` 或 `local run`；一次一条命令，不 `cd`、`&&`、`npx`。部署 timeout 600，超时先 `deployment get/list`，不重复部署。指标为空不能当 0；`--id` 是当前活动的故障部署 ID；回滚不删迁移。