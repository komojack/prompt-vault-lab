# cleanup

只清理本实验的 prompt-vault-lab 应用。没有用户明确确认，不执行删除。

```bash
npm run aws -- amplifygen3 app list
npm run aws -- amplifygen3 app get
npm run aws -- amplifygen3 env get --env preview --output json
npm run aws -- amplifygen3 env get --env production --output json
```

向用户展示将删除的应用、环境、Backend、用户、数据和备份；确认后按官方 Skill 用 `amplifygen3` 删除该应用。删除后再运行 `npm run aws -- amplifygen3 app list` 和 `app get` 确认已删除。

硬性要求：只用 `amplifygen3`，不要 `aws amplify`；不要 `npm run local`、`npm run dev` 或 `local run`；一次一条命令，不 `cd`、`&&`、`npx`。不删除其他应用、EC2 栈或其他资源。